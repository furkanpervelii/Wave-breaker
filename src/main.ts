import './styles/main.css';
import { INFINITE_OVERDRIVE_CARDS, UPGRADE_CARDS } from './data/cards';
import { AudioEngine } from './engine/audio';
import { RankedClient } from './engine/multiplayer';
import { CanvasRenderer } from './engine/renderer';
import { GameSimulation, InputState } from './engine/simulation';
import { loadSaveData } from './engine/storage';
import { UIController } from './ui/controller';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const renderer = new CanvasRenderer(canvas);
const audio = new AudioEngine();
const initialSave = loadSaveData();
audio.setEnabled(initialSave.settings.audioEnabled);

const input: InputState = {
  up: false,
  down: false,
  left: false,
  right: false,
  joyX: 0,
  joyY: 0,
  dashPressed: false,
  mouseDown: false,
  mouseScreenX: window.innerWidth / 2,
  mouseScreenY: window.innerHeight / 2,
};

let viewportW = window.innerWidth;
let viewportH = window.innerHeight;

function handleResize(): void {
  viewportW = window.innerWidth;
  viewportH = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.resize(viewportW, viewportH, dpr);
}
handleResize();
window.addEventListener('resize', handleResize);

let ui!: UIController;
let ranked!: RankedClient;
let lastRunWasRanked = false;

const sim = new GameSimulation(audio, initialSave, {
  onPhaseChange: (phase) => {
    ui.setPhase(phase);
    if (phase === 'paused') {
      ui.showPauseBuild(sim.pickedCards, [...UPGRADE_CARDS, ...INFINITE_OVERDRIVE_CARDS]);
    }
    if (phase === 'title') {
      ranked.leaveRanked();
      ui.setRankedVisible(false);
    }
  },
  onLevelUpChoices: (cards, rerollsLeft, level) => {
    ui.showLevelUp(cards, rerollsLeft, level, sim.synergyCounts);
  },
  onAutoUpgradePicked: (card, level) => {
    ui.showAutoUpgradeToast(card, level);
  },
  onRunEnd: (summary) => {
    const wasRanked = sim.isMultiplayer;
    ranked.leaveRanked();
    ui.showRunSummary(summary, wasRanked);
    ui.setRankedVisible(false);
  },
  onLocalShoot: (shot) => {
    ranked.sendShoot(shot);
  },
  onPvpHit: (targetId, damage) => {
    ranked.sendPvpHit(targetId, damage);
  },
});

ranked = new RankedClient({
  onError: (msg) => {
    window.alert(msg);
  },
  onRankedJoined: (myId, spawn, snapshot) => {
    lastRunWasRanked = true;
    sim.updateSaveData(ui.getSave());
    sim.startRankedRun(spawn, snapshot, myId);
    ui.updateRankedBoard(snapshot, myId);
  },
  onRankedSnapshot: (snapshot, myId) => {
    if (!sim.isMultiplayer) return;
    sim.applyRankedSnapshot(snapshot, myId);
    ui.updateRankedBoard(snapshot, myId);
  },
  onPeerShoot: (shot) => {
    if (sim.isMultiplayer) sim.spawnPeerProjectile(shot);
  },
  onIncomingPvpHit: (fromName, damage) => {
    if (sim.isMultiplayer) sim.applyIncomingPvpHit(fromName, damage);
  },
  onPvpKillReward: (victimName, bonusScore) => {
    if (sim.isMultiplayer) sim.addPvpKillBonus(victimName, bonusScore);
  },
  onDisconnected: () => {
    ui.setRankedVisible(false);
  },
});

ui = new UIController(initialSave, {
  onStartRun: () => {
    audio.unlock();
    ranked.leaveRanked();
    ui.setRankedVisible(false);
    lastRunWasRanked = false;
    sim.updateSaveData(ui.getSave());
    sim.startRun();
  },
  onStartRanked: () => {
    audio.unlock();
    const save = ui.getSave();
    ranked.joinRanked(save.playerName, save.selectedLoadout, save.equippedSkin);
  },
  onPause: () => sim.pause(),
  onResume: () => sim.resume(),
  onQuitRun: () => sim.quitToGameOver(),
  onReturnToHub: () => sim.returnToTitle(),
  onChooseCard: (index) => sim.chooseCard(index),
  onReroll: () => sim.rerollCards(),
  onSaveChanged: (save) => {
    sim.updateSaveData(save);
  },
});

document.getElementById('btn-play-again')!.addEventListener(
  'click',
  (e) => {
    if (lastRunWasRanked) {
      e.stopImmediatePropagation();
      audio.unlock();
      const save = ui.getSave();
      ranked.joinRanked(save.playerName, save.selectedLoadout, save.equippedSkin);
    }
  },
  true
);

ui.setPhase('title');

// Keyboard input
window.addEventListener('keydown', (e) => {
  const code = e.code;

  if (code === 'KeyW' || code === 'ArrowUp') input.up = true;
  if (code === 'KeyS' || code === 'ArrowDown') input.down = true;
  if (code === 'KeyA' || code === 'ArrowLeft') input.left = true;
  if (code === 'KeyD' || code === 'ArrowRight') input.right = true;

  if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
    if (sim.phase === 'playing') {
      e.preventDefault();
      input.dashPressed = true;
    }
  }

  if (code === 'Escape') {
    if (sim.phase === 'playing') {
      sim.pause();
    } else if (sim.phase === 'paused') {
      sim.resume();
    }
  }

  if (code === 'KeyQ' || code === 'KeyE') {
    if (sim.phase === 'playing') {
      sim.triggerWaveBreakerUltimate();
    }
  }

  if (code === 'KeyM') {
    ui.toggleMute();
  }

  if (code === 'KeyH' && (sim.phase === 'playing' || sim.phase === 'title')) {
    ui.toggleGuideCard();
  }

  if (sim.phase === 'levelup') {
    if (code === 'Digit1' || code === 'Numpad1') sim.chooseCard(0);
    else if (code === 'Digit2' || code === 'Numpad2') sim.chooseCard(1);
    else if (code === 'Digit3' || code === 'Numpad3') sim.chooseCard(2);
    else if (code === 'KeyR') sim.rerollCards();
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'KeyW' || code === 'ArrowUp') input.up = false;
  if (code === 'KeyS' || code === 'ArrowDown') input.down = false;
  if (code === 'KeyA' || code === 'ArrowLeft') input.left = false;
  if (code === 'KeyD' || code === 'ArrowRight') input.right = false;
});

window.addEventListener('blur', () => {
  input.up = false;
  input.down = false;
  input.left = false;
  input.right = false;
  input.mouseDown = false;
  input.joyX = 0;
  input.joyY = 0;
  if (sim.phase === 'playing') {
    sim.pause();
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && sim.phase === 'playing') {
    sim.pause();
  }
});

canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  input.mouseDown = true;
  input.mouseScreenX = e.clientX;
  input.mouseScreenY = e.clientY;
});

window.addEventListener('pointermove', (e) => {
  input.mouseScreenX = e.clientX;
  input.mouseScreenY = e.clientY;
});

window.addEventListener('pointerup', () => {
  input.mouseDown = false;
});

// Mobil Sanal Joystick & Atılma Butonu
const joyZone = document.getElementById('joystick-zone')!;
const joyBase = document.getElementById('joystick-base')!;
const joyKnob = document.getElementById('joystick-knob')!;
const btnMobileDash = document.getElementById('btn-mobile-dash')!;
let activeJoyPointerId: number | null = null;
const JOY_MAX_RADIUS = 44;

function updateJoystickFromPoint(clientX: number, clientY: number): void {
  const rect = joyBase.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const dx = clientX - cx;
  const dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  const clamped = Math.min(JOY_MAX_RADIUS, dist);
  const angle = Math.atan2(dy, dx);
  const kx = Math.cos(angle) * clamped;
  const ky = Math.sin(angle) * clamped;

  const sens = ui.getSave().settings.joystickSensitivity ?? 1.0;
  joyKnob.style.transform = `translate(${kx}px, ${ky}px)`;
  input.joyX = Math.max(-1, Math.min(1, (kx / JOY_MAX_RADIUS) * sens));
  input.joyY = Math.max(-1, Math.min(1, (ky / JOY_MAX_RADIUS) * sens));
}

function resetJoystick(): void {
  activeJoyPointerId = null;
  input.joyX = 0;
  input.joyY = 0;
  joyKnob.style.transform = 'translate(0px, 0px)';
}

joyZone.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  audio.unlock();
  activeJoyPointerId = e.pointerId;
  joyZone.setPointerCapture(e.pointerId);
  updateJoystickFromPoint(e.clientX, e.clientY);
});

joyZone.addEventListener('pointermove', (e) => {
  if (e.pointerId !== activeJoyPointerId) return;
  e.stopPropagation();
  updateJoystickFromPoint(e.clientX, e.clientY);
});

joyZone.addEventListener('pointerup', (e) => {
  if (e.pointerId === activeJoyPointerId) resetJoystick();
});

joyZone.addEventListener('pointercancel', (e) => {
  if (e.pointerId === activeJoyPointerId) resetJoystick();
});

btnMobileDash.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  audio.unlock();
  if (sim.phase === 'playing') {
    input.dashPressed = true;
  }
});

const triggerUltClick = (e: Event) => {
  e.stopPropagation();
  audio.unlock();
  sim.triggerWaveBreakerUltimate();
};
document.getElementById('btn-ult-hud')?.addEventListener('click', triggerUltClick);
document.getElementById('btn-mobile-ult')?.addEventListener('pointerdown', triggerUltClick);

// Main animation loop
let lastTime = performance.now();
let hudTick = 0;
let netTick = 0;

function frame(now: number): void {
  // Bir sonraki kareyi en başta planla: beklenmeyen bir hata döngüyü asla dondurmasın
  requestAnimationFrame(frame);
  const rawDt = (now - lastTime) / 1000;
  lastTime = now;

  try {
    sim.step(rawDt, input, viewportW, viewportH);
    renderer.render(sim);

    hudTick += rawDt;
    if (sim.phase === 'playing' && hudTick >= 0.05) {
      hudTick = 0;
      ui.updateHud(sim.getHudSnapshot());
    }

    netTick += rawDt;
    if (sim.isMultiplayer && sim.phase === 'playing' && netTick >= 0.1) {
      netTick = 0;
      ranked.sendState({
        x: sim.player.x,
        y: sim.player.y,
        aimAngle: sim.player.aimAngle,
        hp: sim.player.stats.hp,
        maxHp: sim.player.stats.maxHp,
        kills: sim.kills,
        level: sim.level,
        visualScale: sim.getPlayerVisualScale(),
        score: sim.getRankedScore(),
      });
    }
  } catch (err) {
    console.error('[DALGA KIRICI] Kare hatası:', err);
  }
}

requestAnimationFrame(frame);
