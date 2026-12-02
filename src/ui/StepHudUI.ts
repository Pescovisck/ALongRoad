import { compassBearing, formatDistance, gameDistance } from '../config/mapConfig';
import {
  getMarkerIconUrl,
  resolveCategoryColor,
} from '../config/markerColors';
import { CHECKLIST_REQUIREMENTS_MAP } from '../data/checklistData';
import { computeProgress, isMarkerCompleted } from '../state/store';
import type { ActiveRoute, AppState, LoadedMapData } from '../types';

export interface StepHudCallbacks {
  onPrev: () => void;
  onCompleteAndNext: () => void;
  onSkipNext: () => void;
  onCenterCurrent: () => void;
  onFitAll: () => void;
  onExitRoute: () => void;
  onJumpToStop: (index: number) => void;
  onOpenScreenshot: (url: string, caption: string) => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function cleanMarkup(text: string): string {
  return text.replace(/\[\[([^\]]+)\]\]/g, '$1');
}

function stripLeadingNumber(name: string): string {
  return name.replace(/^\d+\.\s+/, '');
}

export class StepHudUI {
  private el: HTMLElement;
  private collapsed = false;
  private showUpcomingList = false;
  private callbacks: StepHudCallbacks;

  constructor(containerId: string, callbacks: StepHudCallbacks) {
    const el = document.getElementById(containerId);
    if (!el) throw new Error(`Missing #${containerId}`);
    this.el = el;
    this.callbacks = callbacks;
  }

  public render(
    route: ActiveRoute | null,
    state: AppState,
    data: LoadedMapData | null
  ): void {
    if (!route || route.stops.length === 0) {
      this.el.hidden = true;
      this.el.innerHTML = '';
      return;
    }

    this.el.hidden = false;
    const stop = route.stops[route.currentIndex];
    const m = stop.marker;
    const cat = data?.categoriesByKey.get(m.categoryKey);
    const done = isMarkerCompleted(state, m, data);

    // Remaining distance from currentIndex to end
    let remainingDist = 0;
    for (let i = route.currentIndex + 1; i < route.stops.length; i++) {
      remainingDist += gameDistance(
        route.stops[i - 1].marker.x,
        route.stops[i - 1].marker.y,
        route.stops[i].marker.x,
        route.stops[i].marker.y
      );
    }

    let legInfo = 'Starting Stop';
    if (route.currentIndex > 0) {
      const prev = route.stops[route.currentIndex - 1].marker;
      const d = gameDistance(prev.x, prev.y, m.x, m.y);
      const dir = compassBearing(prev.x, prev.y, m.x, m.y);
      legInfo = `${formatDistance(d)} ${dir} from Stop #${route.currentIndex}`;
    } else if (route.startPoint) {
      const d = gameDistance(route.startPoint.x, route.startPoint.y, m.x, m.y);
      const dir = compassBearing(route.startPoint.x, route.startPoint.y, m.x, m.y);
      legInfo = `${formatDistance(d)} ${dir} from Start`;
    }

    let reqBadgeHtml = '';
    if (stop.linkedReqId && data) {
      const def = CHECKLIST_REQUIREMENTS_MAP.get(stop.linkedReqId);
      const rp = computeProgress(state, data).requirements.get(stop.linkedReqId);
      if (def && rp) {
        reqBadgeHtml = `<span class="hud-req-pill">${escapeHtml(def.title)}: <strong>${rp.current}/${rp.target}</strong></span>`;
      }
    }

    const upcomingStops = route.stops.slice(
      route.currentIndex,
      Math.min(route.stops.length, route.currentIndex + 12)
    );

    const kickerText = route.ordered
      ? `ORDERED STEP • STOP ${route.currentIndex + 1} / ${route.stops.length}`
      : `FASTEST ROUTE • STOP ${route.currentIndex + 1} / ${route.stops.length}`;

    const cleanHint = m.hint ? cleanMarkup(m.hint) : '';
    const cleanDesc = m.description ? cleanMarkup(m.description) : '';

    this.el.innerHTML = `
      <div class="hud-header ${route.ordered ? 'is-ordered' : ''}">
        <div class="hud-route-info">
          <span class="hud-kicker ${route.ordered ? 'is-ordered' : ''}">${kickerText}</span>
          <strong class="hud-route-title">${escapeHtml(route.title)}</strong>
        </div>
        <div class="hud-header-btns">
          <span class="hud-dist-pill">${formatDistance(remainingDist)} left</span>
          <button type="button" id="hud-center-btn" class="hud-icon-btn" title="Center on current stop" aria-label="Center on current stop">🎯</button>
          <button type="button" id="hud-fit-btn" class="hud-icon-btn" title="Fit entire route" aria-label="Fit entire route">🗺</button>
          <button type="button" id="hud-list-btn" class="hud-icon-btn ${this.showUpcomingList ? 'is-active' : ''}" title="Upcoming stops" aria-label="Upcoming stops" aria-pressed="${this.showUpcomingList}">☰</button>
          <button type="button" id="hud-collapse-btn" class="hud-icon-btn" title="${this.collapsed ? 'Expand' : 'Minimize'}" aria-label="${this.collapsed ? 'Expand' : 'Minimize'}">
            ${this.collapsed ? '▲' : '▼'}
          </button>
          <button type="button" id="hud-exit-btn" class="hud-icon-btn" title="Exit Route" aria-label="Exit Route">✕</button>
        </div>
      </div>

      ${
        this.collapsed
          ? ''
          : `
        <div class="hud-body">
          <div class="hud-stop-row">
            <div class="hud-stop-main">
              <div class="hud-stop-meta">
                <span class="hud-cat-badge">
                  <span class="cat-icon-badge cat-icon-badge--sm" style="--cat-color:${escapeHtml(
                    cat?.color ||
                      m.color ||
                      resolveCategoryColor(m.categoryKey, m.groupKey)
                  )}">
                    <img src="${escapeHtml(getMarkerIconUrl(m.icon))}" alt="" />
                  </span>
                  <span>${escapeHtml(cat?.name || m.categoryKey)}</span>
                </span>
                <span class="hud-region-badge">${escapeHtml(m.regionName)}</span>
              </div>
              <h4 class="hud-stop-name">${route.currentIndex + 1}. ${escapeHtml(stripLeadingNumber(m.name))}</h4>
              <div class="hud-leg-info">🧭 ${escapeHtml(legInfo)}</div>
              ${cleanDesc ? `<p class="hud-desc">${escapeHtml(cleanDesc)}</p>` : ''}
              ${cleanHint && cleanHint !== cleanDesc ? `<p class="hud-hint">💡 ${escapeHtml(cleanHint)}</p>` : ''}
              ${reqBadgeHtml}
            </div>
            ${
              m.screenshotUrl
                ? `<button type="button" id="hud-thumb-btn" class="hud-thumb" title="Enlarge image">
                     <img src="${escapeHtml(m.screenshotUrl)}" alt="${escapeHtml(m.name)}" />
                   </button>`
                : ''
            }
          </div>

          <div class="hud-controls">
            <button type="button" id="hud-prev-btn" class="btn-sm btn-secondary" ${route.currentIndex === 0 ? 'disabled' : ''}>◀ Prev</button>
            <button type="button" id="hud-complete-btn" class="btn-sm btn-primary hud-complete-btn" title="${done ? 'Next Stop (Space)' : 'Complete & Next (Space)'}">
              ${done ? '✓ Next Stop' : '✓ Complete & Next'}
            </button>
            <button type="button" id="hud-skip-btn" class="btn-sm btn-secondary" ${route.currentIndex >= route.stops.length - 1 ? 'disabled' : ''}>Skip ▶</button>
          </div>

          ${
            this.showUpcomingList
              ? `<ol class="hud-upcoming-list">
                  ${upcomingStops
                    .map((s) => {
                      const sDone = isMarkerCompleted(state, s.marker, data);
                      return `<li>
                        <button type="button" class="${s.index === route.currentIndex ? 'is-current' : ''} ${sDone ? 'is-done' : ''}" data-hud-stop="${s.index}">
                          <span>${s.index + 1}. ${escapeHtml(stripLeadingNumber(s.marker.name))}</span>
                          <span class="muted-small">${escapeHtml(s.marker.regionName)}</span>
                        </button>
                      </li>`;
                    })
                    .join('')}
                </ol>`
              : ''
          }
        </div>
      `
      }
    `;

    this.el.querySelector('#hud-collapse-btn')?.addEventListener('click', () => {
      this.collapsed = !this.collapsed;
      this.render(route, state, data);
    });
    this.el.querySelector('#hud-exit-btn')?.addEventListener('click', () => {
      this.callbacks.onExitRoute();
    });
    this.el.querySelector('#hud-prev-btn')?.addEventListener('click', () => {
      this.callbacks.onPrev();
    });
    this.el.querySelector('#hud-complete-btn')?.addEventListener('click', () => {
      this.callbacks.onCompleteAndNext();
    });
    this.el.querySelector('#hud-skip-btn')?.addEventListener('click', () => {
      this.callbacks.onSkipNext();
    });
    this.el.querySelector('#hud-center-btn')?.addEventListener('click', () => {
      this.callbacks.onCenterCurrent();
    });
    this.el.querySelector('#hud-fit-btn')?.addEventListener('click', () => {
      this.callbacks.onFitAll();
    });
    this.el.querySelector('#hud-list-btn')?.addEventListener('click', () => {
      if (this.collapsed) {
        this.collapsed = false;
        this.showUpcomingList = true;
      } else {
        this.showUpcomingList = !this.showUpcomingList;
      }
      this.render(route, state, data);
    });
    if (m.screenshotUrl) {
      this.el.querySelector('#hud-thumb-btn')?.addEventListener('click', () => {
        this.callbacks.onOpenScreenshot(m.screenshotUrl!, m.name);
      });
    }
    this.el.querySelectorAll<HTMLButtonElement>('[data-hud-stop]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.hudStop);
        if (Number.isFinite(idx)) this.callbacks.onJumpToStop(idx);
      });
    });
  }
}
