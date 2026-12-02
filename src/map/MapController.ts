import maplibregl from 'maplibre-gl';
import { Protocol } from 'pmtiles';
import {
  DATA_BASE_URL,
  MAP_BOUNDS,
  MAP_CENTER,
  MAX_ZOOM,
  MIN_ZOOM,
  TILE_MAX_ZOOM,
  TILESETS,
  lngLatToGame,
} from '../config/mapConfig';
import { CHECKLIST_REQUIREMENTS } from '../data/checklistData';
import { computeProgress, isMarkerCompleted } from '../state/store';
import type {
  ActiveRoute,
  AppState,
  CustomPin,
  DistrictLabel,
  GameMarker,
  LoadedMapData,
  MapStyleId,
} from '../types';

let protocolRegistered = false;

export interface MapCallbacks {
  onToggleMarkerComplete: (marker: GameMarker) => void;
  onToggleVaultComplete: (marker: GameMarker) => void;
  onToggleMeditationPartner: (marker: GameMarker) => void;
  onStartRouteFromMarker: (marker: GameMarker) => void;
  onSelectRouteStop: (index: number) => void;
  onDeleteCustomPin: (pinId: string) => void;
  onOpenScreenshot: (url: string, caption: string) => void;
  onMapContextMenu: (info: {
    x: number;
    y: number;
    lng: number;
    lat: number;
    clientX: number;
    clientY: number;
  }) => void;
  onMapClickBlank: () => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class MapController {
  private map: maplibregl.Map;
  private isLoaded = false;
  private loadingIcons = new Set<string>();
  private loadedIcons = new Set<string>();
  private generatedStopImages = new Set<string>();
  private districtMarkers: maplibregl.Marker[] = [];
  private activePopup: maplibregl.Popup | null = null;
  private lastData: LoadedMapData | null = null;
  private lastState: AppState | null = null;
  private lastRoute: ActiveRoute | null = null;
  private callbacks: MapCallbacks;

  constructor(
    containerId: string,
    initialStyle: MapStyleId,
    callbacks: MapCallbacks
  ) {
    this.callbacks = callbacks;

    if (!protocolRegistered) {
      const protocol = new Protocol();
      maplibregl.addProtocol('pmtiles', protocol.tile);
      protocolRegistered = true;
    }

    const bgColor = TILESETS[initialStyle].backgroundColor;

    this.map = new maplibregl.Map({
      container: containerId,
      center: MAP_CENTER,
      zoom: 12,
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      maxBounds: MAP_BOUNDS,
      renderWorldCopies: false,
      attributionControl: false,
      style: {
        version: 8,
        sources: {
          'tiles-day': {
            type: 'raster',
            tiles: [TILESETS.day.pmtilesUrl],
            tileSize: 256,
            minzoom: MIN_ZOOM,
            maxzoom: TILE_MAX_ZOOM,
            bounds: [
              MAP_BOUNDS[0][0],
              MAP_BOUNDS[0][1],
              MAP_BOUNDS[1][0],
              MAP_BOUNDS[1][1],
            ],
          },
          'tiles-night': {
            type: 'raster',
            tiles: [TILESETS.night.pmtilesUrl],
            tileSize: 256,
            minzoom: MIN_ZOOM,
            maxzoom: TILE_MAX_ZOOM,
            bounds: [
              MAP_BOUNDS[0][0],
              MAP_BOUNDS[0][1],
              MAP_BOUNDS[1][0],
              MAP_BOUNDS[1][1],
            ],
          },
        },
        layers: [
          {
            id: 'background',
            type: 'background',
            paint: { 'background-color': bgColor },
          },
          {
            id: 'tiles-day',
            type: 'raster',
            source: 'tiles-day',
            layout: {
              visibility: initialStyle === 'day' ? 'visible' : 'none',
            },
          },
          {
            id: 'tiles-night',
            type: 'raster',
            source: 'tiles-night',
            layout: {
              visibility: initialStyle === 'night' ? 'visible' : 'none',
            },
          },
        ],
      },
    });

    this.map.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      'top-right'
    );

    this.map.on('load', () => {
      this.setupLayers();
      this.isLoaded = true;
      if (this.lastData && this.lastState) {
        this.syncDistricts(this.lastData.districts, this.lastState.settings.showDistricts);
        this.syncMarkers(this.lastData, this.lastState, this.lastRoute);
        this.syncRoute(this.lastRoute);
        this.syncCustomPins(this.lastState.customPins);
        this.syncStartPoint(this.lastState.settings.customStart);
      }
    });

    this.map.on('contextmenu', (e) => {
      e.preventDefault();
      const [x, y] = lngLatToGame(e.lngLat.lng, e.lngLat.lat);
      this.callbacks.onMapContextMenu({
        x,
        y,
        lng: e.lngLat.lng,
        lat: e.lngLat.lat,
        clientX: e.originalEvent.clientX,
        clientY: e.originalEvent.clientY,
      });
    });

    this.map.on('click', (e) => {
      const features = this.map.queryRenderedFeatures(e.point, {
        layers: ['route-stops-layer', 'markers-layer', 'custom-pins-layer'].filter(
          (id) => Boolean(this.map.getLayer(id))
        ),
      });
      if (features.length === 0) {
        this.callbacks.onMapClickBlank();
      }
    });
  }

  private ensureFallbackIcon(): void {
    if (this.map.hasImage('fallback_blip')) return;
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.beginPath();
    ctx.arc(16, 16, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#e84393';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    this.map.addImage('fallback_blip', ctx.getImageData(0, 0, size, size), {
      pixelRatio: 2,
    });
    this.loadedIcons.add('fallback_blip');
  }

  private ensureStopNumberImage(num: number, variant: 'current' | 'pending' | 'done'): string {
    const id = `route-stop-${num}-${variant}`;
    if (this.generatedStopImages.has(id) || this.map.hasImage(id)) {
      this.generatedStopImages.add(id);
      return id;
    }

    const size = 56;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 'fallback_blip';

    const cx = size / 2;
    const cy = size / 2;
    const radius = variant === 'current' ? 23 : 18;

    if (variant === 'current') {
      ctx.beginPath();
      ctx.arc(cx, cy, 26, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 79, 163, 0.35)';
      ctx.fill();
    }

    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle =
      variant === 'current'
        ? '#ff2e93'
        : variant === 'done'
          ? '#2c3a47'
          : '#00c9ff';
    ctx.fill();

    ctx.lineWidth = variant === 'current' ? 3.5 : 2.5;
    ctx.strokeStyle = variant === 'current' ? '#ffe66d' : '#0f0b18';
    ctx.stroke();

    ctx.fillStyle = variant === 'pending' ? '#081018' : '#ffffff';
    const label = String(num);
    ctx.font = `700 ${label.length >= 3 ? 15 : 18}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, cy + 1);

    this.map.addImage(id, ctx.getImageData(0, 0, size, size), { pixelRatio: 2 });
    this.generatedStopImages.add(id);
    return id;
  }

  private loadIconAsync(iconName: string): void {
    if (
      !iconName ||
      this.loadedIcons.has(iconName) ||
      this.loadingIcons.has(iconName)
    ) {
      return;
    }
    this.loadingIcons.add(iconName);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      this.loadingIcons.delete(iconName);
      if (!this.map.hasImage(iconName)) {
        try {
          this.map.addImage(iconName, img);
        } catch {
          // ignore duplicate race
        }
      }
      this.loadedIcons.add(iconName);
      if (this.lastData && this.lastState) {
        this.syncMarkers(this.lastData, this.lastState, this.lastRoute);
      }
    };
    img.onerror = () => {
      this.loadingIcons.delete(iconName);
      this.loadedIcons.add(iconName); // mark handled so it stays on fallback
    };
    img.src = `${DATA_BASE_URL}images/icons/${encodeURIComponent(iconName)}.png`;
  }

  private setupLayers(): void {
    this.ensureFallbackIcon();

    this.map.addSource('markers-source', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });

    this.map.addSource('route-lines-source', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });

    this.map.addSource('route-stops-source', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });

    this.map.addSource('custom-pins-source', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });

    this.map.addSource('start-point-source', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });

    // Markers layer
    this.map.addLayer({
      id: 'markers-layer',
      type: 'symbol',
      source: 'markers-source',
      layout: {
        'icon-image': ['get', 'iconImage'],
        'icon-size': [
          'interpolate',
          ['linear'],
          ['zoom'],
          8,
          0.2,
          12,
          0.32,
          16,
          0.48,
        ],
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
      },
      paint: {
        'icon-opacity': ['get', 'opacity'],
      },
    });

    // Completed route legs (faint dashed)
    this.map.addLayer({
      id: 'route-line-done',
      type: 'line',
      source: 'route-lines-source',
      filter: ['==', ['get', 'kind'], 'done'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#8f7fa8',
        'line-width': 2.5,
        'line-opacity': 0.45,
        'line-dasharray': [2, 2],
      },
    });

    // Active route line casing
    this.map.addLayer({
      id: 'route-line-casing',
      type: 'line',
      source: 'route-lines-source',
      filter: ['==', ['get', 'kind'], 'remaining'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#120a1c',
        'line-width': 6,
        'line-opacity': 0.85,
      },
    });

    // Active route line
    this.map.addLayer({
      id: 'route-line-active',
      type: 'line',
      source: 'route-lines-source',
      filter: ['==', ['get', 'kind'], 'remaining'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#ff4fa3',
        'line-width': 3.2,
        'line-opacity': 0.95,
      },
    });

    // Next immediate leg highlight
    this.map.addLayer({
      id: 'route-line-next',
      type: 'line',
      source: 'route-lines-source',
      filter: ['==', ['get', 'kind'], 'next'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#ffe66d',
        'line-width': 4,
        'line-opacity': 1,
      },
    });

    // Route numbered stops
    this.map.addLayer({
      id: 'route-stops-layer',
      type: 'symbol',
      source: 'route-stops-source',
      layout: {
        'icon-image': ['get', 'numImage'],
        'icon-size': 1,
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
        'symbol-sort-key': ['get', 'sortKey'],
      },
      paint: {
        'icon-opacity': ['get', 'opacity'],
      },
    });

    // Custom Pins
    this.map.addLayer({
      id: 'custom-pins-layer',
      type: 'circle',
      source: 'custom-pins-source',
      paint: {
        'circle-radius': 8,
        'circle-color': '#ffb703',
        'circle-stroke-width': 2.5,
        'circle-stroke-color': '#ffffff',
      },
    });

    // Custom Start Point
    this.map.addLayer({
      id: 'start-point-layer',
      type: 'circle',
      source: 'start-point-source',
      paint: {
        'circle-radius': 9,
        'circle-color': '#00e676',
        'circle-stroke-width': 3,
        'circle-stroke-color': '#0b1912',
      },
    });

    // Hover cursors
    for (const layerId of ['markers-layer', 'route-stops-layer', 'custom-pins-layer']) {
      this.map.on('mouseenter', layerId, () => {
        this.map.getCanvas().style.cursor = 'pointer';
      });
      this.map.on('mouseleave', layerId, () => {
        this.map.getCanvas().style.cursor = '';
      });
    }

    // Click handlers
    this.map.on('click', 'route-stops-layer', (e) => {
      const feat = e.features?.[0];
      if (!feat) return;
      const stopIdx = Number(feat.properties?.stopIndex);
      const markerId = String(feat.properties?.markerId || '');
      if (Number.isFinite(stopIdx)) {
        this.callbacks.onSelectRouteStop(stopIdx);
      }
      const marker = this.lastData?.markersById.get(markerId);
      if (marker) {
        this.openMarkerPopup(marker);
      }
    });

    this.map.on('click', 'markers-layer', (e) => {
      const feat = e.features?.[0];
      if (!feat) return;
      const markerId = String(feat.properties?.markerId || '');
      const marker = this.lastData?.markersById.get(markerId);
      if (marker) {
        this.openMarkerPopup(marker);
      }
    });

    this.map.on('click', 'custom-pins-layer', (e) => {
      const feat = e.features?.[0];
      if (!feat) return;
      const pinId = String(feat.properties?.pinId || '');
      const pin = this.lastState?.customPins.find((p) => p.id === pinId);
      if (pin) {
        this.openCustomPinPopup(pin);
      }
    });
  }

  public setStyle(styleId: MapStyleId): void {
    if (!this.isLoaded) return;
    this.map.setPaintProperty(
      'background',
      'background-color',
      TILESETS[styleId].backgroundColor
    );
    this.map.setLayoutProperty(
      'tiles-day',
      'visibility',
      styleId === 'day' ? 'visible' : 'none'
    );
    this.map.setLayoutProperty(
      'tiles-night',
      'visibility',
      styleId === 'night' ? 'visible' : 'none'
    );
  }

  public syncDistricts(districts: DistrictLabel[], show: boolean): void {
    for (const m of this.districtMarkers) {
      m.remove();
    }
    this.districtMarkers = [];
    if (!show) return;

    for (const d of districts) {
      if (d.importance !== 'major') continue;
      const el = document.createElement('div');
      el.className = 'district-label';
      el.textContent = d.title;
      const marker = new maplibregl.Marker({
        element: el,
        anchor: 'center',
      })
        .setLngLat([d.lng, d.lat])
        .addTo(this.map);
      this.districtMarkers.push(marker);
    }
  }

  public syncMarkers(
    data: LoadedMapData,
    state: AppState,
    route: ActiveRoute | null
  ): void {
    this.lastData = data;
    this.lastState = state;
    this.lastRoute = route;
    if (!this.isLoaded) return;

    const routeStopIds = new Set(route ? route.stops.map((s) => s.markerId) : []);
    const features: GeoJSON.Feature<GeoJSON.Point>[] = [];

    for (const marker of data.markers) {
      const isVisibleCategory = Boolean(state.visibleCategories[marker.categoryKey]);
      const isInRoute = routeStopIds.has(marker.id);
      if (!isVisibleCategory && !isInRoute) continue;

      const done = isMarkerCompleted(state, marker, data);
      if (state.settings.hideCompleted && done && !isInRoute) continue;

      if (!this.loadedIcons.has(marker.icon)) {
        this.loadIconAsync(marker.icon);
      }
      const iconImage = this.map.hasImage(marker.icon)
        ? marker.icon
        : 'fallback_blip';

      features.push({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [marker.lng, marker.lat],
        },
        properties: {
          markerId: marker.id,
          iconImage,
          opacity: done ? 0.35 : 1,
        },
      });
    }

    const src = this.map.getSource('markers-source') as
      | maplibregl.GeoJSONSource
      | undefined;
    src?.setData({ type: 'FeatureCollection', features });
  }

  public syncRoute(route: ActiveRoute | null): void {
    this.lastRoute = route;
    if (!this.isLoaded) return;

    const lineFeatures: GeoJSON.Feature<GeoJSON.LineString>[] = [];
    const stopFeatures: GeoJSON.Feature<GeoJSON.Point>[] = [];

    if (route && route.stops.length > 0) {
      // Completed legs
      if (route.currentIndex > 0) {
        const doneCoords: [number, number][] = [];
        for (let i = 0; i <= Math.min(route.currentIndex, route.stops.length - 1); i++) {
          const m = route.stops[i].marker;
          doneCoords.push([m.lng, m.lat]);
        }
        if (doneCoords.length >= 2) {
          lineFeatures.push({
            type: 'Feature',
            geometry: { type: 'LineString', coordinates: doneCoords },
            properties: { kind: 'done' },
          });
        }
      }

      // Remaining legs
      const remCoords: [number, number][] = [];
      for (let i = Math.max(0, route.currentIndex); i < route.stops.length; i++) {
        const m = route.stops[i].marker;
        remCoords.push([m.lng, m.lat]);
      }
      if (remCoords.length >= 2) {
        lineFeatures.push({
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: remCoords },
          properties: { kind: 'remaining' },
        });
      }

      // Highlight immediate next leg from previous stop (or custom start) to current stop
      if (route.currentIndex < route.stops.length) {
        const curr = route.stops[route.currentIndex].marker;
        if (route.currentIndex > 0) {
          const prev = route.stops[route.currentIndex - 1].marker;
          lineFeatures.push({
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates: [
                [prev.lng, prev.lat],
                [curr.lng, curr.lat],
              ],
            },
            properties: { kind: 'next' },
          });
        } else if (route.currentIndex + 1 < route.stops.length) {
          const next = route.stops[route.currentIndex + 1].marker;
          lineFeatures.push({
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates: [
                [curr.lng, curr.lat],
                [next.lng, next.lat],
              ],
            },
            properties: { kind: 'next' },
          });
        }
      }

      // Numbered stops
      for (let i = 0; i < route.stops.length; i++) {
        const stop = route.stops[i];
        const done =
          i < route.currentIndex ||
          (this.lastState
            ? isMarkerCompleted(this.lastState, stop.marker, this.lastData)
            : false);
        const variant =
          i === route.currentIndex ? 'current' : done ? 'done' : 'pending';
        const numImage = this.ensureStopNumberImage(i + 1, variant);

        stopFeatures.push({
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: [stop.marker.lng, stop.marker.lat],
          },
          properties: {
            markerId: stop.markerId,
            stopIndex: i,
            numImage,
            opacity: variant === 'done' ? 0.5 : 1,
            sortKey: variant === 'current' ? 1000 : variant === 'pending' ? 500 - i : 1,
          },
        });
      }
    }

    (
      this.map.getSource('route-lines-source') as maplibregl.GeoJSONSource | undefined
    )?.setData({ type: 'FeatureCollection', features: lineFeatures });
    (
      this.map.getSource('route-stops-source') as maplibregl.GeoJSONSource | undefined
    )?.setData({ type: 'FeatureCollection', features: stopFeatures });
  }

  public syncCustomPins(pins: CustomPin[]): void {
    if (!this.isLoaded) return;
    const features: GeoJSON.Feature<GeoJSON.Point>[] = pins.map((p) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
      properties: { pinId: p.id },
    }));
    (
      this.map.getSource('custom-pins-source') as maplibregl.GeoJSONSource | undefined
    )?.setData({ type: 'FeatureCollection', features });
  }

  public syncStartPoint(
    start: { lng: number; lat: number } | null
  ): void {
    if (!this.isLoaded) return;
    const features: GeoJSON.Feature<GeoJSON.Point>[] = start
      ? [
          {
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [start.lng, start.lat] },
            properties: {},
          },
        ]
      : [];
    (
      this.map.getSource('start-point-source') as maplibregl.GeoJSONSource | undefined
    )?.setData({ type: 'FeatureCollection', features });
  }

  public flyToMarker(marker: GameMarker, minZoom = 13.5): void {
    this.map.easeTo({
      center: [marker.lng, marker.lat],
      zoom: Math.max(this.map.getZoom(), minZoom),
      duration: 450,
    });
  }

  public fitRouteBounds(route: ActiveRoute): void {
    if (!route.stops.length) return;
    if (route.stops.length === 1) {
      this.flyToMarker(route.stops[0].marker, 13);
      return;
    }
    const bounds = new maplibregl.LngLatBounds();
    for (const s of route.stops) {
      bounds.extend([s.marker.lng, s.marker.lat]);
    }
    this.map.fitBounds(bounds, {
      padding: { top: 80, bottom: 180, left: 60, right: 60 },
      maxZoom: 14,
      duration: 600,
    });
  }

  public resize(): void {
    this.map.resize();
  }

  public openMarkerPopup(marker: GameMarker): void {
    if (!this.lastData || !this.lastState) return;
    this.activePopup?.remove();

    const cat = this.lastData.categoriesByKey.get(marker.categoryKey);
    const done = isMarkerCompleted(this.lastState, marker, this.lastData);
    const isBigBank = marker.categoryKey === 'big_banks';
    const isMeditation = marker.categoryKey === 'native_meditations';
    const vaultDone = Boolean(this.lastState.completedVaults[marker.id]);
    const partnerDone = Boolean(this.lastState.completedMeditationsPartner[marker.id]);

    const linkedReqs = CHECKLIST_REQUIREMENTS.filter(
      (r) =>
        r.categoryKeys.includes(marker.categoryKey) ||
        r.focusCategoryKeys?.includes(marker.categoryKey)
    );
    const prog = computeProgress(this.lastState, this.lastData);

    const container = document.createElement('div');
    container.className = 'marker-popup';

    const reqBadgesHtml = linkedReqs
      .map((r) => {
        const rp = prog.requirements.get(r.id);
        const cur = rp ? rp.current : 0;
        const tgt = rp ? rp.target : r.target;
        return `<span class="popup-req-pill">${escapeHtml(r.title)}: <strong>${cur}/${tgt}</strong></span>`;
      })
      .join('');

    container.innerHTML = `
      <div class="popup-head">
        <span class="popup-cat">${escapeHtml(cat?.name || marker.categoryKey)}</span>
        <span class="popup-region">${escapeHtml(marker.regionName)}</span>
      </div>
      <h3 class="popup-title">${escapeHtml(marker.name)}</h3>
      ${marker.hint ? `<p class="popup-hint"><strong>Tip:</strong> ${escapeHtml(marker.hint)}</p>` : ''}
      ${marker.description ? `<p class="popup-desc">${escapeHtml(marker.description)}</p>` : ''}
      ${reqBadgesHtml ? `<div class="popup-reqs">${reqBadgesHtml}</div>` : ''}
      ${
        marker.screenshotUrl
          ? `<button type="button" class="popup-thumb-btn" title="Click to enlarge">
               <img src="${escapeHtml(marker.screenshotUrl)}" alt="${escapeHtml(marker.name)}" loading="lazy" />
               <span>View location image</span>
             </button>`
          : ''
      }
      <div class="popup-coords">Coords: ${Math.round(marker.x)}, ${Math.round(marker.y)}</div>
      <div class="popup-actions">
        <button type="button" class="popup-btn-complete ${done ? 'is-done' : ''}">
          ${done ? '✓ Completed (Undo)' : '✓ Mark Completed'}
        </button>
        ${
          isBigBank
            ? `<button type="button" class="popup-btn-vault ${vaultDone ? 'is-done' : ''}">
                 ${vaultDone ? '🏦 Vault Hit ✓' : '🏦 Mark Vault Hit'}
               </button>`
            : ''
        }
        ${
          isMeditation
            ? `<button type="button" class="popup-btn-partner ${partnerDone ? 'is-done' : ''}">
                 ${partnerDone ? '👥 Both Characters (2x) ✓' : '👥 Meditated w/ Partner (2x)'}
               </button>`
            : ''
        }
        <button type="button" class="popup-btn-start-here">🧭 Start Route From Here</button>
      </div>
    `;

    container
      .querySelector('.popup-btn-complete')
      ?.addEventListener('click', () => {
        this.callbacks.onToggleMarkerComplete(marker);
        this.openMarkerPopup(marker);
      });

    container
      .querySelector('.popup-btn-vault')
      ?.addEventListener('click', () => {
        this.callbacks.onToggleVaultComplete(marker);
        this.openMarkerPopup(marker);
      });

    container
      .querySelector('.popup-btn-partner')
      ?.addEventListener('click', () => {
        this.callbacks.onToggleMeditationPartner(marker);
        this.openMarkerPopup(marker);
      });

    container
      .querySelector('.popup-btn-start-here')
      ?.addEventListener('click', () => {
        this.callbacks.onStartRouteFromMarker(marker);
      });

    if (marker.screenshotUrl) {
      container
        .querySelector('.popup-thumb-btn')
        ?.addEventListener('click', () => {
          this.callbacks.onOpenScreenshot(marker.screenshotUrl!, marker.name);
        });
    }

    this.activePopup = new maplibregl.Popup({
      maxWidth: '300px',
      closeOnClick: true,
    })
      .setLngLat([marker.lng, marker.lat])
      .setDOMContent(container)
      .addTo(this.map);
  }

  private openCustomPinPopup(pin: CustomPin): void {
    this.activePopup?.remove();
    const container = document.createElement('div');
    container.className = 'marker-popup';
    container.innerHTML = `
      <div class="popup-head">
        <span class="popup-cat">Personal Pin</span>
      </div>
      <h3 class="popup-title">${escapeHtml(pin.title)}</h3>
      ${pin.note ? `<p class="popup-desc">${escapeHtml(pin.note)}</p>` : ''}
      <div class="popup-coords">Coords: ${Math.round(pin.x)}, ${Math.round(pin.y)}</div>
      <div class="popup-actions">
        <button type="button" class="popup-btn-delete">🗑 Delete Pin</button>
      </div>
    `;
    container
      .querySelector('.popup-btn-delete')
      ?.addEventListener('click', () => {
        this.activePopup?.remove();
        this.callbacks.onDeleteCustomPin(pin.id);
      });

    this.activePopup = new maplibregl.Popup({ maxWidth: '260px' })
      .setLngLat([pin.lng, pin.lat])
      .setDOMContent(container)
      .addTo(this.map);
  }
}
