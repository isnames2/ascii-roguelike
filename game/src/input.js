// When the Mountain Calls — input: keyboard only. One job: turn keys into actions.
// Actions the game loop reads: move dx/dy, wait, interact, choose 1/2/3, confirm, restart.

var MC_KEYMAP = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  K: [0, -1], J: [0, 1], H: [-1, 0], L: [1, 0],
};

function mcCreateInput() {
  var queue = [];
  var held = {};

  function onKey(event) {
    var key = event.key;
    if (key === ' ' || key.indexOf('Arrow') === 0) event.preventDefault();
    if (event.repeat) return;
    if (MC_KEYMAP[key]) {
      queue.push({ kind: 'move', dx: MC_KEYMAP[key][0], dy: MC_KEYMAP[key][1] });
    } else if (key === '.' || key === ' ') {
      queue.push({ kind: 'wait' });
    } else if (key === 'e' || key === 'E') {
      queue.push({ kind: 'use' });
    } else if (key === '1' || key === '2' || key === '3') {
      queue.push({ kind: 'choose', n: Number(key) });
    } else if (key === 'Enter') {
      queue.push({ kind: 'confirm' });
    } else if (key === 'r' || key === 'R') {
      queue.push({ kind: 'restart' });
    }
    void held;
  }

  document.addEventListener('keydown', onKey);

  return {
    // Take and clear the queued actions.
    take: function () {
      var out = queue;
      queue = [];
      return out;
    },
  };
}
