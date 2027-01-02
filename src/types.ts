export type MapStyleId = 'day' | 'night';

export type SidebarTab = 'route' | 'checklist' | 'secrets' | 'explore';

export type TrophyTier = 'platinum' | 'gold' | 'silver' | 'bronze';

export type TrophyCategory =
  | 'platinum'
  | 'story'
  | 'completion'
  | 'activities'
  | 'combat'
  | 'location';

export interface TrophyMapLocation {
  x: number;
  y: number;
  z?: number;
  placeName: string;
  hint: string;
}

export type TrophyRouteStrategy =
  | 'stunts_250'
  | 'vaults_5'
  | 'card_sets_3'
  | 'waink_100'
  | 'drone_trials'
  | 'races_20'
  | 'all_meditations'
  | 'one_per_gang'
  | 'garages_8'
  | 'shops_cluster_3'
  | 'one_per_activity'
  | 'categories';

export interface TrophyMapAction {
  filterCategoryKeys: string[];
  routeCategoryKeys?: string[];
  routeStrategy?: TrophyRouteStrategy;
  routeLabel?: string;
}

export interface TrophyDef {
  id: string;
  name: string;
  tier: TrophyTier;
  gamerscore?: number;
  hidden: boolean;
  category: TrophyCategory;
  description: string;
  guide: string;
  missableNote?: string;
  mapLocation?: TrophyMapLocation;
  mapAction?: TrophyMapAction;
}

export type ZoneId = 'vice_metro' | 'south_keys' | 'west_gellhorn' | 'north_kalaga';

export type TravelMode = 'auto' | 'car' | 'heli' | 'boat';

export type ResolvedVehicle = 'car' | 'heli' | 'boat';

export type LegSegmentMode = 'road' | 'offroad' | 'water' | 'air';

export interface RouteLegSegment {
  mode: LegSegmentMode;
  coordinates: [number, number][];
}

export type ChecklistSectionId = 'story' | 'tasks' | 'exploration' | 'discovery';

export interface MarkerSubItem {
  key: string;
  label: string;
  kind?: string;
  parTimeMs?: number;
}

export type KeyValuableKind = 'safe' | 'weapon' | 'watch' | 'vehicle' | 'loot';

export interface GangOpValuableItem {
  name: string;
  kind: KeyValuableKind;
  location: string;
}

export interface GangOpIntel {
  markerKey: string;
  safeCode?: string;
  safeCodeIsNumeric?: boolean;
  safeCodeHint?: string;
  doorCode?: string;
  doorCodeHint?: string;
  valuables: GangOpValuableItem[];
}

export interface GameMarker {
  id: string; // `${categoryKey}::${key}`
  key: string;
  categoryKey: string;
  groupKey: string;
  name: string;
  description: string;
  hint: string;
  icon: string;
  color: string | null;
  scale: number;
  collectible: boolean;
  x: number;
  y: number;
  z: number;
  lng: number;
  lat: number;
  screenshotUrl: string | null;
  regionId: string;
  regionName: string;
  zoneId: ZoneId;
  zoneName: string;
  uniqueTitle: string | null; // For deduplicating reading collectibles
  missionCount?: number;
  subItems?: MarkerSubItem[];
  source?: 'gtavimap' | 'gtadb';
  realWorldRef?: string;
}

export interface MarkerCategory {
  key: string;
  name: string;
  groupKey: string;
  groupName: string;
  icon: string;
  color: string | null;
  collectible: boolean;
  markers: GameMarker[];
  isVehicleSpawn?: boolean;
  isGtadbLandmark?: boolean;
}

export interface DistrictLabel {
  key: string;
  title: string;
  x: number;
  y: number;
  lng: number;
  lat: number;
  minZoom: number;
  maxZoom: number;
  importance: 'major' | 'minor';
}

export interface LoadedMapData {
  categories: MarkerCategory[];
  categoriesByKey: Map<string, MarkerCategory>;
  markers: GameMarker[];
  markersById: Map<string, GameMarker>;
  districts: DistrictLabel[];
  vehicleSpawnsLoaded: boolean;
  gtadbLandmarksLoaded: boolean;
}

export interface StoryMission {
  id: string;
  chapter: number;
  number: number;
  name: string;
  unlockNote?: string;
}

export type SyncMode =
  | 'markers'
  | 'vaults'
  | 'card_sets'
  | 'unique_titles'
  | 'playlists'
  | 'meditations'
  | 'hybrid_optional'
  | 'manual_count'
  | 'manual_currency'
  | 'video_games';

export interface ChecklistRequirementDef {
  id: string;
  section: ChecklistSectionId;
  title: string;
  weight: number; // % out of 100
  target: number;
  totalAvailable: number;
  unit: 'count' | 'sets' | 'currency';
  syncMode: SyncMode;
  categoryKeys: string[];
  focusCategoryKeys?: string[];
  tip: string;
  manualLabel?: string;
  manualMax?: number;
  quickIncrements?: number[];
}

export interface GuideStepDef {
  id: string;
  title: string;
  subtitle: string;
  requirementIds: string[];
  categoryKeys?: string[];
  zoneId?: ZoneId;
  routeKind?: 'requirement' | 'regional_sweep' | 'categories' | 'none';
  tip: string;
  estPercentGain: string;
}

export interface GuidePhaseDef {
  id: string;
  number: number;
  title: string;
  pctRange: string;
  summary: string;
  steps: GuideStepDef[];
}

export interface RouteStop {
  markerId: string;
  marker: GameMarker;
  index: number;
  legDistance: number; // in game units (~meters)
  legPath?: [number, number][]; // [lng, lat] routed polyline when detoured around water/land
  legSegments?: RouteLegSegment[]; // multi-modal segments (road, offroad, water, air)
  legRequiresWaterCrossing?: boolean; // true in car mode if best path had to cross open water
  legHasOffroad?: boolean; // true if leg includes a significant off-road / foot stretch
  legDetourRatio?: number; // routedDistance / straightDistance
  cumulativeDistance: number;
  bearingFromPrev: string;
  linkedReqId: string | null;
}

export interface SecretRouteDef {
  id: string;
  section: 'ordered_mysteries' | 'easter_egg_tour' | 'bonus_collectibles';
  title: string;
  subtitle: string;
  badge: string;
  categoryKeys: string[];
  ordered: boolean;
  orderedMarkerKeys?: string[];
  summary: string;
  requirementsNote?: string;
  rewardNote?: string;
  icon: string;
  color: string;
}

export interface ActiveRoute {
  id: string;
  title: string;
  subtitle: string;
  stops: RouteStop[];
  currentIndex: number;
  totalDistance: number;
  startPoint: { x: number; y: number; label: string } | null;
  requirementIds: string[];
  ordered?: boolean;
  travelMode?: TravelMode;
  resolvedVehicle?: ResolvedVehicle;
  sourceMeta?:
    | { kind: 'regional_sweep'; zoneId: ZoneId }
    | { kind: 'requirement'; requirementIds: string[] }
    | { kind: 'categories'; categoryKeys: string[]; requirementIds?: string[] }
    | { kind: 'trophy'; trophyId: string };
}

export interface CustomPin {
  id: string;
  title: string;
  note: string;
  x: number;
  y: number;
  lng: number;
  lat: number;
  createdAt: number;
}

export interface AppSettings {
  mapStyle: MapStyleId;
  hideCompleted: boolean;
  showDistricts: boolean;
  autoAdvanceCamera: boolean;
  customStart: { x: number; y: number; lng: number; lat: number } | null;
  travelMode: TravelMode;
}

export interface AppState {
  completedMarkers: Record<string, true>;
  completedSubItems: Record<string, true>;
  completedVaults: Record<string, true>;
  completedMeditationsPartner: Record<string, true>;
  completedMissions: Record<string, true>;
  completedVideoGames: Record<string, true>;
  completedTrophies: Record<string, true>;
  manualCounts: Record<string, number>;
  visibleCategories: Record<string, true>;
  customPins: CustomPin[];
  settings: AppSettings;
}

export interface CardSetProgress {
  categoryKey: string;
  name: string;
  completed: number;
  total: number;
  remaining: number;
  isComplete: boolean;
  recommendedSkip: boolean;
}

export interface RequirementProgress {
  def: ChecklistRequirementDef;
  current: number;
  target: number;
  percentOf100: number;
  isComplete: boolean;
}

export interface ProgressSnapshot {
  totalPercent: number;
  storyPercent: number;
  storyCompletedCount: number;
  storyTotalCount: number;
  tasksPercent: number;
  explorationPercent: number;
  discoveryPercent: number;
  requirements: Map<string, RequirementProgress>;
  cardSets: CardSetProgress[];
}
