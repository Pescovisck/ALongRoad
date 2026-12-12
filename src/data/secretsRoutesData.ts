import type { SecretRouteDef } from '../types';
import { CARD_SET_CATEGORIES, STUNT_CATEGORIES } from './checklistData';

export const SECRET_ROUTES: SecretRouteDef[] = [
  // 1. Ordered Multi-Step Easter Egg Mysteries (strict sequential order)
  {
    id: 'secret_vice_city_portal',
    section: 'ordered_mysteries',
    title: 'Vice City Portal — Malibu Club & Kent Paul',
    subtitle: 'Badger R&D Tower → 12 LPL Substations → Reactor 2',
    badge: '14 Steps',
    categoryKeys: ['native_vice_city_portal'],
    ordered: true,
    orderedMarkerKeys: [
      'native_vice_city_portal_tower',
      'native_vice_city_portal_substation_01',
      'native_vice_city_portal_substation_02',
      'native_vice_city_portal_substation_03',
      'native_vice_city_portal_substation_04',
      'native_vice_city_portal_substation_05',
      'native_vice_city_portal_substation_06',
      'native_vice_city_portal_substation_07',
      'native_vice_city_portal_substation_08',
      'native_vice_city_portal_substation_09',
      'native_vice_city_portal_substation_10',
      'native_vice_city_portal_substation_11',
      'native_vice_city_portal_substation_12',
      'native_vice_city_portal_reactor',
    ],
    summary:
      'Flip the lever upstairs at Badger R&D Tower, then visit all 12 LPL substations in strict sequence (spelling LIFE IS PASSING ME BY) pressing each exact button or lever before entering Reactor 2.',
    requirementsNote: 'Solo • No Fast Travel • Reactor 2: 19:00–06:00',
    rewardNote: "Tommy Vercetti's Hawaiian Shirt + Malibu Zombie Bobber",
    icon: 'easter_eggs_blip',
    color: '#c084fc',
  },
  {
    id: 'secret_ghost_ship',
    section: 'ordered_mysteries',
    title: 'Ghost Ship & Cursed Knife',
    subtitle: 'St. Lucia Lighthouse → Journal House → Wreck',
    badge: '3 Steps',
    categoryKeys: ['easter_eggs_ghost_ship'],
    ordered: true,
    orderedMarkerKeys: [
      'easter_egg_ghost_ship_lighthouse',
      'easter_egg_ghost_ship_journal',
      'easter_egg_ghost_ship_wreck',
    ],
    summary:
      'Visit St. Lucia Lighthouse after 10 PM, read the journal by the fireplace, dive to the sunken wreck for the Cursed Knife, then return to the top of the lighthouse before dawn with binoculars.',
    requirementsNote: 'After 22:00 + Boat with Scuba Gear',
    rewardNote: 'Cursed Knife + Ghost Ship sighting',
    icon: 'easter_eggs_blip',
    color: '#38bdf8',
  },
  {
    id: 'secret_presidential_bunkers',
    section: 'ordered_mysteries',
    title: 'Presidential Bunkers',
    subtitle: 'Memorial → Little Cuba Apt → Sharktooth Island → Big Pine Bunker',
    badge: '4 Steps',
    categoryKeys: ['native_presidential_bunkers'],
    ordered: true,
    orderedMarkerKeys: [
      'native_presidential_bunkers_memorial',
      'native_presidential_bunkers_apartment',
      'native_presidential_bunkers_sharktooth',
      'native_presidential_bunkers_big_pine',
    ],
    summary:
      'Speak with Jose Bermudez at the memorial, check the Little Cuba apartment recording, unlock Sharktooth Island Bunker (010317, safe 2975), and open Big Pine Bunker via the tree keypad (085355).',
    requirementsNote: 'Codes: 010317 (Safe 2975) & 085355',
    rewardNote: 'Free Tank + Project Rumba Focus Boost',
    icon: 'easter_eggs_blip',
    color: '#facc15',
  },
  {
    id: 'secret_ufo_abduction',
    section: 'ordered_mysteries',
    title: 'UFO Abduction Mystery',
    subtitle: 'Abandoned Car (or S. Gellhorn Alt) → Sleep Dream → Hamlet Bunker',
    badge: '3 Steps',
    categoryKeys: ['native_ufo_abduction'],
    ordered: true,
    orderedMarkerKeys: [
      'native_ufo_abduction_abandoned_car',
      'native_ufo_abduction_gellhorn',
      'ufo_abduction_hamlet_bunker',
    ],
    summary:
      'Approach the flashing lights solo at night (South Gellhorn is an alternate abduction spot). After your first abduction, sleep as the same character and examine Earth in the dream for the Hamlet Bunker code.',
    requirementsNote: 'Nighttime • Solo • Sleep after Step 1',
    rewardNote: 'Permanent Health, Stamina & Focus boosts',
    icon: 'easter_eggs_blip',
    color: '#22e8cd',
  },
  {
    id: 'secret_grayson_mystery',
    section: 'ordered_mysteries',
    title: 'Grayson Mystery (Pet Sematary)',
    subtitle: "Marlin's Bait Shop → Ledford Motorcycles → Benson Rentals",
    badge: '3 Steps',
    categoryKeys: ['grayson_ghost_cat'],
    ordered: true,
    orderedMarkerKeys: [
      'grayson_ghost_cat_benson_rentals',
      'grayson_ghost_cat_ledford',
      'grayson_mystery_interior',
    ],
    summary:
      "Spot the black ghost cat near Marlin's Bait Shop and Ledford Motorcycles, unlock Benson Rentals for the Zombie Deer tattoo magazine, then follow the cat to the Pet Cemetery.",
    requirementsNote: 'Nighttime (after 21:00)',
    rewardNote: 'Unlocks Zombie Deer Tattoo Magazine',
    icon: 'easter_eggs_blip',
    color: '#fb7185',
  },
  {
    id: 'secret_circles_of_hell',
    section: 'ordered_mysteries',
    title: 'Circles of Hell',
    subtitle: 'Circles of Hell House → Bonfire Campsite',
    badge: '2 Steps',
    categoryKeys: ['easter_eggs_circles_of_hell'],
    ordered: true,
    orderedMarkerKeys: [
      'easter_egg_hellhouse',
      'easter_egg_circles_of_hell_camp',
    ],
    summary:
      'Visit the garage at night from Chapter 2 onward, speak with Beelzebub and Dave, ride with them to the campsite, focus on the bonfire, and check beside the carved throne.',
    requirementsNote: 'Nighttime • Chapter 2+',
    icon: 'easter_eggs_blip',
    color: '#ff4d4f',
  },
  {
    id: 'secret_giant_crab',
    section: 'ordered_mysteries',
    title: 'Giant Crab Research Station',
    subtitle: 'Pelican Valley Station → Boathouse',
    badge: '2 Steps',
    categoryKeys: ['native_crab_research_station'],
    ordered: true,
    orderedMarkerKeys: [
      'native_crab_research_station_laboratory',
      'native_crab_research_station_boathouse',
    ],
    summary:
      'Restore power behind the Pelican Valley research station, log into the PC (CLEAVES), crack the safe (0072), and open the nearby boathouse (0212).',
    requirementsNote: 'PC: CLEAVES • Safe: 0072 • Boathouse: 0212',
    rewardNote: 'Crabshack VF5 SMG + $10k+ Marked Bills',
    icon: 'easter_eggs_blip',
    color: '#fb923c',
  },
  {
    id: 'secret_skunk_ape',
    section: 'ordered_mysteries',
    title: 'Skunk Ape Mystery',
    subtitle: "Cottonmouth Lake → Kirk's Flyer → Hunter's Camper",
    badge: '3 Steps',
    categoryKeys: ['native_skunk_ape_mystery'],
    ordered: true,
    orderedMarkerKeys: [
      'native_skunk_ape_mystery_cottonmouth',
      'native_skunk_ape_mystery_skeeters',
      'easter_egg_skunk_ape_camper',
    ],
    summary:
      "Investigate the swamp trail south of Cottonmouth Lake, inspect Kirk's flyer at Skeeter's in Hamlet, and listen to the abandoned camper phone recording in Pelican Valley.",
    icon: 'easter_eggs_blip',
    color: '#4ade80',
  },
  {
    id: 'secret_moreau_mysteries',
    section: 'ordered_mysteries',
    title: 'Moreau Mysteries & Stone Hills Logbook',
    subtitle: 'Moreau Watchtower → Abandoned Mine → Stone Hills Shed',
    badge: '3 Steps',
    categoryKeys: ['native_moreau_mysteries'],
    ordered: true,
    orderedMarkerKeys: [
      'native_moreau_mysteries_watchtower',
      'native_moreau_mysteries_mine',
      'easter_egg_stone_hills_logbook',
    ],
    summary:
      'Inspect the fire lookout cabin above Moreau, explore the bone-filled mine entrance, and unlock the Stone Hills shed below the tower with code 69185 (read everything before leaving — the shed locks permanently afterward).',
    requirementsNote: 'Shed code: 69185',
    icon: 'easter_eggs_blip',
    color: '#eab308',
  },
  {
    id: 'secret_dexter',
    section: 'ordered_mysteries',
    title: 'Dexter Locations',
    subtitle: "Trinity Apartments Rooftop → Dexter's Garage",
    badge: '2 Steps',
    categoryKeys: ['easter_eggs_dexter'],
    ordered: true,
    orderedMarkerKeys: [
      'easter_egg_dexter_rooftop',
      'easter_egg_dexter_garage',
    ],
    summary:
      'Climb the outside stairs of Trinity Apartments for the rooftop toolbox reference, then inspect the Surfside Drive garage with plastic sheeting and tables inside.',
    icon: 'easter_eggs_blip',
    color: '#f43f5e',
  },

  // 2. Standalone Easter Eggs Tour (TSP Shortest-Path)
  {
    id: 'secret_misc_easter_eggs',
    section: 'easter_egg_tour',
    title: 'All 29 Standalone Easter Eggs Tour',
    subtitle: 'Shortest-path sightseeing loop across Leonida',
    badge: '29 Stops',
    categoryKeys: ['easter_eggs_misc'],
    ordered: false,
    summary:
      "Includes Arthur Morgan's RDR2 Hat, Lawton Mario Block (Jason & Lucia caps), Scarface Sunlite Motel (noon), Spaceship House UFO (2 AM), Domestobot, Vercetti Gnome, Frampton Bunker (3612), Manhunt Hyde Island, and more.",
    icon: 'easter_eggs_blip',
    color: '#a855f7',
  },

  // 3. Bonus / True 100% Collectible Routes (TSP Shortest-Path)
  {
    id: 'bonus_standout_vehicles',
    section: 'bonus_collectibles',
    title: 'All 35 Standout Vehicles',
    subtitle: 'Unique fixed-location vehicles across Leonida',
    badge: '35 Stops',
    categoryKeys: ['standout_vehicles'],
    ordered: false,
    summary:
      'Shortest-path tour of all 35 fixed Standout Vehicles on the map. Not required for the official 100% trophy, great for filling your garage.',
    icon: 'standout_vehicles_blip',
    color: '#facc15',
  },
  {
    id: 'bonus_murals_art',
    section: 'bonus_collectibles',
    title: '1010 Murals & Geographies of Trash',
    subtitle: '5 1010 Murals + 112 Street Art collectibles',
    badge: '117 Stops',
    categoryKeys: ['native_1010_murals', 'native_ahol_street_art'],
    ordered: false,
    summary:
      'Complete every 1010 Mural and Geographies of Trash street-art piece across Leonida in one optimized loop.',
    icon: 'ahol_street_art_blip',
    color: '#a3e635',
  },
  {
    id: 'bonus_doubloons',
    section: 'bonus_collectibles',
    title: 'All 99 Doubloons',
    subtitle: 'Hidden pirate coins around Leonida',
    badge: '99 Stops',
    categoryKeys: ['native_doubloons'],
    ordered: false,
    summary:
      'Collect every Doubloon not covered by the official 100% checklist.',
    icon: 'kentons_treasures_blip',
    color: '#eab308',
  },
  {
    id: 'bonus_meteorites',
    section: 'bonus_collectibles',
    title: 'All 312 Meteorites',
    subtitle: 'Full meteorite field sweep',
    badge: '312 Stops',
    categoryKeys: ['native_meteorites'],
    ordered: false,
    summary:
      'Shortest-path route across all 312 Meteorite spawns for true completionists.',
    icon: 'meteorites_blip',
    color: '#f97316',
  },
  {
    id: 'bonus_kenton_relics',
    section: 'bonus_collectibles',
    title: "All 41 Kenton's Relics",
    subtitle: 'Collectible relics tied to Kenton across Leonida',
    badge: '41 Stops',
    categoryKeys: ['native_kenton_relics'],
    ordered: false,
    summary:
      "Gather all 41 of Kenton's Relics scattered across Leonida's coasts, islands, and shipwrecks.",
    icon: 'kentons_treasures_blip',
    color: '#f59e0b',
  },
  {
    id: 'bonus_kirk_effigies',
    section: 'bonus_collectibles',
    title: "All 9 Kirk's Effigies",
    subtitle: 'Hidden effigy locations across Leonida',
    badge: '9 Stops',
    categoryKeys: ['kirk_effigy'],
    ordered: false,
    summary:
      "Track down all 9 of Kirk's Effigies across Leonida in one short loop.",
    icon: 'blip_mission_kirk',
    color: '#fb7185',
  },
  {
    id: 'bonus_scoop_containers',
    section: 'bonus_collectibles',
    title: 'All 309 Scoop Containers',
    subtitle: 'Full Scoop Container sweep',
    badge: '309 Stops',
    categoryKeys: ['native_scoop_containers'],
    ordered: false,
    summary:
      'Optimized route through all 309 Scoop Containers across Leonida.',
    icon: 'scoop_containers_blip',
    color: '#2dd4bf',
  },
  {
    id: 'bonus_all_cards',
    section: 'bonus_collectibles',
    title: 'True 100%: All 18 Collectible Card Sets',
    subtitle: 'Finish the 3 skipped sets (18/18 sets total)',
    badge: 'All 18 Sets',
    categoryKeys: CARD_SET_CATEGORIES,
    ordered: false,
    summary:
      'Official 100% only requires 15 of 18 sets. Use this route after hitting 100% to collect every remaining card across all 18 sets.',
    icon: 'jack_of_hearts_blip',
    color: '#f472b6',
  },
  {
    id: 'bonus_true_100_cleanup',
    section: 'bonus_collectibles',
    title: 'True 100%: Remaining Stunts, Flamingos & Hoops',
    subtitle: 'Clear the 97 skipped stunts, 25 flamingos & 10 hoops',
    badge: 'All Remaining',
    categoryKeys: [
      ...STUNT_CATEGORIES,
      'native_cocaine_flamingos',
      'native_world_basketball_hoops',
    ],
    ordered: false,
    summary:
      'Sweep every remaining Stunt (397/397), Cocaine Flamingo (125/125), and Basketball Hoop (100/100) after finishing the official 100% trophy.',
    icon: 'stunt_jumps_blip',
    color: '#ff9f1c',
  },
];

export function findOrderedSecretByCategory(
  categoryKey: string
): SecretRouteDef | undefined {
  return SECRET_ROUTES.find(
    (r) => r.ordered && r.categoryKeys.includes(categoryKey)
  );
}

export function findOrderedSecretByCategories(
  categoryKeys: string[]
): SecretRouteDef | undefined {
  if (categoryKeys.length === 0) return undefined;
  const inputSet = new Set(categoryKeys);
  return SECRET_ROUTES.find(
    (r) =>
      r.ordered &&
      r.categoryKeys.length === inputSet.size &&
      r.categoryKeys.every((k) => inputSet.has(k))
  );
}
