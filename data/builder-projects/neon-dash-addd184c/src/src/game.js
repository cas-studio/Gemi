/* Neon Dash – pure Canvas 2D implementation
   Author: Gemi AI
   Features:
   • Full‑screen neon‑styled car dodging game
   • Keyboard (← →) and touch swipe controls
   • Real‑time score & high‑score (localStorage)
   • Simple procedural sound effects (Web Audio API)
   • Start / Game‑over overlays
*/

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const overlayStart = document.getElementById('overlay-start');
const overlayGameOver = document.getElementById('overlay-gameover');
const hud = document.getElementById('hud');
const scoreEl = document.getElementById('score');
const highScoreEl = document.getElementById('highScoreDisplay');
const finalScoreEl = document.getElementById('finalScore');
const highScoreDisplayEl = document.getElementById('highScore');
const restartBtn = document.getElementById('restartBtn');

let width, height;
function resizeCanvas() {
  width = canvas.width = window.innerWidth;
  height = canvas.height = window.innerHeight;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// ---------- Game State ----------
const STATE = {
  START: 'start',
  PLAYING: 'playing',
  GAMEOVER: 'gameover',
};
let currentState = STATE.START;

// ---------- Player ----------
const car = {
  width: 60,
  height: 120,
  x: 0, // set in reset()
  y: 0,
  speed: 400, // px per second
  color: '#0ff',
};
function resetCar() {
  car.x = width / 2 - car.width / 2;
  car.y = height - car.height - 20;
}

// ---------- Obstacles ----------
const obstacles = [];
const obstacleBase = {
  widthMin: 40,
  widthMax: 120,
  height: 30,
  speed: 200, // will increase
  color: '#f0f',
};
let obstacleSpawnTimer = 0;
let obstacleSpawnInterval = 1.5; // seconds

// ---------- Scoring ----------
let score = 0;
let highScore = Number(localStorage.getItem('neonDashHighScore')) || 0;
highScoreEl.textContent = `HI ${highScore}`;

// ---------- Audio ----------
let audioCtx;
function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
}
function beep(freq, duration = 0.1, type = 'sine') {
  initAudio();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  gain.gain.setValueAtTime(0.001, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.2, audioCtx.currentTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.start(audioCtx.currentTime);
  osc.stop(audioCtx.currentTime + duration);
}

// ---------- Input ----------
const keys = { ArrowLeft: false, ArrowRight: false };
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && (currentState === STATE.START || currentState === STATE.GAMEOVER)) {
    startGame();
    e.preventDefault();
  } else if (e.code in keys) {
    keys[e.code] = true;
    e.preventDefault();
  }
});
window.addEventListener('keyup', (e) => {
  if (e.code in keys) keys[e.code] = false;
});

// Touch swipe handling
let touchStartX = null;
window.addEventListener('touchstart', (e) => {
  if (e.touches.length === 1) {
    touchStartX = e.touches[0].clientX;
  }
});
window.addEventListener('touchmove', (e) => {
  if (touchStartX === null) return;
  const touchX = e.touches[0].clientX;
  const diff = touchX - touchStartX;
  if (Math.abs(diff) > 30) {
    if (diff > 0) { keys.ArrowRight = true; keys.ArrowLeft = false; }
    else { keys.ArrowLeft = true; keys.ArrowRight = false; }
    touchStartX = touchX;
  }
});
window.addEventListener('touchend', () => {
  keys.ArrowLeft = false;
  keys.ArrowRight = false;
  touchStartX = null;
});

// ---------- Game Loop ----------
let lastTimestamp = 0;
let paused = false;

function gameLoop(timestamp) {
  if (!lastTimestamp) lastTimestamp = timestamp;
  const delta = (timestamp - lastTimestamp) / 1000;
  lastTimestamp = timestamp;

  if (!paused && currentState === STATE.PLAYING) {
    update(delta);
  }
  render();
  requestAnimationFrame(gameLoop);
}
requestAnimationFrame(gameLoop);

// ---------- Update ----------
function update(dt) {
  if (keys.ArrowLeft) car.x -= car.speed * dt;
  if (keys.ArrowRight) car.x += car.speed * dt;
  car.x = Math.max(0, Math.min(width - car.width, car.x));

  obstacleSpawnTimer += dt;
  if (obstacleSpawnTimer >= obstacleSpawnInterval) {
    spawnObstacle();
    obstacleSpawnTimer = 0;
    obstacleSpawnInterval = Math.max(0.5, obstacleSpawnInterval - 0.02);
    obstacleBase.speed += 5;
  }

  for (let i = obstacles.length - 1; i >= 0; i--) {
    const ob = obstacles[i];
    ob.y += ob.speed * dt;
    if (ob.y > height) {
      obstacles.splice(i, 1);
      score += 10;
      beep(300, 0.05);
    } else if (isColliding(car, ob)) {
      endGame();
      return;
    }
  }
  scoreEl.textContent = `Score ${Math.floor(score)}`;
}

// ---------- Render ----------
function render() {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#001');
  grad.addColorStop(1, '#000');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.shadowColor = car.color;
  ctx.shadowBlur = 20;
  ctx.fillStyle = car.color;
  ctx.fillRect(car.x, car.y, car.width, car.height);
  ctx.restore();

  obstacles.forEach((ob) => {
    ctx.save();
    ctx.shadowColor = ob.color;
    ctx.shadowBlur = 15;
    ctx.fillStyle = ob.color;
    ctx.fillRect(ob.x, ob.y, ob.width, ob.height);
    ctx.restore();
  });
}

// ---------- Helpers ----------
function spawnObstacle() {
  const w = randomRange(obstacleBase.widthMin, obstacleBase.widthMax);
  const x = randomRange(0, width - w);
  obstacles.push({ x, y: -obstacleBase.height, width: w, height: obstacleBase.height, speed: obstacleBase.speed, color: obstacleBase.color });
}
function randomRange(min, max) { return Math.random() * (max - min) + min; }
function isColliding(a, b) { return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y; }

// ---------- State Management ----------
function startGame() {
  overlayStart.classList.add('hidden');
  overlayGameOver.classList.add('hidden');
  hud.classList.remove('hidden');
  resetCar();
  obstacles.length = 0;
  score = 0;
  obstacleSpawnInterval = 1.5;
  obstacleBase.speed = 200;
  currentState = STATE.PLAYING;
  paused = false;
  lastTimestamp = performance.now();
}

function endGame() {
  currentState = STATE.GAMEOVER;
  if (score > highScore) {
    highScore = Math.floor(score);
    localStorage.setItem('neonDashHighScore', highScore);
  }
  finalScoreEl.textContent = `Score: ${Math.floor(score)}`;
  highScoreDisplayEl.textContent = `High Score: ${highScore}`;
  overlayGameOver.classList.remove('hidden');
  hud.classList.add('hidden');
}

restartBtn.addEventListener('click', startGame);
