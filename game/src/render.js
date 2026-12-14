// When the Mountain Calls — the renderer: canvas drawing only. One job: paint the state.
// Layout: map on the left (840 x 612), message log under it, HUD panel on the right.

var MC_HUD_X = MC_MAP_W; // 840
var MC_LOG_Y = MC_MAP_H; // 612

var MC_TILE_COLORS = {
  '#': '#7d8798',
  '.': '#a89f8d',
  ',': '#8fae62',
  '=': '#9cc8ea',
  '*': '#dfe9f4',
  '^': '#cdd2dd',
  '!': '#0a0a0f',
  'o': '#8a7c66',
  'T': '#3f8a37',
};

function mcCreateRenderer(canvas) {
  var ctx = canvas.getContext('2d');
  canvas.width = MC_CANVAS_W;
  canvas.height = MC_CANVAS_H;

  function draw(world, screen) {
    ctx.fillStyle = '#0b0e13';
    ctx.fillRect(0, 0, MC_CANVAS_W, MC_CANVAS_H);
    if (screen === 'title') {
      drawTitle(world);
      return;
    }
    drawMap(world);
    drawLog(world);
    drawHud(world);
    if (screen === 'encounter' && world.encounter) drawEncounter(world);
    if (screen === 'over') drawOver(world);
  }

  // Sight radius: the whole pass reads at a glance, except the dark cave, where
  // it shrinks to 3 without a lantern and 12 with one.
  function sightRadius(world) {
    var region = mcRegionAt(world.player.x, world.player.y).id;
    if (region === 8) return world.gear.lantern ? 12 : 3;
    return 40;
  }

  function inSight(world, x, y) {
    var dx = Math.abs(x - world.player.x);
    var dy = Math.abs(y - world.player.y);
    return Math.max(dx, dy) <= sightRadius(world);
  }

  function tileGlyph(world, x, y) {
    var t = mcTile(world, x, y);
    return t;
  }

  function drawMap(world) {
    ctx.font = '14px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (var y = 0; y < MC_ROWS; y += 1) {
      for (var x = 0; x < MC_COLS; x += 1) {
        var cx = x * MC_TILE_W + MC_TILE_W / 2;
        var cy = y * MC_TILE_H + MC_TILE_H / 2;
        var t = mcTile(world, x, y);
        if (!inSight(world, x, y)) {
          ctx.fillStyle = '#05070a';
          ctx.fillRect(x * MC_TILE_W, y * MC_TILE_H, MC_TILE_W, MC_TILE_H);
          continue;
        }
        // Floor tint by region, glyph on top.
        var region = mcRegionAt(x, y);
        if (t === '#' || t === 'T') {
          ctx.fillStyle = '#12161f';
          ctx.fillRect(x * MC_TILE_W, y * MC_TILE_H, MC_TILE_W, MC_TILE_H);
        } else {
          ctx.fillStyle = '#171e2a';
          ctx.fillRect(x * MC_TILE_W, y * MC_TILE_H, MC_TILE_W, MC_TILE_H);
        }
        ctx.fillStyle = MC_TILE_COLORS[t] || '#8a8578';
        if (t === '!') {
          ctx.fillStyle = '#000000';
          ctx.fillRect(x * MC_TILE_W, y * MC_TILE_H, MC_TILE_W, MC_TILE_H);
          ctx.fillStyle = '#2a2f3a';
        }
        ctx.fillText(t, cx, cy);
        void region;
      }
    }
    // Pickups and berries.
    for (var i = 0; i < world.pickups.length; i += 1) {
      var pk = world.pickups[i];
      if (!inSight(world, pk.x, pk.y)) continue;
      ctx.fillStyle = '#ffd34d';
      ctx.fillText(pk.glyph, pk.x * MC_TILE_W + MC_TILE_W / 2, pk.y * MC_TILE_H + MC_TILE_H / 2);
    }
    for (var b = 0; b < world.berries.length; b += 1) {
      var berry = world.berries[b];
      if (!inSight(world, berry.x, berry.y)) continue;
      ctx.fillStyle = '#e85d75';
      ctx.fillText('%', berry.x * MC_TILE_W + MC_TILE_W / 2, berry.y * MC_TILE_H + MC_TILE_H / 2);
    }
    // The quest target: shrine, bell, or beast.
    if (!world.questDone) {
      var tg = world.quest.key === 'beast' ? '&' : world.quest.key === 'curse' ? 'B' : '?';
      if (inSight(world, world.target.x, world.target.y)) {
        ctx.fillStyle = '#ff5d5d';
        ctx.fillText(tg, world.target.x * MC_TILE_W + MC_TILE_W / 2, world.target.y * MC_TILE_H + MC_TILE_H / 2);
      }
    }
    // The beast itself.
    if (world.beast && world.beast.alive && inSight(world, world.beast.x, world.beast.y)) {
      ctx.fillStyle = '#ff5d5d';
      ctx.fillText('&', world.beast.x * MC_TILE_W + MC_TILE_W / 2, world.beast.y * MC_TILE_H + MC_TILE_H / 2);
    }
    // Goats.
    for (var g = 0; g < world.goats.length; g += 1) {
      var goat = world.goats[g];
      if (!goat.alive || !inSight(world, goat.x, goat.y)) continue;
      ctx.fillStyle = goat.friendly ? '#7ddb8a' : '#d8cdb4';
      ctx.fillText('g', goat.x * MC_TILE_W + MC_TILE_W / 2, goat.y * MC_TILE_H + MC_TILE_H / 2);
    }
    // The player.
    ctx.fillStyle = '#ffe066';
    ctx.fillText('@', world.player.x * MC_TILE_W + MC_TILE_W / 2, world.player.y * MC_TILE_H + MC_TILE_H / 2);
  }

  function drawLog(world) {
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(0, MC_LOG_Y, MC_MAP_W, MC_CANVAS_H - MC_LOG_Y);
    ctx.strokeStyle = '#2a3242';
    ctx.beginPath();
    ctx.moveTo(0, MC_LOG_Y + 0.5);
    ctx.lineTo(MC_MAP_W, MC_LOG_Y + 0.5);
    ctx.stroke();
    ctx.font = '15px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    var lines = world.log.slice(-6);
    for (var i = 0; i < lines.length; i += 1) {
      ctx.fillStyle = i === lines.length - 1 ? '#e8e4d8' : '#8a8f9a';
      ctx.fillText('> ' + lines[i], 12, MC_LOG_Y + 10 + i * 26, MC_MAP_W - 24);
    }
  }

  function wrapText(text, maxChars) {
    var words = text.split(' ');
    var lines = [];
    var cur = '';
    for (var i = 0; i < words.length; i += 1) {
      var next = cur ? cur + ' ' + words[i] : words[i];
      if (next.length > maxChars && cur) {
        lines.push(cur);
        cur = words[i];
      } else {
        cur = next;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function drawHud(world) {
    var x0 = MC_HUD_X;
    var w = MC_CANVAS_W - MC_HUD_X;
    ctx.fillStyle = '#10141c';
    ctx.fillRect(x0, 0, w, MC_CANVAS_H);
    ctx.strokeStyle = '#2a3242';
    ctx.beginPath();
    ctx.moveTo(x0 + 0.5, 0);
    ctx.lineTo(x0 + 0.5, MC_CANVAS_H);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    var x = x0 + 18;
    var y = 18;
    function heading(text) {
      ctx.font = 'bold 13px monospace';
      ctx.fillStyle = '#7fa3c7';
      ctx.fillText(text, x, y);
      y += 24;
    }
    function line(text, color) {
      ctx.font = '15px monospace';
      ctx.fillStyle = color || '#d8d4c8';
      ctx.fillText(text, x, y);
      y += 24;
    }
    function para(text) {
      var lines = wrapText(text, 26);
      for (var i = 0; i < lines.length; i += 1) line(lines[i], '#b9b3a4');
    }
    heading('WHEN THE MOUNTAIN CALLS');
    var region = mcRegionAt(world.player.x, world.player.y);
    line('Seed ' + world.seed);
    line('Region ' + region.id + ' of 9 — ' + region.name);
    y += 8;
    heading('QUEST');
    line(world.quest.title, '#ffd34d');
    para(world.quest.clue);
    y += 8;
    heading('GEAR  (' + mcGearCount(world) + ' of 4)');
    for (var i = 0; i < MC_GEAR.length; i += 1) {
      var gear = MC_GEAR[i];
      var owned = world.gear[gear.key];
      line((owned ? '[x] ' : '[ ] ') + gear.name, owned ? '#7ddb8a' : '#6a6f7a');
    }
    y += 8;
    heading('YOU');
    // HP bar.
    ctx.font = '15px monospace';
    ctx.fillStyle = '#d8d4c8';
    ctx.fillText('HP ' + world.player.hp + '/' + MC_PLAYER_HP, x, y);
    ctx.fillStyle = '#3a2020';
    ctx.fillRect(x + 130, y + 3, 150, 12);
    ctx.fillStyle = world.player.hp > 6 ? '#c94f4f' : '#e8a13c';
    ctx.fillRect(x + 130, y + 3, Math.max(0, 150 * world.player.hp / MC_PLAYER_HP), 12);
    y += 28;
    line('Food ' + world.player.food + '    Turns ' + world.player.turns);
    line(world.questDone ? 'Quest done — go home!' : 'The summit waits.', world.questDone ? '#7ddb8a' : '#b9b3a4');
    if (world.avalanche) line('The pass has changed.', '#e8a13c');
    y += 16;
    heading('HOW TO PLAY');
    line('Move  arrows / WASD / HJKL', '#8a8f9a');
    line('Wait  . or Space', '#8a8f9a');
    line('Use   E at the shrine / bell', '#8a8f9a');
    line('Choose  1 / 2 / 3', '#8a8f9a');
    y = MC_CANVAS_H - 48;
    ctx.font = '12px monospace';
    ctx.fillStyle = '#5a606e';
    ctx.fillText('All art: original ASCII,', x, y);
    ctx.fillText('drawn in code. No assets.', x, y + 18);
  }

  function drawEncounter(world) {
    var enc = world.encounter;
    var def;
    var title;
    var text;
    var options;
    if (enc.type === 'beast') {
      title = 'The beast of the summit';
      text = 'It rises from its lair, twice your height, breath like a forge. It fears light, food, and a steady blade.';
      options = [
        { key: '1', label: 'Fight it', hint: 'lose 2-4 HP' },
        { key: '2', label: 'Brandish your lantern', hint: 'safe with the lantern' },
        { key: '3', label: 'Offer food', hint: 'spend 3 food' },
      ];
    } else {
      def = MC_ENCOUNTERS[enc.type];
      title = def.title;
      text = def.text;
      options = def.options;
    }
    var bw = 620;
    var bh = 260;
    var bx = (MC_MAP_W - bw) / 2;
    var by = (MC_MAP_H - bh) / 2;
    ctx.fillStyle = 'rgba(5, 7, 10, 0.82)';
    ctx.fillRect(0, 0, MC_MAP_W, MC_MAP_H);
    ctx.fillStyle = '#171d29';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#e8a13c';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.lineWidth = 1;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = 'bold 20px monospace';
    ctx.fillStyle = '#ffd34d';
    ctx.fillText(title, bx + 24, by + 20);
    ctx.font = '16px monospace';
    ctx.fillStyle = '#d8d4c8';
    var lines = wrapText(text, 44);
    for (var i = 0; i < lines.length; i += 1) ctx.fillText(lines[i], bx + 24, by + 58 + i * 24);
    for (var o = 0; o < options.length; o += 1) {
      var oy = by + 120 + o * 40;
      ctx.font = 'bold 17px monospace';
      ctx.fillStyle = '#7ddb8a';
      ctx.fillText(options[o].key + '.', bx + 24, oy);
      ctx.fillStyle = '#e8e4d8';
      ctx.fillText(options[o].label, bx + 56, oy);
      ctx.font = '15px monospace';
      ctx.fillStyle = '#8a8f9a';
      ctx.fillText(options[o].hint, bx + 56, oy + 22);
    }
  }

  function drawTitle(world) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#0b0e13';
    ctx.fillRect(0, 0, MC_CANVAS_W, MC_CANVAS_H);
    var art = [
      '        /\\        ',
      '       /  \\       ',
      '      / /\\ \\      ',
      '     / /  \\ \\     ',
      '    / /    \\ \\    ',
      '   /_/  /\\  \\_\\   ',
      '  /    /  \\    \\  ',
      ' /____/    \\____\\ ',
    ];
    ctx.font = '22px monospace';
    ctx.fillStyle = '#c8ccd4';
    for (var i = 0; i < art.length; i += 1) {
      ctx.fillText(art[i], MC_CANVAS_W / 2, 60 + i * 30);
    }
    ctx.font = 'bold 44px monospace';
    ctx.fillStyle = '#ffe066';
    ctx.fillText('WHEN THE MOUNTAIN CALLS', MC_CANVAS_W / 2, 330);
    ctx.font = '20px monospace';
    ctx.fillStyle = '#b9b3a4';
    ctx.fillText('An ASCII roguelike of one pass, nine regions, and a long way home.', MC_CANVAS_W / 2, 400);
    ctx.fillStyle = '#ffd34d';
    ctx.fillText('Quest: ' + world.quest.title, MC_CANVAS_W / 2, 448);
    ctx.fillStyle = '#8a8f9a';
    ctx.font = '17px monospace';
    ctx.fillText(world.quest.clue, MC_CANVAS_W / 2, 482);
    ctx.fillStyle = '#e8e4d8';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('Press ENTER to climb', MC_CANVAS_W / 2, 560);
    ctx.font = '16px monospace';
    ctx.fillStyle = '#8a8f9a';
    ctx.fillText('Move: arrows / WASD / HJKL    Wait: .    Use: E    Choose: 1 / 2 / 3', MC_CANVAS_W / 2, 620);
    ctx.fillText('Seed ' + world.seed + '  ·  All art: original ASCII, drawn in code. No external assets.', MC_CANVAS_W / 2, 660);
  }

  function drawOver(world) {
    ctx.fillStyle = 'rgba(5, 7, 10, 0.88)';
    ctx.fillRect(0, 0, MC_CANVAS_W, MC_CANVAS_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    var won = world.outcome === 'won';
    ctx.font = 'bold 40px monospace';
    ctx.fillStyle = won ? '#7ddb8a' : '#e85d5d';
    ctx.fillText(won ? 'YOU MADE IT HOME' : 'THE MOUNTAIN KEEPS YOU', MC_CANVAS_W / 2, 180);
    ctx.font = '20px monospace';
    ctx.fillStyle = '#d8d4c8';
    ctx.fillText(won ? world.quest.done : world.cause, MC_CANVAS_W / 2, 250);
    ctx.font = '18px monospace';
    ctx.fillStyle = '#b9b3a4';
    var stats = [
      'Quest: ' + world.quest.title + (world.questDone ? ' — done' : ' — undone'),
      'Regions visited: ' + mcVisitedCount(world) + ' of 9     Turns: ' + world.player.turns,
      'Gear found: ' + mcGearCount(world) + ' of 4     Food left: ' + world.player.food + '     HP left: ' + world.player.hp,
      'Seed ' + world.seed,
    ];
    for (var i = 0; i < stats.length; i += 1) {
      ctx.fillText(stats[i], MC_CANVAS_W / 2, 320 + i * 34);
    }
    ctx.font = 'bold 22px monospace';
    ctx.fillStyle = '#ffe066';
    ctx.fillText('Press R to climb again', MC_CANVAS_W / 2, 520);
    ctx.font = '15px monospace';
    ctx.fillStyle = '#5a606e';
    ctx.fillText('All art: original ASCII, drawn in code. No external assets.', MC_CANVAS_W / 2, 580);
  }

  return { draw: draw };
}
