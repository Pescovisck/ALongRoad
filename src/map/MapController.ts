import maplibregl from 'maplibre-gl';
import { Protocol } from 'pmtiles';
import {
  MAP_BOUNDS,
  MAP_CENTER,
  MAX_ZOOM,
  MIN_ZOOM,
  TILE_MAX_ZOOM,
  TILESETS,
  lngLatToGame,
} from '../config/mapConfig';
import {
  getMarkerIconUrl,
  resolveCategoryColor,
} from '../config/markerColors';
import {
  getCachedTintedIconUrl,
  getTintedIconDataUrl,
  renderTintedIconCanvas,
} from '../lib/iconTint';
import { CHECKLIST_REQUIREMENTS } from '../data/checklistData';
import { getGangOpIntel } from '../data/gangOpValuablesData';
import { findOrderedSecretByCategory } from '../data/secretsRoutesData';
import {
  computeProgress,
  getMarkerMissionSubItems,
  isMarkerCompleted,
} from '../state/store';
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
  onToggleSubItemComplete: (marker: GameMarker, subItemKey: string) => void;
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
  onMapPickStart: (info: {
    x: number;
    y: number;
    lng: number;
    lat: number;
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

function formatParTime(ms?: number): string {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return '';
  const totalSec = Math.round(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export class MapController {
  private map: maplibregl.Map;
  private isLoaded = false;
  private leftPadding = 0;
  private pickStartMode = false;
  private rawIcons = new Map<string, HTMLImageElement | 'error'>();
  private pendingRawIcons = new Set<string>();
  private generatedStopImages = new Set<string>();
  private pendingResyncRaf: number | null = null;
  private districtMarkers: maplibregl.Marker[] = [];
  private activePopup: maplibregl.Popup | null = null;
  private lastData: LoadedMapData | null = null;
  private lastState: AppState | null = null;
  private lastRoute: ActiveRoute | null = null;
  private callbacks: MapCallbacks;

  constructor(
    containerId: string | HTMLElement,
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
      if (this.pickStartMode) {
        const [x, y] = lngLatToGame(e.lngLat.lng, e.lngLat.lat);
        this.callbacks.onMapPickStart({
          x,
          y,
          lng: e.lngLat.lng,
          lat: e.lngLat.lat,
        });
        return;
      }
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

  private ensureFallbackIcon(colorHex = '#e84393'): string {
    const safeColor = /^#[0-9a-f]{6}$/i.test(colorHex) ? colorHex.toLowerCase() : '#e84393';
    const id = `fallback_blip::${safeColor}`;
    if (this.map.hasImage(id)) return id;
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return id;
    ctx.beginPath();
    ctx.arc(16, 16, 11, 0, Math.PI * 2);
    ctx.fillStyle = safeColor;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#120c1a';
    ctx.stroke();
    this.map.addImage(id, ctx.getImageData(0, 0, size, size), {
      pixelRatio: 2,
    });
    return id;
  }

  private scheduleMarkerResync(): void {
    if (this.pendingResyncRaf !== null) return;
    this.pendingResyncRaf = window.requestAnimationFrame(() => {
      this.pendingResyncRaf = null;
      if (this.lastData && this.lastState) {
        this.syncMarkers(this.lastData, this.lastState, this.lastRoute);
      }
    });
  }

  private loadRawIconAsync(iconName: string): void {
    if (!iconName || this.rawIcons.has(iconName) || this.pendingRawIcons.has(iconName)) {
      return;
    }
    this.pendingRawIcons.add(iconName);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      this.pendingRawIcons.delete(iconName);
      this.rawIcons.set(iconName, img);
      this.scheduleMarkerResync();
    };
    img.onerror = () => {
      this.pendingRawIcons.delete(iconName);
      this.rawIcons.set(iconName, 'error');
      this.scheduleMarkerResync();
    };
    img.src = getMarkerIconUrl(iconName);
  }

  private ensureColoredIcon(iconName: string, colorHex: string): string {
    const safeColor = /^#[0-9a-f]{6}$/i.test(colorHex) ? colorHex.toLowerCase() : '#e879f9';
    const tintedId = `${iconName}::${safeColor}`;
    if (this.map.hasImage(tintedId)) return tintedId;

    const raw = this.rawIcons.get(iconName);
    if (!raw) {
      this.loadRawIconAsync(iconName);
      return this.ensureFallbackIcon(safeColor);
    }
    if (raw === 'error') {
      return this.ensureFallbackIcon(safeColor);
    }

    const outCanvas = renderTintedIconCanvas(raw, safeColor, { addShadow: true });
    const outCtx = outCanvas?.getContext('2d');
    if (!outCanvas || !outCtx) return this.ensureFallbackIcon(safeColor);

    try {
      this.map.addImage(
        tintedId,
        outCtx.getImageData(0, 0, outCanvas.width, outCanvas.height),
        { pixelRatio: 1 }
      );
      return tintedId;
    } catch {
      return this.ensureFallbackIcon(safeColor);
    }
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

    // Active route line casing (covers all multi-modal segment kinds)
    this.map.addLayer({
      id: 'route-line-casing',
      type: 'line',
      source: 'route-lines-source',
      filter: [
        'in',
        ['get', 'kind'],
        ['literal', ['road', 'offroad', 'water_boat', 'water_crossing', 'air']],
      ],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#120a1c',
        'line-width': 6,
        'line-opacity': 0.85,
      },
    });

    // Immediate next leg gold halo underneath colored multi-modal segment strokes
    this.map.addLayer({
      id: 'route-line-next-glow',
      type: 'line',
      source: 'route-lines-source',
      filter: ['==', ['get', 'kind'], 'next_glow'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#ffe66d',
        'line-width': 8,
        'line-opacity': 0.9,
      },
    });

    // Road / bridge segments (solid neon pink)
    this.map.addLayer({
      id: 'route-line-road',
      type: 'line',
      source: 'route-lines-source',
      filter: ['==', ['get', 'kind'], 'road'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#ff4fa3',
        'line-width': 3.4,
        'line-opacity': 0.95,
      },
    });

    // Off-road / on-foot segments (dashed warm amber)
    this.map.addLayer({
      id: 'route-line-offroad',
      type: 'line',
      source: 'route-lines-source',
      filter: ['==', ['get', 'kind'], 'offroad'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#f59e0b',
        'line-width': 3.2,
        'line-opacity': 0.95,
        'line-dasharray': [2, 1.6],
      },
    });

    // Boat primary water navigation (solid electric cyan)
    this.map.addLayer({
      id: 'route-line-water-boat',
      type: 'line',
      source: 'route-lines-source',
      filter: ['==', ['get', 'kind'], 'water_boat'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#00d4ff',
        'line-width': 3.4,
        'line-opacity': 0.95,
      },
    });

    // Car-mode water crossing / boat transfer (dashed electric cyan)
    this.map.addLayer({
      id: 'route-line-water-crossing',
      type: 'line',
      source: 'route-lines-source',
      filter: ['==', ['get', 'kind'], 'water_crossing'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#00d4ff',
        'line-width': 3.4,
        'line-opacity': 0.95,
        'line-dasharray': [2.4, 1.8],
      },
    });

    // Helicopter / aerial direct flight (dashed neon violet)
    this.map.addLayer({
      id: 'route-line-air',
      type: 'line',
      source: 'route-lines-source',
      filter: ['==', ['get', 'kind'], 'air'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#c084fc',
        'line-width': 3.0,
        'line-opacity': 0.95,
        'line-dasharray': [3.2, 2.2],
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
        this.map.getCanvas().style.cursor = this.pickStartMode ? 'crosshair' : 'pointer';
      });
      this.map.on('mouseleave', layerId, () => {
        this.map.getCanvas().style.cursor = this.pickStartMode ? 'crosshair' : '';
      });
    }

    // Click handlers
    this.map.on('click', 'route-stops-layer', (e) => {
      if (this.pickStartMode) return;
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
      if (this.pickStartMode) return;
      const feat = e.features?.[0];
      if (!feat) return;
      const markerId = String(feat.properties?.markerId || '');
      const marker = this.lastData?.markersById.get(markerId);
      if (marker) {
        this.openMarkerPopup(marker);
      }
    });

    this.map.on('click', 'custom-pins-layer', (e) => {
      if (this.pickStartMode) return;
      const feat = e.features?.[0];
      if (!feat) return;
      const pinId = String(feat.properties?.pinId || '');
      const pin = this.lastState?.customPins.find((p) => p.id === pinId);
      if (pin) {
        this.openCustomPinPopup(pin);
      }
    });
  }

  public setPickStartMode(active: boolean): void {
    this.pickStartMode = active;
    this.map.getCanvas().style.cursor = active ? 'crosshair' : '';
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

      const colorHex =
        marker.color ||
        resolveCategoryColor(marker.categoryKey, marker.groupKey);
      const iconImage = this.ensureColoredIcon(marker.icon, colorHex);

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
      const appendSeg = (
        acc: [number, number][],
        pts: [number, number][]
      ) => {
        for (const p of pts) {
          const last = acc[acc.length - 1];
          if (!last || last[0] !== p[0] || last[1] !== p[1]) {
            acc.push(p);
          }
        }
      };

      const legCoords = (
        prevMarker: GameMarker,
        toStop: ActiveRoute['stops'][number]
      ): [number, number][] => {
        if (toStop.legPath && toStop.legPath.length >= 2) {
          return toStop.legPath;
        }
        return [
          [prevMarker.lng, prevMarker.lat],
          [toStop.marker.lng, toStop.marker.lat],
        ];
      };

      const toLineKind = (mode: 'road' | 'offroad' | 'water' | 'air'): string => {
        if (mode === 'road') return 'road';
        if (mode === 'offroad') return 'offroad';
        if (mode === 'water') {
          return route.resolvedVehicle === 'boat' ? 'water_boat' : 'water_crossing';
        }
        return 'air';
      };

      const defaultFallbackMode = (): 'road' | 'water' | 'air' =>
        route.resolvedVehicle === 'heli'
          ? 'air'
          : route.resolvedVehicle === 'boat'
            ? 'water'
            : 'road';

      const emitLegSegments = (
        prevMarker: GameMarker,
        toStop: ActiveRoute['stops'][number]
      ) => {
        const segs =
          toStop.legSegments && toStop.legSegments.length > 0
            ? toStop.legSegments
            : [
                {
                  mode: defaultFallbackMode(),
                  coordinates: legCoords(prevMarker, toStop),
                },
              ];
        for (const seg of segs) {
          if (seg.coordinates.length < 2) continue;
          lineFeatures.push({
            type: 'Feature',
            geometry: { type: 'LineString', coordinates: seg.coordinates },
            properties: { kind: toLineKind(seg.mode) },
          });
        }
      };

      // Completed legs (strictly prior to current active leg)
      if (route.currentIndex > 1) {
        const doneCoords: [number, number][] = [];
        const maxDone = Math.min(route.currentIndex - 1, route.stops.length - 1);
        for (let i = 1; i <= maxDone; i++) {
          appendSeg(
            doneCoords,
            legCoords(route.stops[i - 1].marker, route.stops[i])
          );
        }
        if (doneCoords.length >= 2) {
          lineFeatures.push({
            type: 'Feature',
            geometry: { type: 'LineString', coordinates: doneCoords },
            properties: { kind: 'done' },
          });
        }
      }

      // Active & remaining multi-modal legs
      const startActiveIdx = Math.max(1, route.currentIndex);
      for (let i = startActiveIdx; i < route.stops.length; i++) {
        emitLegSegments(route.stops[i - 1].marker, route.stops[i]);
      }

      // Highlight immediate next leg with gold halo underneath colored segments
      if (route.currentIndex < route.stops.length) {
        const currStop = route.stops[route.currentIndex];
        const curr = currStop.marker;
        if (route.currentIndex > 0) {
          const prev = route.stops[route.currentIndex - 1].marker;
          lineFeatures.push({
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates: legCoords(prev, currStop),
            },
            properties: { kind: 'next_glow' },
          });
        } else if (route.currentIndex + 1 < route.stops.length) {
          const nextStop = route.stops[route.currentIndex + 1];
          lineFeatures.push({
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates: legCoords(curr, nextStop),
            },
            properties: { kind: 'next_glow' },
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

  public setLeftPadding(px: number): void {
    this.leftPadding = Math.max(0, px);
  }

  public flyToMarker(marker: GameMarker, minZoom = 13.5): void {
    this.map.easeTo({
      center: [marker.lng, marker.lat],
      zoom: Math.max(this.map.getZoom(), minZoom),
      offset: [this.leftPadding / 2, 0],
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
      padding: { top: 80, bottom: 180, left: 60 + this.leftPadding, right: 60 },
      maxZoom: 14,
      duration: 600,
    });
  }

  public resize(): void {
    this.map.resize();
  }

  public closePopup(): void {
    this.activePopup?.remove();
    this.activePopup = null;
  }

  public destroy(): void {
    if (this.pendingResyncRaf !== null) {
      window.cancelAnimationFrame(this.pendingResyncRaf);
      this.pendingResyncRaf = null;
    }
    this.closePopup();
    for (const m of this.districtMarkers) {
      m.remove();
    }
    this.districtMarkers = [];
    this.map.remove();
  }

  public openMarkerPopup(marker: GameMarker): void {
    if (!this.lastData || !this.lastState) return;
    this.closePopup();

    const cat = this.lastData.categoriesByKey.get(marker.categoryKey);
    const done = isMarkerCompleted(this.lastState, marker, this.lastData);
    const isBigBank = marker.categoryKey === 'big_banks';
    const isMeditation = marker.categoryKey === 'native_meditations';
    const isOrderedSecret = Boolean(findOrderedSecretByCategory(marker.categoryKey));
    const vaultDone = Boolean(this.lastState.completedVaults[marker.id]);
    const partnerDone = Boolean(this.lastState.completedMeditationsPartner[marker.id]);
    const subItems = getMarkerMissionSubItems(marker);
    const parentChecked = Boolean(this.lastState.completedMarkers[marker.id]);
    const subDoneCount =
      subItems.length > 0
        ? parentChecked
          ? subItems.length
          : subItems.filter((s) =>
              Boolean(this.lastState!.completedSubItems[s.key])
            ).length
        : 0;
    const subItemsHtml =
      subItems.length > 0
        ? `<div class="popup-subitems">
             <div class="popup-subitems-head">
               <span>Trials / Events</span>
               <span>${subDoneCount}/${subItems.length}</span>
             </div>
             ${subItems
               .map((item) => {
                 const itemDone =
                   parentChecked ||
                   Boolean(this.lastState!.completedSubItems[item.key]);
                 const parLabel = formatParTime(item.parTimeMs);
                 return `<button type="button" class="popup-subitem-btn ${itemDone ? 'is-done' : ''}" data-subkey="${escapeHtml(item.key)}">
                   <span class="popup-subitem-label">${itemDone ? '✓' : '○'} ${escapeHtml(item.label)}</span>
                   ${parLabel ? `<span class="popup-subitem-par">Par ${escapeHtml(parLabel)}</span>` : ''}
                 </button>`;
               })
               .join('')}
           </div>`
        : '';

    const linkedReqs = CHECKLIST_REQUIREMENTS.filter(
      (r) =>
        r.categoryKeys.includes(marker.categoryKey) ||
        r.focusCategoryKeys?.includes(marker.categoryKey)
    );
    const prog = computeProgress(this.lastState, this.lastData);

    const gangIntel = getGangOpIntel(marker);
    const kindIcon = (kind: string) =>
      kind === 'safe'
        ? '🔐'
        : kind === 'weapon'
          ? '🔫'
          : kind === 'watch'
            ? '⌚'
            : kind === 'vehicle'
              ? '🚗'
              : '💰';
    const hasHiddenCode = Boolean(
      gangIntel?.safeCodeIsNumeric || gangIntel?.doorCode
    );
    const gangIntelHtml = gangIntel
      ? `<div class="popup-intel">
           <div class="popup-intel-head">
             <span class="popup-intel-title">🔒 Key Valuables${hasHiddenCode ? ' &amp; Code' : ''} <span class="popup-intel-count">${gangIntel.valuables.length}</span></span>
             <button type="button" class="popup-intel-toggle" aria-expanded="false">Reveal</button>
           </div>
           <div class="popup-intel-body">
             ${
               gangIntel.safeCode
                 ? `<div class="popup-intel-code-box">
                      <div class="popup-intel-code-row">
                        <span class="popup-intel-code-label">Safe Code</span>
                        ${
                          gangIntel.safeCodeIsNumeric
                            ? `<button type="button" class="popup-code-reveal" data-code="${escapeHtml(gangIntel.safeCode)}" aria-expanded="false">•••• Reveal</button>`
                            : `<span class="popup-intel-code-pill">${escapeHtml(gangIntel.safeCode)}</span>`
                        }
                      </div>
                      ${gangIntel.safeCodeHint ? `<div class="popup-intel-code-hint">${escapeHtml(gangIntel.safeCodeHint)}</div>` : ''}
                    </div>`
                 : ''
             }
             ${
               gangIntel.doorCode
                 ? `<div class="popup-intel-code-box">
                      <div class="popup-intel-code-row">
                        <span class="popup-intel-code-label">Door Code</span>
                        <button type="button" class="popup-code-reveal" data-code="${escapeHtml(gangIntel.doorCode)}" aria-expanded="false">•••• Reveal</button>
                      </div>
                      ${gangIntel.doorCodeHint ? `<div class="popup-intel-code-hint">${escapeHtml(gangIntel.doorCodeHint)}</div>` : ''}
                    </div>`
                 : ''
             }
             <ul class="popup-intel-list">
               ${gangIntel.valuables
                 .map(
                   (v) => `<li class="popup-intel-item">
                     <span class="popup-intel-icon" aria-hidden="true">${kindIcon(v.kind)}</span>
                     <div class="popup-intel-item-text">
                       <strong>${escapeHtml(v.name)}</strong>
                       <span>${escapeHtml(v.location)}</span>
                     </div>
                   </li>`
                 )
                 .join('')}
             </ul>
           </div>
         </div>`
      : '';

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

    const catColor =
      cat?.color ||
      marker.color ||
      resolveCategoryColor(marker.categoryKey, marker.groupKey);
    const initialIconUrl =
      getCachedTintedIconUrl(marker.icon, catColor) ??
      getMarkerIconUrl(marker.icon);

    container.innerHTML = `
      <div class="popup-head">
        <span class="popup-cat">
          <span class="cat-icon-badge cat-icon-badge--sm">
            <img class="popup-cat-img" src="${escapeHtml(initialIconUrl)}" alt="" />
          </span>
          <span>${escapeHtml(cat?.name || marker.categoryKey)}</span>
        </span>
        <span class="popup-region">${escapeHtml(marker.regionName)}</span>
      </div>
      <h3 class="popup-title">${escapeHtml(marker.name)}</h3>
      ${marker.hint ? `<p class="popup-hint"><strong>Tip:</strong> ${escapeHtml(marker.hint.replace(/\[\[([^\]]+)\]\]/g, '$1'))}</p>` : ''}
      ${marker.description ? `<p class="popup-desc">${escapeHtml(marker.description.replace(/\[\[([^\]]+)\]\]/g, '$1'))}</p>` : ''}
      ${marker.realWorldRef ? `<p class="popup-realworld"><strong>Real-world:</strong> ${escapeHtml(marker.realWorldRef)}</p>` : ''}
      ${reqBadgesHtml ? `<div class="popup-reqs">${reqBadgesHtml}</div>` : ''}
      ${gangIntelHtml}
      ${subItemsHtml}
      ${
        marker.screenshotUrl
          ? `<button type="button" class="popup-thumb-btn" title="Click to enlarge">
               <img src="${escapeHtml(marker.screenshotUrl)}" alt="${escapeHtml(marker.name)}" loading="lazy" />
               <span>View location image</span>
             </button>`
          : ''
      }
      <div class="popup-coords">Coords: ${Math.round(marker.x)}, ${Math.round(marker.y)}</div>
      ${
        marker.source === 'gtadb'
          ? `<div class="popup-source">Source: <a href="https://map.gtadb.org" target="_blank" rel="noopener noreferrer">gtadb.org</a> (CC BY 4.0)</div>`
          : ''
      }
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
        <button type="button" class="popup-btn-start-here">${
          isOrderedSecret
            ? '🧭 Start Ordered Guide Here'
            : '🧭 Start Route From Here'
        }</button>
      </div>
    `;

    if (!getCachedTintedIconUrl(marker.icon, catColor)) {
      void getTintedIconDataUrl(marker.icon, catColor).then((tintedUrl) => {
        const img = container.querySelector<HTMLImageElement>('.popup-cat-img');
        if (img && img.isConnected) img.src = tintedUrl;
      });
    }

    const refreshPopupAfterState = () => {
      window.setTimeout(() => {
        if (container.isConnected) {
          this.openMarkerPopup(marker);
        }
      }, 30);
    };

    const intelWrap = container.querySelector('.popup-intel');
    const intelToggle = container.querySelector<HTMLButtonElement>('.popup-intel-toggle');
    if (intelWrap && intelToggle) {
      intelToggle.addEventListener('click', () => {
        const nextOpen = intelWrap.classList.toggle('is-revealed');
        intelToggle.textContent = nextOpen ? 'Hide' : 'Reveal';
        intelToggle.setAttribute('aria-expanded', String(nextOpen));
      });
      container.querySelectorAll<HTMLButtonElement>('.popup-code-reveal').forEach((btn) => {
        btn.addEventListener('click', () => {
          const isOpen = btn.classList.toggle('is-revealed');
          const code = btn.getAttribute('data-code') || '';
          btn.textContent = isOpen ? code : '•••• Reveal';
          btn.setAttribute('aria-expanded', String(isOpen));
        });
      });
    }

    container.querySelectorAll<HTMLButtonElement>('.popup-subitem-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const subKey = btn.getAttribute('data-subkey');
        if (!subKey) return;
        this.callbacks.onToggleSubItemComplete(marker, subKey);
        refreshPopupAfterState();
      });
    });

    container
      .querySelector('.popup-btn-complete')
      ?.addEventListener('click', () => {
        this.callbacks.onToggleMarkerComplete(marker);
        refreshPopupAfterState();
      });

    container
      .querySelector('.popup-btn-vault')
      ?.addEventListener('click', () => {
        this.callbacks.onToggleVaultComplete(marker);
        refreshPopupAfterState();
      });

    container
      .querySelector('.popup-btn-partner')
      ?.addEventListener('click', () => {
        this.callbacks.onToggleMeditationPartner(marker);
        refreshPopupAfterState();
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
      offset: 14,
      closeOnClick: true,
    })
      .setLngLat([marker.lng, marker.lat])
      .setDOMContent(container)
      .addTo(this.map);
  }

  private openCustomPinPopup(pin: CustomPin): void {
    this.closePopup();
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
        this.closePopup();
        this.callbacks.onDeleteCustomPin(pin.id);
      });

    this.activePopup = new maplibregl.Popup({ maxWidth: '260px', offset: 14 })
      .setLngLat([pin.lng, pin.lat])
      .setDOMContent(container)
      .addTo(this.map);
  }
}
