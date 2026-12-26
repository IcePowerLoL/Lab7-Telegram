// Подключение Telegram Mini App. В обычном браузере игра тоже работает.
const telegram = window.Telegram?.WebApp;
if (telegram) {
  telegram.ready();
  telegram.expand();
}

// ---------- Космический шутер ----------
const canvas = document.getElementById('space');
const ctx = canvas.getContext('2d');
const width = canvas.width;
const height = canvas.height;
const start = document.getElementById('start');
const levelText = document.getElementById('level');
const scoreText = document.getElementById('score');
const livesText = document.getElementById('lives');
const killsText = document.getElementById('kills');

const player = {x: width / 2, y: height - 60, radius: 15};
const keys = new Set();
let enemies = [];
let bullets = [];
let medal;
let level = 1;
let lives = 1;
let kills = 0;
let hitDelay = 0;
let state = 'ready';
let previousTime = 0;
let shotDelay = 0;
let frameId;

function random(min, max) {
  return min + Math.random() * (max - min);
}

// Новый противник появляется над полем и летит вниз.
function createEnemy() {
  return {
    x: random(25, width - 25),
    y: random(-140, -24),
    dx: random(-1, 1),
    dy: random(0.85, 1.15),
    radius: 16,
    turn: random(0.6, 1.6)
  };
}

function createMedal() {
  return {
    x: random(35, width - 35),
    y: -20,
    dx: Math.random() < 0.5 ? -1 : 1,
    radius: 15
  };
}

function showScore() {
  levelText.textContent = level;
  scoreText.textContent = level - 1;
  livesText.textContent = lives;
  killsText.textContent = kills;
}

function newGame() {
  level = 1;
  lives = 1;
  kills = 0;
  hitDelay = 0;
  showScore();
  player.x = width / 2;
  player.y = height - 60;
  bullets = [];
  shotDelay = 0;
  medal = createMedal();
  enemies = [];

  for (let i = 0; i < 3; i++) {
    const enemy = createEnemy();
    enemy.x = width * (i + 1) / 4;
    enemy.y = 25 + i * 55;
    enemies.push(enemy);
  }
}

function pauseGame() {
  cancelAnimationFrame(frameId);
  state = 'paused';
  keys.clear();
  start.textContent = 'Продолжить';
  drawGame();
}

function toggleGame() {
  if (state === 'playing') {
    pauseGame();
    return;
  }

  if (state !== 'paused') newGame();
  state = 'playing';
  previousTime = performance.now();
  start.textContent = 'Пауза';
  start.blur();
  frameId = requestAnimationFrame(gameLoop);
}

start.onclick = toggleGame;

const controls = [
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
  'KeyA', 'KeyD', 'KeyW', 'KeyS', 'Space'
];

document.addEventListener('keydown', function (event) {
  if (event.target.tagName === 'INPUT') return;

  if (event.code === 'Escape' && !event.repeat &&
      (state === 'playing' || state === 'paused')) {
    toggleGame();
    return;
  }

  if (state === 'playing' && controls.includes(event.code)) {
    event.preventDefault();
    keys.add(event.code);
  }
});

document.addEventListener('keyup', function (event) {
  keys.delete(event.code);
});

// На телефоне удержание кнопки работает так же, как удержание клавиши.
for (const button of document.querySelectorAll('[data-key]')) {
  const key = button.dataset.key;

  button.addEventListener('pointerdown', function (event) {
    event.preventDefault();
    if (state !== 'playing') return;
    button.setPointerCapture(event.pointerId);
    keys.add(key);
  });

  for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(eventName, function () {
      keys.delete(key);
    });
  }
}

window.addEventListener('blur', function () {
  if (state === 'playing') pauseGame();
});

// Проверяем расстояние между центрами двух объектов.
function collision(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y) <= a.radius + b.radius;
}

function movePlayer(dt) {
  let dx = 0;
  let dy = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) dx--;
  if (keys.has('ArrowRight') || keys.has('KeyD')) dx++;
  if (keys.has('ArrowUp') || keys.has('KeyW')) dy--;
  if (keys.has('ArrowDown') || keys.has('KeyS')) dy++;

  const distance = 320 * dt / (Math.hypot(dx, dy) || 1);
  player.x = Math.min(width - 22, Math.max(22, player.x + dx * distance));
  player.y = Math.min(height - 26, Math.max(22, player.y + dy * distance));

  shotDelay -= dt;
  if (keys.has('Space') && shotDelay <= 0) {
    bullets.push({x: player.x, y: player.y - 20, radius: 4});
    shotDelay = 0.2;
  }

  for (const bullet of bullets) {
    bullet.y -= 550 * dt;
  }
  bullets = bullets.filter(bullet => bullet.y > 0);
}

function moveEnemies(dt) {
  hitDelay = Math.max(0, hitDelay - dt);
  for (let i = 0; i < enemies.length; i++) {
    const enemy = enemies[i];

    // С каждым уровнем растёт скорость, а курс меняется чаще.
    enemy.turn -= dt * (1 + 0.14 * (level - 1));
    if (enemy.turn <= 0) {
      enemy.dx = random(-1, 1);
      enemy.turn = random(0.6, 1.6);
    }

    enemy.y += enemy.dy * (80 + 14 * level) * dt;
    enemy.x += enemy.dx * (30 + 13 * level) * dt;
    if (enemy.x < 22) enemy.dx = Math.abs(enemy.dx);
    if (enemy.x > width - 22) enemy.dx = -Math.abs(enemy.dx);

    if (collision(player, enemy) && hitDelay === 0) {
      lives--;
      hitDelay = 1;
      showScore();

      if (lives === 0) {
        state = 'over';
        start.textContent = 'Играть снова';
        keys.clear();
        return;
      }

      // Одна секунда защиты после столкновения.
      enemies[i] = createEnemy();
      continue;
    }

    const hit = bullets.findIndex(bullet => collision(bullet, enemy));
    if (hit !== -1) {
      bullets.splice(hit, 1);
      kills++;
      showScore();
    }

    if (hit !== -1 || enemy.y > height + 24) {
      enemies[i] = createEnemy();
    }
  }
}

function moveMedal(dt) {
  medal.x += medal.dx * (60 + 6 * level) * dt;
  medal.y += (73 + 8 * level) * dt;

  if (medal.x < 18 || medal.x > width - 18) medal.dx *= -1;

  if (collision(player, medal)) {
    level++;
    if ((level - 1) % 5 === 0) {
      lives++;
    }
    showScore();
    enemies.push(createEnemy());
    medal = createMedal();
  } else if (medal.y > height + 18) {
    medal = createMedal();
  }
}

// ---------- Отрисовка ----------
const stars = [];
for (let i = 0; i < 160; i++) {
  stars.push({x: random(0, width), y: random(0, height), size: random(0.6, 2.2)});
}

function drawBackground() {
  const sky = ctx.createLinearGradient(0, 0, width, height);
  sky.addColorStop(0, '#060f29');
  sky.addColorStop(0.65, '#242053');
  sky.addColorStop(1, '#080d22');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  for (const star of stars) {
    ctx.fillStyle = star.size > 1.8 ? '#d5edff' : '#697fa9';
    ctx.fillRect(star.x, star.y, star.size, star.size);
  }

  // Кольца и диск планеты.
  ctx.save();
  ctx.translate(width - 76, 100);
  ctx.rotate(-0.35);
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#655396';
  ctx.beginPath();
  ctx.ellipse(0, 0, 116, 22, 0, 0, Math.PI * 2);
  ctx.stroke();

  const planet = ctx.createRadialGradient(-42, -50, 1, 0, 0, 74);
  planet.addColorStop(0, '#8277cc');
  planet.addColorStop(0.6, '#51468d');
  planet.addColorStop(1, '#292450');
  ctx.fillStyle = planet;
  ctx.beginPath();
  ctx.arc(0, 0, 71, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(0, 0, 116, 22, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();
}

// Каждая цифра задаёт цвет одного пикселя корабля.
const ship = [
  '00000100000',
  '00001110000',
  '00001210000',
  '00012221000',
  '01012321010',
  '01113331110',
  '11211111211',
  '12331113321',
  '13022022031',
  '00004040000',
  '00005050000'
];

const alien = [
  '00300000300',
  '10033333001',
  '12022222021',
  '12211111221',
  '31223332213',
  '03122122130',
  '01312221310',
  '02031113020',
  '02003330020'
];

function drawShip(obj, enemy) {
  const pattern = enemy ? alien : ship;
  let colors = enemy
    ? ['', '#ffb9ab', '#ff475f', '#952547']
    : ['', '#efffff', '#41e6ed', '#277ac1', '#fff19a', '#ff9651'];

  // Первые 0.4 секунды после потери жизни подсвечиваем корабль красным.
  ctx.save();
  if (!enemy && hitDelay > 0.6) {
    colors = ['', '#ffd1d6', '#ff667b', '#c73550', '#fff19a', '#ff9651'];
    ctx.shadowColor = '#ff405e';
    ctx.shadowBlur = 12 * (hitDelay - 0.6) / 0.4;
  }

  for (let row = 0; row < pattern.length; row++) {
    for (let col = 0; col < pattern[row].length; col++) {
      const color = pattern[row][col];
      if (color === '0') continue;

      ctx.fillStyle = colors[color];
      const x = Math.round(obj.x) - 22 + col * 4;
      const y = Math.round(obj.y) - pattern.length * 2 + row * 4;
      ctx.fillRect(x, y, 4, 4);
    }
  }
  ctx.restore();
}

function drawMedal() {
  ctx.fillStyle = '#ffb622';
  ctx.strokeStyle = '#fff08e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(medal.x, medal.y, medal.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#904613';
  ctx.font = 'bold 20px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('★', medal.x, medal.y + 7);
}

function drawGame() {
  drawBackground();

  for (const enemy of enemies) drawShip(enemy, true);
  drawShip(player, false);
  drawMedal();

  ctx.fillStyle = '#8ffbff';
  for (const bullet of bullets) {
    ctx.fillRect(bullet.x - 2, bullet.y - 6, 4, 12);
  }

  if (state === 'playing') return;

  let title = 'Звёздный рейс';
  let subtitle = 'Соберите как можно больше медалей';
  if (state === 'paused') {
    title = 'Пауза';
    subtitle = 'Нажмите «Продолжить»';
  } else if (state === 'over') {
    title = 'Столкновение!';
    subtitle = 'Уровень ' + level + '   •   Медалей собрано — ' + (level - 1);
  }

  ctx.fillStyle = 'rgba(6, 12, 35, 0.84)';
  ctx.fillRect(0, height / 2 - 60, width, 120);
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px Arial';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(title, width / 2, height / 2 - 8);
  ctx.font = '16px Arial';
  ctx.fillStyle = '#91f9e3';
  ctx.fillText(subtitle, width / 2, height / 2 + 25);
}

function gameLoop(time) {
  if (state !== 'playing') return;

  // dt — время между кадрами в секундах.
  const dt = Math.min((time - previousTime) / 1000, 0.04);
  previousTime = time;

  for (const star of stars) {
    star.y = (star.y + star.size * 22 * dt) % height;
  }

  movePlayer(dt);
  moveEnemies(dt);
  if (state === 'playing') moveMedal(dt);
  drawGame();

  if (state === 'playing') frameId = requestAnimationFrame(gameLoop);
}

newGame();
medal.x = width / 2;
medal.y = 340;
drawGame();
