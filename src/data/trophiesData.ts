import type {
  AppState,
  LoadedMapData,
  ProgressSnapshot,
  TrophyDef,
  TrophyTier,
} from '../types';
import {
  CARD_SET_CATEGORIES,
  GANG_OP_CATEGORIES,
  STICK_UP_CATEGORIES,
  STUNT_CATEGORIES,
  UNIQUE_RACE_CATEGORIES,
  WAINK_CATEGORIES,
} from './checklistData';

export const ACHIEVEMENT_CATEGORY_KEY = 'achievement_locations';

export const ACTIVITY_VARIETY_CATEGORIES = [
  'native_world_basketball_hoops',
  'native_minigolf_venues',
  'native_golf_courses',
  'native_world_pool_tables',
  'native_region_shooting_ranges',
  'native_world_arcade_machines',
  'native_fishing_hotspots',
  'top_fun_drones',
  'native_region_gyms',
];

export function getTrophyMarkerId(trophyId: string): string {
  return `${ACHIEVEMENT_CATEGORY_KEY}::${trophyId}`;
}

export const TROPHIES: TrophyDef[] = [
  // Platinum (1)
  {
    id: 'vice_got_a_price',
    name: 'Vice Got a Price!',
    tier: 'platinum',
    hidden: false,
    category: 'platinum',
    description: "Congratulations! You're a Leonida Legend.",
    guide:
      'Auto-unlocks once all other 54 GTA VI trophies and achievements have been earned.',
  },

  // Gold (2)
  {
    id: 'a_long_road',
    name: 'A Long Road',
    tier: 'gold',
    gamerscore: 100,
    hidden: false,
    category: 'completion',
    description: 'Attain 100% Completion.',
    guide:
      'Reach 100.0% on the official weighted completion checklist (Story 50%, Tasks 27%, Exploration 20%, Discovery 3%).',
  },
  {
    id: 'you_gotta_know_when_to_get_off',
    name: 'You Gotta Know When to Get Off',
    tier: 'gold',
    gamerscore: 50,
    hidden: true,
    category: 'story',
    description: 'Complete the final mission.',
    guide: 'Auto-synced with final story mission "The End of the Road" (Chapter 5).',
  },

  // Silver (6)
  {
    id: 'cunning_stunts',
    name: 'Cunning Stunts',
    tier: 'silver',
    gamerscore: 40,
    hidden: false,
    category: 'completion',
    description: 'Complete 250 Stunts.',
    guide:
      'Complete any combination of 250 Stunt Jumps, Under Bridges, Knife Flights, or Base Jumps (100% checklist requires 300).',
    mapAction: {
      filterCategoryKeys: STUNT_CATEGORIES,
      routeStrategy: 'stunts_250',
      routeLabel: 'Route 250',
    },
  },
  {
    id: 'the_shootist',
    name: 'The Shootist',
    tier: 'silver',
    gamerscore: 40,
    hidden: false,
    category: 'completion',
    description: 'Earn a gold medal in all Shooting Range challenges.',
    guide:
      'Clear all 42 gold medal targets across Leonida shooting ranges (auto-synced with your Shooting Ranges checklist progress).',
    mapAction: {
      filterCategoryKeys: ['native_region_shooting_ranges'],
      routeStrategy: 'categories',
      routeLabel: 'Route Ranges',
    },
  },
  {
    id: 'maximum_withdrawal',
    name: 'Maximum Withdrawal',
    tier: 'silver',
    gamerscore: 40,
    hidden: false,
    category: 'completion',
    description: 'Rob 5 Bank Vaults and escape.',
    guide:
      'Crack the vault at 5 Big Banks and lose your wanted level (auto-synced with vaults marked hit on the map).',
    mapAction: {
      filterCategoryKeys: ['big_banks'],
      routeStrategy: 'vaults_5',
      routeLabel: 'Route 5 Vaults',
    },
  },
  {
    id: 'strangers_and_freaks',
    name: 'Strangers & Freaks',
    tier: 'silver',
    gamerscore: 30,
    hidden: false,
    category: 'activities',
    description:
      'Complete 8 mission strands for strangers across the state of Leonida.',
    guide:
      'Finish full side-character mission arcs across Leonida (e.g., Andy, Kenton, Billy, Randy, Tyrone, and others).',
  },
  {
    id: 'dont_touch_my_deck',
    name: "Don't Touch My Deck",
    tier: 'silver',
    gamerscore: 30,
    hidden: false,
    category: 'completion',
    description: 'Complete 3 Collectible Card sets.',
    guide:
      'Finish any 3 of the 18 Collectible Card sets (auto-synced with your Collectible Card sets progress).',
    mapAction: {
      filterCategoryKeys: CARD_SET_CATEGORIES,
      routeStrategy: 'card_sets_3',
      routeLabel: 'Route 3 Sets',
    },
  },
  {
    id: 'you_wainker',
    name: 'You WAiNKer!',
    tier: 'silver',
    gamerscore: 30,
    hidden: false,
    category: 'completion',
    description: 'WAiNK It at 100 locations.',
    guide:
      'Scan 100 WAiNK landmarks, curiosities, sculptures, tags, or billboards across Leonida.',
    mapAction: {
      filterCategoryKeys: WAINK_CATEGORIES,
      routeStrategy: 'waink_100',
      routeLabel: 'Route 100',
    },
  },

  // Bronze — Story & Chapter Milestones (11)
  {
    id: 'just_like_paradise',
    name: 'Just Like Paradise',
    tier: 'bronze',
    gamerscore: 5,
    hidden: false,
    category: 'story',
    description: 'Complete "Gone Fishing".',
    guide: 'Auto-synced with Chapter 1 story mission "Gone Fishing".',
  },
  {
    id: 'paradise_lost',
    name: 'Paradise Lost',
    tier: 'bronze',
    gamerscore: 20,
    hidden: true,
    category: 'story',
    description: 'Complete Chapter 1.',
    guide: 'Auto-synced with Chapter 1 finale "Discharge Time".',
  },
  {
    id: 'tits_ass_drug_money',
    name: 'T**s Ass Drug Money',
    tier: 'bronze',
    gamerscore: 20,
    hidden: true,
    category: 'story',
    description: 'Complete Chapter 2.',
    guide: 'Auto-synced with Chapter 2 finale "Checking Out".',
  },
  {
    id: 'vice_city_baby',
    name: 'Vice City, Baby!',
    tier: 'bronze',
    gamerscore: 20,
    hidden: true,
    category: 'story',
    description: 'Complete Chapter 3.',
    guide: 'Auto-synced with Chapter 3 finale "The Cartel Heist".',
  },
  {
    id: 'top_of_the_world_ma',
    name: 'Top of the World, Ma',
    tier: 'bronze',
    gamerscore: 20,
    hidden: true,
    category: 'story',
    description: 'Complete Chapter 4.',
    guide: 'Auto-synced with Chapter 4 finale "Starting From Zero".',
  },
  {
    id: 'trust',
    name: 'Trust',
    tier: 'bronze',
    gamerscore: 10,
    hidden: true,
    category: 'story',
    description: 'Complete "Breakfast Run".',
    guide: 'Auto-synced with Chapter 2 mission "Breakfast Run".',
  },
  {
    id: 'break_the_bank',
    name: 'Break the Bank',
    tier: 'bronze',
    hidden: true,
    category: 'story',
    description: 'Complete "The Cartel Heist".',
    guide: 'Auto-synced with Chapter 3 heist mission "The Cartel Heist".',
  },
  {
    id: 'family_matters',
    name: 'Family Matters',
    tier: 'bronze',
    gamerscore: 15,
    hidden: true,
    category: 'story',
    description: 'Complete "Child\'s Play".',
    guide: 'Auto-synced with Chapter 4 mission "Child\'s Play".',
  },
  {
    id: 'dwnfall',
    name: 'DWNFALL',
    tier: 'bronze',
    gamerscore: 15,
    hidden: true,
    category: 'story',
    description: 'Complete "Headliners".',
    guide: 'Auto-synced with Chapter 4 mission "Headliners".',
  },
  {
    id: 'hi_jacked',
    name: 'Hi-Jacked',
    tier: 'bronze',
    hidden: true,
    category: 'story',
    description: 'Complete "VCIA Takedown".',
    guide: 'Auto-synced with Chapter 4 mission "VCIA Takedown".',
  },
  {
    id: 'snow_storm',
    name: 'Snow Storm',
    tier: 'bronze',
    hidden: true,
    category: 'story',
    description: 'Complete "Operation Savage Glory".',
    guide: 'Auto-synced with Chapter 5 mission "Operation Savage Glory".',
  },

  // Bronze — Activities, Collectibles & Progression (19)
  {
    id: 'master_of_none',
    name: 'Master of None',
    tier: 'bronze',
    gamerscore: 20,
    hidden: false,
    category: 'activities',
    description: 'Try each type of activity once.',
    guide:
      'Play one round of every major activity across Leonida (basketball, pool, golf, mini golf, shooting range, fishing, racing, drone race, arcade, gym, etc.).',
    mapAction: {
      filterCategoryKeys: ACTIVITY_VARIETY_CATEGORIES,
      routeStrategy: 'one_per_activity',
      routeLabel: 'Route 9 Spots',
    },
  },
  {
    id: 'top_fun',
    name: 'Top Fun',
    tier: 'bronze',
    hidden: false,
    category: 'completion',
    description: 'Win a Top Fun Drone Race at every location.',
    guide:
      'Finish 1st in all Top Fun Drone Trials around Leonida (auto-synced with the Drone Trials checklist).',
    mapAction: {
      filterCategoryKeys: ['top_fun_drones'],
      routeStrategy: 'drone_trials',
      routeLabel: 'Route Drones',
    },
  },
  {
    id: 'earn_cash_not_kudos',
    name: 'Earn Cash, Not Kudos',
    tier: 'bronze',
    hidden: false,
    category: 'completion',
    description: 'Win 20 different races.',
    guide:
      'Take 1st place in 20 unique races across Leonida (auto-synced with your Unique Races progress).',
    mapAction: {
      filterCategoryKeys: [...UNIQUE_RACE_CATEGORIES, 'racing_introductions'],
      routeStrategy: 'races_20',
      routeLabel: 'Route 20',
    },
  },
  {
    id: 'baited_my_tackle',
    name: 'Baited My Tackle',
    tier: 'bronze',
    gamerscore: 10,
    hidden: false,
    category: 'activities',
    description: 'Beat Cal in a fishing challenge.',
    guide:
      'Meet Cal at a fishing hotspot and beat his score in a head-to-head fishing challenge.',
    mapAction: {
      filterCategoryKeys: ['native_fishing_hotspots'],
    },
  },
  {
    id: 'stick_fiddler',
    name: 'Stick Fiddler',
    tier: 'bronze',
    hidden: false,
    category: 'activities',
    description: 'Complete an arcade game.',
    guide:
      'Finish any arcade game cabinet (auto-synced when you check off an arcade game in the Checklist tab).',
    mapAction: {
      filterCategoryKeys: ['native_world_arcade_machines'],
    },
  },
  {
    id: 'road_to_rehabilitation',
    name: 'Road to Rehabilitation',
    tier: 'bronze',
    gamerscore: 15,
    hidden: true,
    category: 'activities',
    description: 'Complete the final mission for Andy.',
    guide: "Finish Andy's full optional side mission strand.",
  },
  {
    id: 'this_was_no_boat_accident',
    name: 'This Was No Boat Accident',
    tier: 'bronze',
    gamerscore: 15,
    hidden: true,
    category: 'activities',
    description: 'Complete the final mission for Kenton.',
    guide: "Finish Kenton's full optional side mission strand.",
    mapAction: {
      filterCategoryKeys: [
        'native_kentons_treasures',
        'native_underwater_discoveries',
      ],
      routeCategoryKeys: ['native_kentons_treasures'],
      routeStrategy: 'categories',
      routeLabel: 'Route Kenton',
    },
  },
  {
    id: 'the_lone_rider',
    name: 'The Lone Rider',
    tier: 'bronze',
    gamerscore: 15,
    hidden: true,
    category: 'activities',
    description: 'Complete the final mission for Billy.',
    guide: "Finish Billy's full optional side mission strand.",
  },
  {
    id: 'supply_and_demand',
    name: 'Supply & Demand',
    tier: 'bronze',
    gamerscore: 20,
    hidden: true,
    category: 'activities',
    description: 'Complete the final mission for Randy.',
    guide: "Finish Randy's full optional side mission strand.",
    mapAction: {
      filterCategoryKeys: ['randy_vehicles'],
      routeStrategy: 'categories',
      routeLabel: 'Route Randy',
    },
  },
  {
    id: 'spin_on_this',
    name: 'Spin On This!',
    tier: 'bronze',
    hidden: true,
    category: 'activities',
    description: 'Complete the final mission for Tyrone.',
    guide: "Finish Tyrone's full optional side mission strand.",
    mapAction: {
      filterCategoryKeys: ['kitty_litter_labs'],
      routeStrategy: 'categories',
      routeLabel: 'Route Labs',
    },
  },
  {
    id: 'positive_mental_attitude',
    name: 'Positive Mental Attitude',
    tier: 'bronze',
    hidden: false,
    category: 'completion',
    description: 'Meditate at every spot across Leonida.',
    guide:
      'Complete every meditation spot on the map (auto-synced with native_meditations markers).',
    missableNote: 'Chapter 1 meditation spot is missable — visit it before finishing Ch. 1.',
    mapAction: {
      filterCategoryKeys: ['native_meditations'],
      routeStrategy: 'all_meditations',
      routeLabel: 'Route All',
    },
  },
  {
    id: 'fair_game',
    name: 'Fair Game',
    tier: 'bronze',
    gamerscore: 15,
    hidden: true,
    category: 'activities',
    description: 'Hunt a unique animal for Bret.',
    guide: "Track and hunt one of Bret's unique wildlife targets.",
  },
  {
    id: 'one_last_thing',
    name: 'One Last Thing',
    tier: 'bronze',
    gamerscore: 5,
    hidden: false,
    category: 'activities',
    description: 'Complete 50 Challenges.',
    guide:
      'Clear any 50 in-game challenges across combat, vehicles, robberies, or activities.',
  },
  {
    id: 'pest_control',
    name: 'Pest Control',
    tier: 'bronze',
    hidden: false,
    category: 'completion',
    description: 'Rob an Illegal Operation belonging to each gang.',
    guide:
      'Hit at least 1 Illegal Operation from each of the 8 gangs (auto-synced as you mark gang operations complete on the map).',
    mapAction: {
      filterCategoryKeys: GANG_OP_CATEGORIES,
      routeStrategy: 'one_per_gang',
      routeLabel: 'Route Gangs',
    },
  },
  {
    id: 'dime_on_the_dollar',
    name: 'Dime on the Dollar',
    tier: 'bronze',
    gamerscore: 20,
    hidden: false,
    category: 'activities',
    description: 'Earn $250,000 laundering Marked Bills through your contacts.',
    guide:
      'Turn in Marked Bills from robberies and illegal operations to your contacts until you hit $250,000 laundered.',
    mapAction: {
      filterCategoryKeys: [
        'big_banks',
        'native_region_banks',
        'native_region_payday_loans',
        'contacts',
      ],
    },
  },
  {
    id: 'treat_yo_self',
    name: 'Treat Yo Self',
    tier: 'bronze',
    hidden: false,
    category: 'activities',
    description: 'Spend $100,000 across all shops.',
    guide:
      'Spend a cumulative $100,000 on clothes, weapons, mods, food, tattoos, and other shops.',
    mapAction: {
      filterCategoryKeys: [
        'native_shops',
        'native_gun_stores',
        'native_mod_shops',
        'native_hair_beauty',
      ],
    },
  },
  {
    id: 'the_goodtime_state',
    name: 'The Goodtime State',
    tier: 'bronze',
    hidden: false,
    category: 'activities',
    description: 'Explore all of Leonida.',
    guide:
      'Clear the fog of war across every region of Leonida (flying a helicopter or plane speeds this up).',
  },
  {
    id: 'whip_it_good',
    name: 'Whip It Good',
    tier: 'bronze',
    hidden: false,
    category: 'activities',
    description: 'Discover 100 vehicles.',
    guide: 'Scan 100 different vehicle models using the WAiNK app.',
    mapAction: {
      filterCategoryKeys: [
        'standout_vehicles',
        'rental_vehicles',
        'native_wyman_cars',
      ],
    },
  },
  {
    id: 'little_boxes',
    name: 'Little Boxes',
    tier: 'bronze',
    hidden: false,
    category: 'completion',
    description: 'Purchase all 8 paid garage properties.',
    guide:
      'After Chapter 2 mission "Daily Driver", buy all 8 garage properties ($160,000 total) via the Vice City Real Estate app.',
    mapAction: {
      filterCategoryKeys: ['purchasable_garages'],
      routeStrategy: 'garages_8',
      routeLabel: 'Route 8',
    },
  },

  // Bronze — Combat, Robberies & Partner Challenges (8)
  {
    id: 'sneakthief',
    name: 'Sneakthief',
    tier: 'bronze',
    gamerscore: 10,
    hidden: false,
    category: 'combat',
    description: 'Rob a jewelry store without being detected.',
    guide:
      'Wait for night/closed hours, disable cameras or slip in quietly using the Snap Gun from Yasmani, grab the loot, and leave undetected.',
    mapAction: {
      filterCategoryKeys: [
        'native_high_end_jewelry_stores',
        'native_low_end_jewelry_stores',
        'native_jewelry_stores_unclassified',
      ],
    },
  },
  {
    id: 'a_classic_blitz_play',
    name: 'A Classic Blitz Play',
    tier: 'bronze',
    gamerscore: 10,
    hidden: false,
    category: 'combat',
    description: 'Rob an Armored Truck and escape.',
    guide:
      'Intercept a roaming Armored Truck, blow or open the rear doors, grab the cash, and lose your Wanted Level.',
  },
  {
    id: 'retail_therapy',
    name: 'Retail Therapy',
    tier: 'bronze',
    gamerscore: 20,
    hidden: false,
    category: 'combat',
    description:
      'Rob 3 shops back-to-back with your partner without losing your Wanted Level.',
    guide:
      'Bring Jason & Lucia together, hit 3 nearby convenience/liquor stores quickly in sequence while keeping your Wanted Level active.',
    mapAction: {
      filterCategoryKeys: STICK_UP_CATEGORIES,
      routeStrategy: 'shops_cluster_3',
      routeLabel: 'Route 3 Shops',
    },
  },
  {
    id: 'hot_together',
    name: 'Hot Together',
    tier: 'bronze',
    gamerscore: 20,
    hidden: false,
    category: 'combat',
    description: 'Lose a 4-star Wanted Level with your partner and escape the heat.',
    guide:
      'While paired with your partner, escalate to 4 stars, then slip out of police sight and wait until the stars clear.',
  },
  {
    id: 'gunslinger',
    name: 'Gunslinger',
    tier: 'bronze',
    gamerscore: 10,
    hidden: false,
    category: 'combat',
    description: 'Take down 5 enemies in a single use of Combat Focus.',
    guide:
      'Trigger Combat Focus during a crowded shootout (e.g., an Illegal Operation or gang ambush) and eliminate 5 targets before the meter runs out.',
    mapAction: {
      filterCategoryKeys: GANG_OP_CATEGORIES,
    },
  },
  {
    id: 'on_the_spot',
    name: 'On the Spot',
    tier: 'bronze',
    gamerscore: 15,
    hidden: false,
    category: 'combat',
    description: 'Register 10 vehicles to the Scooter Bros app.',
    guide:
      'Deliver or register 10 unique vehicles through the Scooter Bros app for on-demand delivery.',
  },
  {
    id: 'personal_best',
    name: 'Personal Best',
    tier: 'bronze',
    gamerscore: 5,
    hidden: true,
    category: 'combat',
    description: 'A partnership with mass appeal.',
    guide:
      'Max out the Strength stat (Level 4) for both Jason and Lucia simultaneously by working out at gyms.',
    mapAction: {
      filterCategoryKeys: ['native_region_gyms'],
    },
  },
  {
    id: 'actions_speak_louder',
    name: 'Actions Speak Louder',
    tier: 'bronze',
    gamerscore: 5,
    hidden: true,
    category: 'combat',
    description: 'Choices made (for better or worse).',
    guide:
      'Perform 500 cumulative actions that affect your Criminal Profile (robberies, spare/kill choices, intimidations, etc.).',
  },

  // Bronze — Location-Based Hidden / Misc Achievements (8 — Pinned on Map)
  {
    id: 'in_the_beginning',
    name: 'In The Beginning…',
    tier: 'bronze',
    gamerscore: 5,
    hidden: true,
    category: 'location',
    description: 'Enjoy a cocktail with a view on Ocean Beach.',
    guide:
      'Visit Ocean View Hotel on Shore Dr, Ocean Beach. Go through the "Rooftop Access" door past the pool, ride the elevator up to the Ocean View Rooftop Bar, buy a $10 cocktail, and drink it overlooking the beach.',
    mapLocation: {
      x: 1945.68,
      y: 653.55,
      placeName: 'Ocean View Hotel, Shore Dr, Ocean Beach',
      hint: 'Enter the "Rooftop Access" door past the pool, take the elevator to Ocean View Rooftop Bar, buy a $10 cocktail, and drink it overlooking Ocean Beach.',
    },
  },
  {
    id: 'capital_offense',
    name: 'Capital Offense',
    tier: 'bronze',
    hidden: true,
    category: 'location',
    description: 'Smash your way out of a vehicle showroom in classic style.',
    guide:
      'Visit Sunrise Premium Autos during the day with the Key Cloner (Ch. 3+), clone the key for the blue Bravado Banshee inside, and drive straight out through the glass showroom window.',
    mapLocation: {
      x: -1618.06,
      y: -1810.37,
      placeName: 'Sunrise Premium Autos, El Joven Blvd, Southside, Vice City',
      hint: 'Visit during the day with the Key Cloner (Ch. 3+), clone the key for the blue Bravado Banshee inside, and smash straight out through the glass showroom window.',
    },
  },
  {
    id: 'catch_me_if_you_can',
    name: 'Catch Me If You Can',
    tier: 'bronze',
    gamerscore: 10,
    hidden: true,
    category: 'location',
    description: 'Make an unscheduled departure at VCIA.',
    guide:
      'Break onto the tarmac at Vice City International Airport, board a passenger jet parked at a boarding bridge, taxi onto the runway, and take off.',
    mapLocation: {
      x: -2382.72,
      y: -771.99,
      placeName: 'Vice City International Airport (VCIA)',
      hint: 'Head onto the tarmac, climb into a passenger jet parked at a boarding bridge, taxi out, and take off.',
    },
  },
  {
    id: 'challenging_tank',
    name: 'Challenging Tank',
    tier: 'bronze',
    gamerscore: 10,
    hidden: true,
    category: 'location',
    description: 'Kinda hot in these Rhinos.',
    guide:
      'Infiltrate Mile Zero Air Station on Goose Key, hijack a Rhino tank inside the base, and fight back / cause chaos with it.',
    mapLocation: {
      x: -6946.06,
      y: -6393.92,
      placeName: 'Mile Zero Air Station, Goose Key',
      hint: 'Infiltrate the military base on Goose Key, hijack a Rhino tank, and fight back / cause chaos with it.',
    },
  },
  {
    id: 'bad_luck_i_guess',
    name: 'Bad Luck, I Guess',
    tier: 'bronze',
    gamerscore: 5,
    hidden: true,
    category: 'location',
    description: "Second time's the charm.",
    guide:
      'After Chapter 3, return solo as Lucia to the Payday Loans Store in Little Cuba, rob it, and escape the cops completely on foot without entering any vehicle.',
    mapLocation: {
      x: -1292.84,
      y: 443.91,
      placeName: 'Payday Loans Store, Little Cuba, Vice City',
      hint: 'After Chapter 3, return solo as Lucia, rob the Payday Loans store, and escape the cops completely on foot (no vehicles).',
    },
  },
  {
    id: 'lets_go_bowling',
    name: "Let's Go Bowling",
    tier: 'bronze',
    hidden: true,
    category: 'location',
    description: "Follow-through at the Kolt & Associates' bowling alley.",
    guide:
      'Inside Kingpin Bowling in Port Gellhorn, steal all 3 valuables — the Luxury Watch (back-left office), Gutterball Moreland 850 shotgun (near the pool table), and the back-office safe (code 0300) — then escape police.',
    mapLocation: {
      x: -6387.44,
      y: 3217.99,
      placeName: 'Kingpin Bowling, Port Gellhorn',
      hint: "Loot all 3 valuables inside Kolt & Associates' bowling alley: the Luxury Watch (back-left office), Gutterball Moreland 850 shotgun (near pool table), and the back-office safe (code 0300), then escape police.",
    },
  },
  {
    id: 'the_truth_is_out_there',
    name: 'The Truth Is Out There',
    tier: 'bronze',
    hidden: true,
    category: 'location',
    description: 'What the hell just happened?',
    guide:
      'Chapter 2+, solo, after 2:00 AM: visit the abandoned car NW of Starlet Motel in Kelly County with flashing hazards, follow the trail into the woods to the blue UFO beam, and help the woman back to her car.',
    mapLocation: {
      x: -5650.76,
      y: 5690.56,
      placeName: 'Abandoned Car NW of Starlet Motel, Kelly County',
      hint: 'Chapter 2+, solo, after 2:00 AM: approach the roadside car with flashing hazards, follow the trail into the woods to the blue UFO beam, and help the woman back to her car.',
    },
  },
  {
    id: 'ten_pin',
    name: 'Ten Pin',
    tier: 'bronze',
    hidden: true,
    category: 'location',
    description: "Bowl 'em over with a melee drive-by.",
    guide:
      'Recommended crowded spot: ride a motorbike, scooter, or bicycle along the Ocean Beach boardwalk strip and melee-kick 10 pedestrians within 60 seconds.',
    mapLocation: {
      x: 1935.03,
      y: 564.86,
      placeName: 'Ocean Beach Boardwalk, Shore Dr, Vice Beach',
      hint: 'Recommended crowded spot: ride a motorbike, scooter, or bicycle along the packed Ocean Beach strip and melee-kick 10 pedestrians within 60 seconds.',
    },
  },
];

export const TROPHIES_BY_ID = new Map<string, TrophyDef>(
  TROPHIES.map((t) => [t.id, t])
);

export const PINNED_TROPHIES = TROPHIES.filter((t) => Boolean(t.mapLocation));

export function getTrophyFilterCategories(
  trophyId: string,
  state: AppState,
  data: LoadedMapData | null
): { categoryKeys: string[]; note?: string } {
  const trophy = TROPHIES_BY_ID.get(trophyId);
  const action = trophy?.mapAction;
  if (!action) return { categoryKeys: [] };

  if (trophyId === 'dont_touch_my_deck' && data) {
    const sets = CARD_SET_CATEGORIES.map((ck) => {
      const cat = data.categoriesByKey.get(ck);
      const total = cat?.markers.length ?? 0;
      const done = cat
        ? cat.markers.filter((m) => state.completedMarkers[m.id]).length
        : 0;
      return { ck, total, remaining: Math.max(0, total - done) };
    }).filter((s) => s.total > 0);
    const doneSets = sets.filter((s) => s.remaining === 0).length;
    const needed = Math.max(0, 3 - doneSets);
    if (needed > 0) {
      const picked = sets
        .filter((s) => s.remaining > 0)
        .sort((a, b) => a.remaining - b.remaining)
        .slice(0, needed)
        .map((s) => s.ck);
      if (picked.length > 0) {
        return {
          categoryKeys: picked,
          note: `${picked.length} fastest incomplete card set${picked.length === 1 ? '' : 's'}`,
        };
      }
    }
  }

  return { categoryKeys: action.filterCategoryKeys };
}

export interface TrophyStatus {
  trophy: TrophyDef;
  completed: boolean;
  autoCompleted: boolean;
  manualCompleted: boolean;
  progressLabel?: string;
  markerId?: string;
}

export interface TrophyEvaluationSummary {
  statuses: TrophyStatus[];
  total: number;
  completedCount: number;
  pinnedCount: number;
  pinnedCompletedCount: number;
  tiers: Record<TrophyTier, { done: number; total: number }>;
}

const STORY_TROPHY_MISSIONS: Record<string, string> = {
  you_gotta_know_when_to_get_off: 'ch5_109',
  just_like_paradise: 'ch1_02',
  paradise_lost: 'ch1_25',
  tits_ass_drug_money: 'ch2_43',
  vice_city_baby: 'ch3_73',
  top_of_the_world_ma: 'ch4_100',
  trust: 'ch2_39',
  break_the_bank: 'ch3_73',
  family_matters: 'ch4_91',
  dwnfall: 'ch4_92',
  hi_jacked: 'ch4_97',
  snow_storm: 'ch5_105',
};

function evaluateSingleAuto(
  trophy: TrophyDef,
  state: AppState,
  data: LoadedMapData | null,
  snap: ProgressSnapshot
): { autoCompleted: boolean; progressLabel?: string } {
  const req = (id: string) => snap.requirements.get(id);

  if (trophy.id === 'a_long_road') {
    return {
      autoCompleted: snap.totalPercent >= 100,
      progressLabel: `${snap.totalPercent.toFixed(1)}%`,
    };
  }

  const missionId = STORY_TROPHY_MISSIONS[trophy.id];
  if (missionId) {
    return {
      autoCompleted: Boolean(state.completedMissions[missionId]),
    };
  }

  switch (trophy.id) {
    case 'cunning_stunts': {
      const cur = req('stunts')?.current ?? 0;
      return {
        autoCompleted: cur >= 250,
        progressLabel: `${Math.min(cur, 250)}/250`,
      };
    }
    case 'the_shootist': {
      const cur = req('shooting_ranges')?.current ?? 0;
      return {
        autoCompleted: cur >= 42,
        progressLabel: `${Math.min(cur, 42)}/42`,
      };
    }
    case 'maximum_withdrawal': {
      const cur = req('vaults_hit')?.current ?? 0;
      return {
        autoCompleted: cur >= 5,
        progressLabel: `${Math.min(cur, 5)}/5`,
      };
    }
    case 'dont_touch_my_deck': {
      const cur = req('collectible_card_sets')?.current ?? 0;
      return {
        autoCompleted: cur >= 3,
        progressLabel: `${Math.min(cur, 3)}/3`,
      };
    }
    case 'you_wainker': {
      const cur = req('waink_locations')?.current ?? 0;
      return {
        autoCompleted: cur >= 100,
        progressLabel: `${Math.min(cur, 100)}/100`,
      };
    }
    case 'top_fun': {
      const r = req('drone_trials');
      const cur = r?.current ?? 0;
      const target = r?.target ?? 0;
      return {
        autoCompleted: Boolean(r?.isComplete && target > 0),
        progressLabel: target > 0 ? `${Math.min(cur, target)}/${target}` : undefined,
      };
    }
    case 'earn_cash_not_kudos': {
      const cur = req('unique_races')?.current ?? 0;
      return {
        autoCompleted: cur >= 20,
        progressLabel: `${Math.min(cur, 20)}/20`,
      };
    }
    case 'stick_fiddler': {
      const done = Object.keys(state.completedVideoGames).length;
      return {
        autoCompleted: done > 0,
        progressLabel: done > 0 ? 'Done' : undefined,
      };
    }
    case 'positive_mental_attitude': {
      const cat = data?.categoriesByKey.get('native_meditations');
      if (!cat || cat.markers.length === 0) return { autoCompleted: false };
      const done = cat.markers.filter((m) => state.completedMarkers[m.id]).length;
      return {
        autoCompleted: done >= cat.markers.length,
        progressLabel: `${done}/${cat.markers.length}`,
      };
    }
    case 'pest_control': {
      let gangsHit = 0;
      for (const ck of GANG_OP_CATEGORIES) {
        const cat = data?.categoriesByKey.get(ck);
        if (cat && cat.markers.some((m) => state.completedMarkers[m.id])) {
          gangsHit += 1;
        }
      }
      return {
        autoCompleted: gangsHit >= GANG_OP_CATEGORIES.length,
        progressLabel: `${gangsHit}/${GANG_OP_CATEGORIES.length}`,
      };
    }
    case 'little_boxes': {
      const cat = data?.categoriesByKey.get('purchasable_garages');
      if (!cat || cat.markers.length === 0) return { autoCompleted: false };
      const done = cat.markers.filter((m) => state.completedMarkers[m.id]).length;
      return {
        autoCompleted: done >= 8,
        progressLabel: `${Math.min(done, 8)}/8`,
      };
    }
    case 'the_truth_is_out_there': {
      const markerId = getTrophyMarkerId(trophy.id);
      const ufoMarkerDone = Boolean(
        state.completedMarkers['native_ufo_abduction::native_ufo_abduction_abandoned_car']
      );
      return {
        autoCompleted: ufoMarkerDone || Boolean(state.completedMarkers[markerId]),
      };
    }
    default: {
      if (trophy.mapLocation) {
        const markerId = getTrophyMarkerId(trophy.id);
        return {
          autoCompleted: Boolean(state.completedMarkers[markerId]),
        };
      }
      return { autoCompleted: false };
    }
  }
}

export function evaluateTrophies(
  state: AppState,
  data: LoadedMapData | null,
  snap: ProgressSnapshot
): TrophyEvaluationSummary {
  const tiers: Record<TrophyTier, { done: number; total: number }> = {
    platinum: { done: 0, total: 0 },
    gold: { done: 0, total: 0 },
    silver: { done: 0, total: 0 },
    bronze: { done: 0, total: 0 },
  };

  // First pass: evaluate all 54 non-platinum trophies
  const nonPlatStatuses: TrophyStatus[] = [];
  let nonPlatCompleted = 0;

  for (const trophy of TROPHIES) {
    if (trophy.id === 'vice_got_a_price') continue;
    const manualCompleted = Boolean(state.completedTrophies?.[trophy.id]);
    const { autoCompleted, progressLabel } = evaluateSingleAuto(
      trophy,
      state,
      data,
      snap
    );
    const completed = manualCompleted || autoCompleted;
    if (completed) nonPlatCompleted += 1;
    nonPlatStatuses.push({
      trophy,
      completed,
      autoCompleted,
      manualCompleted,
      progressLabel,
      markerId: trophy.mapLocation ? getTrophyMarkerId(trophy.id) : undefined,
    });
  }

  const statuses: TrophyStatus[] = [];
  let completedCount = 0;
  let pinnedCount = 0;
  let pinnedCompletedCount = 0;

  const nonPlatMap = new Map(nonPlatStatuses.map((s) => [s.trophy.id, s]));

  for (const trophy of TROPHIES) {
    let status: TrophyStatus;
    if (trophy.id === 'vice_got_a_price') {
      const manualCompleted = Boolean(state.completedTrophies?.[trophy.id]);
      const autoCompleted = nonPlatCompleted >= TROPHIES.length - 1;
      status = {
        trophy,
        completed: manualCompleted || autoCompleted,
        autoCompleted,
        manualCompleted,
        progressLabel: `${nonPlatCompleted}/${TROPHIES.length - 1}`,
      };
    } else {
      status = nonPlatMap.get(trophy.id)!;
    }

    statuses.push(status);
    tiers[trophy.tier].total += 1;
    if (status.completed) {
      completedCount += 1;
      tiers[trophy.tier].done += 1;
    }
    if (trophy.mapLocation) {
      pinnedCount += 1;
      if (status.completed) pinnedCompletedCount += 1;
    }
  }

  return {
    statuses,
    total: TROPHIES.length,
    completedCount,
    pinnedCount,
    pinnedCompletedCount,
    tiers,
  };
}
