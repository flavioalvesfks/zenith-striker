/**
 * ZENITH STRIKER - Core Engine
 * V2.1 — Controles touch, layout responsivo e simulação a 60 Hz
 */

// --- CONFIGURAÇÕES ---
const CONFIG = {
    WIDTH: 580,
    HEIGHT: 650,
    SAFE_AREA: 80,
    MAX_SPEED: 3.5,
    FPS: 60
};

// --- ASSETS ---
const assets = {
    images: {},
    sprites: ['player1', 'enemy1', 'enemy2', 'enemy3', 'shot3', 'shield', 
              'slower', 'lifeup', 'explosion', 'trash1', 'trash2', 'life', 
              'cassette-on', 'cassette-off'],
    
    loadAll() {
        this.sprites.forEach(name => {
            const img = new Image();
            img.src = `assets/${name}.png`;
            this.images[name] = img;
        });
    }
};
assets.loadAll();

const AUDIO = {
    bg: new Audio('assets/mp3/spaceship-8-bit.mp3'),
    gameOver: new Audio('assets/mp3/explosion.mp3'),
    
    init() {
        this.bg.loop = true;
        this.bg.volume = 0.4;
        this.gameOver.volume = 0.6;
    }
};
AUDIO.init();

// --- ÁUDIO SINTETIZADO ---
class SoundGenerator {
    constructor() { this.ctx = null; }

    init() {
        if (this.ctx) return;
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) {
            try { this.ctx = new AudioContextClass(); } catch (_) {}
        }
    }

    play(type) {
        this.init();
        if (!this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const now = this.ctx.currentTime;
        osc.connect(gain);
        gain.connect(this.ctx.destination);

        const sounds = {
            shoot:   { type: 'square',   freq: [600, 100], dur: 0.1, vol: 0.05 },
            powerup: { type: 'sine',     freq: [400, 1000], dur: 0.3, vol: 0.1 },
            hit:     { type: 'sawtooth', freq: [150, 40], dur: 0.2, vol: 0.1 },
            // AJUSTE: Volume de alerta aumentado em 25% (0.125)
            alert:   { type: 'sine',     freq: [980, 980], dur: 0.1, vol: 0.125 }
        };

        const s = sounds[type];
        if (s) {
            osc.type = s.type;
            osc.frequency.setValueAtTime(s.freq[0], now);
            osc.frequency.exponentialRampToValueAtTime(s.freq[1], now + s.dur);
            gain.gain.setValueAtTime(s.vol, now);
            osc.start(); osc.stop(now + s.dur);
        }
    }
}

// --- ENTIDADES ---
class Player {
    constructor() {
        this.w = 50; this.h = 50;
        this.x = CONFIG.WIDTH / 2 - this.w / 2;
        this.y = CONFIG.HEIGHT - 140;
        this.speed = 6;
        this.lives = 3;
        this.tripleShot = 0;
        this.shieldTime = 0;
        this.invulnerable = 0;
        this.dead = false;
        this.particles = [];
    }

    update(keys, dt, touch = { x: 0, y: 0 }) {
        if (this.dead) return;
        let mx = (keys['a'] || keys['arrowleft'] ? -1 : 0) + (keys['d'] || keys['arrowright'] ? 1 : 0);
        let my = (keys['w'] || keys['arrowup'] ? -1 : 0) + (keys['s'] || keys['arrowdown'] ? 1 : 0);
        // Teclado tem prioridade se estiver em uso. As duas fontes nunca se somam.
        if (!mx && !my) { mx = touch.x; my = touch.y; }
        const magnitude = Math.hypot(mx, my);
        if (magnitude > 1) { mx /= magnitude; my /= magnitude; }

        this.x = Math.max(0, Math.min(CONFIG.WIDTH - this.w, this.x + mx * this.speed));
        this.y = Math.max(0, Math.min(CONFIG.HEIGHT - CONFIG.SAFE_AREA - this.h, this.y + my * this.speed));

        if (this.tripleShot > 0) this.tripleShot -= dt;
        if (this.shieldTime > 0) this.shieldTime -= dt;
        if (this.invulnerable > 0) this.invulnerable -= dt;

        this.updateParticles();
    }

    updateParticles() {
        if (Math.random() > 0.5) {
            this.particles.push({ x: this.x + 15 + Math.random() * 20, y: this.y + 45, life: 1, size: 2 + Math.random() * 3 });
        }
        this.particles = this.particles.filter(p => {
            p.y += 2; p.life -= 0.05;
            return p.life > 0;
        });
    }

    draw(ctx, slowActive) {
        if (this.dead) {
            ctx.drawImage(assets.images.explosion, this.x - 25, this.y - 25, 100, 100);
            return;
        }
        this.particles.forEach(p => {
            ctx.fillStyle = `rgba(255, ${p.life * 150}, 0, ${p.life})`;
            ctx.fillRect(p.x, p.y, p.size, p.size);
        });
        if (this.invulnerable > 0 && Math.floor(Date.now() / 100) % 2 === 0) return;
        if (slowActive) { ctx.shadowBlur = 5; ctx.shadowColor = '#0ff'; }
        ctx.drawImage(assets.images.player1, this.x, this.y, this.w, this.h);
        ctx.shadowBlur = 0;
        if (this.shieldTime > 0) {
            ctx.strokeStyle = '#0cf'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(this.x + this.w / 2, this.y + this.h / 2, 40, 0, Math.PI * 2); ctx.stroke();
        }
    }
}

class Enemy {
    constructor(x, type) {
        this.x = x; this.y = -60;
        this.w = 45; this.h = 45;
        this.type = type;
        this.active = true;
        this.speed = (type === 2) ? 2 + Math.random() * 4 : 1.5 + Math.random() * 2;
        this.shootTimer = 1 + Math.random() * 2;
    }

    update(gs, game) {
        this.y += this.speed * gs;
        if (this.type === 1) this.x += Math.sign(game.player.x - this.x) * 1.2;
        if (this.type !== 2) {
            this.shootTimer -= 1/60;
            if (this.shootTimer <= 0) {
                game.enemyBullets.push({ x: this.x + this.w / 2, y: this.y + this.h, w: 6, h: 15, vy: 5 * gs, active: true });
                this.shootTimer = 2 + Math.random() * 2;
            }
        }
        if (this.y > CONFIG.HEIGHT) this.active = false;
    }

    draw(ctx) { ctx.drawImage(assets.images[`enemy${this.type}`], this.x, this.y, this.w, this.h); }
}

// --- ENGINE PRINCIPAL ---
// Ranking local carregado no módulo de identidade, abaixo.

class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.sound = new SoundGenerator();
        this.keys = {};
        this.isPaused = false;
        this.isRunning = false;
        this.isMusicOn = true;
        this.alertTimer = 0;
        this.rafId = null;
        this.lastTime = null;
        this.accumulator = 0;
        this.gameOverTimer = null;
        this.touch = new TouchControls(
            document.getElementById('virtual-joystick'),
            document.getElementById('joystick-knob'),
            document.getElementById('fire-button'),
            () => this.isRunning && !this.isPaused && !this.isGameOver
        );
        this.initEventListeners();
        this.reset();
    }

    initEventListeners() {
        const movementKeys = ['a','d','w','s','arrowleft','arrowright','arrowup','arrowdown',' '];
        window.addEventListener('keydown', e => {
            if (!this.isRunning || /^(INPUT|TEXTAREA|BUTTON|SELECT)$/.test(e.target?.tagName || '')) return;
            const key = e.key.toLowerCase();
            if (movementKeys.includes(key)) {
                e.preventDefault();
                if (!this.isPaused) this.keys[key] = true;
            }
            if (e.repeat) return;
            if (e.code === 'Enter') { e.preventDefault(); this.handlePause(); }
            if (e.code === 'KeyM') this.toggleMusic();
        });
        window.addEventListener('keyup', e => { this.keys[e.key.toLowerCase()] = false; });
        const interrupt = () => {
            this.clearInputs();
            if (this.isRunning && !this.isPaused) this.handlePause();
        };
        window.addEventListener('blur', interrupt);
        document.addEventListener('visibilitychange', () => { if (document.hidden) interrupt(); });
    }

    clearInputs() {
        this.keys = {};
        this.touch.reset();
    }
    stopLoop() {
        if (this.rafId !== null) cancelAnimationFrame(this.rafId);
        this.rafId = null;
        this.lastTime = null;
        this.accumulator = 0;
    }
    startLoop() {
        if (this.rafId !== null || !this.isRunning || this.isPaused || this.isGameOver) return;
        this.rafId = requestAnimationFrame(time => this.frame(time));
    }
    frame(time) {
        this.rafId = null;
        if (!this.isRunning || this.isPaused || this.isGameOver) return;
        const step = 1000 / CONFIG.FPS;
        // Mantém a jogabilidade de 60 FPS em monitores de 30, 60, 90, 120 Hz etc.
        // Limita a recuperação após travamentos; partidas em segundo plano são pausadas.
        const elapsed = this.lastTime === null ? 0 : Math.min(Math.max(time - this.lastTime, 0), 100);
        this.lastTime = time;
        this.accumulator += elapsed;
        while (this.accumulator + .00001 >= step && !this.isGameOver) {
            this.accumulator -= step;
            this.update();
        }
        this.draw();
        this.startLoop();
    }
    playBackground() {
        if (this.isMusicOn) AUDIO.bg.play().catch(() => {});
    }
    handlePause() {
        if (!this.isRunning || this.isGameOver) return;
        this.isPaused = !this.isPaused;
        this.clearInputs();
        this.stopLoop();
        if (this.isPaused) {
            AUDIO.bg.pause();
            this.canvas.style.cursor = 'default';
            this.draw();
        } else {
            this.playBackground();
            this.canvas.style.cursor = 'none';
            this.canvas.focus({preventScroll:true});
            this.startLoop();
        }
        updateGameControls();
    }

    toggleMusic() {
        this.isMusicOn = !this.isMusicOn;
        if (this.isMusicOn && this.isRunning && !this.isPaused) this.playBackground();
        else AUDIO.bg.pause();
        updateGameControls();
        if (this.isPaused) this.draw();
        else if (this.isRunning) this.canvas.focus({preventScroll:true});
    }

    reset() {
        this.player = new Player();
        this.enemies = []; this.obstacles = []; this.powerups = [];
        this.bullets = []; this.enemyBullets = [];
        this.kills = 0; this.distance = 0; this.gameSpeed = 1.0;
        this.shootTimer = 0; this.slowEffectTimer = 0;
        this.isGameOver = false; this.shake = 0; this.alertTimer = 0;
        this.starsBg = Array.from({ length: 50 }, () => ({ x: Math.random() * CONFIG.WIDTH, y: Math.random() * CONFIG.HEIGHT, s: 0.8 }));
        this.starsFg = Array.from({ length: 30 }, () => ({ x: Math.random() * CONFIG.WIDTH, y: Math.random() * CONFIG.HEIGHT, s: 1.8 }));
    }

    spawn() {
        if (Math.random() < 0.015 * this.gameSpeed) {
            const type = Math.random() < 0.2 ? 1 : (Math.random() < 0.5 ? 2 : 3);
            this.enemies.push(new Enemy(Math.random() * (CONFIG.WIDTH - 50), type));
        }
        if (this.obstacles.length < 4 && Math.random() < 0.005 * this.gameSpeed) {
            const type = Math.random() < 0.5 ? 'trash1' : 'trash2';
            this.obstacles.push({ x: Math.random() * (CONFIG.WIDTH - 40), y: -50, w: 40, h: 40, active: true, type, update(gs) { this.y += 4 * gs; if(this.y > CONFIG.HEIGHT) this.active = false; } });
        }
        if (Math.random() < 0.004) {
            let types = ['shot3', 'shield', 'lifeup'];
            if (this.gameSpeed >= CONFIG.MAX_SPEED * 0.75) types.push('slower');
            this.powerups.push({ x: Math.random() * (CONFIG.WIDTH - 40), y: -50, w: 40, h: 40, type: types[Math.floor(Math.random() * types.length)], active: true });
        }
    }

    checkCollisions() {
        const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
        this.bullets.forEach(b => {
            this.enemies.forEach(e => {
                if (b.active && e.active && hit(b, e)) { b.active = e.active = false; this.kills++; this.sound.play('hit'); }
            });
        });
        if (this.player.invulnerable <= 0 && !this.player.dead) {
            [...this.enemies, ...this.obstacles, ...this.enemyBullets].forEach(obj => {
                if (!this.player.dead && obj.active && hit(this.player, obj)) {
                    obj.active = false;
                    if (this.player.shieldTime <= 0) {
                        this.player.lives--;
                        if (this.player.lives <= 0) this.gameOver(); else { this.sound.play('hit'); this.player.invulnerable = 2; }
                    } else this.player.shieldTime = 0;
                }
            });
        }
        this.powerups.forEach(p => {
            if (!this.player.dead && p.active && hit(this.player, p)) {
                p.active = false; this.sound.play('powerup');
                if (p.type === 'shot3') this.player.tripleShot = 10;
                if (p.type === 'shield') this.player.shieldTime = 12;
                if (p.type === 'lifeup' && this.player.lives < 3) this.player.lives++;
                if (p.type === 'slower') { this.gameSpeed *= 0.5; this.slowEffectTimer = 5; }
            }
        });
    }

    update() {
        if (this.isGameOver || this.isPaused || !this.isRunning) return;
        const dt = 1 / CONFIG.FPS;
        this.distance += dt * 60 * this.gameSpeed;
        if (this.gameSpeed < CONFIG.MAX_SPEED) this.gameSpeed += 0.0006;
        if (this.shake > 0) this.shake *= 0.92;
        this.player.update(this.keys, dt, this.touch);

        // AJUSTE: Bip Alert (Tensão com 1 Vida)
        if (this.player.lives === 1) {
            this.alertTimer += dt;
            if (this.alertTimer >= 0.7) { 
                this.sound.play('alert'); 
                this.alertTimer = 0; 
            }
        } else {
            this.alertTimer = 0;
        }

        this.handleShooting(dt);
        this.spawn();
        this.checkCollisions();
        this.enemies.forEach(e => e.update(this.gameSpeed, this));
        this.bullets.forEach(b => { b.x += b.vx; b.y += b.vy; });
        this.enemyBullets.forEach(b => { b.y += b.vy; });
        this.powerups.forEach(p => { p.y += 3 * this.gameSpeed; });
        this.obstacles.forEach(o => o.update(this.gameSpeed));
        this.bullets = this.bullets.filter(b => b.active && b.y > -20);
        this.enemies = this.enemies.filter(e => e.active);
        this.obstacles = this.obstacles.filter(o => o.active);
        this.powerups = this.powerups.filter(p => p.active && p.y < CONFIG.HEIGHT + 20);
        this.enemyBullets = this.enemyBullets.filter(b => b.active && b.y < CONFIG.HEIGHT + 20);
        this.updateStars();
    }

    handleShooting(dt) {
        this.shootTimer -= dt;
        if ((this.keys[' '] || this.touch.firing) && this.shootTimer <= 0) {
            this.sound.play('shoot');
            const cx = this.player.x + this.player.w / 2 - 2;
            this.bullets.push({ x: cx, y: this.player.y, w: 4, h: 12, vx: 0, vy: -14, active: true });
            if (this.player.tripleShot > 0) {
                const r = 15 * Math.PI / 180;
                this.bullets.push({ x: cx, y: this.player.y, w: 4, h: 12, vx: -Math.sin(r) * 14, vy: -Math.cos(r) * 14, active: true });
                this.bullets.push({ x: cx, y: this.player.y, w: 4, h: 12, vx: Math.sin(r) * 14, vy: -Math.cos(r) * 14, active: true });
            }
            this.shootTimer = 0.18;
        }
    }

    draw() {
        const ctx = this.ctx;
        ctx.save();
        if (this.shake > 1) ctx.translate(Math.random()*this.shake - this.shake/2, Math.random()*this.shake - this.shake/2);
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
        this.drawStars(ctx);
        this.enemies.forEach(e => e.draw(ctx));
        this.powerups.forEach(p => ctx.drawImage(assets.images[p.type], p.x, p.y, p.w, p.h));
        this.obstacles.forEach(o => {
            ctx.shadowBlur = 10; ctx.shadowColor = 'rgba(255, 255, 0, 0.2)';
            ctx.drawImage(assets.images[o.type], o.x, o.y, o.w, o.h);
            ctx.shadowBlur = 0;
        });
        ctx.fillStyle = '#f00'; this.bullets.forEach(b => ctx.fillRect(b.x, b.y, b.w, b.h));
        ctx.fillStyle = '#ff0'; this.enemyBullets.forEach(b => ctx.fillRect(b.x, b.y, b.w, b.h));
        this.player.draw(ctx, this.slowEffectTimer > 0);
        ctx.restore();
        this.drawHUD(ctx);
        if (this.isPaused) this.drawPauseScreen(ctx);
    }

    updateStars() {
        [this.starsBg, this.starsFg].forEach((layer, i) => {
            layer.forEach(s => {
                s.y += s.s * this.gameSpeed * (i + 1);
                if (s.y > CONFIG.HEIGHT) { s.y = 0; s.x = Math.random() * CONFIG.WIDTH; }
            });
        });
    }
    drawStars(ctx) {
        ctx.fillStyle = this.slowEffectTimer > 0 ? '#0ff' : '#fff';
        [this.starsBg, this.starsFg].forEach(layer => layer.forEach(s => ctx.fillRect(s.x, s.y, s.s, s.s)));
    }

    drawHUD(ctx) {
        ctx.fillStyle = 'rgba(10, 10, 30, 0.9)'; ctx.fillRect(0, CONFIG.HEIGHT - 70, CONFIG.WIDTH, 70);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 16px Courier New'; ctx.textAlign = 'left';
        ctx.fillText(`${Math.floor(this.distance)} Km`, 25, CONFIG.HEIGHT - 30);
        ctx.fillText(`ABATES: ${this.kills}`, 190, CONFIG.HEIGHT - 30);
        const hudK7 = this.isMusicOn ? assets.images['cassette-on'] : assets.images['cassette-off'];
        ctx.drawImage(hudK7, 350, CONFIG.HEIGHT - 50, 30, 30);
        for (let i = 0; i < this.player.lives; i++) {
            ctx.drawImage(assets.images.life, CONFIG.WIDTH - 60 - (i * 35), CONFIG.HEIGHT - 50, 30, 30);
        }
    }

    drawPauseScreen(ctx) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)'; ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
        ctx.fillStyle = '#ff0'; ctx.textAlign = 'center';
        const cy = CONFIG.HEIGHT / 2;
        ctx.font = 'bold 35px Courier New'; ctx.fillText('GAME PAUSED', CONFIG.WIDTH / 2, cy - 40);
        const touchDevice = document.body.classList.contains('touch-device');
        ctx.font = '16px Courier New'; ctx.fillText(touchDevice ? 'TOQUE EM CONTINUAR' : 'PRESS ENTER TO RESUME', CONFIG.WIDTH / 2, cy);
        ctx.fillStyle = '#fff'; ctx.fillText(touchDevice ? 'USE O BOTÃO SOM PARA ALTERNAR' : 'PRESS M TO TOGGLE MUSIC', CONFIG.WIDTH / 2, cy + 40);
        const k7 = this.isMusicOn ? assets.images['cassette-on'] : assets.images['cassette-off'];
        if (Math.floor(Date.now() / 500) % 2 === 0) ctx.drawImage(k7, CONFIG.WIDTH / 2 - 20, cy + 60, 40, 40);
    }

    gameOver() {
        if (this.isGameOver) return;
        this.isRunning = false;
        this.clearInputs();
        this.stopLoop();
        this.player.dead = true; this.isGameOver = true;
        this.canvas.style.cursor = 'default'; this.shake = 55;
        AUDIO.bg.pause(); AUDIO.bg.currentTime = 0;
        AUDIO.gameOver.play().catch(() => {});
        updateGameControls();
        this.gameOverTimer = setTimeout(() => {
            this.gameOverTimer = null;
            showGameOverScreen(this);
        }, 1500);
    }
}

// --- FUNÇÕES GLOBAIS ---
let gameInstance = new Game();
let touchSettings = readTouchSettings();

function applyTouchSettings(value) {
    touchSettings = normalizeTouchSettings(value);
    gameInstance.clearInputs();
    gameInstance.touch.sensitivity = TOUCH_SENSITIVITY[touchSettings.sensitivity];
    document.body.dataset.controlSide = touchSettings.side;
    document.body.dataset.controlSize = touchSettings.size;
}
function fillTouchSettings(value) {
    document.getElementById('control-side').value = value.side;
    document.getElementById('control-sensitivity').value = value.sensitivity;
    document.getElementById('control-size').value = value.size;
}
function toggleSettings(show) {
    if (show) {
        if (gameInstance.isRunning) return;
        fillTouchSettings(touchSettings);
        document.getElementById('settings-status').textContent = '';
    }
    setModal('modal-settings', show);
}
function resetTouchSettings() {
    fillTouchSettings(DEFAULT_TOUCH_SETTINGS);
    document.getElementById('settings-status').textContent = 'Configuração padrão selecionada. Salve para aplicar.';
}
function saveTouchSettings() {
    if (gameInstance.isRunning) return;
    applyTouchSettings({
        side: document.getElementById('control-side').value,
        sensitivity: document.getElementById('control-sensitivity').value,
        size: document.getElementById('control-size').value
    });
    try {
        localStorage.setItem(TOUCH_SETTINGS_KEY, JSON.stringify(touchSettings));
    } catch (_) {
        document.getElementById('settings-status').textContent = 'Aplicado nesta sessão. O navegador não permitiu guardar as preferências.';
        return;
    }
    toggleSettings(false);
}
applyTouchSettings(touchSettings);
document.getElementById('touch-settings-form').addEventListener('submit', e => {
    e.preventDefault();
    saveTouchSettings();
});

const narrowLayout = window.matchMedia('(max-width: 1099px)');
const coarsePointer = window.matchMedia('(any-pointer: coarse)');
function refreshLayout() {
    const touchDevice = navigator.maxTouchPoints > 0 || coarsePointer.matches;
    document.body.classList.toggle('touch-device', touchDevice);
    document.body.classList.toggle('responsive-layout', touchDevice || narrowLayout.matches);
    gameInstance.clearInputs();
}
for (const media of [narrowLayout, coarsePointer]) {
    if (media.addEventListener) media.addEventListener('change', refreshLayout);
    else if (media.addListener) media.addListener(refreshLayout);
}
window.addEventListener('orientationchange', () => gameInstance.clearInputs());
refreshLayout();

function updateGameControls() {
    const paused = gameInstance.isPaused;
    document.body.classList.toggle('is-paused', paused);
    const pauseButton = document.getElementById('pause-button');
    const musicButton = document.getElementById('music-button');
    const fireButton = document.getElementById('fire-button');
    pauseButton.textContent = paused ? '▶ CONTINUAR' : 'Ⅱ PAUSA';
    pauseButton.setAttribute('aria-pressed', String(paused));
    pauseButton.disabled = !gameInstance.isRunning;
    fireButton.disabled = !gameInstance.isRunning || paused;
    musicButton.textContent = gameInstance.isMusicOn ? '♪ SOM' : '♪ MUDO';
    musicButton.setAttribute('aria-pressed', String(gameInstance.isMusicOn));
    document.getElementById('combat-status').textContent = gameInstance.isGameOver ? 'GAME OVER' : paused ? 'PAUSADO' : 'EM COMBATE';
}
function togglePause() { gameInstance.handlePause(); }
function toggleMusic() { gameInstance.toggleMusic(); }

// --- API E IDENTIDADE ANÔNIMA ---
const ZENITH_API_URL = "https://cmzhwhrawwdepbenhbyt.supabase.co/functions/v1/zenith-api";
const ZENITH_API_KEY = "sb_publishable_ygzDpiijBV1SkV3M1nBmtg_WLFcuGvD";
const PLAYER_STORAGE_KEY = "zenithPlayer";
const PENDING_STORAGE_KEY = "zenithPendingScores";
const LOCAL_SCORES_KEY = "zenithV2Scores";

let playerProfile = JSON.parse(localStorage.getItem(PLAYER_STORAGE_KEY) || "null");
let topScores = JSON.parse(localStorage.getItem(LOCAL_SCORES_KEY) || localStorage.getItem("zenithScores") || "[]")
    .map(s => ({ ...s, nickname: s.nickname || s.initials || "PILOT" }));
let pendingScores = JSON.parse(localStorage.getItem(PENDING_STORAGE_KEY) || "[]");
let isSyncingScores = false;
let registrationPromise = null;
let syncRetryTimer = null;
let rankingRequest = 0;
let savingNickname = false;

async function zenithApi(payload) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
        const response = await fetch(ZENITH_API_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json", "apikey": ZENITH_API_KEY },
            body: JSON.stringify(payload), signal: controller.signal
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            const error = new Error(data.error || "Falha na comunicação com o ranking.");
            error.status = response.status;
            throw error;
        }
        return data;
    } finally {
        clearTimeout(timeout);
    }
}

function savePlayerProfile() {
    localStorage.setItem(PLAYER_STORAGE_KEY, JSON.stringify(playerProfile));
}

function updateProfileLabel() {
    const label = document.getElementById("current-player");
    const value = playerProfile?.nickname ? "PILOTO: " + playerProfile.nickname : "PILOTO NÃO IDENTIFICADO";
    if (label) label.textContent = value;
    document.getElementById('active-player').textContent = value;
}

function normalizeLocalNickname(value) {
    const nickname = String(value || "").normalize("NFC").trim().replace(/\s+/g, " ");
    if (!nickname || Array.from(nickname).length > 12 || !/^[\p{L}\p{N} _.-]+$/u.test(nickname)) return null;
    return nickname;
}

async function ensurePlayerRegistered() {
    if (!registrationPromise) registrationPromise = registerOrUpdatePlayer().finally(() => { registrationPromise = null; });
    return registrationPromise;
}

async function registerOrUpdatePlayer() {
    if (!playerProfile?.nickname) throw new Error("Escolha um nickname antes de jogar.");
    if (!playerProfile.player_id || !playerProfile.player_secret) {
        const registered = await zenithApi({ action: "register", nickname: playerProfile.nickname });
        playerProfile = {
            nickname: playerProfile.nickname, server_nickname: registered.nickname,
            player_id: registered.player_id, player_secret: registered.player_secret
        };
        savePlayerProfile();
        updateProfileLabel();
    } else if (playerProfile.server_nickname !== playerProfile.nickname) {
        const updated = await zenithApi({
            action: "update_nickname", player_id: playerProfile.player_id,
            player_secret: playerProfile.player_secret, nickname: playerProfile.nickname
        });
        playerProfile.server_nickname = updated.nickname;
        savePlayerProfile();
    }
    return playerProfile;
}

async function saveNickname() {
    if (savingNickname) return;
    const input = document.getElementById("player-nickname");
    const status = document.getElementById("profile-status");
    const nickname = normalizeLocalNickname(input.value);
    if (!nickname) {
        status.textContent = "Use de 1 a 12 caracteres: letras, números, espaço, ponto, hífen ou sublinhado.";
        input.focus();
        return;
    }
    savingNickname = true;
    document.getElementById("confirm-nickname").disabled = true;
    playerProfile = { ...(playerProfile || {}), nickname };
    savePlayerProfile();
    updateProfileLabel();
    status.textContent = "Nickname salvo neste dispositivo.";
    if (navigator.onLine) {
        try {
            await ensurePlayerRegistered();
            status.textContent = "Nickname pronto para o Ranking Universal.";
        } catch (_) {
            status.textContent = "Salvo localmente. A sincronização será tentada quando houver conexão.";
        }
    }
    document.getElementById("profile-screen").classList.add("hidden");
    document.getElementById("start-screen").classList.remove("hidden");
    savingNickname = false;
    document.getElementById("confirm-nickname").disabled = false;
    syncPendingScores();
}

function editNickname() {
    document.getElementById("player-nickname").value = playerProfile?.nickname || "";
    document.getElementById("profile-status").textContent = "";
    document.getElementById("start-screen").classList.add("hidden");
    document.getElementById("profile-screen").classList.remove("hidden");
    document.getElementById("player-nickname").focus();
}

function renderRanking(scores, universal = false) {
    const list = document.getElementById("ranking-list");
    if (!list) return;
    list.replaceChildren();
    document.getElementById("ranking-source").textContent = universal ? "RANKING UNIVERSAL" : "RECORDES LOCAIS • Ranking universal indisponível";
    const indicator = document.getElementById('ranking-indicator');
    indicator.textContent = universal ? 'RANKING UNIVERSAL' : 'RANKING INDISPONÍVEL';
    indicator.classList.toggle('online', universal);
    if (!scores.length) {
        const empty = document.createElement("p");
        empty.textContent = "Nenhum recorde registrado ainda. Seja o primeiro Striker!";
        empty.style.textAlign = "center";
        list.appendChild(empty);
    }
    scores.forEach((score, index) => {
        const row = document.createElement("div");
        row.className = "rank-row" + (index === 0 ? " champion" : "");
        const name = document.createElement("span");
        const kills = document.createElement("span");
        const distance = document.createElement("span");
        name.textContent = (index + 1) + ". " + (score.nickname || score.initials || "PILOT");
        name.style.color = "#ffe229";
        kills.textContent = String(score.kills);
        distance.textContent = Math.floor(Number(score.distance)) + " Km";
        row.append(name, kills, distance);
        list.appendChild(row);
    });
    const champBox = document.getElementById("champion-display");
    if (champBox && scores.length && universal) {
        champBox.classList.remove("hidden");
        document.getElementById("champ-name").textContent = scores[0].nickname || scores[0].initials || "PILOT";
        document.getElementById("champ-kills").textContent = scores[0].kills;
        document.getElementById("champ-dist").textContent = Math.floor(Number(scores[0].distance)).toLocaleString("pt-BR") + " KM";
    } else if (champBox) champBox.classList.add("hidden");
}

function updateRankingUI() {
    topScores.sort((a, b) => Number(b.kills) - Number(a.kills) || Number(b.distance) - Number(a.distance));
    topScores = topScores.slice(0, 10);
    localStorage.setItem(LOCAL_SCORES_KEY, JSON.stringify(topScores));
}

async function refreshUniversalRanking() {
    const request = ++rankingRequest;
    try {
        const result = await zenithApi({ action: "leaderboard" });
        if (!Array.isArray(result.leaderboard)) throw new Error("Resposta inválida.");
        if (request === rankingRequest) renderRanking(result.leaderboard, true);
    } catch (_) {
        if (request === rankingRequest) renderRanking(topScores, false);
    }
}

async function syncPendingScores() {
    if (isSyncingScores || !navigator.onLine || !playerProfile?.nickname) return;
    clearTimeout(syncRetryTimer);
    isSyncingScores = true;
    try {
        const player = await ensurePlayerRegistered();
        while (pendingScores.length) {
            const run = pendingScores[0];
            await zenithApi({
                action: "submit_score", player_id: player.player_id,
                player_secret: player.player_secret, run_id: run.run_id,
                kills: run.kills, distance: run.distance
            });
            pendingScores.shift();
            localStorage.setItem(PENDING_STORAGE_KEY, JSON.stringify(pendingScores));
        }
        const status = document.getElementById("record-status");
        if (status && !document.getElementById("game-over-screen").classList.contains("hidden")) {
            status.textContent = "RESULTADO SINCRONIZADO COM O RANKING UNIVERSAL.";
        }
        refreshUniversalRanking();
    } catch (error) {
        const status = document.getElementById("record-status");
        if (status && !document.getElementById("game-over-screen").classList.contains("hidden")) {
            status.textContent = "PARTIDA GUARDADA LOCALMENTE. A SINCRONIZAÇÃO SERÁ TENTADA DEPOIS.";
        }
        if (pendingScores.length && navigator.onLine && (!error.status || error.status === 429 || error.status >= 500)) {
            syncRetryTimer = setTimeout(syncPendingScores, error.status === 429 ? 3500 : 30000);
        }
    } finally {
        isSyncingScores = false;
    }
}

function newRunId() {
    if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
}
function recordRun(game) {
    if (game.runRecorded) return;
    game.runRecorded = true;
    const run = {
        run_id: newRunId(), nickname: playerProfile?.nickname || "PILOT",
        kills: game.kills, distance: Number(game.distance.toFixed(2)),
        created_at: new Date().toISOString()
    };
    topScores.push(run);
    updateRankingUI();
    pendingScores.push({ run_id: run.run_id, kills: run.kills, distance: run.distance });
    pendingScores = pendingScores.slice(-100);
    localStorage.setItem(PENDING_STORAGE_KEY, JSON.stringify(pendingScores));
    const status = document.getElementById("record-status");
    if (status) status.textContent = navigator.onLine ? "RESULTADO REGISTRADO NESTE DISPOSITIVO. SINCRONIZANDO..." : "PARTIDA GUARDADA LOCALMENTE. ENVIO QUANDO HOUVER CONEXÃO.";
    syncPendingScores();
}

let modalOpener = null;
function setModal(id, show) {
    const modal = document.getElementById(id);
    if (show) modalOpener = document.activeElement;
    modal.classList.toggle('hidden', !show);
    if (show) modal.querySelector('.close-modal').focus();
    else if (modalOpener && modalOpener.focus) { modalOpener.focus(); modalOpener = null; }
}
function toggleModal(show) {
    setModal('modal-instructions', show);
}
function toggleRanking(show) {
    setModal('modal-ranking', show);
    if (show) {
        document.getElementById("ranking-source").textContent = "CARREGANDO RANKING UNIVERSAL...";
        document.getElementById("ranking-list").replaceChildren();
        refreshUniversalRanking();
    }
}
for (const id of ['modal-instructions','modal-ranking','modal-settings']) {
    const modal = document.getElementById(id);
    const close = () => id === 'modal-ranking' ? toggleRanking(false) : id === 'modal-settings' ? toggleSettings(false) : toggleModal(false);
    modal.addEventListener('click', e => { if (e.target === modal) close(); });
    modal.addEventListener('keydown', e => {
        if (e.key === 'Escape') { e.preventDefault(); close(); }
        if (e.key === 'Tab') {
            const controls = [...modal.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href]')];
            if (!controls.length) return;
            const first = controls[0], last = controls[controls.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
    });
}
function showGameOverScreen(game) {
    const screen = document.getElementById("game-over-screen");
    if (!screen) return;
    document.body.dataset.view = 'gameover';
    screen.classList.remove("hidden");
    document.getElementById("final-stats").textContent =
        "DISTÂNCIA: " + Math.floor(game.distance) + " Km | ABATES: " + game.kills;
    recordRun(game);
    updateGameControls();
}
function startGame() {
    if (gameInstance.isRunning || !playerProfile?.nickname) return;
    clearTimeout(gameInstance.gameOverTimer);
    gameInstance.gameOverTimer = null;
    gameInstance.stopLoop();
    gameInstance.reset();
    gameInstance.isRunning = true;
    gameInstance.isPaused = false;
    gameInstance.clearInputs();
    gameInstance.runRecorded = false;
    ["profile-screen", "start-screen", "game-over-screen"].forEach(id => document.getElementById(id).classList.add("hidden"));
    document.body.dataset.view = 'playing';
    window.scrollTo(0, 0);
    gameInstance.canvas.style.cursor = 'none';
    gameInstance.canvas.focus({preventScroll:true});
    gameInstance.sound.init();
    if (gameInstance.sound.ctx?.state === 'suspended') gameInstance.sound.ctx.resume().catch(() => {});
    gameInstance.playBackground();
    updateGameControls();
    gameInstance.startLoop();
}
function returnToMenu() {
    if (gameInstance.isRunning && !window.confirm('Abandonar esta partida? O resultado atual não será enviado.')) return;
    // Se a animação de derrota ainda não terminou, preserva o resultado final.
    if (gameInstance.isGameOver && !gameInstance.runRecorded) recordRun(gameInstance);
    clearTimeout(gameInstance.gameOverTimer);
    gameInstance.gameOverTimer = null;
    gameInstance.stopLoop();
    gameInstance.clearInputs();
    gameInstance.isRunning = false;
    gameInstance.isPaused = false;
    gameInstance.reset();
    AUDIO.bg.pause(); AUDIO.bg.currentTime = 0;
    document.body.dataset.view = 'menu';
    gameInstance.canvas.style.cursor = 'default';
    document.getElementById('game-over-screen').classList.add('hidden');
    initializePlayerProfile();
    updateGameControls();
    refreshUniversalRanking();
    window.scrollTo(0,0);
}

function initializePlayerProfile() {
    updateProfileLabel();
    if (playerProfile?.nickname) {
        document.getElementById("profile-screen").classList.add("hidden");
        document.getElementById("start-screen").classList.remove("hidden");
        if (navigator.onLine) syncPendingScores();
    } else {
        document.getElementById("start-screen").classList.add("hidden");
        document.getElementById("profile-screen").classList.remove("hidden");
        document.getElementById("player-nickname").focus();
    }
}

document.getElementById('profile-form').addEventListener('submit', e => {
    e.preventDefault();
    saveNickname();
});
window.addEventListener("online", syncPendingScores);
updateRankingUI();
initializePlayerProfile();
updateGameControls();
refreshUniversalRanking();

