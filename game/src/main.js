// When the Mountain Calls — boot and the one loop. One job: wire input, world and
// renderer together. The game moves between four screens: title, play, encounter and over.
//
// ?seed=N fixes the mountain. ?shot=start|play|return|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.

var mcParams = new URLSearchParams(window.location.search);
var mcShot = mcParams.get('shot');
var mcSeedParam = Number.parseInt(mcParams.get('seed') || '', 10);
var mcSeed = Number.isInteger(mcSeedParam) ? mcSeedParam : Math.floor(Math.random() * 4294967296);

var mcCanvas = document.getElementById('game');
var mcStatus = document.getElementById('status');
var mcWorld = mcNewWorld(mcSeed);
var mcRenderer = mcCreateRenderer(mcCanvas);

function mcAnnounce(message) {
  mcStatus.textContent = message;
}

function mcRunShot(name) {
  var screen = mcStageShot(name, mcWorld);
  var painted = 0;
  function paint() {
    mcRenderer.draw(mcWorld, screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function mcRunGame() {
  var input = mcCreateInput();
  var screen = 'title';
  mcWorld.screen = 'title';

  function startGame() {
    mcWorld = mcNewWorld(mcSeed);
    mcWorld.screen = 'play';
    screen = 'play';
    mcAnnounce('Playing. ' + mcWorld.quest.title + '.');
  }

  function handleActions() {
    var actions = input.take();
    for (var i = 0; i < actions.length; i += 1) {
      var a = actions[i];
      if (screen === 'title' && a.kind === 'confirm') {
        startGame();
      } else if (screen === 'over' && a.kind === 'restart') {
        startGame();
      } else if (screen === 'play' && a.kind === 'move') {
        mcStep(mcWorld, a.dx, a.dy);
        screen = mcWorld.screen;
      } else if (screen === 'play' && a.kind === 'wait') {
        mcWait(mcWorld);
        screen = mcWorld.screen;
      } else if (screen === 'play' && a.kind === 'use') {
        mcInteract(mcWorld);
        screen = mcWorld.screen;
      } else if (screen === 'encounter' && a.kind === 'choose') {
        if (mcWorld.encounter && mcWorld.encounter.type === 'beast') mcBeastChoose(mcWorld, a.n);
        else mcChoose(mcWorld, a.n);
        screen = mcWorld.screen;
      }
    }
  }

  function frame() {
    requestAnimationFrame(frame);
    handleActions();
    mcRenderer.draw(mcWorld, screen);
    if (mcWorld.screen === 'over') screen = 'over';
    if (mcWorld.screen === 'encounter') screen = 'encounter';
    if (mcWorld.screen === 'play') screen = 'play';
  }

  mcAnnounce('When the Mountain Calls. Press Enter to climb.');
  requestAnimationFrame(frame);
}

if (mcShot) mcRunShot(mcShot);
else mcRunGame();
