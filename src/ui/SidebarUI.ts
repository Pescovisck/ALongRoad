import { SWEEP_ZONES } from '../config/mapConfig';
import {
  getMarkerIconUrl,
  resolveCategoryColor,
} from '../config/markerColors';
import {
  CHECKLIST_REQUIREMENTS,
  GUIDE_PHASES,
  STORY_CHAPTER_NAMES,
  STORY_MISSIONS,
  VIDEO_GAME_ITEMS,
} from '../data/checklistData';
import { SECRET_ROUTES } from '../data/secretsRoutesData';
import { computeProgress } from '../state/store';
import type {
  ActiveRoute,
  AppState,
  ChecklistRequirementDef,
  GameMarker,
  GuideStepDef,
  LoadedMapData,
  ProgressSnapshot,
  SecretRouteDef,
  SidebarTab,
  ZoneId,
} from '../types';

export interface SidebarCallbacks {
  onStartStepRoute: (step: GuideStepDef) => void;
  onFilterStepMap: (step: GuideStepDef) => void;
  onStartRequirementRoute: (reqId: string) => void;
  onFocusCategoriesOnMap: (catKeys: string[]) => void;
  onToggleMission: (missionId: string) => void;
  onToggleChapter: (chapter: number, markComplete: boolean) => void;
  onToggleVideoGame: (vgId: string) => void;
  onSetManualCount: (reqId: string, val: number) => void;
  onToggleCategory: (catKey: string) => void;
  onShowAll100Categories: () => void;
  onHideAllCategories: () => void;
  onRouteVisibleMarkers: () => void;
  onLoadVehicleSpawns: () => void;
  onSelectMarkerFromSearch: (marker: GameMarker) => void;
  onToggleSetting: (
    key: 'hideCompleted' | 'showDistricts' | 'autoAdvanceCamera'
  ) => void;
  onClearCustomStart: () => void;
  onDeletePin: (pinId: string) => void;
  onFlyToPin: (pinId: string) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onResetProgress: () => void;
  onStartRegionalSweep: (zoneId: ZoneId) => void;
  onStartSecretRoute: (def: SecretRouteDef) => void;
  onFilterSecretRoute: (def: SecretRouteDef) => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatReqValue(val: number, unit: 'count' | 'sets' | 'currency'): string {
  if (unit === 'currency') {
    return `$${val.toLocaleString()}`;
  }
  return String(val);
}

function renderIconBadge(
  iconName: string,
  colorHex: string | null | undefined,
  size: 'sm' | 'md' = 'md'
): string {
  const safeColor =
    colorHex && /^#[0-9a-f]{6}$/i.test(colorHex) ? colorHex : '#e879f9';
  const cls = size === 'sm' ? 'cat-icon-badge cat-icon-badge--sm' : 'cat-icon-badge';
  return `<span class="${cls}" style="--cat-color:${escapeHtml(safeColor)}"><img src="${escapeHtml(getMarkerIconUrl(iconName))}" alt="" loading="lazy" /></span>`;
}

export class SidebarUI {
  private container: HTMLElement;
  private overallPctEl: HTMLElement;
  private segStory: HTMLElement;
  private segTasks: HTMLElement;
  private segExplore: HTMLElement;
  private segDiscovery: HTMLElement;
  private breakdownEl: HTMLElement;
  private currentTab: SidebarTab = 'route';
  private expandedPhases = new Set<string>(['phase_1', 'phase_2', 'phase_5']);
  private expandedChapters = new Set<number>();
  private expandedGroups = new Set<string>([
    'illegal_operations',
    'robberies',
    'exploration',
  ]);
  private showCardSetBreakdown = false;
  private searchQuery = '';
  private callbacks: SidebarCallbacks;

  constructor(containerId: string, callbacks: SidebarCallbacks) {
    const el = document.getElementById(containerId);
    if (!el) throw new Error(`Missing #${containerId}`);
    this.container = el;
    this.overallPctEl = document.getElementById('overall-pct')!;
    this.segStory = document.getElementById('seg-story')!;
    this.segTasks = document.getElementById('seg-tasks')!;
    this.segExplore = document.getElementById('seg-explore')!;
    this.segDiscovery = document.getElementById('seg-discovery')!;
    this.breakdownEl = document.getElementById('progress-breakdown')!;
    this.callbacks = callbacks;

    document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab as SidebarTab;
        if (tab) this.setTab(tab);
      });
    });
  }

  public setTab(tab: SidebarTab): void {
    this.currentTab = tab;
    document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((btn) => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    if (this.lastState) {
      this.render(this.lastState, this.lastData, this.lastRoute);
    }
  }

  private lastState: AppState | null = null;
  private lastData: LoadedMapData | null = null;
  private lastRoute: ActiveRoute | null = null;

  public render(
    state: AppState,
    data: LoadedMapData | null,
    activeRoute: ActiveRoute | null
  ): void {
    this.lastState = state;
    this.lastData = data;
    this.lastRoute = activeRoute;

    const snap = computeProgress(state, data);
    this.renderHeaderProgress(snap);

    const prevScroll = this.container.scrollTop;

    if (this.currentTab === 'route') {
      this.renderRouteTab(state, data, snap, activeRoute);
    } else if (this.currentTab === 'checklist') {
      this.renderChecklistTab(state, data, snap);
    } else if (this.currentTab === 'secrets') {
      this.renderSecretsTab(state, data, activeRoute);
    } else {
      this.renderExploreTab(state, data);
    }

    this.container.scrollTop = prevScroll;
  }

  private renderHeaderProgress(snap: ProgressSnapshot): void {
    this.overallPctEl.textContent = `${snap.totalPercent.toFixed(1)}%`;
    this.segStory.style.width = `${snap.storyPercent}%`;
    this.segTasks.style.width = `${snap.tasksPercent}%`;
    this.segExplore.style.width = `${snap.explorationPercent}%`;
    this.segDiscovery.style.width = `${snap.discoveryPercent}%`;

    this.breakdownEl.innerHTML = `
      <span class="bd-item"><i class="dot dot-story"></i>Story ${snap.storyPercent.toFixed(1)}/50%</span>
      <span class="bd-item"><i class="dot dot-tasks"></i>Tasks ${snap.tasksPercent.toFixed(1)}/27%</span>
      <span class="bd-item"><i class="dot dot-explore"></i>Explore ${snap.explorationPercent.toFixed(1)}/20%</span>
      <span class="bd-item"><i class="dot dot-discovery"></i>Disc. ${snap.discoveryPercent.toFixed(1)}/3%</span>
    `;
  }

  private isStepDone(step: GuideStepDef, snap: ProgressSnapshot): boolean {
    if (step.id === 'p1_story') {
      return snap.storyCompletedCount >= snap.storyTotalCount;
    }
    if (step.requirementIds.length === 0) return false;
    return step.requirementIds.every((id) => snap.requirements.get(id)?.isComplete);
  }

  private findNextRecommendedStep(snap: ProgressSnapshot): {
    phaseTitle: string;
    step: GuideStepDef;
  } | null {
    for (const phase of GUIDE_PHASES) {
      for (const step of phase.steps) {
        if (!this.isStepDone(step, snap)) {
          return { phaseTitle: phase.title, step };
        }
      }
    }
    return null;
  }

  private renderRouteTab(
    state: AppState,
    data: LoadedMapData | null,
    snap: ProgressSnapshot,
    activeRoute: ActiveRoute | null
  ): void {
    const nextRec = this.findNextRecommendedStep(snap);

    const heroHtml = nextRec
      ? `
      <section class="next-step-hero">
        <div class="hero-kicker">NEXT RECOMMENDED STEP</div>
        <h2>${escapeHtml(nextRec.step.title)}</h2>
        <p class="hero-sub">${escapeHtml(nextRec.phaseTitle)} • ${escapeHtml(nextRec.step.estPercentGain)}</p>
        <p class="hero-tip">${escapeHtml(nextRec.step.tip)}</p>
        <div class="hero-actions">
          ${
            nextRec.step.routeKind !== 'none'
              ? `<button type="button" class="btn-primary" data-hero-route="${nextRec.step.id}" ${!data ? 'disabled' : ''}>
                   ▶ Start Fastest Route
                 </button>`
              : `<button type="button" class="btn-primary" data-jump-checklist="1">
                   ☑ Track in Checklist
                 </button>`
          }
          ${
            nextRec.step.requirementIds.length > 0 || nextRec.step.categoryKeys?.length
              ? `<button type="button" class="btn-secondary" data-hero-filter="${nextRec.step.id}" ${!data ? 'disabled' : ''}>
                   👁 Show on Map
                 </button>`
              : ''
          }
        </div>
      </section>
    `
      : `
      <section class="next-step-hero is-complete">
        <div class="hero-kicker">100.0% COMPLETE</div>
        <h2>🏆 "A Long Road" Unlocked!</h2>
        <p class="hero-tip">Every official GTA VI 100% completion requirement is marked complete.</p>
      </section>
    `;

    const customStartHtml = state.settings.customStart
      ? `
      <div class="custom-start-pill">
        <span>🟢 Custom Route Start: (${Math.round(state.settings.customStart.x)}, ${Math.round(state.settings.customStart.y)})</span>
        <button type="button" id="clear-custom-start-btn" class="link-btn">Reset</button>
      </div>
    `
      : '';

    const phasesHtml = GUIDE_PHASES.map((phase) => {
      const isOpen = this.expandedPhases.has(phase.id);
      const doneSteps = phase.steps.filter((s) => this.isStepDone(s, snap)).length;
      const allDone = doneSteps === phase.steps.length;

      const stepsHtml = phase.steps
        .map((step) => {
          const done = this.isStepDone(step, snap);
          const isActiveStep =
            activeRoute &&
            ((step.zoneId && activeRoute.id === `sweep_${step.zoneId}`) ||
              activeRoute.title.includes(step.title));

          const reqPills = step.requirementIds
            .map((rid) => {
              const rp = snap.requirements.get(rid);
              if (!rp) return '';
              return `<span class="step-req-chip ${rp.isComplete ? 'is-done' : ''}">
                ${escapeHtml(rp.def.title.replace(/ Completed| Found| Scanned| Destroyed| Won/g, ''))}:
                <strong>${formatReqValue(rp.current, rp.def.unit)}/${formatReqValue(rp.target, rp.def.unit)}</strong>
              </span>`;
            })
            .join('');

          return `
          <div class="guide-step ${done ? 'is-done' : ''} ${isActiveStep ? 'is-active' : ''}">
            <div class="guide-step-head">
              <div class="guide-step-status">${done ? '✓' : '○'}</div>
              <div class="guide-step-meta">
                <div class="guide-step-title">${escapeHtml(step.title)}</div>
                <div class="guide-step-sub">${escapeHtml(step.subtitle)}</div>
              </div>
              <span class="gain-badge">${escapeHtml(step.estPercentGain)}</span>
            </div>
            ${reqPills ? `<div class="step-req-chips">${reqPills}</div>` : ''}
            <p class="guide-step-tip">${escapeHtml(step.tip)}</p>
            <div class="guide-step-actions">
              ${
                step.routeKind !== 'none'
                  ? `<button type="button" class="btn-sm btn-primary" data-start-step="${step.id}" ${!data || done ? 'disabled' : ''}>
                       ${done ? '✓ Done' : '▶ Start Route'}
                     </button>`
                  : ''
              }
              ${
                step.requirementIds.length > 0 || step.categoryKeys?.length
                  ? `<button type="button" class="btn-sm btn-secondary" data-filter-step="${step.id}" ${!data ? 'disabled' : ''}>
                       👁 Filter Map
                     </button>`
                  : `<button type="button" class="btn-sm btn-secondary" data-jump-checklist="1">
                       ☑ Open Checklist
                     </button>`
              }
            </div>
          </div>
        `;
        })
        .join('');

      return `
      <details class="phase-card ${allDone ? 'is-done' : ''}" data-phase="${phase.id}" ${isOpen ? 'open' : ''}>
        <summary class="phase-summary">
          <div class="phase-summary-left">
            <span class="phase-pct-tag">${escapeHtml(phase.pctRange)}</span>
            <span class="phase-title">${escapeHtml(phase.title)}</span>
          </div>
          <span class="phase-progress-pill">${doneSteps}/${phase.steps.length}</span>
        </summary>
        <div class="phase-body">
          <p class="phase-summary-text">${escapeHtml(phase.summary)}</p>
          <div class="phase-steps">${stepsHtml}</div>
        </div>
      </details>
    `;
    }).join('');

    const quickSweepsHtml = `
      <section class="quick-sweeps-card">
        <h3>⚡ Quick Regional Ground Sweeps</h3>
        <p class="muted-small">Combines remaining Cards (15 fastest sets), Flamingos, Hoops, WAiNK, Magazines &amp; Styles into 1 route per region:</p>
        <div class="sweep-grid">
          ${SWEEP_ZONES.map(
            (z) => `<button type="button" class="btn-sm btn-secondary" data-quick-sweep="${z.id}" ${!data ? 'disabled' : ''}>
              🧭 ${escapeHtml(z.name)}
            </button>`
          ).join('')}
        </div>
      </section>
    `;

    this.container.innerHTML = `${customStartHtml}${heroHtml}<div class="phases-list">${phasesHtml}</div>${quickSweepsHtml}`;

    // Bind events
    this.container.querySelector('#clear-custom-start-btn')?.addEventListener('click', () => {
      this.callbacks.onClearCustomStart();
    });

    this.container.querySelectorAll<HTMLDetailsElement>('.phase-card').forEach((det) => {
      det.addEventListener('toggle', () => {
        const pid = det.dataset.phase!;
        if (det.open) this.expandedPhases.add(pid);
        else this.expandedPhases.delete(pid);
      });
    });

    const findStep = (id: string): GuideStepDef | undefined => {
      for (const p of GUIDE_PHASES) {
        const s = p.steps.find((st) => st.id === id);
        if (s) return s;
      }
      return undefined;
    };

    this.container.querySelectorAll<HTMLButtonElement>('[data-hero-route],[data-start-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.heroRoute || btn.dataset.startStep;
        const step = id ? findStep(id) : undefined;
        if (step) this.callbacks.onStartStepRoute(step);
      });
    });

    this.container.querySelectorAll<HTMLButtonElement>('[data-hero-filter],[data-filter-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.heroFilter || btn.dataset.filterStep;
        const step = id ? findStep(id) : undefined;
        if (step) this.callbacks.onFilterStepMap(step);
      });
    });

    this.container.querySelectorAll<HTMLButtonElement>('[data-jump-checklist]').forEach((btn) => {
      btn.addEventListener('click', () => this.setTab('checklist'));
    });

    this.container.querySelectorAll<HTMLButtonElement>('[data-quick-sweep]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const zid = btn.dataset.quickSweep as ZoneId;
        if (zid) this.callbacks.onStartRegionalSweep(zid);
      });
    });
  }

  private renderChecklistTab(
    state: AppState,
    data: LoadedMapData | null,
    snap: ProgressSnapshot
  ): void {
    // Story Chapters 1-5
    const chapters = [1, 2, 3, 4, 5].map((ch) => {
      const missions = STORY_MISSIONS.filter((m) => m.chapter === ch);
      const doneCount = missions.filter((m) => state.completedMissions[m.id]).length;
      const allDone = doneCount === missions.length;
      const isOpen = this.expandedChapters.has(ch);

      return `
        <details class="chapter-card ${allDone ? 'is-done' : ''}" data-chapter="${ch}" ${isOpen ? 'open' : ''}>
          <summary class="chapter-summary">
            <span>${escapeHtml(STORY_CHAPTER_NAMES[ch])}</span>
            <span class="phase-progress-pill">${doneCount}/${missions.length}</span>
          </summary>
          <div class="chapter-body">
            <div class="chapter-actions">
              <button type="button" class="btn-xs btn-secondary" data-complete-chapter="${ch}" data-val="${allDone ? '0' : '1'}">
                ${allDone ? 'Uncheck Chapter' : '✓ Complete All Ch.' + ch}
              </button>
            </div>
            <ul class="mission-list">
              ${missions
                .map((m) => {
                  const checked = Boolean(state.completedMissions[m.id]);
                  return `
                  <li class="mission-item ${checked ? 'is-done' : ''}">
                    <label>
                      <input type="checkbox" data-mission-id="${m.id}" ${checked ? 'checked' : ''} />
                      <span class="mission-num">${m.number}.</span>
                      <span class="mission-name">${escapeHtml(m.name)}</span>
                    </label>
                    ${m.unlockNote ? `<div class="mission-unlock">🔓 ${escapeHtml(m.unlockNote)}</div>` : ''}
                  </li>`;
                })
                .join('')}
            </ul>
          </div>
        </details>
      `;
    });

    const renderReqCard = (def: ChecklistRequirementDef): string => {
      const rp = snap.requirements.get(def.id);
      const cur = rp ? rp.current : 0;
      const pct = rp ? rp.percentOf100 : 0;
      const isDone = rp ? rp.isComplete : false;
      const ratio = Math.min(100, (cur / def.target) * 100);

      let extraHtml = '';

      if (def.syncMode === 'video_games') {
        extraHtml = `
          <div class="vg-list">
            ${VIDEO_GAME_ITEMS.map((v) => {
              const checked = Boolean(state.completedVideoGames[v.id]);
              return `<label class="vg-item">
                <input type="checkbox" data-vg-id="${v.id}" ${checked ? 'checked' : ''} />
                <span>${escapeHtml(v.name)}</span>
              </label>`;
            }).join('')}
          </div>
        `;
      } else if (def.syncMode === 'card_sets') {
        const skipNames = snap.cardSets
          .filter((s) => s.recommendedSkip)
          .map((s) => s.name);
        extraHtml = `
          <div class="card-sets-summary">
            <span class="muted-small">Recommended to skip (largest 3): ${escapeHtml(skipNames.join(', '))}</span>
            <button type="button" class="link-btn" id="toggle-card-sets-btn">
              ${this.showCardSetBreakdown ? 'Hide 18 Sets ▲' : 'Show 18 Sets ▼'}
            </button>
          </div>
          ${
            this.showCardSetBreakdown
              ? `<div class="card-sets-list">
                  ${snap.cardSets
                    .map(
                      (s) => `<div class="card-set-row ${s.isComplete ? 'is-done' : ''} ${s.recommendedSkip ? 'is-skip' : ''}">
                        <span>${escapeHtml(s.name)} ${s.recommendedSkip ? '<em>(Skip)</em>' : ''}</span>
                        <span>${s.completed}/${s.total}</span>
                      </div>`
                    )
                    .join('')}
                </div>`
              : ''
          }
        `;
      }

      if (def.manualLabel !== undefined) {
        const manualVal = state.manualCounts[def.id] || 0;
        const maxVal = def.manualMax ?? def.target;
        const step = def.unit === 'currency' ? 5000 : 1;
        const quickBtns = (def.quickIncrements || [])
          .map(
            (inc) =>
              `<button type="button" class="btn-xs btn-secondary" data-inc-req="${def.id}" data-inc-val="${inc}" data-max-val="${maxVal}">+${formatReqValue(inc, def.unit)}</button>`
          )
          .join('');
        extraHtml += `
          <div class="manual-control">
            <label class="manual-label">${escapeHtml(def.manualLabel)}:</label>
            <div class="manual-row">
              <input type="number" class="manual-input" min="0" max="${maxVal}" step="${step}" value="${manualVal}" data-manual-req="${def.id}" />
              ${quickBtns}
              <button type="button" class="btn-xs btn-secondary" data-set-max-req="${def.id}" data-max-val="${maxVal}">Max</button>
            </div>
          </div>
        `;
      }

      const mapCats = def.focusCategoryKeys?.length
        ? def.focusCategoryKeys
        : def.categoryKeys;

      return `
        <div class="req-card ${isDone ? 'is-done' : ''}">
          <div class="req-top">
            <span class="req-title">${isDone ? '✓ ' : ''}${escapeHtml(def.title)}</span>
            <span class="req-weight">${pct.toFixed(1)} / ${def.weight}%</span>
          </div>
          <div class="req-bar-row">
            <div class="req-bar"><div class="req-bar-fill" style="width:${ratio}%"></div></div>
            <span class="req-count">${formatReqValue(cur, def.unit)} / ${formatReqValue(def.target, def.unit)}</span>
          </div>
          <p class="req-tip">${escapeHtml(def.tip)}</p>
          ${extraHtml}
          <div class="req-actions">
            ${
              def.categoryKeys.length > 0
                ? `<button type="button" class="btn-xs btn-primary" data-route-req="${def.id}" ${!data || isDone ? 'disabled' : ''}>
                     ${isDone ? '✓ Complete' : '▶ Route Remaining'}
                   </button>`
                : ''
            }
            ${
              mapCats.length > 0
                ? `<button type="button" class="btn-xs btn-secondary" data-focus-cats="${escapeHtml(mapCats.join(','))}" ${!data ? 'disabled' : ''}>
                     👁 Show on Map
                   </button>`
                : ''
            }
          </div>
        </div>
      `;
    };

    const tasksReqs = CHECKLIST_REQUIREMENTS.filter((r) => r.section === 'tasks');
    const exploreReqs = CHECKLIST_REQUIREMENTS.filter((r) => r.section === 'exploration');
    const discoveryReqs = CHECKLIST_REQUIREMENTS.filter((r) => r.section === 'discovery');

    this.container.innerHTML = `
      <section class="checklist-section">
        <div class="section-head">
          <h3>Main Story (50%)</h3>
          <span>${snap.storyCompletedCount}/${snap.storyTotalCount} missions (${snap.storyPercent.toFixed(1)}%)</span>
        </div>
        ${chapters.join('')}
      </section>

      <section class="checklist-section">
        <div class="section-head">
          <h3>Tasks &amp; Robberies (27%)</h3>
          <span>${snap.tasksPercent.toFixed(1)} / 27%</span>
        </div>
        ${tasksReqs.map(renderReqCard).join('')}
      </section>

      <section class="checklist-section">
        <div class="section-head">
          <h3>Exploration &amp; Activities (20%)</h3>
          <span>${snap.explorationPercent.toFixed(1)} / 20%</span>
        </div>
        ${exploreReqs.map(renderReqCard).join('')}
      </section>

      <section class="checklist-section">
        <div class="section-head">
          <h3>Discovery (3%)</h3>
          <span>${snap.discoveryPercent.toFixed(1)} / 3%</span>
        </div>
        ${discoveryReqs.map(renderReqCard).join('')}
      </section>
    `;

    // Bind checklist interactions
    this.container.querySelectorAll<HTMLDetailsElement>('.chapter-card').forEach((det) => {
      det.addEventListener('toggle', () => {
        const ch = Number(det.dataset.chapter);
        if (det.open) this.expandedChapters.add(ch);
        else this.expandedChapters.delete(ch);
      });
    });

    this.container.querySelectorAll<HTMLButtonElement>('[data-complete-chapter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ch = Number(btn.dataset.completeChapter);
        const val = btn.dataset.val === '1';
        this.callbacks.onToggleChapter(ch, val);
      });
    });

    this.container.querySelectorAll<HTMLInputElement>('[data-mission-id]').forEach((inp) => {
      inp.addEventListener('change', () => {
        if (inp.dataset.missionId) this.callbacks.onToggleMission(inp.dataset.missionId);
      });
    });

    this.container.querySelectorAll<HTMLInputElement>('[data-vg-id]').forEach((inp) => {
      inp.addEventListener('change', () => {
        if (inp.dataset.vgId) this.callbacks.onToggleVideoGame(inp.dataset.vgId);
      });
    });

    this.container.querySelector('#toggle-card-sets-btn')?.addEventListener('click', () => {
      this.showCardSetBreakdown = !this.showCardSetBreakdown;
      if (this.lastState) this.render(this.lastState, this.lastData, this.lastRoute);
    });

    this.container.querySelectorAll<HTMLInputElement>('[data-manual-req]').forEach((inp) => {
      inp.addEventListener('change', () => {
        const rid = inp.dataset.manualReq!;
        const val = Math.max(0, Number(inp.value) || 0);
        this.callbacks.onSetManualCount(rid, val);
      });
    });

    this.container.querySelectorAll<HTMLButtonElement>('[data-inc-req]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rid = btn.dataset.incReq!;
        const inc = Number(btn.dataset.incVal) || 0;
        const maxVal = Number(btn.dataset.maxVal) || 999999;
        const cur = state.manualCounts[rid] || 0;
        this.callbacks.onSetManualCount(rid, Math.min(maxVal, cur + inc));
      });
    });

    this.container.querySelectorAll<HTMLButtonElement>('[data-set-max-req]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rid = btn.dataset.setMaxReq!;
        const maxVal = Number(btn.dataset.maxVal) || 0;
        this.callbacks.onSetManualCount(rid, maxVal);
      });
    });

    this.container.querySelectorAll<HTMLButtonElement>('[data-route-req]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.routeReq) this.callbacks.onStartRequirementRoute(btn.dataset.routeReq);
      });
    });

    this.container.querySelectorAll<HTMLButtonElement>('[data-focus-cats]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const keys = (btn.dataset.focusCats || '').split(',').filter(Boolean);
        this.callbacks.onFocusCategoriesOnMap(keys);
      });
    });
  }

  private renderSecretsTab(
    state: AppState,
    data: LoadedMapData | null,
    activeRoute: ActiveRoute | null
  ): void {
    const getCounts = (def: SecretRouteDef): { done: number; total: number } => {
      if (!data) return { done: 0, total: 0 };
      let total = 0;
      let done = 0;
      for (const ck of def.categoryKeys) {
        const cat = data.categoriesByKey.get(ck);
        if (!cat) continue;
        total += cat.markers.length;
        for (const m of cat.markers) {
          if (state.completedMarkers[m.id]) done += 1;
        }
      }
      return { done, total };
    };

    const renderSecretCard = (def: SecretRouteDef): string => {
      const { done, total } = getCounts(def);
      const isComplete = total > 0 && done >= total;
      const isActive =
        activeRoute &&
        (activeRoute.id === `ordered_${def.categoryKeys.join('_')}` ||
          activeRoute.title === def.title);

      return `
        <div class="secret-card ${isComplete ? 'is-done' : ''} ${isActive ? 'is-active' : ''}">
          <div class="secret-card-head">
            ${renderIconBadge(def.icon, def.color, 'md')}
            <div class="secret-card-meta">
              <div class="secret-card-title">${isComplete ? '✓ ' : ''}${escapeHtml(def.title)}</div>
              <div class="secret-card-sub">${escapeHtml(def.subtitle)}</div>
            </div>
            <span class="phase-progress-pill">${done}/${total || '—'}</span>
          </div>
          <div class="secret-badges">
            <span class="secret-type-badge ${def.ordered ? 'is-ordered' : 'is-tsp'}">
              ${def.ordered ? '🔢 Strict Order' : '🧭 TSP Route'}
            </span>
            <span class="secret-count-badge">${escapeHtml(def.badge)}</span>
            ${
              def.requirementsNote
                ? `<span class="secret-req-badge">⏱ ${escapeHtml(def.requirementsNote)}</span>`
                : ''
            }
          </div>
          <p class="secret-summary">${escapeHtml(def.summary)}</p>
          ${
            def.rewardNote
              ? `<p class="secret-reward">🎁 <strong>Reward:</strong> ${escapeHtml(def.rewardNote)}</p>`
              : ''
          }
          <div class="guide-step-actions">
            <button type="button" class="btn-sm btn-primary" data-start-secret="${escapeHtml(def.id)}" ${!data || total === 0 || (!def.ordered && isComplete) ? 'disabled' : ''}>
              ${
                def.ordered
                  ? isComplete
                    ? '↺ Replay Guide'
                    : '▶ Start Ordered Guide'
                  : isComplete
                    ? '✓ All Complete'
                    : '▶ Start Route'
              }
            </button>
            <button type="button" class="btn-sm btn-secondary" data-filter-secret="${escapeHtml(def.id)}" ${!data ? 'disabled' : ''}>
              👁 Filter Map
            </button>
          </div>
        </div>
      `;
    };

    const orderedMysteries = SECRET_ROUTES.filter(
      (r) => r.section === 'ordered_mysteries'
    );
    const tourRoutes = SECRET_ROUTES.filter(
      (r) => r.section === 'easter_egg_tour'
    );
    const bonusRoutes = SECRET_ROUTES.filter(
      (r) => r.section === 'bonus_collectibles'
    );

    this.container.innerHTML = `
      <div class="secrets-intro">
        <strong>Optional Mysteries &amp; True 100%</strong>
        <p class="muted-small">Multi-step Easter eggs preserve their exact puzzle order (no TSP reordering) and display button, lever, keypad, and time cues right in the HUD.</p>
      </div>

      <section class="checklist-section">
        <div class="section-head">
          <h3>Multi-Step Easter Eggs (Ordered)</h3>
          <span>${orderedMysteries.length} mysteries</span>
        </div>
        <div class="secrets-list">${orderedMysteries.map(renderSecretCard).join('')}</div>
      </section>

      <section class="checklist-section">
        <div class="section-head">
          <h3>Standalone Easter Eggs Tour</h3>
          <span>25 locations</span>
        </div>
        <div class="secrets-list">${tourRoutes.map(renderSecretCard).join('')}</div>
      </section>

      <section class="checklist-section">
        <div class="section-head">
          <h3>Bonus &amp; True 100% Collectibles</h3>
          <span>${bonusRoutes.length} routes</span>
        </div>
        <div class="secrets-list">${bonusRoutes.map(renderSecretCard).join('')}</div>
      </section>
    `;

    this.container
      .querySelectorAll<HTMLButtonElement>('[data-start-secret]')
      .forEach((btn) => {
        btn.addEventListener('click', () => {
          const def = SECRET_ROUTES.find((r) => r.id === btn.dataset.startSecret);
          if (def) this.callbacks.onStartSecretRoute(def);
        });
      });

    this.container
      .querySelectorAll<HTMLButtonElement>('[data-filter-secret]')
      .forEach((btn) => {
        btn.addEventListener('click', () => {
          const def = SECRET_ROUTES.find((r) => r.id === btn.dataset.filterSecret);
          if (def) this.callbacks.onFilterSecretRoute(def);
        });
      });
  }

  private renderExploreTab(state: AppState, data: LoadedMapData | null): void {
    const q = this.searchQuery.trim().toLowerCase();
    let searchResultsHtml = '';
    if (q.length >= 2 && data) {
      const matches: GameMarker[] = [];
      for (const m of data.markers) {
        if (
          m.name.toLowerCase().includes(q) ||
          m.regionName.toLowerCase().includes(q) ||
          m.categoryKey.toLowerCase().includes(q)
        ) {
          matches.push(m);
          if (matches.length >= 30) break;
        }
      }
      searchResultsHtml = `
        <div class="search-results">
          ${
            matches.length === 0
              ? '<p class="muted-small">No markers matched your search.</p>'
              : matches
                  .map((m) => {
                    const cat = data.categoriesByKey.get(m.categoryKey);
                    const color =
                      cat?.color ||
                      m.color ||
                      resolveCategoryColor(m.categoryKey, m.groupKey);
                    return `<button type="button" class="search-hit" data-search-marker="${escapeHtml(m.id)}">
                      <span class="search-hit-row">
                        ${renderIconBadge(m.icon, color, 'sm')}
                        <span class="search-hit-text">
                          <span class="search-hit-name">${escapeHtml(m.name)}</span>
                          <span class="search-hit-meta">${escapeHtml(cat?.name || m.categoryKey)} • ${escapeHtml(m.regionName)}</span>
                        </span>
                      </span>
                    </button>`;
                  })
                  .join('')
          }
        </div>
      `;
    }

    // Group categories
    const groups = new Map<string, { groupName: string; cats: NonNullable<LoadedMapData['categories']> }>();
    if (data) {
      for (const cat of data.categories) {
        if (q && !cat.name.toLowerCase().includes(q) && !cat.groupName.toLowerCase().includes(q)) {
          continue;
        }
        const entry = groups.get(cat.groupKey) || { groupName: cat.groupName, cats: [] };
        entry.cats.push(cat);
        groups.set(cat.groupKey, entry);
      }
    }

    const groupsHtml = Array.from(groups.entries())
      .sort((a, b) => a[1].groupName.localeCompare(b[1].groupName))
      .map(([gKey, grp]) => {
        const isOpen = this.expandedGroups.has(gKey) || q.length > 0;
        const activeCount = grp.cats.filter((c) => state.visibleCategories[c.key]).length;
        const repCat = grp.cats[0];
        const grpColor = resolveCategoryColor(
          repCat?.key || '',
          gKey,
          repCat?.color
        );

        return `
          <details class="explore-group" data-group-key="${escapeHtml(gKey)}" ${isOpen ? 'open' : ''}>
            <summary class="explore-group-summary">
              <span class="explore-group-title">
                ${renderIconBadge(repCat?.icon || 'standout_vehicles_blip', grpColor, 'sm')}
                <span>${escapeHtml(grp.groupName)}</span>
              </span>
              <span class="phase-progress-pill">${activeCount}/${grp.cats.length}</span>
            </summary>
            <div class="explore-cat-list">
              ${grp.cats
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((cat) => {
                  const checked = Boolean(state.visibleCategories[cat.key]);
                  const doneCount = cat.markers.filter((m) => state.completedMarkers[m.id]).length;
                  const catColor = resolveCategoryColor(
                    cat.key,
                    cat.groupKey,
                    cat.color
                  );
                  return `
                    <label class="explore-cat-item ${checked ? 'is-active' : ''}">
                      <input type="checkbox" data-cat-toggle="${escapeHtml(cat.key)}" ${checked ? 'checked' : ''} />
                      ${renderIconBadge(cat.icon, catColor, 'sm')}
                      <span class="explore-cat-name">${escapeHtml(cat.name)}</span>
                      <span class="explore-cat-count">${doneCount}/${cat.markers.length}</span>
                    </label>
                  `;
                })
                .join('')}
            </div>
          </details>
        `;
      })
      .join('');

    const pinsHtml =
      state.customPins.length > 0
        ? state.customPins
            .map(
              (p) => `
          <div class="pin-row">
            <button type="button" class="link-btn" data-fly-pin="${escapeHtml(p.id)}">📍 ${escapeHtml(p.title)}</button>
            <button type="button" class="btn-xs btn-secondary" data-del-pin="${escapeHtml(p.id)}">✕</button>
          </div>`
            )
            .join('')
        : '<p class="muted-small">Right-click anywhere on the map to add personal notes.</p>';

    const metaBarHtml = data
      ? `<div class="explore-meta-bar">
           <span>${data.markers.length.toLocaleString()} markers • ${data.categories.length} categories</span>
           ${
             !data.vehicleSpawnsLoaded
               ? `<button type="button" id="load-vehicles-btn" class="btn-xs btn-secondary">🚗 +11k Vehicle Spawns</button>`
               : '<span class="muted-small">✓ All vehicles loaded</span>'
           }
         </div>`
      : '';

    this.container.innerHTML = `
      <div class="explore-toolbar">
        <input id="explore-search-input" type="search" class="search-input" placeholder="Search markers, regions, categories..." value="${escapeHtml(this.searchQuery)}" />
        <div class="explore-btn-row">
          <button type="button" id="show-100-cats-btn" class="btn-xs btn-secondary" ${!data ? 'disabled' : ''}>Show All 100%</button>
          <button type="button" id="hide-all-cats-btn" class="btn-xs btn-secondary">Hide All</button>
          <button type="button" id="route-visible-btn" class="btn-xs btn-primary" ${!data ? 'disabled' : ''}>🧭 Route Visible</button>
        </div>
      </div>

      ${metaBarHtml}
      ${searchResultsHtml}

      <div class="explore-groups">
        ${data ? groupsHtml : '<p class="muted-small">Loading categories...</p>'}
      </div>

      <section class="explore-subpanel">
        <h4>Personal Map Notes (${state.customPins.length})</h4>
        ${pinsHtml}
      </section>

      <section class="explore-subpanel">
        <h4>Map Settings &amp; Backup</h4>
        <label class="setting-toggle">
          <span>Hide completed markers</span>
          <input type="checkbox" id="opt-hide-completed" ${state.settings.hideCompleted ? 'checked' : ''} />
        </label>
        <label class="setting-toggle">
          <span>Show Leonida region labels</span>
          <input type="checkbox" id="opt-show-districts" ${state.settings.showDistricts ? 'checked' : ''} />
        </label>
        <label class="setting-toggle">
          <span>Auto-pan camera on next route step</span>
          <input type="checkbox" id="opt-auto-camera" ${state.settings.autoAdvanceCamera ? 'checked' : ''} />
        </label>
        <div class="backup-actions">
          <button type="button" id="export-backup-btn" class="btn-xs btn-secondary">⬇ Export JSON</button>
          <label class="btn-xs btn-secondary file-btn">
            ⬆ Import JSON
            <input type="file" id="import-backup-input" accept=".json,application/json" hidden />
          </label>
          <button type="button" id="reset-progress-btn" class="btn-xs btn-danger">Reset All</button>
        </div>
      </section>
    `;

    const searchInp = this.container.querySelector<HTMLInputElement>('#explore-search-input');
    searchInp?.addEventListener('input', () => {
      const caret = searchInp.selectionStart ?? searchInp.value.length;
      this.searchQuery = searchInp.value;
      if (this.lastState) this.render(this.lastState, this.lastData, this.lastRoute);
      const reFocused = this.container.querySelector<HTMLInputElement>('#explore-search-input');
      if (reFocused) {
        reFocused.focus();
        reFocused.setSelectionRange(caret, caret);
      }
    });

    this.container.querySelectorAll<HTMLButtonElement>('[data-search-marker]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = data?.markersById.get(btn.dataset.searchMarker!);
        if (m) this.callbacks.onSelectMarkerFromSearch(m);
      });
    });

    this.container.querySelectorAll<HTMLDetailsElement>('.explore-group').forEach((det) => {
      det.addEventListener('toggle', () => {
        const k = det.dataset.groupKey!;
        if (det.open) this.expandedGroups.add(k);
        else this.expandedGroups.delete(k);
      });
    });

    this.container.querySelectorAll<HTMLInputElement>('[data-cat-toggle]').forEach((inp) => {
      inp.addEventListener('change', () => {
        if (inp.dataset.catToggle) this.callbacks.onToggleCategory(inp.dataset.catToggle);
      });
    });

    this.container.querySelector('#show-100-cats-btn')?.addEventListener('click', () => {
      this.callbacks.onShowAll100Categories();
    });
    this.container.querySelector('#hide-all-cats-btn')?.addEventListener('click', () => {
      this.callbacks.onHideAllCategories();
    });
    this.container.querySelector('#route-visible-btn')?.addEventListener('click', () => {
      this.callbacks.onRouteVisibleMarkers();
    });
    this.container.querySelector('#load-vehicles-btn')?.addEventListener('click', () => {
      this.callbacks.onLoadVehicleSpawns();
    });

    this.container.querySelectorAll<HTMLButtonElement>('[data-fly-pin]').forEach((btn) => {
      btn.addEventListener('click', () => this.callbacks.onFlyToPin(btn.dataset.flyPin!));
    });
    this.container.querySelectorAll<HTMLButtonElement>('[data-del-pin]').forEach((btn) => {
      btn.addEventListener('click', () => this.callbacks.onDeletePin(btn.dataset.delPin!));
    });

    this.container.querySelector('#opt-hide-completed')?.addEventListener('change', () => {
      this.callbacks.onToggleSetting('hideCompleted');
    });
    this.container.querySelector('#opt-show-districts')?.addEventListener('change', () => {
      this.callbacks.onToggleSetting('showDistricts');
    });
    this.container.querySelector('#opt-auto-camera')?.addEventListener('change', () => {
      this.callbacks.onToggleSetting('autoAdvanceCamera');
    });

    this.container.querySelector('#export-backup-btn')?.addEventListener('click', () => {
      this.callbacks.onExportBackup();
    });
    this.container.querySelector<HTMLInputElement>('#import-backup-input')?.addEventListener('change', (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) this.callbacks.onImportBackup(file);
    });
    this.container.querySelector('#reset-progress-btn')?.addEventListener('click', () => {
      this.callbacks.onResetProgress();
    });
  }
}
