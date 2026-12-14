// When the Mountain Calls — the world: seeded map, rules, encounters, the avalanche.
// One job: everything that happens when the player acts. No drawing, no input here.

// ---- map layout ------------------------------------------------------------
// Rooms are 17 wide, 9 tall, in a 3x3 grid with 3-tile gaps. Room (gx, gy) has its
// top-left corner at x = 1 + gx * 20, y = 1 + gy * 12 (gy 0 is the top row, the summit;
// gy 2 is the bottom row, Base Camp). Corridors join neighbours at each room's centre
// row (horizontal) or centre column (vertical).
function mcRoomOrigin(region) {
  return { x: 1 + region.gx * 20, y: 1 + region.gy * 12 };
}

function mcRegionByGrid(gx, gy) {
  for (var i = 0; i < MC_REGIONS.length; i += 1) {
    if (MC_REGIONS[i].gx === gx && MC_REGIONS[i].gy === gy) return MC_REGIONS[i];
  }
  return MC_REGIONS[0];
}

// The region a tile belongs to (corridors count as the room they lead toward).
function mcRegionAt(x, y) {
  var gx = x < 18 ? 0 : x < 38 ? 1 : 2;
  var gy = y < 10 ? 0 : y < 22 ? 1 : 2;
  return mcRegionByGrid(gx, gy);
}

function mcRoomOf(region) {
  return mcRoomOrigin(region);
}

// ---- world construction ----------------------------------------------------

function mcNewWorld(seed) {
  var rng = mcRandom(seed);
  var quest = MC_QUESTS[Math.floor(rng() * MC_QUESTS.length)];
  var world = {
    seed: seed,
    rng: rng,
    quest: quest,
    grid: [],
    player: { x: 9, y: 29, hp: MC_PLAYER_HP, food: MC_PLAYER_FOOD, turns: 0 },
    gear: { crampons: false, rope: false, lantern: false, cloak: false },
    pickups: [],
    berries: [],
    goats: [],
    beast: null,
    target: { x: 49, y: 2 },
    questDone: false,
    avalanche: false,
    visited: {},
    log: [],
    screen: 'title',
    encounter: null,
    outcome: null,
    cause: '',
    goatCooldown: 0,
  };
  mcBuildMap(world);
  mcPlaceThings(world);
  world.visited[1] = true;
  mcLog(world, 'The guide at Base Camp told you: ' + quest.clue);
  mcLog(world, 'Reach the summit, then come home. The mountain is listening.');
  return world;
}

function mcBuildMap(world) {
  var x, y;
  // Everything starts as rock.
  for (y = 0; y < MC_ROWS; y += 1) {
    var row = [];
    for (x = 0; x < MC_COLS; x += 1) row.push('#');
    world.grid.push(row);
  }
  // Carve the nine rooms.
  for (var i = 0; i < MC_REGIONS.length; i += 1) {
    var region = MC_REGIONS[i];
    var o = mcRoomOrigin(region);
    for (y = o.y; y < o.y + 9; y += 1) {
      for (x = o.x; x < o.x + 17; x += 1) {
        world.grid[y][x] = region.floor;
      }
    }
    // Frozen Lake: shore along the bottom two rows so the hut is reachable dry.
    if (region.id === 4) {
      for (y = o.y + 7; y < o.y + 9; y += 1) {
        for (x = o.x; x < o.x + 17; x += 1) world.grid[y][x] = '.';
      }
    }
    // Goat Trail: a black chasm right across the room's middle row.
    if (region.id === 6) {
      for (x = o.x; x < o.x + 17; x += 1) world.grid[o.y + 4][x] = '!';
    }
  }
  // Carve the corridors between neighbours.
  var edges = [
    [1, 2], [2, 3], [4, 5], [5, 6], [7, 8], [8, 9], // horizontal
    [1, 4], [4, 7], [2, 5], [5, 8], [3, 6], [6, 9], // vertical
  ];
  for (var e = 0; e < edges.length; e += 1) {
    mcCarveCorridor(world, edges[e][0], edges[e][1]);
  }
  // A few pine trees in the forest, clear of the through-paths.
  var forest = mcRoomOrigin(mcRegionByGrid(1, 2));
  var treeSpots = [[3, 2], [13, 6], [5, 7], [11, 1], [8, 3]];
  for (var t = 0; t < treeSpots.length; t += 1) {
    world.grid[forest.y + treeSpots[t][1]][forest.x + treeSpots[t][0]] = 'T';
  }
}

function mcRegionById(id) {
  for (var i = 0; i < MC_REGIONS.length; i += 1) {
    if (MC_REGIONS[i].id === id) return MC_REGIONS[i];
  }
  return MC_REGIONS[0];
}

// Carve a 1-wide corridor between two neighbouring regions.
function mcCarveCorridor(world, aId, bId) {
  var a = mcRoomOf(mcRegionById(aId));
  var b = mcRoomOf(mcRegionById(bId));
  var x, y;
  if (a.y === b.y) {
    // Horizontal: same row, carve the gap at the rooms' centre row.
    y = a.y + 4;
    var x0 = Math.min(a.x, b.x) + 17;
    var x1 = Math.max(a.x, b.x) - 1;
    for (x = x0; x <= x1; x += 1) world.grid[y][x] = '.';
  } else {
    // Vertical: same column, carve the gap at the rooms' centre column.
    x = a.x + 8;
    var y0 = Math.min(a.y, b.y) + 9;
    var y1 = Math.max(a.y, b.y) - 1;
    for (y = y0; y <= y1; y += 1) world.grid[y][x] = '.';
  }
}

function mcPlaceThings(world) {
  var rng = world.rng;
  // Gear: one piece per region, at a seeded spot inside its room.
  for (var i = 0; i < MC_GEAR.length; i += 1) {
    var gear = MC_GEAR[i];
    var region = mcRegionById(gear.region);
    var o = mcRoomOrigin(region);
    var gx, gy;
    do {
      gx = o.x + 2 + Math.floor(rng() * 13);
      gy = o.y + 2 + Math.floor(rng() * 5);
    } while (world.grid[gy][gx] === '#' || world.grid[gy][gx] === '!' || world.grid[gy][gx] === 'T');
    world.pickups.push({ x: gx, y: gy, kind: 'gear', gear: gear.key, name: gear.name, glyph: gear.glyph, place: gear.place });
  }
  // Berries in the Pine Forest, a food cache on the Scree Slope, and trail
  // rations the guide left at Base Camp.
  var camp = mcRoomOrigin(mcRegionById(1));
  world.berries.push({ x: camp.x + 13, y: camp.y + 2 });
  world.berries.push({ x: camp.x + 3, y: camp.y + 6 });
  var forest = mcRoomOrigin(mcRegionById(2));
  world.berries.push({ x: forest.x + 3, y: forest.y + 6 });
  world.berries.push({ x: forest.x + 13, y: forest.y + 2 });
  var scree = mcRoomOrigin(mcRegionById(3));
  world.berries.push({ x: scree.x + 8, y: scree.y + 6 });
  // Trail rations stashed on the ridge and in the cave, for the way home.
  var ridge = mcRoomOrigin(mcRegionById(7));
  world.berries.push({ x: ridge.x + 13, y: ridge.y + 2 });
  var cave = mcRoomOrigin(mcRegionById(8));
  world.berries.push({ x: cave.x + 3, y: cave.y + 6 });
  // Two goats: one in the forest, one on the trail.
  world.goats.push({ x: forest.x + 9, y: forest.y + 4, alive: true, friendly: false });
  var trail = mcRoomOrigin(mcRegionById(6));
  world.goats.push({ x: trail.x + 4, y: trail.y + 6, alive: true, friendly: false });
  // The beast, when the quest calls for it, lairs at the summit.
  if (world.quest.key === 'beast') {
    world.beast = { x: 49, y: 2, alive: true };
  }
}

// ---- small helpers ---------------------------------------------------------

function mcTile(world, x, y) {
  if (x < 0 || y < 0 || x >= MC_COLS || y >= MC_ROWS) return '#';
  return world.grid[y][x];
}

function mcLog(world, text) {
  world.log.push(text);
  if (world.log.length > 40) world.log.shift();
}

function mcGearCount(world) {
  var n = 0;
  if (world.gear.crampons) n += 1;
  if (world.gear.rope) n += 1;
  if (world.gear.lantern) n += 1;
  if (world.gear.cloak) n += 1;
  return n;
}

function mcInDark(world) {
  return mcRegionAt(world.player.x, world.player.y).id === 8 && !world.gear.lantern;
}

function mcPickupAt(world, x, y) {
  for (var i = 0; i < world.pickups.length; i += 1) {
    if (world.pickups[i].x === x && world.pickups[i].y === y) return world.pickups[i];
  }
  return null;
}

function mcBerryAt(world, x, y) {
  for (var i = 0; i < world.berries.length; i += 1) {
    if (world.berries[i].x === x && world.berries[i].y === y) return i;
  }
  return -1;
}

function mcGoatAt(world, x, y) {
  for (var i = 0; i < world.goats.length; i += 1) {
    var g = world.goats[i];
    if (g.alive && g.x === x && g.y === y) return g;
  }
  return null;
}

function mcAdjacent(a, b) {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) === 1;
}

// Can the player step onto this tile?
function mcCanEnter(world, x, y) {
  var t = mcTile(world, x, y);
  if (t === '#' || t === 'o' || t === 'T') return false;
  if (t === '!' && !world.gear.rope) return false;
  if (mcGoatAt(world, x, y)) return false;
  if (world.beast && world.beast.alive && world.beast.x === x && world.beast.y === y) return false;
  return true;
}

// ---- the turn --------------------------------------------------------------

// One keyboard turn: try to move by (dx, dy). Returns true when a turn passed.
function mcStep(world, dx, dy) {
  if (world.screen !== 'play' || world.encounter) return false;
  var nx = world.player.x + dx;
  var ny = world.player.y + dy;
  var tile = mcTile(world, nx, ny);
  if (tile === '!' && !world.gear.rope) {
    mcLog(world, 'A black chasm. You need a rope to cross.');
    return false;
  }
  if (!mcCanEnter(world, nx, ny)) {
    if (tile === '#' || tile === 'T') mcLog(world, 'Rock. The mountain says no.');
    else if (tile === 'o') mcLog(world, 'Rubble from the avalanche. No way through.');
    return false;
  }
  world.player.x = nx;
  world.player.y = ny;
  world.player.turns += 1;
  var region = mcRegionAt(nx, ny);
  if (!world.visited[region.id]) {
    world.visited[region.id] = true;
    mcLog(world, 'Region ' + region.id + ' of 9 — ' + region.name + ': ' + region.note + '.');
  }
  mcHazards(world);
  if (world.screen !== 'play') return true; // died on the hazards
  mcPickups(world);
  if (world.encounter) return true;
  mcGoatsMove(world);
  mcRandomEncounter(world);
  mcHunger(world);
  if (world.screen !== 'play') return true;
  mcCheckWin(world);
  return true;
}

// Waiting counts as a turn too.
function mcWait(world) {
  if (world.screen !== 'play' || world.encounter) return false;
  world.player.turns += 1;
  mcHazards(world);
  if (world.screen !== 'play') return true;
  mcGoatsMove(world);
  mcHunger(world);
  return true;
}

// The dangers of the ground you stand on.
function mcHazards(world) {
  var p = world.player;
  var region = mcRegionAt(p.x, p.y);
  var tile = mcTile(world, p.x, p.y);
  var rng = world.rng;
  if (region.id === 4 && tile === '=' && !world.gear.crampons && rng() < 0.25) {
    mcHurt(world, 1, 'You slip on the black ice.');
  } else if (region.id === 7 && !world.gear.cloak) {
    mcHurt(world, 1, 'The ridge wind cuts through you.');
  } else if (region.id === 8 && !world.gear.lantern && rng() < 0.25) {
    mcHurt(world, 1, 'You stumble in the dark and crack a knee.');
  }
}

function mcHurt(world, amount, text) {
  world.player.hp -= amount;
  if (text) mcLog(world, text + ' (-' + amount + ' HP)');
  if (world.player.hp <= 0) {
    world.player.hp = 0;
    mcEndRun(world, false, text || 'wounds');
  }
}

function mcPickups(world) {
  var p = world.player;
  var pickup = mcPickupAt(world, p.x, p.y);
  if (pickup) {
    world.gear[pickup.gear] = true;
    world.pickups.splice(world.pickups.indexOf(pickup), 1);
    mcLog(world, 'Found ' + pickup.name + ' in ' + pickup.place + '. (' + mcGearCount(world) + ' of 4 gear)');
  }
  var bi = mcBerryAt(world, p.x, p.y);
  if (bi >= 0) {
    world.berries.splice(bi, 1);
    world.player.food += 1;
    mcLog(world, 'Berries. Sweet, and a little sour. (+1 food)');
  }
}

// Goats wander when you are near; a friendly one follows.
function mcGoatsMove(world) {
  var rng = world.rng;
  for (var i = 0; i < world.goats.length; i += 1) {
    var g = world.goats[i];
    if (!g.alive) continue;
    var d = Math.max(Math.abs(g.x - world.player.x), Math.abs(g.y - world.player.y));
    if (g.friendly) {
      if (d > 2) mcGoatStep(world, g, Math.sign(world.player.x - g.x), Math.sign(world.player.y - g.y));
      continue;
    }
    if (d > 8 || rng() < 0.5) continue;
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    var dir = dirs[Math.floor(rng() * dirs.length)];
    mcGoatStep(world, g, dir[0], dir[1]);
  }
  // Stepping next to a goat starts the encounter.
  for (var j = 0; j < world.goats.length; j += 1) {
    var goat = world.goats[j];
    if (goat.alive && !goat.friendly && world.goatCooldown <= 0 && mcAdjacent(world.player, goat)) {
      mcOpenEncounter(world, 'goat', goat);
      return;
    }
  }
  if (world.goatCooldown > 0) world.goatCooldown -= 1;
}

function mcGoatStep(world, goat, dx, dy) {
  var nx = goat.x + dx;
  var ny = goat.y + dy;
  if (mcTile(world, nx, ny) === '#' || mcTile(world, nx, ny) === '!' || mcTile(world, nx, ny) === 'o' || mcTile(world, nx, ny) === 'T') return;
  if (nx === world.player.x && ny === world.player.y) return;
  if (mcGoatAt(world, nx, ny)) return;
  goat.x = nx;
  goat.y = ny;
}

// Chance encounters in the dangerous regions.
function mcRandomEncounter(world) {
  if (world.encounter) return;
  var region = mcRegionAt(world.player.x, world.player.y).id;
  var rng = world.rng;
  if ((region === 3 || region === 6) && rng() < 0.07) mcOpenEncounter(world, 'rockfall', null);
  else if (region === 7 && rng() < 0.1) mcOpenEncounter(world, 'storm', null);
  else if (region === 4 && mcTile(world, world.player.x, world.player.y) === '=' && rng() < 0.08) mcOpenEncounter(world, 'icecrack', null);
}

function mcOpenEncounter(world, type, goat) {
  world.encounter = { type: type, goat: goat || null };
  world.screen = 'encounter';
  mcLog(world, MC_ENCOUNTERS[type].title + '.');
}

function mcHunger(world) {
  var p = world.player;
  if (p.turns % MC_HUNGER_TURNS === 0) {
    if (p.food > 0) {
      p.food -= 1;
      mcLog(world, 'Your stomach growls. (-1 food)');
    }
  }
  if (p.food <= 0 && p.turns % MC_STARVE_TURNS === 0) {
    mcHurt(world, 1, 'Hunger gnaws at you.');
  }
}

function mcCheckWin(world) {
  if (world.screen !== 'play') return;
  if (world.questDone && world.avalanche && mcRegionAt(world.player.x, world.player.y).id === 1) {
    mcEndRun(world, true, 'You made it home.');
  }
}

// ---- encounters ------------------------------------------------------------

function mcChoose(world, n) {
  if (!world.encounter) return;
  var type = world.encounter.type;
  var rng = world.rng;
  var p = world.player;
  if (type === 'goat') {
    var goat = world.encounter.goat;
    if (n === 1) {
      var dmg = 1 + Math.floor(rng() * 2);
      goat.alive = false;
      p.food += 1;
      mcHurt(world, dmg, null);
      mcLog(world, 'You drive the goat off with your stick. It leaves meat behind. (-' + dmg + ' HP, +1 food)');
    } else if (n === 2) {
      if (rng() < 0.7) {
        world.goatCooldown = 5;
        mcLog(world, 'You slip past on soft feet. The goat never looks up.');
      } else {
        mcHurt(world, 2, null);
        mcLog(world, 'The goat charges and butts you. (-2 HP)');
      }
    } else if (n === 3) {
      if (p.food < 1) {
        mcLog(world, 'You have no food to offer.');
        return; // stay in the encounter
      }
      p.food -= 1;
      goat.friendly = true;
      mcLog(world, 'The goat eats from your hand. It follows you now, watching the trail.');
    }
  } else if (type === 'rockfall') {
    if (n === 1) {
      mcLog(world, 'You press against the rock and wait it out. Safe.');
    } else if (n === 2) {
      if (rng() < 0.5) {
        mcHurt(world, 3, null);
        mcLog(world, 'A stone clips your shoulder as you run. (-3 HP)');
      } else {
        mcLog(world, 'You run through untouched, stones bouncing behind you.');
      }
    } else if (n === 3) {
      if (!world.gear.rope) {
        mcLog(world, 'You need a rope to climb over safely.');
        return;
      }
      p.food += 1;
      mcLog(world, 'Roped up, you climb over and find a climber’s cache. (+1 food)');
    }
  } else if (type === 'storm') {
    if (n === 1) {
      mcHurt(world, 2, null);
      mcLog(world, 'The storm takes its toll as you push through. (-2 HP)');
    } else if (n === 2) {
      if (p.food < 2) {
        mcLog(world, 'You have less than 2 food to wait on.');
        return;
      }
      p.food -= 2;
      mcLog(world, 'You huddle behind a rock and eat while the storm passes. (-2 food)');
    } else if (n === 3) {
      if (!world.gear.cloak) {
        mcLog(world, 'You have no cloak to wrap in.');
        return;
      }
      mcLog(world, 'Wrapped in your cloak, you wait out the worst of it. Safe.');
    }
  } else if (type === 'icecrack') {
    if (n === 1) {
      mcLog(world, 'You spread your weight and step carefully. The ice holds.');
    } else if (n === 2) {
      if (rng() < 0.4) {
        mcHurt(world, 3, null);
        mcLog(world, 'The ice gives way under you. (-3 HP)');
      } else {
        mcLog(world, 'You dash across the cracking ice and reach solid ground.');
      }
    } else if (n === 3) {
      if (!world.gear.crampons) {
        mcLog(world, 'You have no crampons to trust.');
        return;
      }
      mcLog(world, 'Your crampons bite. You cross the crack without a wobble.');
    }
  }
  if (world.screen === 'encounter') {
    world.encounter = null;
    world.screen = 'play';
  }
}

// ---- the quest, the avalanche, the end -------------------------------------

// Interact (E): the quest target, or the beast.
function mcInteract(world) {
  if (world.screen !== 'play' || world.encounter) return;
  var p = world.player;
  if (world.quest.key === 'beast' && world.beast && world.beast.alive && mcAdjacent(p, world.beast)) {
    world.encounter = { type: 'beast', goat: null };
    world.screen = 'encounter';
    mcLog(world, 'The beast turns its great head toward you.');
    return;
  }
  if (Math.max(Math.abs(p.x - world.target.x), Math.abs(p.y - world.target.y)) <= 1 && !world.questDone) {
    world.questDone = true;
    mcLog(world, world.quest.done);
    mcTriggerAvalanche(world);
    return;
  }
  mcLog(world, 'Nothing to do here. The mountain waits.');
}

// The beast's own choice: fight, light, or food.
function mcBeastChoose(world, n) {
  var p = world.player;
  var rng = world.rng;
  if (n === 1) {
    var dmg = 2 + Math.floor(rng() * 3);
    world.beast.alive = false;
    world.questDone = true;
    mcHurt(world, dmg, null);
    mcLog(world, 'You meet the beast blade to fang. It breaks and flees. (-' + dmg + ' HP)');
    if (world.screen === 'encounter') {
      world.encounter = null;
      world.screen = 'play';
      mcTriggerAvalanche(world);
    }
  } else if (n === 2) {
    if (!world.gear.lantern) {
      mcLog(world, 'You have no lantern to brandish.');
      return;
    }
    world.beast.alive = false;
    world.questDone = true;
    world.encounter = null;
    world.screen = 'play';
    mcLog(world, 'You lift the lantern high. The beast shrieks at the light and is gone.');
    mcTriggerAvalanche(world);
  } else if (n === 3) {
    if (p.food < 3) {
      mcLog(world, 'You need at least 3 food to feed the beast.');
      return;
    }
    p.food -= 3;
    world.beast.alive = false;
    world.questDone = true;
    world.encounter = null;
    world.screen = 'play';
    mcLog(world, 'You leave your food in a pile and back away. The beast eats, and lets you pass.');
    mcTriggerAvalanche(world);
  }
}

// The mountain answers the finished quest: the way back is not the way up.
function mcTriggerAvalanche(world) {
  world.avalanche = true;
  // Seal the two corridors into the summit with rubble.
  for (var y = 10; y <= 12; y += 1) world.grid[y][49] = 'o'; // R6-R9 corridor
  for (var x = 38; x <= 40; x += 1) world.grid[5][x] = 'o';  // R8-R9 corridor
  // A goat path cracks open along the top of the cave and the summit.
  for (var x2 = 38; x2 <= 40; x2 += 1) world.grid[8][x2] = '.';
  // Rubble scatters across the summit room.
  world.grid[4][44] = 'o';
  world.grid[6][54] = 'o';
  world.grid[3][52] = 'o';
  mcLog(world, 'The mountain answers! An avalanche seals the pass behind you — find the goat path home.');
}

// Death ends the run; the run reports its outcome.
function mcEndRun(world, won, cause) {
  world.screen = 'over';
  world.outcome = won ? 'won' : 'lost';
  world.cause = cause;
  if (won) mcLog(world, 'You made it home. The mountain let you go.');
  else mcLog(world, 'The mountain keeps you. (' + cause + ')');
}

function mcVisitedCount(world) {
  var n = 0;
  for (var k in world.visited) n += 1;
  return n;
}
