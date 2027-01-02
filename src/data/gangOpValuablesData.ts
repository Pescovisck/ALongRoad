import type { GameMarker, GangOpIntel } from '../types';

export const GANG_OP_INTEL_BY_KEY: Record<string, GangOpIntel> = {
  // The Guardia Brothers (3)
  native_operation_region_f86e5000_2985148503: {
    markerKey: 'native_operation_region_f86e5000_2985148503',
    safeCode: '8046',
    safeCodeIsNumeric: true,
    safeCodeHint: 'Listed on the upstairs strategy map at Saber Shipping Facility.',
    valuables: [
      { name: 'Office Safe', kind: 'safe', location: 'Office safe inside the boatyard' },
      { name: 'The Guardian ES18', kind: 'weapon', location: 'Engraved gold & silver burst pistol inside the boatyard' },
      { name: 'Cherry Bomb Chino', kind: 'vehicle', location: 'Parked in the boatyard' },
      { name: 'Cocaine & Loose Cash Stash', kind: 'loot', location: 'Storage tables & office' },
    ],
  },
  native_operation_region_f8738000_2409525160: {
    markerKey: 'native_operation_region_f8738000_2409525160',
    safeCode: '1965',
    safeCodeIsNumeric: true,
    safeCodeHint: 'Listed on the upstairs strategy map at Saber Shipping Facility.',
    valuables: [
      { name: 'Office Safe', kind: 'safe', location: 'Inside the main building office' },
      { name: 'Crowex Ambassador', kind: 'watch', location: 'Workbench in the room with the ladder' },
      { name: 'Guardia Brothers FRA', kind: 'weapon', location: 'Inside the old building' },
      { name: 'Nightlight Schafter', kind: 'vehicle', location: 'Unlocked in the courtyard' },
    ],
  },
  native_operation_region_f873e000_3062198557: {
    markerKey: 'native_operation_region_f873e000_3062198557',
    safeCode: '1122',
    safeCodeIsNumeric: true,
    safeCodeHint: 'Written on the board with safe codes near the stairs.',
    valuables: [
      { name: 'Office Safe', kind: 'safe', location: 'Upstairs office safe' },
      { name: 'B&G Ark Royal Ashore', kind: 'watch', location: 'Table by the stairs near the safe-codes board' },
      { name: 'Guardia Brothers VF5', kind: 'weapon', location: 'Pink camo SMG inside the shipping facility' },
      { name: 'Smuggling Manifests & Cash', kind: 'loot', location: 'Office desks' },
    ],
  },

  // The Final Chapter (4)
  native_operation_region_f8725000_3499463095: {
    markerKey: 'native_operation_region_f8725000_3499463095',
    safeCode: 'No code (Break Open)',
    safeCodeHint: 'Back-office cabinet safe can be forced open directly.',
    valuables: [
      { name: 'Back Office Safe', kind: 'safe', location: 'Office cabinet' },
      { name: 'Final Chapter Shortstraw', kind: 'weapon', location: 'Engraved sawed-off inside the garage' },
      { name: "Devil's Rope Gauntlet", kind: 'vehicle', location: 'Inside the garage — enter via the roof' },
    ],
  },
  native_operation_region_f872b000_1282442584: {
    markerKey: 'native_operation_region_f872b000_1282442584',
    safeCode: 'No code (Break Open)',
    safeCodeHint: 'Office safe can be forced open without a combination.',
    valuables: [
      { name: 'Office Safe', kind: 'safe', location: 'Inside the warehouse office' },
      { name: 'Final Chapter KVGA-12', kind: 'weapon', location: 'Full-auto shotgun inside the warehouse' },
      { name: 'Contraband Caches', kind: 'loot', location: 'Warehouse shelves & back storage' },
    ],
  },
  native_operation_region_f8730000_3284569884: {
    markerKey: 'native_operation_region_f8730000_3284569884',
    safeCode: '2121',
    safeCodeIsNumeric: true,
    safeCodeHint: 'Written on a notepad on the workbench in the downstairs back room.',
    valuables: [
      { name: 'Office Safe', kind: 'safe', location: 'Upstairs / main office' },
      { name: 'Throttler Verro', kind: 'weapon', location: 'Mezzanine bar counter' },
      { name: 'Searing Zombie Bobber', kind: 'vehicle', location: 'Foot of the stairs in the downstairs garage — bring partner for shutter' },
    ],
  },
  native_operation_region_f9510000_1864506914: {
    markerKey: 'native_operation_region_f9510000_1864506914',
    safeCode: '1982',
    safeCodeIsNumeric: true,
    safeCodeHint: 'Found in the Thirsty Wolf Bar office area.',
    valuables: [
      { name: 'Office Safe', kind: 'safe', location: 'Back office of the biker bar' },
      { name: 'Ride Free H&L .38', kind: 'weapon', location: 'Inside the biker bar' },
      { name: 'Monarch Avarus', kind: 'vehicle', location: 'Under the covered bay in the courtyard' },
    ],
  },

  // Kingfishers (3)
  native_operation_region_f8746000_2974269264: {
    markerKey: 'native_operation_region_f8746000_2974269264',
    safeCode: '6769',
    safeCodeIsNumeric: true,
    safeCodeHint: 'Unlocks the main building safe near the road.',
    valuables: [
      { name: 'Operation Safes', kind: 'safe', location: 'First building near the road, southern RV, and southern dock building' },
      { name: 'Kingfishers Akulus', kind: 'weapon', location: 'Scoped swamp-camo revolver inside the camp' },
      { name: 'Contraband & Cash', kind: 'loot', location: 'Camp trailers & dock shed' },
    ],
  },
  native_operation_region_f874d000_3212822451: {
    markerKey: 'native_operation_region_f874d000_3212822451',
    safeCode: 'No code (Break Open)',
    safeCodeHint: 'Safe can be broken open directly without a keypad code.',
    valuables: [
      { name: 'Motel Safe', kind: 'safe', location: 'Inside the main motel office/stash room' },
      { name: 'Kingfishers Laird 350', kind: 'weapon', location: 'Unique camo sniper rifle in the derelict motel' },
      { name: 'Stash Cash & Contraband', kind: 'loot', location: 'Occupied motel rooms' },
    ],
  },
  native_operation_compound_2e7a0f25: {
    markerKey: 'native_operation_compound_2e7a0f25',
    safeCode: 'No safe',
    safeCodeHint: 'Uses hidden floorboard cash and a boat lockbox instead of a wall safe.',
    valuables: [
      { name: 'Kingfishers W-22', kind: 'weapon', location: 'Swamp-camo tactical rifle inside the shacks' },
      { name: 'Floorboard Cash Stash', kind: 'loot', location: 'Main building near the window' },
      { name: 'Black Lockbox', kind: 'loot', location: 'Aboard the moored boat at the dock' },
    ],
  },

  // Kolt & Associates (5)
  native_operation_region_f8756000_2875385451: {
    markerKey: 'native_operation_region_f8756000_2875385451',
    safeCode: '6969',
    safeCodeIsNumeric: true,
    safeCodeHint: 'Shown on the intel wall map at Brooks Boatworks.',
    valuables: [
      { name: 'Operation Safe', kind: 'safe', location: 'Derelict motel stash room' },
      { name: 'Scrapper VF5C', kind: 'weapon', location: 'Suppressed graffiti SMG inside the motel' },
      { name: 'Firebug Dominator', kind: 'vehicle', location: 'Parked in the motel lot' },
      { name: 'Pills & Cash Stash', kind: 'loot', location: 'Motel rooms' },
    ],
  },
  native_operation_region_f875e000_4077901332: {
    markerKey: 'native_operation_region_f875e000_4077901332',
    safeCode: '0300',
    safeCodeIsNumeric: true,
    safeCodeHint: 'Referenced on the intel map at Brooks Boatworks (also tied to "Let\'s Go Bowling" trophy).',
    valuables: [
      { name: 'Back-Office Safe', kind: 'safe', location: 'Back office behind the lanes' },
      { name: "Crowex Octane 'Orca'", kind: 'watch', location: 'Corner table in the back-left room beside the lanes' },
      { name: 'Gutterball Moreland 850', kind: 'weapon', location: 'Near the pool table' },
    ],
  },
  native_operation_compound_56e1500e: {
    markerKey: 'native_operation_compound_56e1500e',
    safeCode: '6823',
    safeCodeIsNumeric: true,
    safeCodeHint: 'Found on the intel board/office notes inside the boatworks.',
    valuables: [
      { name: 'Office Safe', kind: 'safe', location: 'Main boatworks building' },
      { name: 'Clunker 556', kind: 'weapon', location: 'Inside the docks workshop' },
      { name: 'Smuggler Caracara', kind: 'vehicle', location: 'Parked outside the green building' },
      { name: 'Shining Sea Squalo', kind: 'vehicle', location: 'Docked by the boatworks slip' },
    ],
  },
  native_operation_compound_4a01380e: {
    markerKey: 'native_operation_compound_4a01380e',
    safeCode: 'No code (Break Open)',
    safeCodeHint: 'Pry open with a screwdriver or blow open directly.',
    valuables: [
      { name: 'Stash Safe', kind: 'safe', location: 'Inside the Port Gellhorn house' },
      { name: 'Kolt & Associates 556', kind: 'weapon', location: 'Inside the stash house' },
      { name: 'Drugs & Loose Cash', kind: 'loot', location: 'Kitchen & living room tables' },
    ],
  },
  native_operation_compound_3953cce8: {
    markerKey: 'native_operation_compound_3953cce8',
    safeCode: 'No code (Break Open)',
    safeCodeHint: 'Pry open directly without a combination.',
    valuables: [
      { name: 'Warehouse Safe', kind: 'safe', location: 'Garage office' },
      { name: 'Kolt & Associates Vatra', kind: 'weapon', location: 'Stickers/graffiti SMG inside the garage' },
      { name: 'Truth & Justice Caracara', kind: 'vehicle', location: 'East side of the main garage' },
    ],
  },

  // La Polilla Negra (2)
  native_operation_region_f8768000_3655776105: {
    markerKey: 'native_operation_region_f8768000_3655776105',
    safeCode: '1819',
    safeCodeIsNumeric: true,
    safeCodeHint: 'Check the PC on the second floor.',
    valuables: [
      { name: 'Safehouse Safe', kind: 'safe', location: 'Upstairs office' },
      { name: 'B&G Ark Royal Quantum', kind: 'watch', location: 'Desk with the monitors upstairs' },
      { name: 'La Polilla Negra VF-G1', kind: 'weapon', location: 'Gold-plated rifle inside the house' },
      { name: 'Black Moth Kamacho', kind: 'vehicle', location: 'Inside the garage' },
    ],
  },
  native_operation_compound_dfbba237: {
    markerKey: 'native_operation_compound_dfbba237',
    safeCode: '1886',
    safeCodeIsNumeric: true,
    safeCodeHint: 'Check the note on the ground-floor computer.',
    valuables: [
      { name: 'Warehouse Safe', kind: 'safe', location: 'Office area' },
      { name: 'Crowex Octane Elite', kind: 'watch', location: 'Upstairs in the northern warehouse building' },
      { name: 'La Polilla Negra KZ-59', kind: 'weapon', location: 'Engraved golden rifle inside the fish warehouse' },
    ],
  },

  // M7 / Marabunta Grande (2)
  native_operation_region_f8771000_2949232781: {
    markerKey: 'native_operation_region_f8771000_2949232781',
    safeCode: '7777',
    safeCodeIsNumeric: true,
    safeCodeHint: 'Painted on the wall near the office safe.',
    valuables: [
      { name: 'Office Safe', kind: 'safe', location: 'Inside the garage office' },
      { name: 'Marabunta Grande KZ-59', kind: 'weapon', location: 'Golden engraved rifle in the junkyard' },
      { name: 'Teniente Manana', kind: 'vehicle', location: 'Inside the garage beside the safe' },
    ],
  },
  native_operation_region_f877c000_1353467123: {
    markerKey: 'native_operation_region_f877c000_1353467123',
    safeCode: 'No code (Break Open)',
    safeCodeHint: 'Safes here can be forced open manually without a code.',
    valuables: [
      { name: 'Operation Safe', kind: 'safe', location: 'Main barn/office' },
      { name: 'Marabunta Grande Type 9', kind: 'weapon', location: 'Gold-plated machine pistol at the grow farm' },
      { name: 'Verdant Buccaneer', kind: 'vehicle', location: 'Parked in the open yard' },
      { name: 'Weed Product & Cash', kind: 'loot', location: 'Packing tables' },
    ],
  },

  // PTT Youngin$ (3)
  native_operation_region_f8781000_629595040: {
    markerKey: 'native_operation_region_f8781000_629595040',
    safeCode: 'No safe',
    safeCodeHint: 'Focus on the luxury watch and loose narcotics/cash — no locked safe.',
    valuables: [
      { name: 'B&G Ark Royal Ashore', kind: 'watch', location: 'Kitchen counter to the right of the sink' },
      { name: 'Weed, Ecstasy, Jewelry & Cash', kind: 'loot', location: 'Main rooms & kitchen' },
    ],
  },
  native_operation_region_f8785000_2781621276: {
    markerKey: 'native_operation_region_f8785000_2781621276',
    safeCode: 'No code (Break Open)',
    safeCodeHint: 'Jimmy/break open the safe directly.',
    valuables: [
      { name: 'Backroom Safe', kind: 'safe', location: 'Marked bills & cash inside the store' },
      { name: 'Eris Fresh DSG', kind: 'weapon', location: 'Custom Eris burst SMG in the warehouse' },
      { name: 'Tropical Manchez', kind: 'vehicle', location: 'Parked out back / garage' },
    ],
  },
  native_operation_region_f878b000_3753635938: {
    markerKey: 'native_operation_region_f878b000_3753635938',
    safeCode: 'No code (Break Open)',
    safeCodeHint: 'Check rooms for loose loot and force open any small stash safe.',
    valuables: [
      { name: 'Novak Laurent Argonaut', kind: 'watch', location: 'Table by the monitor in the south room' },
      { name: 'PTT Youngin$ K17', kind: 'weapon', location: 'Graffiti-painted pistol inside the community center' },
      { name: 'Cash & Contraband', kind: 'loot', location: 'Back rooms' },
    ],
  },

  // San4San (5)
  native_operation_region_f8791000_3319294701: {
    markerKey: 'native_operation_region_f8791000_3319294701',
    safeCode: '4444',
    safeCodeIsNumeric: true,
    safeCodeHint: "Sticky note on the office fridge (also matches the pink car's license plate).",
    valuables: [
      { name: 'Office Safe', kind: 'safe', location: 'Garage office' },
      { name: 'San4San KZ-59', kind: 'weapon', location: 'Custom-wrap assault rifle inside the garage' },
      { name: 'Pink Gin Tulip', kind: 'vehicle', location: 'Inside the garage — look for a way in from the roof' },
    ],
  },
  native_operation_region_f8798000_355298735: {
    markerKey: 'native_operation_region_f8798000_355298735',
    safeCode: 'No safe',
    safeCodeHint: 'No locked safe here — grab the weapon, vehicle, and floor stashes.',
    valuables: [
      { name: 'Chromium W-10', kind: 'weapon', location: 'Suppressed chrome SMG inside the house' },
      { name: 'Charred Toros', kind: 'vehicle', location: 'Parked inside the fenced yard/driveway' },
      { name: 'Floor Cash & Cocaine', kind: 'loot', location: 'Inside the trap house rooms' },
    ],
  },
  native_operation_region_f879e000_3940869760: {
    markerKey: 'native_operation_region_f879e000_3940869760',
    safeCode: 'No code (Break Open)',
    safeCodeHint: 'Audio control room safe can be pried open directly.',
    valuables: [
      { name: 'Control Room Safe', kind: 'safe', location: 'Audio control room' },
      { name: 'San4San K17', kind: 'weapon', location: 'Urban camo pistol inside the studio' },
      { name: 'Bourbon Windsor', kind: 'vehicle', location: 'Parked on the photo set inside the studio' },
    ],
  },
  native_operation_region_f87a5000_3391322078: {
    markerKey: 'native_operation_region_f87a5000_3391322078',
    safeCode: 'No code (Break Open)',
    safeCodeHint: 'Small ground-floor apartment safe can be broken open by hand.',
    valuables: [
      { name: 'Apartment Safe', kind: 'safe', location: 'Ground-floor apartment' },
      { name: 'San4San Gorse 425', kind: 'weapon', location: 'Rose-gold shotgun inside the apartment' },
      { name: 'Cash & Narcotics', kind: 'loot', location: 'Living area' },
    ],
  },
  native_operation_region_f9517000_1421519766: {
    markerKey: 'native_operation_region_f9517000_1421519766',
    safeCode: '4124',
    safeCodeIsNumeric: true,
    safeCodeHint: 'Back-room notepad hint; safe is across the street upstairs behind the 3rd door on the right.',
    valuables: [
      { name: 'Upstairs Safe', kind: 'safe', location: 'Across the street upstairs, behind the 3rd door on the right' },
      { name: 'Sneaker Stock & Cash', kind: 'loot', location: 'Storage racks & counter' },
    ],
  },

  // Other Criminals (13)
  native_criminal_compound_28173bc2: {
    markerKey: 'native_criminal_compound_28173bc2',
    safeCode: 'No code (Break Open)',
    safeCodeHint: 'Break open directly in the office.',
    valuables: [
      { name: 'Office Safe', kind: 'safe', location: 'Main office — high cash payout' },
      { name: 'Bloodbath Phoenix', kind: 'vehicle', location: 'In the service bay next to the engine hoist' },
    ],
  },
  native_criminal_compound_4058221e: {
    markerKey: 'native_criminal_compound_4058221e',
    safeCode: 'No code (Break Open)',
    safeCodeHint: 'Both second-floor armory safes can be broken open directly without a code.',
    valuables: [
      { name: 'Two Armory Safes', kind: 'safe', location: '2nd-floor armory, first door right at top of stairs' },
      { name: 'Kingpin Heathen', kind: 'weapon', location: 'Inside the 2nd-floor armory' },
      { name: 'Royal Ruby Emerus', kind: 'vehicle', location: 'Unlocked in the garage near the mansion entrance' },
    ],
  },
  native_criminal_compound_4b3cabc3: {
    markerKey: 'native_criminal_compound_4b3cabc3',
    safeCode: 'No code (Break Open)',
    safeCodeHint: 'Pry open the raised-office safe directly.',
    valuables: [
      { name: 'Raised Office Safe', kind: 'safe', location: 'Northwest end of the main warehouse' },
      { name: 'Chronic Vatra', kind: 'weapon', location: 'Inside the grow warehouse' },
      { name: 'Cultivator Sandking', kind: 'vehicle', location: 'Parked inside the warehouse' },
    ],
  },
  native_criminal_compound_5fe3c3ea: {
    markerKey: 'native_criminal_compound_5fe3c3ea',
    safeCode: '9256',
    safeCodeIsNumeric: true,
    safeCodeHint: 'Displayed on the white office laptop on the upper level.',
    valuables: [
      { name: 'Office Safe', kind: 'safe', location: 'Safe room in the Balsero warehouse' },
      { name: "Crowex Octane 'Midas'", kind: 'watch', location: 'Table behind the safe room' },
      { name: 'GRX 556', kind: 'weapon', location: 'Camo assault rifle inside the warehouse' },
      { name: 'Gunrunner Kamacho', kind: 'vehicle', location: 'Inside the warehouse garage' },
    ],
  },
  native_criminal_compound_7fc09fac: {
    markerKey: 'native_criminal_compound_7fc09fac',
    safeCode: 'No code (Break Open)',
    safeCodeHint: 'Backroom safe can be forced open manually.',
    valuables: [
      { name: 'Backroom Safe', kind: 'safe', location: 'Hidden behind the barbershop front' },
      { name: 'Weed & Cash Stash', kind: 'loot', location: 'Grow & packing backroom' },
    ],
  },
  native_criminal_compound_865ff13b: {
    markerKey: 'native_criminal_compound_865ff13b',
    safeCode: 'No code (Break Open)',
    safeCodeHint: 'Break open the back-office safe directly.',
    valuables: [
      { name: 'Back Office Safe', kind: 'safe', location: 'Tucked behind the alley garage door, back office' },
      { name: 'Zodiac Nipper .38', kind: 'weapon', location: 'Inside the hidden ecstasy lab' },
      { name: 'Lab Contraband', kind: 'loot', location: 'Worktables' },
    ],
  },
  native_criminal_compound_aac2bafb: {
    markerKey: 'native_criminal_compound_aac2bafb',
    safeCode: 'No code (Break Open)',
    safeCodeHint: 'Safe in the hidden meth room can be broken open directly.',
    valuables: [
      { name: 'Meth Room Safe', kind: 'safe', location: 'Hidden operation room behind the gas station' },
      { name: 'Pills, Adrenaline & Cash', kind: 'loot', location: 'Lab tables' },
    ],
  },
  native_criminal_compound_c41c3def: {
    markerKey: 'native_criminal_compound_c41c3def',
    safeCode: '5800',
    safeCodeIsNumeric: true,
    safeCodeHint: 'Check the Site Office ledger if it varies.',
    valuables: [
      { name: 'Site Office Safe', kind: 'safe', location: 'Steel safe inside the Site Office' },
      { name: 'Quarter Mile ES9', kind: 'weapon', location: 'Suppressed pistol in the storage compound' },
      { name: 'Purple Drank Emerus', kind: 'vehicle', location: 'Inside an open shipping container — use gate controls to drive out' },
    ],
  },
  native_criminal_compound_c6168629: {
    markerKey: 'native_criminal_compound_c6168629',
    safeCode: 'No code (Break Open)',
    safeCodeHint: 'Break open the office safe near the storage area.',
    valuables: [
      { name: 'Office Safe', kind: 'safe', location: 'Office room near storage — high cash payout' },
      { name: 'Hostile Super400', kind: 'weapon', location: 'Graffiti semi-auto shotgun inside the derelict lab' },
    ],
  },
  native_criminal_compound_ca5c31e9: {
    markerKey: 'native_criminal_compound_ca5c31e9',
    safeCode: 'No code (Break Open)',
    safeCodeHint: 'Interact directly to pry open the filing-cabinet safe.',
    valuables: [
      { name: 'Back-Office Safe', kind: 'safe', location: 'On the filing cabinet behind Three Sheets Liquor' },
      { name: 'Hidden Wall-Vent Cash', kind: 'loot', location: 'Talk to the red parrot in the yard for the vent cash hint' },
    ],
  },
  native_criminal_compound_d8e66f3b: {
    markerKey: 'native_criminal_compound_d8e66f3b',
    safeCode: 'Randomized',
    safeCodeHint: 'Changes per session — read the sticky note on the packing table next to the prep bowls inside the boathouse/basement.',
    valuables: [
      { name: 'Floor Safe', kind: 'safe', location: 'Inside the boathouse / basement stash room' },
      { name: 'Cocaine Bricks', kind: 'loot', location: 'Boathouse worktables' },
      { name: 'Cash Bag', kind: 'loot', location: 'On the bow of the docked getaway boat' },
    ],
  },
  native_criminal_compound_e1be0096: {
    markerKey: 'native_criminal_compound_e1be0096',
    safeCode: 'No code (Break Open)',
    safeCodeHint: 'Force open the safe directly against the wall.',
    valuables: [
      { name: 'Main Building Safe', kind: 'safe', location: 'Near the computer against the wall' },
      { name: 'Shroom Packs & Cash', kind: 'loot', location: 'Farmhouse & outbuildings' },
    ],
  },
  native_criminal_compound_fb08eb6e: {
    markerKey: 'native_criminal_compound_fb08eb6e',
    safeCode: 'No code (Break Open)',
    safeCodeHint: 'Back-room safe opens directly without a code.',
    doorCode: '1426',
    doorCodeHint: 'Staff/back door inside Palmis Liquor (get from cashier or enter via back shutters).',
    valuables: [
      { name: 'Backroom Safe', kind: 'safe', location: 'Behind Palmis Liquor — main key valuable' },
      { name: 'Imported Contraband', kind: 'loot', location: 'Back storage room' },
    ],
  },

  // Additional Illegal Operations (2)
  native_criminal_compound_c51852ed: {
    markerKey: 'native_criminal_compound_c51852ed',
    safeCode: 'No code (Break Open)',
    safeCodeHint: 'Force open or inspect back office for local notes.',
    valuables: [
      { name: 'Back-Office Safe & Pill Stash', kind: 'safe', location: 'Hidden back room behind the pro shop' },
    ],
  },
  native_criminal_compound_2654c81a: {
    markerKey: 'native_criminal_compound_2654c81a',
    safeCode: 'No code (Break Open)',
    safeCodeHint: 'Check nearby staging tables/notes and force open stash containers.',
    valuables: [
      { name: 'Contraband Packages & Cash', kind: 'loot', location: 'Drop-off staging area near the prison perimeter' },
    ],
  },
};

export function getGangOpIntel(marker: GameMarker): GangOpIntel | null {
  return GANG_OP_INTEL_BY_KEY[marker.key] ?? null;
}
