'use strict';
/* LAST AIR — The Sinking Porthole Room.
   Chain: read gauges 4-7-2 -> Lock 1 keypad -> locker -> CRANK ->
   Lock 2 valve dial (needle to green) -> GOLD KEY -> Lock 3 hatch -> daylight.
   Mouse + keyboard, WebAudio bleeps, 5:00 of air, rising water. No network. */
const $ = (id) => document.getElementById(id);
const CODE = '472';            // AIR 4, DEPTH 7, PRESSURE 2 — in plain sight
const DIAL_STEPS = 8, DIAL_TARGET = 3; // needle angles, green zone at step 3
const AIR_SECONDS = 300;

let S; // state
function freshState() {
  return { lock1: false, crank: false, dial: 0, lock2: false, key: false,
           lock3: false, won: false, dead: false, pad: '', hints: 0,
           left: AIR_SECONDS, started: Date.now() };
}
S = freshState();

/* ---------- tiny WebAudio synth (no files) ---------- */
let AC = null;
function tone(freq, dur = 0.12, type = 'sine', delay = 0, vol = 0.16) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const t = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(AC.destination); o.start(t); o.stop(t + dur);
  } catch (e) { /* sound is a bonus, never a blocker */ }
}
const sfx = {
  key: () => tone(880, 0.07, 'square', 0, 0.07),
  good: () => { tone(659, .14); tone(988, .2, 'sine', .12); },
  bad: () => tone(160, .25, 'sawtooth', 0, .12),
  clunk: () => { tone(90, .3, 'triangle', 0, .3); tone(523, .16, 'sine', .18); },
  crank: () => { tone(220, .09, 'square', 0, .09); tone(294, .09, 'square', .1, .09); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .34, 'triangle', i * .16, .2)),
};

/* ---------- rendering state into the one frame ---------- */
function say(text) { $('message').textContent = text; }
function light(id, on) { $(id).setAttribute('fill', on ? '#2ecc71' : '#ef233c'); }
function slot(id, got, pop) {
  const el = $(id); el.classList.toggle('got', got);
  if (pop && got) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
}
function render(popSlot) {
  light('lock1Light', S.lock1); light('lock2Light', S.lock2); light('lock3Light', S.lock3);
  $('keypadReadout').textContent = S.lock1 ? '4 7 2 ✓' : (S.pad.padEnd(3, '_').split('').join(' '));
  $('lockerShut').style.display = S.lock1 ? 'none' : '';
  $('crankInLocker').style.display = (S.lock1 && !S.crank) ? '' : 'none';
  $('lockerWord').textContent = S.crank ? 'EMPTY' : S.lock1 ? 'TAKE THE CRANK!' : 'SEALED';
  $('valveShut').style.display = S.lock2 ? 'none' : '';
  $('goldKey').style.display = (S.lock2 && !S.key) ? '' : 'none';
  $('needle').style.transform = `rotate(${S.dial * (360 / DIAL_STEPS) - 135}deg)`;
  $('hatchDoor').style.display = S.won ? 'none' : '';
  $('hatchOpen').style.display = S.won ? '' : 'none';
  slot('slot-crank', S.crank, popSlot === 'crank');
  slot('slot-key', S.key, popSlot === 'key');
  slot('slot-air', !S.dead, false);
  const m = Math.floor(Math.max(0, S.left) / 60), s = Math.floor(Math.max(0, S.left) % 60);
  $('clock').textContent = `${m}:${String(s).padStart(2, '0')}`;
  $('air').style.background = S.left < 60 && !S.won ? '#7a0010' : '#ef233c';
  // water climbs as air runs out
  const rise = (1 - Math.max(0, S.left) / AIR_SECONDS) * 64;
  $('flood').style.transform = `translateY(${-rise}px)`;
  // pulse whatever the player should touch next
  const next = S.won || S.dead ? null
    : !S.lock1 ? 'keypadPanel' : !S.crank ? 'locker'
    : !S.lock2 ? 'valve' : !S.key ? 'valve' : 'hatch';
  document.querySelectorAll('.hot').forEach((el) =>
    el.classList.toggle('next', el.id === next));
}

/* ---------- the chain ---------- */
function openPad() {
  if (S.won || S.dead) return;
  if (S.lock1) { say('Lock 1 is open — 4-7-2 did it. The locker is yours.'); return; }
  $('keypadModal').hidden = false; drawPad();
}
function closePad() { $('keypadModal').hidden = true; }
function drawPad() { $('padDisplay').textContent = S.pad.padEnd(3, '_').split('').join(' '); render(); }
function pressDigit(d) {
  if (S.lock1 || S.pad.length >= 3) return;
  S.pad += d; sfx.key(); drawPad();
  if (S.pad.length === 3) {
    if (S.pad === CODE) {
      S.lock1 = true; sfx.good(); closePad(); render();
      say('✅ LOCK 1 OPEN! The supply locker clicks ajar — something brass glints inside…');
    } else {
      sfx.bad(); $('keypadModal').firstElementChild.classList.add('shake');
      setTimeout(() => { $('keypadModal').firstElementChild.classList.remove('shake'); S.pad = ''; drawPad(); }, 450);
      say('❌ Wrong code. Read the three gauges, left to right: AIR · DEPTH · PRESSURE.');
    }
  }
}
function takeCrank() {
  if (!S.lock1) { say('🔒 The locker is sealed by Lock 1. The keypad wants a 3-digit code…'); sfx.bad(); return; }
  if (S.crank) { say('The locker is empty. That crank belongs on the valve dial (Lock 2).'); return; }
  S.crank = true; sfx.clunk(); render('crank');
  say('🕹️ You got the BRASS CRANK! Fit it on Lock 2, the valve dial, and turn.');
}
function turnValve() {
  if (S.lock2) { takeKey(); return; }
  if (!S.crank) { say('🔒 Lock 2: a valve dial with no handle. You need a crank — check the locker.'); sfx.bad(); return; }
  S.dial = (S.dial + 1) % DIAL_STEPS; sfx.crank(); render();
  if (S.dial === DIAL_TARGET) {
    S.lock2 = true; sfx.good(); render();
    say('✅ LOCK 2 OPEN! The panel springs wide — a GOLD KEY hangs inside!');
  } else {
    say(`The needle swings… ${S.dial < DIAL_TARGET ? 'keep turning toward the GREEN zone.' : 'too far! Keep turning, it comes round again.'}`);
  }
}
function takeKey() {
  if (S.key) { say('You already hold the gold key. The hatch keyhole (Lock 3) is waiting.'); return; }
  S.key = true; sfx.clunk(); render('key');
  say('🗝️ You got the GOLD KEY! Now Lock 3 — the hatch itself.');
}
function tryHatch() {
  if (S.won || S.dead) return;
  if (!S.key) {
    say('🔒 Lock 3: the great orange hatch. Its keyhole is gold-shaped. Find that key — locks 1 and 2 first!');
    sfx.bad(); $('hatch').classList.add('shake');
    setTimeout(() => $('hatch').classList.remove('shake'), 450); return;
  }
  S.lock3 = true; S.won = true; sfx.win();
  $('wheel').style.transform = 'rotate(540deg)';
  const used = AIR_SECONDS - S.left;
  const mm = Math.floor(used / 60), ss = Math.floor(used % 60);
  render();
  say('🎉 The hatch bursts open — daylight, gulls, and sweet air!');
  setTimeout(() => {
    $('endTitle').textContent = '🎉 YOU ESCAPED!';
    $('endText').innerHTML = `Out of the sinking room with <b>${$('clock').textContent} of air</b> to spare.<br>` +
      `Escape time <b>${mm}:${String(ss).padStart(2, '0')}</b> · Hints used <b>${S.hints}</b><br>` +
      (S.hints === 0 ? '🏆 No hints — a true escape artist!' : 'Try again with fewer hints?');
    $('endCard').hidden = false;
  }, 900);
}
const HINTS = [
  '💡 The clue is in plain sight: three gauges, left to right — AIR, DEPTH, PRESSURE. Their numbers are the keypad code.',
  '💡 Punch 4-7-2 into Lock 1, then take the brass crank from the locker.',
  '💡 Click Lock 2 (the valve dial) to turn it with the crank until the needle sits in the GREEN zone.',
  '💡 Take the gold key behind the valve panel, then click the hatch (Lock 3) to escape!',
];
function hint() {
  const i = !S.lock1 ? 0 : !S.crank ? 1 : !S.lock2 ? 2 : 3;
  S.hints++; say(HINTS[i]); tone(1175, .12, 'sine', 0, .1);
}
function restart() {
  S = freshState(); closePad(); $('endCard').hidden = true;
  $('wheel').style.transform = ''; render();
  say('The hatch is sealed and the water is rising. Three locks stand between you and daylight…');
}

/* ---------- wiring: mouse, hover labels, keyboard ---------- */
$('gauges').addEventListener('click', () =>
  say('👀 The gauges read AIR 4 · DEPTH 7 · PRESSURE 2. Left to right… that looks like a code.'));
$('keypadPanel').addEventListener('click', openPad);
$('locker').addEventListener('click', takeCrank);
$('valve').addEventListener('click', turnValve);
$('hatch').addEventListener('click', tryHatch);
$('hintBtn').addEventListener('click', hint);
$('restartBtn').addEventListener('click', restart);
$('againBtn').addEventListener('click', restart);
$('padClose').addEventListener('click', closePad);
for (const d of '123456789') {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = d;
  b.addEventListener('click', () => pressDigit(d)); $('padKeys').appendChild(b);
}
const clearBtn = document.createElement('button'); clearBtn.type = 'button'; clearBtn.textContent = '⌫';
clearBtn.addEventListener('click', () => { S.pad = S.pad.slice(0, -1); drawPad(); });
$('padKeys').appendChild(clearBtn);
const zeroBtn = document.createElement('button'); zeroBtn.type = 'button'; zeroBtn.textContent = '0';
zeroBtn.addEventListener('click', () => pressDigit('0')); $('padKeys').appendChild(zeroBtn);
const okBtn = document.createElement('button'); okBtn.type = 'button'; okBtn.textContent = '↵';
okBtn.addEventListener('click', () => say('The pad checks itself at three digits — read the gauges!'));
$('padKeys').appendChild(okBtn);

const tip = $('tooltip'), stage = $('stage');
document.querySelectorAll('.hot').forEach((el) => {
  el.addEventListener('mouseenter', () => { tip.textContent = el.dataset.label; tip.hidden = false; });
  el.addEventListener('mouseleave', () => { tip.hidden = true; });
  el.addEventListener('mousemove', (e) => {
    const r = stage.getBoundingClientRect();
    tip.style.left = `${e.clientX - r.left}px`; tip.style.top = `${e.clientY - r.top}px`;
  });
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.dispatchEvent(new Event('click')); } });
});
document.addEventListener('keydown', (e) => {
  if (e.key >= '0' && e.key <= '9' && !$('keypadModal').hidden) pressDigit(e.key);
  else if (e.key === 'Escape') closePad();
  else if (e.key === 'h' || e.key === 'H') hint();
  else if (e.key === 'r' || e.key === 'R') restart();
  else if ((e.key === 'k' || e.key === 'K')) openPad();
});

/* ---------- air clock ---------- */
setInterval(() => {
  if (S.won || S.dead || DEMO) return;
  S.left -= 0.25;
  if (S.left <= 0) {
    S.left = 0; S.dead = true; sfx.bad(); render();
    $('endTitle').textContent = '🌊 OUT OF AIR…';
    $('endText').innerHTML = 'The water wins this time.<br>Remember: gauges → keypad → crank → valve → gold key → hatch.';
    $('endCard').hidden = false; return;
  }
  render();
}, 250);

/* ---------- screenshot states (?shot=start|pad|mid|win) — real renders, fixed clock ---------- */
const DEMO = new URLSearchParams(location.search).get('shot');
if (DEMO) {
  S.left = 252; // 4:12 of air in every shot
  if (DEMO === 'pad') { S.pad = '47'; openPad(); }
  if (DEMO === 'mid' || DEMO === 'win') {
    S.lock1 = true; S.crank = true; S.dial = DIAL_TARGET; S.lock2 = true; S.key = true;
    say('🗝️ Two locks down, gold key in hand — one turn of Lock 3 and you are out!');
  }
  if (DEMO === 'win') { S.lock3 = true; S.won = true; S.left = 187;
    say('🎉 The hatch bursts open — daylight, gulls, and sweet air!');
    $('endTitle').textContent = '🎉 YOU ESCAPED!';
    $('endText').innerHTML = 'Out of the sinking room with <b>3:07 of air</b> to spare.<br>Escape time <b>1:53</b> · Hints used <b>0</b><br>🏆 No hints — a true escape artist!';
    $('endCard').hidden = false;
  }
}
render();
window.__lastAir = { get state() { return S; }, pressDigit, takeCrank, turnValve, tryHatch, restart, hint, CODE, DIAL_TARGET };
