import { DATA_BASE_URL } from './mapConfig';

export function getMarkerIconUrl(iconName: string): string {
  const safeName = iconName || 'standout_vehicles_blip';
  return `${DATA_BASE_URL}images/icons/${encodeURIComponent(safeName)}.png`;
}

export const CATEGORY_COLORS: Record<string, string> = {
  // Illegal Operations (distinct crimson/amber/purple gang palette)
  criminals: '#ff4d4f',
  native_operation_final_chapter: '#facc15',
  native_operation_kingfishers: '#fb923c',
  native_operation_kolt_associates: '#f43f5e',
  native_operation_la_polilla_negra: '#a855f7',
  native_operation_m7: '#ef4444',
  native_operation_ptt_youngin: '#eab308',
  native_operation_san4san: '#ec4899',
  native_operation_the_guardia_brothers: '#f97316',

  // Robberies (GTA cash greens, sapphire jewelry, amber pawn/safes)
  big_banks: '#22c55e',
  native_region_banks: '#4ade80',
  native_region_payday_loans: '#84cc16',
  native_high_end_jewelry_stores: '#38bdf8',
  native_low_end_jewelry_stores: '#60a5fa',
  native_jewelry_stores_unclassified: '#93c5fd',
  native_region_pawn_shops: '#f59e0b',
  native_region_convenience_stores: '#34d399',
  native_region_fast_food: '#fb923c',
  native_region_liquor_stores: '#c084fc',
  native_keypad_safes: '#fbbf24',
  atm_towables: '#10b981',
  contacts: '#86efac',

  // Exploration & Collectibles
  native_cocaine_flamingos: '#ff6ec7',
  native_luxury_watches: '#ffd700',
  native_underwater_discoveries: '#00e5ff',
  native_kentons_treasures: '#f59e0b',
  native_doubloons: '#eab308',
  native_meditations: '#c084fc',
  native_unique_playlists: '#ec4899',
  native_book_swaps: '#fbbf24',
  native_reading_collectibles: '#ffd464',
  native_style_magazines: '#9eb6f4',
  native_tattoo_magazines: '#e386b7',
  native_1010_murals: '#f472b6',
  native_ahol_street_art: '#a3e635',
  native_meteorites: '#f97316',
  native_scoop_containers: '#2dd4bf',
  native_wyman_cars: '#60a5fa',

  // Collectible Card Sets (distinct jewel/bright hues across all 18 sets)
  native_cards_amhero: '#ef4444',
  native_cards_bywrestling: '#f97316',
  native_cards_clubfutbol: '#22c55e',
  native_cards_corkers: '#38bdf8',
  native_cards_delights: '#f472b6',
  native_cards_eduni: '#a855f7',
  native_cards_flamingos: '#ff6ec7',
  native_cards_hooker: '#fb7185',
  native_cards_jack_of_hearts: '#fbbf24',
  native_cards_manatees: '#2dd4bf',
  native_cards_narcos: '#84cc16',
  native_cards_nine1nine: '#60a5fa',
  native_cards_panic: '#c084fc',
  native_cards_penetrators: '#fb923c',
  native_cards_pounders: '#facc15',
  native_cards_ratface: '#a3e635',
  native_cards_swingers: '#34d399',
  native_cards_wrath: '#f43f5e',

  // WAiNK Locations
  native_waink_landmarks: '#38bdf8',
  native_waink_curiosities: '#a78bfa',
  native_waink_sculptures: '#f472b6',
  native_waink_no_flusher_tags: '#fb923c',
  native_waink_peewees_billboards: '#facc15',

  // Stunts
  native_under_bridges: '#38bdf8',
  native_knife_flights: '#f43f5e',
  native_base_jumps: '#2dd4bf',
  native_stunt_jumps: '#ff9f1c',

  // Racing
  top_fun_drones: '#00d4ff',
  racing_challenges: '#ffd166',
  animal_crackers: '#fb923c',
  hit_n_run_vc: '#f43f5e',
  racing_introductions: '#a78bfa',
  native_racing_venue_ambrosia_raceway: '#60a5fa',
  native_racing_venue_gellhorn_raceway: '#38bdf8',
  native_racing_venue_hamlet_boone_speedway: '#818cf8',
  native_racing_venue_thrillbilly_mud_club: '#a3e635',

  // Sports & Activities
  native_world_basketball_hoops: '#ff7a00',
  native_minigolf_venues: '#4ade80',
  native_golf_courses: '#22c55e',
  native_world_pool_tables: '#14b8a6',
  native_region_shooting_ranges: '#ef4444',
  native_world_arcade_machines: '#d946ef',
  native_fishing_hotspots: '#67e8f9',

  // Vehicles & Transport
  randy_vehicles: '#51caf5',
  moses_vehicles: '#e386b7',
  garages: '#22e8cd',
  purchasable_garages: '#2dd4bf',
  gas_stations: '#fb923c',
  native_world_fuel_pumps: '#f59e0b',
  native_region_electric_chargers: '#4ade80',
  native_mod_shops: '#60a5fa',
  native_pay_n_spray: '#38bdf8',
  native_region_car_washes: '#67e8f9',
  standout_vehicles: '#facc15',
  native_vehicle_spawns: '#facc15',
  rental_vehicles: '#a78bfa',
  train_stations: '#93c5fd',
  ferry_terminals: '#38bdf8',
  native_world_bus_stops: '#93c5fd',

  // Locations, Style, Food & POIs
  native_gun_stores: '#f87171',
  native_hair_beauty: '#f9a8d4',
  native_shops: '#93c5fd',
  native_region_clubs: '#e879f9',
  native_region_gyms: '#38bdf8',
  native_world_atms: '#34d399',
  kitty_litter_labs: '#22c55e',
  kirk_effigy: '#fb7185',
  native_kenton_relics: '#f59e0b',
  achievement_locations: '#ffd166',

  // GTADB Landmarks (CC BY 4.0)
  gtadb_enterable: '#2ee59d',
  gtadb_hotels: '#ff6bb5',
  gtadb_food_leisure: '#ffd166',
  gtadb_retail: '#38bdf8',
  gtadb_transport: '#94a3b8',
  gtadb_nature_landmarks: '#a855f7',
  gtadb_other: '#c084fc',
};

export const GROUP_COLORS: Record<string, string> = {
  illegal_operations: '#ff5c5c',
  robberies: '#4ade80',
  exploration: '#ffd464',
  collectible_cards: '#f472b6',
  waink_locations: '#38bdf8',
  stunts: '#ff9f1c',
  racing: '#60a5fa',
  sports: '#4ade80',
  activities: '#a78bfa',
  vehicles: '#51caf5',
  locations: '#f87171',
  style: '#f9a8d4',
  food_drink: '#fb923c',
  points_of_interest: '#34d399',
  easter_eggs: '#c084fc',
  random_encounters: '#facc15',
};

export function resolveCategoryColor(
  categoryKey: string,
  groupKey: string,
  datasetColor?: string | null
): string {
  if (datasetColor && /^#[0-9a-f]{6}$/i.test(datasetColor)) {
    return datasetColor;
  }
  if (CATEGORY_COLORS[categoryKey]) {
    return CATEGORY_COLORS[categoryKey];
  }
  if (GROUP_COLORS[groupKey]) {
    return GROUP_COLORS[groupKey];
  }
  if (groupKey.startsWith('native_vehicle_')) {
    return '#93c5fd';
  }
  return '#e879f9';
}
