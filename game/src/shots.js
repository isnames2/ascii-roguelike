// When the Mountain Calls — screenshot scenes behind ?shot=start|play|return|end.
// One job: stage a real game state for a screenshot. Each scene plays the real rules
// forward from a fresh world for a fixed purpose, steered by a small autopilot that
// walks the shortest path (breadth-first) to what it needs, so the frame is what a
// real run looks like and the same seed always gives the same frame.

// Breadth-first search from the player to the nearest tile where isGoal is true.
// Returns the list of [dx, dy] steps, or null when nothing is reachable.
function mcBfs(world, isGoal) {
  var startKey = world.player.x + ',' + world.player.y;
  var prev = {};
  prev[startKey] = null;
  var queue = [[world.player.x, world.player.y]];
  var head = 0;
  while (head < queue.length) {
    var cur = queue[head];
    head += 1;
    var cx = cur[0];
    var cy = cur[1];
    if (isGoal(cx, cy)) {
      var path = [];
      var key = cx + ',' + cy;
      while (prev[key] !== null) {
        var step = prev[key];
        path.unshift([step[0], step[1]]);
        key = step[2];
      }
      return path;
    }
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (var d = 0; d < dirs.length; d += 1) {
      var nx = cx + dirs[d][0];
      var ny = cy + dirs[d][1];
      var nkey = nx + ',' + ny;
      if (prev[nkey] !== undefined) continue;
      if (!mcCanEnter(world, nx, ny) && !(nx === world.player.x && ny === world.player.y)) continue;
      prev[nkey] = [dirs[d][0], dirs[d][1], cx + ',' + cy];
      queue.push([nx, ny]);
    }
  }
  return null;
}

// Walk the shortest path to a goal, one real turn at a time. Random encounters that
// open on the way are answered with their safe option. A goat encounter is answered
// with a sneak and the walk goes on, unless leaveGoat asks to stop with it open.
// Returns 'arrived' when the player reaches a goal tile, 'encounter' when a goat
// encounter opens and leaveGoat is set, 'died' when the run ends, or 'stuck' when
// no path exists.
function mcWalkTo(world, isGoal, maxSteps, leaveGoat) {
  for (var i = 0; i < maxSteps; i += 1) {
    if (world.screen === 'over') return 'died';
    if (isGoal(world.player.x, world.player.y)) return 'arrived';
    if (world.encounter) {
      if (world.encounter.type === 'goat') {
        if (leaveGoat) return 'encounter';
        mcChoose(world, 2);
      } else {
        mcChoose(world, 1);
      }
      if (world.screen === 'over') return 'died';
      continue;
    }
    var path = mcBfs(world, isGoal);
    if (!path || path.length === 0) return 'stuck';
    mcStep(world, path[0][0], path[0][1]);
    if (world.screen === 'over') return 'died';
    if (world.encounter) {
      if (world.encounter.type === 'goat') {
        if (leaveGoat) return 'encounter';
        mcChoose(world, 2);
      } else {
        mcChoose(world, 1);
      }
      if (world.screen === 'over') return 'died';
    }
  }
  return isGoal(world.player.x, world.player.y) ? 'arrived' : 'stuck';
}

// Walk toward a goal for at most maxSteps turns, answering every encounter safely.
function mcWalkSome(world, isGoal, maxSteps) {
  for (var i = 0; i < maxSteps; i += 1) {
    if (world.screen !== 'play') return world.screen;
    if (isGoal(world.player.x, world.player.y)) return 'arrived';
    if (world.encounter) {
      if (world.encounter.type === 'goat') mcChoose(world, 2);
      else mcChoose(world, 1);
      continue;
    }
    var path = mcBfs(world, isGoal);
    if (!path || path.length === 0) return 'stuck';
    mcStep(world, path[0][0], path[0][1]);
  }
  return 'walked';
}

function mcAt(x, y) {
  return function (px, py) { return px === x && py === y; };
}

function mcNear(x, y) {
  return function (px, py) { return Math.max(Math.abs(px - x), Math.abs(py - y)) === 1; };
}

// Play the whole quest: gather the gear and food, reach the summit, do the quest,
// then start home. Returns the screen the game is on when the script ends.
function mcPlayQuest(world) {
  world.screen = 'play';
  // Berries at Base Camp first, then gear in route order, then the summit.
  var order = [];
  var i;
  for (i = 0; i < world.berries.length; i += 1) {
    var b = world.berries[i];
    if (mcRegionAt(b.x, b.y).id === 1) order.push({ kind: 'berry', x: b.x, y: b.y });
  }
  var gearOrder = ['crampons', 'rope', 'lantern', 'cloak'];
  for (var g = 0; g < gearOrder.length; g += 1) {
    for (i = 0; i < world.pickups.length; i += 1) {
      if (world.pickups[i].gear === gearOrder[g]) {
        order.push({ kind: 'pickup', x: world.pickups[i].x, y: world.pickups[i].y });
      }
    }
  }
  for (i = 0; i < world.berries.length; i += 1) {
    var b2 = world.berries[i];
    if (mcRegionAt(b2.x, b2.y).id !== 1) order.push({ kind: 'berry', x: b2.x, y: b2.y });
  }
  for (var o = 0; o < order.length; o += 1) {
    var goal = order[o];
    var res = mcWalkTo(world, mcAt(goal.x, goal.y), 400);
    // A goat standing on the goal waits out: let it wander off, then retry.
    for (var retry = 0; res === 'stuck' && retry < 4; retry += 1) {
      for (var w = 0; w < 3; w += 1) mcWait(world);
      if (world.screen === 'over') return 'died';
      res = mcWalkTo(world, mcAt(goal.x, goal.y), 200);
    }
    if (res === 'died') return 'died';
    if (world.screen === 'over') return 'died';
  }
  // To the summit target and use it.
  var toTarget = mcWalkTo(world, mcNear(world.target.x, world.target.y), 400);
  if (toTarget === 'died') return 'died';
  if (world.quest.key === 'beast' && world.beast && world.beast.alive) {
    mcInteract(world); // opens the beast choice
    if (world.encounter) {
      mcBeastChoose(world, world.gear.lantern ? 2 : 1);
    }
  } else {
    mcInteract(world); // relic or curse: completes the quest, starts the avalanche
  }
  return world.screen;
}

// Set `world` to the named scene and return the screen to draw over it.
function mcStageShot(name, world) {
  if (name === 'play') {
    world.screen = 'play';
    // Walk to the forest goat until its encounter opens.
    var goat = null;
    for (var i = 0; i < world.goats.length; i += 1) {
      if (mcRegionAt(world.goats[i].x, world.goats[i].y).id === 2) goat = world.goats[i];
    }
    if (goat) {
      var res = mcWalkTo(world, (function (g) {
        return function (px, py) {
          return Math.max(Math.abs(px - g.x), Math.abs(py - g.y)) === 1 && g.alive && !g.friendly;
        };
      })(goat), 300, true);
      if (res === 'encounter') return 'encounter';
      if (world.encounter) return 'encounter';
    }
    return world.screen;
  }
  if (name === 'return') {
    var played = mcPlayQuest(world);
    if (played === 'died') return world.screen;
    // Walk home past the cave onto the open ridge, the changed pass behind.
    mcWalkSome(world, function (px, py) { return mcRegionAt(px, py).id === 1; }, 30);
    return world.screen;
  }
  if (name === 'end') {
    var played2 = mcPlayQuest(world);
    if (played2 === 'died') return world.screen;
    mcWalkTo(world, function (px, py) { return mcRegionAt(px, py).id === 1; }, 400);
    return world.screen;
  }
  // 'start' (and anything else): a few steps into Base Camp, HUD on show.
  world.screen = 'play';
  mcWalkSome(world, mcAt(14, 27), 12);
  return world.screen;
}
