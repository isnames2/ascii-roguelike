// When the Mountain Calls — configuration: map size, regions, quests, gear, encounters.
// One job: every number and name the rest of the game reads. No logic here.

var MC_COLS = 60;
var MC_ROWS = 34;
var MC_TILE_W = 14;
var MC_TILE_H = 18;
var MC_MAP_W = MC_COLS * MC_TILE_W;      // 840
var MC_MAP_H = MC_ROWS * MC_TILE_H;      // 612
var MC_CANVAS_W = 1280;
var MC_CANVAS_H = 800;

// The nine regions of the pass, in a 3x3 grid. id is the region number the HUD shows (1-9).
// grid x/y are the room's cell in the 3x3 layout; theme colours the room's floor.
var MC_REGIONS = [
  { id: 1, name: 'Base Camp',    gx: 0, gy: 2, floor: ',', floorColor: '#6b7c4a', note: 'tents and a fire' },
  { id: 2, name: 'Pine Forest',  gx: 1, gy: 2, floor: ',', floorColor: '#3f6b3a', note: 'tall pines, berries' },
  { id: 3, name: 'Scree Slope',  gx: 2, gy: 2, floor: '.', floorColor: '#7a6a55', note: 'loose rock' },
  { id: 4, name: 'Frozen Lake',  gx: 0, gy: 1, floor: '=', floorColor: '#7fb3d5', note: 'black ice' },
  { id: 5, name: 'Old Shrine',   gx: 1, gy: 1, floor: '.', floorColor: '#8a7a5a', note: 'a weathered shrine' },
  { id: 6, name: 'Goat Trail',   gx: 2, gy: 1, floor: '.', floorColor: '#8a7f6a', note: 'a narrow ledge' },
  { id: 7, name: 'Windy Ridge',  gx: 0, gy: 0, floor: '*', floorColor: '#aab6c4', note: 'biting wind' },
  { id: 8, name: 'Dark Cave',    gx: 1, gy: 0, floor: '.', floorColor: '#4a4458', note: 'no light gets in' },
  { id: 9, name: 'Summit',       gx: 2, gy: 0, floor: '^', floorColor: '#c8ccd4', note: 'the top of the world' },
];

// One quest per seed. target is always region 9; the clue names it truly.
var MC_QUESTS = [
  {
    key: 'relic',
    title: 'Recover the Sunstone',
    target: 'the summit shrine',
    clue: 'The Sunstone sleeps in the summit shrine, past the dark cave.',
    done: 'You lift the Sunstone. It is warm as a coal.',
    verb: 'Take the Sunstone',
  },
  {
    key: 'curse',
    title: 'Break the Curse',
    target: 'the summit bell',
    clue: 'The cursed bell hangs at the summit. Ring it once, and the mountain lets go.',
    done: 'The bell rings once. The curse lifts like fog.',
    verb: 'Ring the bell',
  },
  {
    key: 'beast',
    title: 'Drive Out the Beast',
    target: 'the beast’s lair',
    clue: 'The beast lairs at the summit. It fears light, food, and a steady blade.',
    done: 'The beast is gone from the pass. The mountain is quiet.',
    verb: 'Face the beast',
  },
];

// Gear found in the pass. Each gates one danger; each is found in one region.
var MC_GEAR = [
  { key: 'crampons', name: 'Crampons', glyph: 'Y', region: 2, place: 'a hollow log', blurb: 'Spikes for the ice.' },
  { key: 'rope',     name: 'Rope',     glyph: 'S', region: 3, place: 'a climber’s cache', blurb: 'For the chasm.' },
  { key: 'lantern',  name: 'Lantern',  glyph: 'o', region: 5, place: 'the shrine shelf', blurb: 'Light for the dark cave.' },
  { key: 'cloak',    name: 'Warm Cloak', glyph: 'C', region: 4, place: 'the ice-fishing hut', blurb: 'Against the ridge wind.' },
];

// Ordinary encounters: a real choice, with a real cost, every time.
var MC_ENCOUNTERS = {
  goat: {
    title: 'A mountain goat',
    text: 'A shaggy goat blocks the trail, horns lowered. It is hungry, and so are you.',
    options: [
      { key: '1', label: 'Fight it', hint: 'lose 1-2 HP, gain 1 food' },
      { key: '2', label: 'Sneak past', hint: 'quiet… usually' },
      { key: '3', label: 'Offer food', hint: 'spend 1 food, it follows you' },
    ],
  },
  rockfall: {
    title: 'Rockfall!',
    text: 'Stones clatter down the slope above you. The trail ahead is a shower of rock.',
    options: [
      { key: '1', label: 'Take cover', hint: 'safe, costs a turn' },
      { key: '2', label: 'Run through', hint: 'fast, or 3 HP' },
      { key: '3', label: 'Climb over', hint: 'needs rope, find a cache' },
    ],
  },
  storm: {
    title: 'A white-out storm',
    text: 'Wind slams snow sideways. You can barely see your own boots.',
    options: [
      { key: '1', label: 'Push through', hint: 'lose 2 HP' },
      { key: '2', label: 'Wait it out', hint: 'lose 2 food' },
      { key: '3', label: 'Wrap in your cloak', hint: 'safe with the cloak' },
    ],
  },
  icecrack: {
    title: 'The ice cracks',
    text: 'A black line races across the ice under your feet. The lake is listening.',
    options: [
      { key: '1', label: 'Step carefully', hint: 'slow and safe' },
      { key: '2', label: 'Dash across', hint: 'fast, or a cold dunk' },
      { key: '3', label: 'Trust your crampons', hint: 'safe with crampons' },
    ],
  },
};

var MC_PLAYER_HP = 20;
var MC_PLAYER_FOOD = 5;
var MC_HUNGER_TURNS = 30;   // one food every 30 turns
var MC_STARVE_TURNS = 10;   // at 0 food, one HP every 10 turns
