/* xLFr4n · MICRODOOM · motor original para el navegador */
(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const frame = document.getElementById("frame");
  const ctx = canvas.getContext("2d", { alpha: false });
  const W = canvas.width;
  const H = canvas.height;
  const VIEW_H = 160;
  const FOV = Math.PI / 3;
  const TAU = Math.PI * 2;
  const MAX_DT = 0.05;
  const SIM_DT = 1 / 35;
  const SAVE_KEY = "xlfr4n-microdoom-save-v2";
  const SETTINGS_KEY = "xlfr4n-microdoom-settings-v3";
  const DEFAULT_SETTINGS = {
    mouseSensitivity: 0.00075,
    masterVolume: 0.72,
    reducedFlash: false,
    crosshair: true
  };
  function loadSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null");
      const raw = saved && typeof saved === "object" ? saved : {};
      const mouseSensitivity = Number(raw.mouseSensitivity);
      const masterVolume = Number(raw.masterVolume);
      return {
        ...DEFAULT_SETTINGS,
        mouseSensitivity: Number.isFinite(mouseSensitivity) ? Math.min(0.0022, Math.max(0.00035, mouseSensitivity)) : DEFAULT_SETTINGS.mouseSensitivity,
        masterVolume: Number.isFinite(masterVolume) ? Math.min(1, Math.max(0, masterVolume)) : DEFAULT_SETTINGS.masterVolume,
        reducedFlash: raw.reducedFlash === true,
        crosshair: raw.crosshair !== false
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }
  function readStore(k) { try { return localStorage.getItem(k); } catch { return null; } }
  function writeStore(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } }
  const settings = loadSettings();

  ctx.imageSmoothingEnabled = false;
  const isTouch = window.matchMedia("(pointer: coarse)").matches;

  const MAP = [
    "###############################",
    "#......###..........###########",
    "#.........#.#.......###########",
    "#......###....#..#..###########",
    "#......D............###########",
    "#......#............###########",
    "########...#......#.##........#",
    "########............##..#.....#",
    "########.....#......##...##...#",
    "########............B.........#",
    "########....#.......##........#",
    "########..........#.##........#",
    "###############..##############",
    "###############..##############",
    "#...##..=.....................#",
    "#...+......#......#.....#.....#",
    "#...##.....................#..#",
    "########..##########...########",
    "#.............................#",
    "#...........#.....#.....#.....#",
    "#.............................#",
    "###############################",
  ];

  const playerSpawn = { x: 2.5, y: 2.5, a: 0.42 };
  const exit = { x: 27.5, y: 10.5 };

  const WEAPONS = {
    fist: { name: "PUÑOS", ammo: null, damage: [2, 20], cooldown: 0.42, range: 1.0, pellets: 1, spread: 0, auto: false },
    pistol: { name: "PISTOLA", ammo: "bullets", damage: [3, 12], cooldown: 0.18, range: 18, pellets: 1, spread: 0.018, auto: false },
    shotgun: { name: "ESCOPETA", ammo: "shells", damage: [3, 12], cooldown: 0.82, range: 16, pellets: 7, spread: 0.085, auto: false },
    chaingun: { name: "AMETRALLADORA", ammo: "bullets", damage: [3, 12], cooldown: 0.10, range: 18, pellets: 1, spread: 0.035, auto: true },
    rocket: { name: "LANZACOHETES", ammo: "rockets", damage: [20, 160], cooldown: 0.82, range: 24, pellets: 1, spread: 0, auto: false },
    plasma: { name: "RIFLE DE PLASMA", ammo: "cells", damage: [5, 40], cooldown: 0.08, range: 24, pellets: 1, spread: 0.012, auto: true },
    bfg: { name: "BFG9000", ammo: "cells", damage: [50, 200], cooldown: 1.10, range: 24, pellets: 1, spread: 0, auto: false },
    chainsaw: { name: "MOTOSIERRA", ammo: null, damage: [2, 20], cooldown: 0.09, range: 1.10, pellets: 1, spread: 0, auto: true }
  };

  const ENEMIES = {
    zombieman: { hp: 20, speed: 0.78, radius: 0.23, sight: 11, attackRange: 7, cooldown: 1.30, damage: 5, painChance: 0.22, projectile: false },
    shotguy: { hp: 30, speed: 0.74, radius: 0.24, sight: 11, attackRange: 7, cooldown: 1.45, damage: 4, painChance: 0.22, pellets: 5, spread: 0.13, projectile: false },
    imp: { hp: 60, speed: 0.64, radius: 0.27, sight: 12, attackRange: 8, cooldown: 1.65, damage: 12, painChance: 0.18, projectile: true },
    demon: { hp: 150, speed: 0.96, radius: 0.35, sight: 10, attackRange: 1.0, cooldown: 1.05, damage: 14, painChance: 0.28, projectile: false },
    cacodemon: { hp: 400, speed: 0.50, radius: 0.38, sight: 14, attackRange: 9, cooldown: 2.0, damage: 18, painChance: 0.12, projectile: true },
    baron: { hp: 1000, speed: 0.42, radius: 0.38, sight: 16, attackRange: 9, cooldown: 1.75, damage: 25, painChance: 0.08, projectile: true }
  };;;;

  const state = {
    mode: "title",
    paused: false,
    time: 0,
    kills: 0,
    totalKills: 0,
    items: 0,
    totalItems: 0,
    automap: false,
    damageFlash: 0,
    pickupFlash: 0,
    safeUntil: 0,
    secrets: 0,
    totalSecrets: 1,
    message: "",
    messageUntil: 0,
    bestTime: Number(readStore("xlfr4n-microdoom-best") || "0"),
    menuReturn: "pause",
    preferWindow: false
  };

  const player = {
    x: playerSpawn.x, y: playerSpawn.y, a: playerSpawn.a,
    hp: 100, armor: 0, armorType: 0,
    ammo: { bullets: 70, shells: 8, rockets: 0, cells: 0 },
    owned: { fist: true, pistol: true, shotgun: false, chaingun: false, rocket: false, plasma: false, bfg: false, chainsaw: false },
    ready: "pistol", pending: null,
    weaponTimer: 0, attackTimer: 0, muzzle: 0, recoil: 0,
    bob: 0, vx: 0, vy: 0
  };

  const enemies = [];
  const pickups = [];
  const barrels = [];
  const projectiles = [];
  const particles = [];
  const tracers = [];
  const navCache = new Map();
  let soundAlert = 0;
  const doors = new Map();
  const explored = new Set();
  const keys = Object.create(null);
  const zBuffer = new Float32Array(W);
  let last = performance.now();
  let accumulator = 0;
  let audio = null;
  let pointerLockRequested = false;
  let pointerLockFailed = false;
  let pointerWasLocked = false;
  const gameUI = document.getElementById("game-ui");
  const menuPanels = [...document.querySelectorAll("[data-menu]")];
  let visibleMenu = "";

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function int(a, b) { return Math.floor(rand(a, b + 1)); }
  function wrapAngle(a) { return ((a % TAU) + TAU) % TAU; }
  function angleDiff(a, b) { return ((a - b + Math.PI) % TAU + TAU) % TAU - Math.PI; }
  function key(x, y) { return x + "," + y; }

  function tile(tx, ty) {
    if (ty < 0 || ty >= MAP.length || tx < 0 || tx >= MAP[0].length) return "#";
    return MAP[ty][tx];
  }

  function doorOpen(tx, ty) {
    const d = doors.get(key(tx, ty));
    return !!d?.open;
  }

  function doorKind(t) { return t === "D" || t === "B" || t === "+"; }

  function walkableCell(tx, ty) {
    const t = tile(tx, ty);
    return t === "." || (doorKind(t) && doorOpen(tx, ty));
  }

  function solidAt(x, y) {
    return !walkableCell(Math.floor(x), Math.floor(y));
  }

  function blocked(x, y, radius) {
    const r = radius ?? 0.16;
    const samples = [[-r,-r],[r,-r],[-r,r],[r,r],[0,-r],[0,r],[-r,0],[r,0]];
    return samples.some(([sx, sy]) => solidAt(x + sx, y + sy));
  }

  function tryMove(body, dx, dy, radius) {
    const r = radius ?? 0.16;
    const canOccupy = (x, y) => {
      if (blocked(x, y, r)) return false;
      if (body === player) {
        for (const e of enemies) {
          if (e.alive && Math.hypot(e.x - x, e.y - y) < r + ENEMIES[e.type].radius) return false;
        }
        for (const b of barrels) {
          if (b.alive && Math.hypot(b.x - x, b.y - y) < r + 0.22) return false;
        }
      }
      return true;
    };
    const nx = body.x + dx;
    const ny = body.y + dy;
    if (canOccupy(nx, body.y)) body.x = nx;
    if (canOccupy(body.x, ny)) body.y = ny;
  }

  function lineOfSight(ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, dist = Math.hypot(dx, dy);
    const steps = Math.ceil(dist / 0.10);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (solidAt(ax + dx * t, ay + dy * t)) return false;
    }
    return true;
  }

  function rayCast(sx, sy, angle) {
    const sin = Math.sin(angle), cos = Math.cos(angle);
    let mx = Math.floor(sx), my = Math.floor(sy);
    const ddx = Math.abs(1 / (cos || 1e-9));
    const ddy = Math.abs(1 / (sin || 1e-9));
    const stepx = cos < 0 ? -1 : 1, stepy = sin < 0 ? -1 : 1;
    let sxide = cos < 0 ? (sx - mx) * ddx : (mx + 1 - sx) * ddx;
    let syide = sin < 0 ? (sy - my) * ddy : (my + 1 - sy) * ddy;
    let side = 0, dist = 24;
    for (let i = 0; i < 96; i++) {
      if (sxide < syide) { sxide += ddx; mx += stepx; side = 0; dist = sxide - ddx; }
      else { syide += ddy; my += stepy; side = 1; dist = syide - ddy; }
      const t = tile(mx, my);
      if (t === "#" || t === "=" || (doorKind(t) && !doorOpen(mx, my))) break;
    }
    dist = clamp(dist, 0.001, 24);
    let wallPos = side === 0 ? sy + dist * sin : sx + dist * cos;
    wallPos -= Math.floor(wallPos);
    return { dist, side, mx, my, wallPos };
  }

  function findFloorNear(x, y) {
    if (!solidAt(x, y)) return { x, y };
    for (let r = 1; r < 8; r++) {
      for (let oy = -r; oy <= r; oy++) {
        for (let ox = -r; ox <= r; ox++) {
          const nx = Math.floor(x) + ox + 0.5;
          const ny = Math.floor(y) + oy + 0.5;
          if (!solidAt(nx, ny)) return { x: nx, y: ny };
        }
      }
    }
    return { x: 2.5, y: 1.5 };
  }

  function navKey(x, y) { return x + "," + y; }

  function nextPathCell(sx, sy, tx, ty) {
    const start = Math.floor(sx) + "," + Math.floor(sy);
    const goal = Math.floor(tx) + "," + Math.floor(ty);
    if (start === goal) return null;
    const queue = [[Math.floor(sx), Math.floor(sy)]];
    const prev = new Map([[start, null]]);
    const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
    while (queue.length) {
      const [x,y] = queue.shift();
      const here = navKey(x,y);
      if (here === goal) break;
      for (const [dx,dy] of dirs) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || ny >= MAP.length || nx >= MAP[0].length) continue;
        const t = tile(nx,ny);
        if (!(t === "." || (doorKind(t) && doorOpen(nx,ny)))) continue;
        const k = navKey(nx,ny);
        if (prev.has(k)) continue;
        prev.set(k, here);
        queue.push([nx,ny]);
      }
    }
    if (!prev.has(goal)) return null;
    let cur = goal;
    let parent = prev.get(cur);
    while (parent && parent !== start) {
      cur = parent;
      parent = prev.get(cur);
    }
    const [px,py] = cur.split(",").map(Number);
    return { x: px + 0.5, y: py + 0.5 };
  }

  function wakeNearbyEnemies(radius = 12) {
    for (const e of enemies) {
      if (!e.alive) continue;
      if (Math.hypot(e.x - player.x, e.y - player.y) <= radius) {
        e.target = player;
        e.state = "chase";
      }
    }
  }

  function spawnEnemy(type, x, y) {
    const p = findFloorNear(x, y);
    const d = ENEMIES[type];
    enemies.push({
      type, x: p.x, y: p.y, hp: d.hp, maxHp: d.hp, alive: true,
      cd: rand(1.0, 1.0 + d.cooldown), pain: 0, state: "idle",
      angle: 0, phase: rand(0, TAU), strafe: Math.random() < 0.5 ? -1 : 1,
      target: player, pathTimer: 0, path: [], dead:false, deathTimer:0, windup: 0, attackFlash: 0
    });
  }

  function targetAlive(target) {
    return target === player ? state.mode === "playing" : !!target?.alive;
  }

  function targetPosition(enemy) {
    const target = targetAlive(enemy.target) ? enemy.target : player;
    return { target, x: target.x, y: target.y };
  }

  function spawnPickup(type, x, y, value) {
    const p = findFloorNear(x, y);
    pickups.push({ type, x: p.x, y: p.y, value: value ?? 1, taken: false, phase: rand(0, TAU) });
  }

  function spawnBarrel(x, y) {
    const p = findFloorNear(x, y);
    barrels.push({ x: p.x, y: p.y, alive: true, phase: rand(0, TAU) });
  }

  function setupLevel() {
    enemies.length = 0; pickups.length = 0; barrels.length = 0; projectiles.length = 0; particles.length = 0; tracers.length = 0;
    doors.clear(); explored.clear();
    for (let y = 0; y < MAP.length; y++) {
      for (let x = 0; x < MAP[y].length; x++) {
        const cell = MAP[y][x];
        if (cell === "D" || cell === "B" || cell === "+") doors.set(key(x, y), { open: false, locked: cell === "B", secret: cell === "+" });
      }
    }

    spawnEnemy("zombieman", 11.5, 4.5);
    spawnEnemy("shotguy", 15.5, 7.5);
    spawnEnemy("imp", 18.5, 4.5);
    spawnEnemy("zombieman", 14.5, 10.5);
    spawnEnemy("demon", 10.5, 19.5);
    spawnEnemy("imp", 22.5, 15.5);
    spawnEnemy("zombieman", 9.5, 15.5);
    spawnEnemy("zombieman", 22.5, 19.5);
    spawnEnemy("imp", 27.5, 15.5);
    spawnEnemy("cacodemon", 24.5, 8.5);
    spawnEnemy("baron", 27.5, 8.5);
    spawnEnemy("zombieman", 26.5, 7.5);

    spawnPickup("stim", 8.5, 2.5, 10);
    spawnPickup("shotgun", 13.5, 3.5, 1);
    spawnPickup("clip", 12.5, 5.5, 10);
    spawnPickup("armor", 17.5, 2.5, 100);
    spawnPickup("shells", 14.5, 9.5, 4);
    spawnPickup("keyblue", 16.5, 9.5, 1);
    spawnPickup("chaingun", 18.5, 9.5, 1);
    spawnPickup("medkit", 10.5, 15.5, 25);
    spawnPickup("shellbox", 19.5, 15.5, 8);
    spawnPickup("clipbox", 10.5, 19.5, 20);
    spawnPickup("rocketlauncher", 8.5, 19.5, 1);
    spawnPickup("rockets", 14.5, 19.5, 2);
    spawnPickup("plasmagun", 23.5, 10.5, 1);
    spawnPickup("cellpack", 28.5, 10.5, 20);
    spawnPickup("soulsphere", 28.5, 7.5, 100);
    spawnPickup("bfg", 28.5, 9.5, 1);
    spawnPickup("chainsaw", 2.5, 15.5, 1);
    spawnPickup("megaarmor", 3.5, 15.5, 200);
    spawnBarrel(13.5, 7.5);
    spawnBarrel(20.5, 15.5);
    spawnBarrel(16.5, 19.5);
    spawnBarrel(23.5, 10.5);

    state.kills = 0;
    state.totalKills = enemies.length;
    state.items = 0;
    state.totalItems = pickups.length;
    state.secrets = 0;
    state.totalSecrets = 1;
    explored.add(key(Math.floor(player.x), Math.floor(player.y)));
  }

  function resetPlayer() {
    Object.assign(player, {
      x: playerSpawn.x, y: playerSpawn.y, a: playerSpawn.a,
      hp: 100, armor: 0, armorType: 0,
      ammo: { bullets: 70, shells: 8, rockets: 0, cells: 0 },
      owned: { fist: true, pistol: true, shotgun: false, chaingun: false, rocket: false, plasma: false, bfg: false, chainsaw: false },
      ready: "pistol", pending: null, weaponState: "ready", weaponTimer: 0, attackTimer: 0,
      muzzle: 0, recoil: 0, bob: 0, vx: 0, vy: 0
    });
  }

  function newGame() {
    resetInput();
    resetPlayer();
    setupLevel();
    state.mode = "playing";
    state.paused = false;
    state.menuReturn = "pause";
    state.time = 0;
    state.damageFlash = 0;
    state.pickupFlash = 0;
    state.safeUntil = 2.2;
    toast("ENCUENTRA LA TARJETA AZUL · LIMPIA EL SECTOR · LLEGA A LA SALIDA", 4);
    beep("start");
  }

  function toast(msg, seconds) {
    state.message = msg;
    state.messageUntil = performance.now() + (seconds || 2) * 1000;
  }

  function persistSettings() {
    writeStore(SETTINGS_KEY, JSON.stringify(settings));
  }

  function applyFrame() {
    const compact = window.matchMedia("(max-width: 900px)").matches;
    document.body.classList.toggle("md-full", isTouch && compact && !state.preferWindow && state.mode !== "title");
  }
  let menuShownAt = -1000;
  function showMenu(name) {
    if (!gameUI) return;
    if (!visibleMenu && name) menuShownAt = performance.now();
    visibleMenu = name || "";
    gameUI.dataset.screen = visibleMenu || "hidden";
    gameUI.hidden = !visibleMenu;
    applyFrame();
    for (const panel of menuPanels) panel.hidden = panel.dataset.menu !== visibleMenu;
    const sens = document.getElementById("setting-sensitivity");
    const sensValue = document.getElementById("setting-sensitivity-value");
    const volume = document.getElementById("setting-volume");
    const volumeValue = document.getElementById("setting-volume-value");
    const reducedFlash = document.getElementById("setting-reduced-flash");
    const crosshair = document.getElementById("setting-crosshair");
    if (sens) sens.value = String(Math.round(settings.mouseSensitivity * 100000));
    if (sensValue) sensValue.textContent = (settings.mouseSensitivity * 1000).toFixed(2);
    if (volume) volume.value = String(Math.round(settings.masterVolume * 100));
    if (volumeValue) volumeValue.textContent = String(Math.round(settings.masterVolume * 100)) + "%";
    if (reducedFlash) reducedFlash.checked = !!settings.reducedFlash;
    if (crosshair) crosshair.checked = !!settings.crosshair;

    if (gameUI) {
      const menu = gameUI.querySelector("[data-menu=\"" + (visibleMenu || "title") + "\"]");
      if (menu) {
        menu.querySelector(".menu-kills")?.replaceChildren(document.createTextNode(
          String(state.kills).padStart(2, "0") + " / " + String(state.totalKills).padStart(2, "0")
        ));
        menu.querySelector(".menu-items")?.replaceChildren(document.createTextNode(
          String(state.items).padStart(2, "0") + " / " + String(state.totalItems).padStart(2, "0")
        ));
        menu.querySelector(".menu-time")?.replaceChildren(document.createTextNode(state.time.toFixed(1) + "s"));
        if (visibleMenu === "won" || visibleMenu === "dead") {
          const note = menu.querySelector(".menu-subtitle");
          if (note) {
            const best = state.bestTime ? " Mejor: " + state.bestTime.toFixed(1) + "s." : "";
            note.textContent = (visibleMenu === "won" ? "Sector cerrado." : "El sector sigue en pie.") + " Secretos " + state.secrets + "/" + state.totalSecrets + "." + best;
          }
        }
      }
    }
  }

  function syncMenu() {
    let next = "";
    if (state.mode === "title") {
      next = (visibleMenu === "options" || visibleMenu === "controls") ? visibleMenu : "title";
    } else if (state.mode === "playing" && state.paused) {
      next = (visibleMenu === "options" || visibleMenu === "controls") ? visibleMenu : (state.menuReturn || "pause");
    } else if (state.mode === "dead") next = "dead";
    else if (state.mode === "won") next = "won";

    if (next !== visibleMenu) showMenu(next);
  }

  function returnToTitle() {
    state.paused = false;
    state.mode = "title";
    state.menuReturn = "pause";
    document.exitPointerLock?.();
    for (const k of Object.keys(keys)) keys[k] = false;
    showMenu("title");
  }

  let pausedAt = 0;
  function pauseGame() {
    if (state.mode !== "playing" || state.paused) return;
    state.paused = true;
    pausedAt = performance.now();
    state.menuReturn = "pause";
    document.exitPointerLock?.();
    for (const k of Object.keys(keys)) keys[k] = false;
    releaseTouch();
    showMenu("pause");
  }

  function resumeGame() {
    if (state.mode !== "playing") return;
    state.paused = false;
    showMenu("");
    lockMouse();
  }

  function objectiveText() {
    if (!hasKeycard()) return "OBJETIVO · ENCUENTRA LA TARJETA AZUL";
    if (state.kills < state.totalKills) return "OBJETIVO · LIMPIA EL SECTOR";
    return "OBJETIVO · LLEGA A LA SALIDA";
  }

  function buttonAction(action) {
    if(isTouch&&performance.now()-menuShownAt<400)return;
    initAudio();
    beep("menu");
    if (action === "start" || action === "restart") {
      newGame();
      showMenu("");
      lockMouse();
      return;
    }
    if (action === "resume") {
      resumeGame();
      return;
    }
    if (action === "pause") {
      pauseGame();
      return;
    }
    if (action === "controls") {
      state.menuReturn = state.mode === "playing" && state.paused ? "pause" : "title";
      showMenu("controls");
      return;
    }
    if (action === "options") {
      state.menuReturn = state.mode === "playing" && state.paused ? "pause" : "title";
      showMenu("options");
      return;
    }
    if (action === "back") {
      showMenu(state.menuReturn || "title");
      return;
    }
    if (action === "main-menu") {
      returnToTitle();
      return;
    }
    if (action === "save") {
      if (state.mode === "playing" && state.paused) saveGame();
      return;
    }
    if (action === "load") {
      loadGame();
      if (state.mode === "playing") { showMenu(""); lockMouse(); } else showMessageOnMenu();
      return;
    }
    if (action === "exit") {
      window.location.href = "../";
      return;
    }
    if (action === "reset-settings") {
      Object.assign(settings, DEFAULT_SETTINGS);
      persistSettings();
      showMenu(visibleMenu);
    }
  }

  function showMessageOnMenu() {
    const note = gameUI.querySelector("[data-menu=\"" + visibleMenu + "\"] .menu-subtitle");
    if (note) note.textContent = state.message;
  }

  function initAudio() {
    if (!audio) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (C) audio = new C();
    }
    if (audio && audio.state !== "running") audio.resume().catch(() => {});
    ensureMusic();
  }

  let music = null;
  let noiseBuf = null;
  function ensureMusic() {
    if (!audio || music) return;
    try {
      const g = audio.createGain();
      g.gain.value = 0.012 * clamp(settings.masterVolume, 0, 1);
      g.connect(audio.destination);
      const a = audio.createOscillator();
      const b = audio.createOscillator();
      a.type = "sine";
      b.type = "triangle";
      a.frequency.value = 55;
      b.frequency.value = 82.4;
      const ga = audio.createGain();
      const gb = audio.createGain();
      ga.gain.value = 0.7;
      gb.gain.value = 0.22;
      a.connect(ga); b.connect(gb); ga.connect(g); gb.connect(g);
      a.start(); b.start();
      music = { g, a, b };
    } catch {
      music = {};
    }
  }
  function burst(freq, seconds, gain) {
    if (!audio) return;
    try {
      if (!noiseBuf) {
        noiseBuf = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      const src = audio.createBufferSource();
      src.buffer = noiseBuf;
      const filter = audio.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = freq;
      const g = audio.createGain();
      const now = audio.currentTime;
      g.gain.setValueAtTime(Math.max(0.0001, gain * clamp(settings.masterVolume, 0, 1)), now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
      src.connect(filter); filter.connect(g); g.connect(audio.destination);
      src.start(now); src.stop(now + seconds + 0.02);
    } catch {}
  }

  function beep(kind) {
    if (!audio) return;
    const shots = { pistol:[1700,.045,.045], shotgun:[780,.15,.07], chaingun:[2100,.028,.03], rocket:[420,.18,.06], plasma:[2600,.04,.028], bfg:[320,.32,.07], explosion:[380,.28,.08], chainsaw:[640,.07,.025], hurt:[260,.09,.035], door:[520,.1,.018] };
    if (shots[kind]) burst(shots[kind][0], shots[kind][1], shots[kind][2]);
    const p = {
      start:[80,160,.13,"sawtooth",.025],
      pistol:[180,65,.07,"square",.04],
      shotgun:[92,28,.17,"sawtooth",.065],
      chaingun:[220,100,.045,"square",.03],
      rocket:[90,25,.22,"sawtooth",.06],
      plasma:[340,90,.07,"square",.035],
      bfg:[180,35,.40,"sawtooth",.08],
      punch:[125,45,.09,"triangle",.045],
      chainsaw:[140,75,.10,"sawtooth",.045],
      pickup:[480,920,.11,"square",.025],
      key:[280,760,.26,"triangle",.03],
      hurt:[65,30,.14,"sawtooth",.05],
      door:[170,75,.28,"sawtooth",.018],
      monster:[82,45,.14,"triangle",.025],
      death:[105,34,.45,"sawtooth",.05],
      explosion:[120,22,.5,"sawtooth",.08],
      hit:[240,120,.05,"triangle",.025],
      menu:[520,660,.05,"square",.02],
      win:[330,990,.6,"triangle",.045],
      ambient:[48,41,1.1,"sine",.012]
    }[kind] || [160,80,.08,"square",.03];
    const now = audio.currentTime;
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = p[3]; o.frequency.setValueAtTime(p[0], now);
    o.frequency.exponentialRampToValueAtTime(Math.max(20,p[1]), now + p[2]);
    const volume = p[4] * clamp(settings.masterVolume, 0, 1);
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(.0001, now + p[2]);
    o.connect(g); g.connect(audio.destination); o.start(now); o.stop(now + p[2] + .01);
  }

  function hurt(amount) {
    if(state.mode!=="playing")return;
    if(state.time < state.safeUntil)return;
    let saved=0;
    if(player.armorType===1)saved=Math.floor(amount/3);
    else if(player.armorType===2)saved=Math.floor(amount/2);
    if(saved>player.armor)saved=player.armor;
    player.armor-=saved;
    if(player.armor<=0)player.armorType=0;
    const dealt=amount-saved;
    player.hp-=dealt;
    state.damageFlash=.18;
    beep("hurt");
    if(player.hp<=0){
      player.hp=0;
      state.mode="dead";
      state.paused=false;
      document.exitPointerLock?.();
      beep("death");
    }
  }


  function hasKeycard() {
    return pickups.some(p => p.type === "keyblue" && p.taken);
  }

  function completeLevel() {
    state.mode="won";
    state.paused=false;
    if(!state.bestTime || state.time<state.bestTime){
      state.bestTime=state.time;
      writeStore("xlfr4n-microdoom-best",String(state.time));
    }
    document.exitPointerLock?.();
    beep("win");
  }

  function useDoor() {
    const nearExit=Math.hypot(player.x-exit.x,player.y-exit.y)<.95;
    if(nearExit){
      if(!hasKeycard()){
        toast("NECESITAS LA TARJETA AZUL",1.4);
        beep("door");
        return;
      }
      if(state.kills<state.totalKills){
        toast("EL SECTOR NO ESTÁ DESPEJADO",1.4);
        return;
      }
      toast("SALIENDO DEL SECTOR",.8);
      completeLevel();
      return;
    }

    const fx=player.x+Math.cos(player.a)*1.05;
    const fy=player.y+Math.sin(player.a)*1.05;
    const tx=Math.floor(fx),ty=Math.floor(fy),t=tile(tx,ty);
    if (t === "=") {
      let opened = false;
      for (const d of doors.values()) {
        if (!d.secret || d.open) continue;
        d.open = true;
        opened = true;
      }
      if (opened) {
        state.secrets = Math.min(state.totalSecrets, state.secrets + 1);
        toast("EL PANEL CEDE. HAY UN HUECO.", 2.2);
        beep("key");
      } else {
        toast("EL PANEL YA NO SE MUEVE", 1.1);
        beep("door");
      }
      return;
    }
    if (t === "+" && !doorOpen(tx, ty)) {
      toast("NO CEDE. BUSCA EL PANEL.", 1.4);
      beep("door");
      return;
    }
    if(t!=="D"&&t!=="B"){
      toast("NADA QUE USAR AQUÍ",1.0);
      return;
    }
    const d=doors.get(key(tx,ty));
    if(d.locked&&!hasKeycard()){
      toast("NECESITAS LA TARJETA AZUL",1.5);
      beep("door");
      return;
    }
    if(d.open){
      const cx=tx+.5,cy=ty+.5;
      const blockedByPlayer=Math.hypot(player.x-cx,player.y-cy)<.68;
      const blockedByEnemy=enemies.some(e=>e.alive&&Math.hypot(e.x-cx,e.y-cy)<ENEMIES[e.type].radius+.20);
      if(blockedByPlayer||blockedByEnemy){
        toast("PUERTA BLOQUEADA",1.0);
        beep("door");
        return;
      }
    }
    d.open=!d.open;
    toast(d.open?"PUERTA ABIERTA":"PUERTA CERRADA",1.0);
    beep("door");
  }


  function weaponHasAmmo(name) {
    const w=WEAPONS[name];
    if(!w?.ammo)return true;
    return player.ammo[w.ammo] >= (name==="bfg" ? 40 : 1);
  }

  function selectWeapon(name) {
    if (!player.owned[name] || !weaponHasAmmo(name)) return;
    if (player.ready === name && player.weaponState === "ready") return;

    // Se guarda la última petición para que los cambios rápidos de arma sean deterministas.
    player.pending = name;
    if (player.weaponState === "ready") {
      player.weaponState = "lowering";
      player.weaponTimer = 0.09;
    }
  }

  function nextWeapon() {
    const order = ["fist", "pistol", "shotgun", "chaingun", "rocket", "plasma", "bfg", "chainsaw"];
    const i = order.indexOf(player.ready);
    for (let n = 1; n <= order.length; n++) {
      const w = order[(i + n) % order.length];
      if (player.owned[w] && weaponHasAmmo(w)) { selectWeapon(w); return; }
    }
  }

  function chooseFallback() {
    if (player.owned.plasma && player.ammo.cells >= 1) return "plasma";
    if (player.owned.chaingun && player.ammo.bullets) return "chaingun";
    if (player.owned.rocket && player.ammo.rockets) return "rocket";
    if (player.owned.shotgun && player.ammo.shells) return "shotgun";
    if (player.ammo.bullets) return "pistol";
    return player.owned.chainsaw ? "chainsaw" : "fist";
  }

  function visibleTarget(angle, range, cone) {
    let best = null, bestD = range;
    for (const e of enemies) {
      if (!e.alive) continue;
      const dx = e.x - player.x, dy = e.y - player.y, d = Math.hypot(dx, dy);
      if (d >= bestD || Math.abs(angleDiff(Math.atan2(dy, dx), angle)) > cone) continue;
      if (!lineOfSight(player.x, player.y, e.x, e.y)) continue;
      best = e; bestD = d;
    }
    return best;
  }

  function impact(x, y, rgb, count) {
    for (let i = 0; i < (count || 4); i++) {
      particles.push({ x, y, vx: rand(-1,1), vy: rand(-1,1), life: rand(.08,.25), max:.25, rgb });
    }
  }

  function hitEnemy(e,damage,source=player) {
    if(!e?.alive)return;
    e.hp-=damage;
    beep("hit");
    if(Math.random()<ENEMIES[e.type].painChance)e.pain=.12;
    if(source&&source!==e)e.target=source;
    e.state="chase";
    if(e.hp<=0)killEnemy(e);
  }

  function killEnemy(e) {
    if (!e.alive) return;
    e.alive=false;
    e.state="dead";
    e.dead=true;
    e.deathTimer=0;
    state.kills++;
    impact(e.x,e.y,e.type==="cacodemon"?"230,75,55":"205,65,40",10);
  }


  function shoot() {
    if (state.mode !== "playing" || state.paused || player.weaponState !== "ready" || player.attackTimer > 0) return;
    const name = player.ready;
    const w = WEAPONS[name];
    const cost = name === "bfg" ? 40 : (w.ammo ? 1 : 0);

    if (w.ammo && player.ammo[w.ammo] < cost) {
      const fallback = chooseFallback();
      if (fallback !== name) selectWeapon(fallback);
      toast("SIN MUNICIÓN", 1.0);
      return;
    }

    if (w.ammo) player.ammo[w.ammo] -= cost;
    player.attackTimer = w.cooldown;
    player.muzzle = name === "chainsaw" ? .04 : .07;
    player.recoil = name === "shotgun" ? 5 : name === "rocket" ? 3 : name === "bfg" ? 7 : 2;
    soundAlert = 1.0;
    wakeNearbyEnemies();

    if (name === "fist" || name === "chainsaw") {
      const e = visibleTarget(player.a, w.range, name === "chainsaw" ? .24 : .16);
      if (e) {
        hitEnemy(e,int(w.damage[0],w.damage[1]),player);
        impact(e.x, e.y, "255,210,170", name === "chainsaw" ? 1 : 3);
      }
      beep(name === "chainsaw" ? "chainsaw" : "punch");
      return;
    }

    if (name === "rocket") {
      projectiles.push({
        x: player.x + Math.cos(player.a) * 0.42, y: player.y + Math.sin(player.a) * 0.42, a: player.a,
        speed: 7.0, damage: int(w.damage[0], w.damage[1]), life: 4,
        owner: player, type: "rocket"
      });
      beep("rocket");
      return;
    }

    if (name === "plasma") {
      projectiles.push({
        x: player.x + Math.cos(player.a) * 0.42, y: player.y + Math.sin(player.a) * 0.42, a: player.a + rand(-w.spread, w.spread),
        speed: 15, damage: int(w.damage[0], w.damage[1]), life: 2,
        owner: player, type: "plasma"
      });
      beep("plasma");
      return;
    }

    if (name === "bfg") {
      projectiles.push({
        x: player.x + Math.cos(player.a) * 0.5, y: player.y + Math.sin(player.a) * 0.5, a: player.a,
        speed: 5.2, damage: int(w.damage[0], w.damage[1]), life: 5,
        owner: player, type: "bfg"
      });
      beep("bfg");
      return;
    }

    for (let i = 0; i < w.pellets; i++) {
      const a = player.a + rand(-w.spread, w.spread);
      const wall = rayCast(player.x, player.y, a);
      const e = visibleTarget(a, w.range, .10 + w.spread);
      const barrel = barrelAlong(a, w.range);
      const ed = e ? Math.hypot(e.x-player.x, e.y-player.y) : 99;
      const bd = barrel ? Math.hypot(barrel.x-player.x, barrel.y-player.y) : 99;
      if (barrel && bd < wall.dist + .05 && bd <= ed) {
        detonateBarrel(barrel, player);
      } else if (e && ed < wall.dist + .05) {
        hitEnemy(e,int(w.damage[0],w.damage[1]),player);
        impact(e.x, e.y, "255,210,170", 1);
      } else {
        impact(player.x+Math.cos(a)*wall.dist, player.y+Math.sin(a)*wall.dist, "180,180,180", 1);
      }
    }
    beep(name);
  }
  function muzzlePoint(e, a) {
    const reach = ENEMIES[e.type].radius + 0.62;
    let x = e.x + Math.cos(a) * reach;
    let y = e.y + Math.sin(a) * reach;
    if (blocked(x, y, 0.05)) {
      x = e.x + Math.cos(a) * 0.2;
      y = e.y + Math.sin(a) * 0.2;
    }
    return { x, y };
  }
  function launchTracer(x, y, tx, ty, color) {
    tracers.push({ x, y, tx, ty, life: 0.38, max: 0.38, color });
    impact(tx, ty, color, 6);
  }
  function enemyAttack(e) {
    const d=ENEMIES[e.type];
    const t=targetPosition(e);
    const v=t.target;
    const a=Math.atan2(t.y-e.y,t.x-e.x);
    e.angle = a;

    if(d.projectile){
      const m = muzzlePoint(e, a);
      projectiles.push({
        x:m.x,y:m.y,a,
        speed:e.type==="cacodemon"?4.4:e.type==="baron"?6.0:5.6,
        damage:d.damage,life:5,owner:e,
        type:e.type==="baron"?"baronball":"fireball"
      });
      impact(m.x, m.y, e.type==="baron"?"120,230,140":"255,150,40", 5);
    }else if(d.pellets){
      const wall=rayCast(e.x,e.y,a);
      const dist=Math.hypot(t.x-e.x,t.y-e.y);
      const reach=Math.min(dist, wall.dist);
      launchTracer(e.x, e.y, e.x+Math.cos(a)*reach, e.y+Math.sin(a)*reach, "255,214,120");
      for(let i=0;i<d.pellets;i++){
        const sa=a+rand(-d.spread,d.spread);
        const pelletWall=rayCast(e.x,e.y,sa);
        if(pelletWall.dist>=dist-.05&&Math.random()<.72){
          const amount=int(3,d.damage);
          if(v===player)hurt(amount);else{
            v.hp-=amount;v.pain=.10;v.target=e;v.state="chase";
            if(v.hp<=0)killEnemy(v);
          }
        }
      }
    }else{
      const wall=rayCast(e.x,e.y,a);
      const dist=Math.hypot(t.x-e.x,t.y-e.y);
      const reach=Math.min(dist, wall.dist);
      launchTracer(e.x, e.y, e.x+Math.cos(a)*reach, e.y+Math.sin(a)*reach, d.attackRange<1.4?"255,90,60":"255,230,140");
      if(wall.dist>=dist-.05&&Math.random()<.72){
        if(v===player)hurt(d.damage);else{
          v.hp-=d.damage;v.pain=.12;v.target=e;v.state="chase";
          if(v.hp<=0)killEnemy(v);
        }
      }
    }
    e.cd=d.cooldown;e.attackFlash=.34;beep("monster");
  }
  function moveEnemy(e, dx, dy) {
    const r = ENEMIES[e.type].radius;
    const canOccupy = (x,y) => {
      if (blocked(x,y,r) || enemyOverlap(e,x,y)) return false;
      return Math.hypot(player.x-x,player.y-y) >= r + .16;
    };
    const nx=e.x+dx, ny=e.y+dy;
    if (canOccupy(nx,e.y)) e.x=nx;
    if (canOccupy(e.x,ny)) e.y=ny;
  }

  function enemyOverlap(me,x,y) {
    return enemies.some(e => e !== me && e.alive && Math.hypot(e.x-x,e.y-y) < .40);
  }

  function updateEnemies(dt) {
    for (const e of enemies) {
      if (!e.alive) {
        if (e.dead) e.deathTimer = Math.min(1, e.deathTimer + dt);
        continue;
      }
      const d=ENEMIES[e.type];
      e.cd-=dt;
      e.pain=Math.max(0,e.pain-dt);
      e.attackFlash=Math.max(0,(e.attackFlash||0)-dt);
      if (e.pain > 0) continue;
      e.pathTimer -= dt;

      if (!targetAlive(e.target)) e.target = player;
      const t = targetPosition(e);
      const dx=t.x-e.x, dy=t.y-e.y, dist=Math.hypot(dx,dy);
      const sees=lineOfSight(e.x,e.y,t.x,t.y);
      e.angle=Math.atan2(dy,dx);
      if (sees && dist < d.sight && e.state !== "chase") {
        e.state = "chase";
        e.cd = Math.max(e.cd, 0.9);
      }

      if (e.target === player && soundAlert > 0 && dist < d.sight * 1.4 && sees) {
        e.state="chase";
      } else if (e.target === player && sees && dist < d.sight) {
        e.state="chase";
      } else if (e.target !== player && !targetAlive(e.target)) {
        e.target=player;
      }

      if (dist <= d.attackRange && sees) {
        if (e.windup > 0) {
          e.windup -= dt;
          e.attackFlash = Math.max(e.attackFlash || 0, 0.12);
          if (e.windup <= 0) enemyAttack(e);
        } else if (e.cd <= 0) {
          e.windup = d.projectile ? 0.42 : 0.26;
          e.attackFlash = e.windup + 0.2;
        }
        continue;
      }
      e.windup = 0;

      if ((sees && dist < d.sight) || e.state === "chase") {
        e.state="chase";
        let dir=null;
        if(e.pathTimer<=0||!e.path){
          e.path=nextPathCell(e.x,e.y,t.x,t.y);
          e.pathTimer=.28+Math.random()*.12;
        }
        if(e.path){
          const px=e.path.x-e.x,py=e.path.y-e.y,pd=Math.hypot(px,py);
          if(pd>.08)dir={x:px/pd,y:py/pd};
        }
        if(!dir){
          const dd=Math.max(dist,.001);
          dir={x:dx/dd,y:dy/dd};
        }
        const orbit=(e.type==="demon"?.04:.12)*e.strafe;
        const sp=d.speed*dt;
        moveEnemy(e,(dir.x-dir.y*orbit)*sp,(dir.y+dir.x*orbit)*sp);
      } else {
        e.state="idle";
        e.phase += dt;
        const sp=d.speed*.10*dt;
        moveEnemy(e,Math.cos(e.phase)*sp,Math.sin(e.phase)*sp);
      }
    }
  }

  function explode(x, y, damage, radius, source) {
    impact(x, y, "255,130,60", 14);
    beep("explosion");
    const entities = [
      { obj: player, d: Math.hypot(player.x-x, player.y-y), isPlayer: true },
      ...enemies.filter(e => e.alive).map(e => ({ obj:e, d:Math.hypot(e.x-x,e.y-y), isPlayer:false }))
    ];
    for (const item of entities) {
      if (item.d > radius) continue;
      if (!lineOfSight(x,y,item.obj.x,item.obj.y)) continue;
      const scale = 1 - item.d / radius;
      const amount = Math.max(1, Math.round(damage * scale));
      if (item.isPlayer) {
        if (source !== player) hurt(amount);
        else hurt(Math.round(amount * 0.65));
      } else {
        item.obj.hp -= amount;
        item.obj.pain = .12;
        if (source && source !== item.obj) item.obj.target = source;
        item.obj.state = "chase";
        if (item.obj.hp <= 0) killEnemy(item.obj);
      }
    }
    for (const b of barrels) {
      if (!b.alive) continue;
      const bd = Math.hypot(b.x - x, b.y - y);
      if (bd < 0.25 || bd > radius) continue;
      if (!lineOfSight(x, y, b.x, b.y)) continue;
      detonateBarrel(b, source);
    }
  }

  function barrelAlong(angle, range) {
    let best = null, bestD = range;
    for (const b of barrels) {
      if (!b.alive) continue;
      const dx = b.x - player.x, dy = b.y - player.y, dist = Math.hypot(dx, dy);
      if (dist >= bestD || Math.abs(angleDiff(Math.atan2(dy, dx), angle)) > 0.16) continue;
      if (!lineOfSight(player.x, player.y, b.x, b.y)) continue;
      best = b; bestD = dist;
    }
    return best;
  }

  function detonateBarrel(b, source) {
    if (!b?.alive) return;
    b.alive = false;
    explode(b.x, b.y, 72, 2.2, source || player);
  }

  function updateProjectiles(dt) {
    for (const p of projectiles) {
      p.life -= dt;
      if (p.life <= 0) continue;
      const trail = p.type === "baronball" ? "90,220,130" : p.type === "plasma" ? "90,220,255" : p.type === "bfg" ? "170,255,190" : "255,120,40";
      particles.push({ x: p.x, y: p.y, vx: rand(-0.4, 0.4), vy: rand(-0.4, 0.4), life: 0.16, max: 0.16, rgb: trail });

      // Los proyectiles rápidos se parten en pasos para que no atraviesen enemigos finos.
      const travel = p.speed * dt;
      const substeps = Math.max(1, Math.ceil(travel / 0.09));
      const step = travel / substeps;
      let consumed = false;

      for (let stepIndex = 0; stepIndex < substeps && !consumed && p.life > 0; stepIndex++) {
        const nx = p.x + Math.cos(p.a) * step;
        const ny = p.y + Math.sin(p.a) * step;

        if (blocked(nx, ny, .07)) {
          if (p.type === "rocket" || p.type === "bfg") explode(p.x,p.y,p.damage,p.type==="bfg"?4.5:2.2,p.owner);
          else impact(p.x,p.y,p.type==="baronball"?"120,230,140":"255,140,40",6);
          p.life=0;
          consumed=true;
          break;
        }

        p.x=nx; p.y=ny;

        if (p.owner !== player && Math.hypot(p.x-player.x,p.y-player.y) < .22) {
          p.life=0;
          hurt(p.damage);
          impact(p.x,p.y,"255,120,50",7);
          consumed=true;
          break;
        }

        for (const other of enemies) {
          if (!other.alive || other === p.owner) continue;
          if (Math.hypot(p.x-other.x,p.y-other.y) >= ENEMIES[other.type].radius*.75) continue;
          if (p.type === "rocket" || p.type === "bfg") explode(p.x,p.y,p.damage,p.type==="bfg"?4.5:2.2,p.owner);
          else {
            hitEnemy(other,p.damage,p.owner);
            impact(other.x,other.y,"255,150,90",5);
          }
          p.life=0;
          consumed=true;
          break;
        }
        if (consumed) break;
        for (const b of barrels) {
          if (!b.alive || Math.hypot(p.x-b.x, p.y-b.y) >= 0.30) continue;
          detonateBarrel(b, p.owner);
          p.life=0;
          consumed=true;
          break;
        }
      }
    }
    for(let i=projectiles.length-1;i>=0;i--)if(projectiles[i].life<=0)projectiles.splice(i,1);
  }
  function updateTracers(dt) {
    for (const t of tracers) t.life -= dt;
    for (let i = tracers.length - 1; i >= 0; i--) if (tracers[i].life <= 0) tracers.splice(i, 1);
  }
  function updateParticles(dt) {
    for (const p of particles) { p.life-=dt; p.x+=p.vx*dt; p.y+=p.vy*dt; p.vx*=.92; p.vy*=.92; }
    for(let i=particles.length-1;i>=0;i--) if(particles[i].life<=0) particles.splice(i,1);
  }

  function collect() {
    for (const p of pickups) {
      if (p.taken || Math.hypot(player.x-p.x, player.y-p.y)>.42) continue;
      let take=true;

      if (p.type==="clip" || p.type==="clipbox") {
        if (player.ammo.bullets>=200) take=false;
        else player.ammo.bullets=Math.min(200,player.ammo.bullets+p.value);
      } else if (p.type==="shells" || p.type==="shellbox") {
        if (player.ammo.shells>=50) take=false;
        else player.ammo.shells=Math.min(50,player.ammo.shells+p.value);
      } else if (p.type==="rockets" || p.type==="rocketbox") {
        if (player.ammo.rockets>=50) take=false;
        else player.ammo.rockets=Math.min(50,player.ammo.rockets+p.value);
      } else if (p.type==="cells" || p.type==="cellpack") {
        if (player.ammo.cells>=300) take=false;
        else player.ammo.cells=Math.min(300,player.ammo.cells+p.value);
      } else if (p.type==="stim" || p.type==="medkit") {
        if (player.hp>=100) take=false;
        else player.hp=Math.min(100,player.hp+p.value);
      } else if (p.type==="armor") {
        if (player.armor>=100) take=false;
        else {
          player.armor=Math.min(100,player.armor+p.value);
          player.armorType=1;
        }
      } else if (p.type==="megaarmor") {
        if (player.armor>=200) take=false;
        else {
          player.armor=Math.min(200,player.armor+p.value);
          player.armorType=2;
        }
      } else if (p.type==="soulsphere") {
        if(player.hp>=200)take=false;
        else player.hp=Math.min(200,player.hp+p.value);
      } else if (p.type==="shotgun") {
        player.owned.shotgun=true;
        player.ammo.shells=Math.min(50,player.ammo.shells+4);
        selectWeapon("shotgun");
      } else if (p.type==="chaingun") {
        player.owned.chaingun=true;
        player.ammo.bullets=Math.min(200,player.ammo.bullets+20);
        selectWeapon("chaingun");
      } else if (p.type==="rocketlauncher") {
        player.owned.rocket=true;
        player.ammo.rockets=Math.min(50,player.ammo.rockets+2);
        selectWeapon("rocket");
      } else if (p.type==="plasmagun") {
        player.owned.plasma=true;
        player.ammo.cells=Math.min(300,player.ammo.cells+20);
        selectWeapon("plasma");
      } else if (p.type==="bfg") {
        player.owned.bfg=true;
        player.ammo.cells=Math.min(300,player.ammo.cells+40);
        selectWeapon("bfg");
      } else if (p.type==="chainsaw") {
        player.owned.chainsaw=true;
        selectWeapon("chainsaw");
      } else if (p.type==="keyblue") {
        toast("TARJETA AZUL CONSEGUIDA",2);
      }

      if(!take)continue;
      p.taken=true;
      state.items++;
      state.pickupFlash=.16;
      beep(p.type==="keyblue"?"key":"pickup");
    }
  }
  function updateMovement(dt) {
    const forward=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-stick.y;
    const strafe=(keys.KeyD?1:0)-(keys.KeyA?1:0)+stick.x;
    const turn=(keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0);
    player.a=wrapAngle(player.a+turn*2.7*dt);
    let vx=0,vy=0;
    if(forward){vx+=Math.cos(player.a)*forward;vy+=Math.sin(player.a)*forward;}
    if(strafe){vx+=Math.cos(player.a+Math.PI/2)*strafe;vy+=Math.sin(player.a+Math.PI/2)*strafe;}
    const len=Math.hypot(vx,vy);
    if(len>1){vx/=len;vy/=len;}
    const max=keys.ShiftLeft||keys.ShiftRight||touchRun?3.65:2.55;
    const response=Math.min(1,14*dt);
    player.vx += (vx*max-player.vx)*response;
    player.vy += (vy*max-player.vy)*response;
    if(!len){const f=Math.pow(.08,dt);player.vx*=f;player.vy*=f;}
    tryMove(player,player.vx*dt,player.vy*dt,.16);
    player.bob += Math.hypot(player.vx,player.vy)*dt*7.5;
  }

  function update(dt) {
    if(state.mode!=="playing"||state.paused)return;
    state.time += dt;
    if(Math.floor(state.time/2.4)!==Math.floor((state.time-dt)/2.4))beep("ambient");
    if (music?.a && audio) {
      const notes = [55, 65.41, 49, 73.42, 55, 82.41, 46.25, 61.74];
      const step = Math.floor(state.time * 0.5) % notes.length;
      music.a.frequency.setTargetAtTime(notes[step], audio.currentTime, 0.08);
      music.b.frequency.setTargetAtTime(notes[(step + 2) % notes.length] * 1.5, audio.currentTime, 0.08);
    }
    soundAlert = Math.max(0, soundAlert - dt);
    state.damageFlash=Math.max(0,state.damageFlash-dt);
    state.pickupFlash=Math.max(0,state.pickupFlash-dt);
    player.attackTimer=Math.max(0,player.attackTimer-dt);
    player.muzzle=Math.max(0,player.muzzle-dt);
    player.recoil=Math.max(0,player.recoil-dt*22);

    if(player.weaponState!=="ready"){
      player.weaponTimer=Math.max(0,player.weaponTimer-dt);
      if(player.weaponTimer===0&&player.weaponState==="lowering"){
        if(player.pending){
          player.ready=player.pending;
          player.pending=null;
          player.weaponState="raising";
          player.weaponTimer=0.11;
        }else{
          player.weaponState="ready";
        }
      }else if(player.weaponTimer===0&&player.weaponState==="raising"){
        if(player.pending && player.pending !== player.ready && player.owned[player.pending] && weaponHasAmmo(player.pending)){
          player.weaponState="lowering";
          player.weaponTimer=0.09;
        }else{
          player.pending=null;
          player.weaponState="ready";
        }
      }
    }

    updateMovement(dt);
    collect();
    updateEnemies(dt);
    updateProjectiles(dt);
    updateTracers(dt);
    updateParticles(dt);
    {
      const ex = Math.floor(player.x), ey = Math.floor(player.y);
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) explored.add(key(ex + ox, ey + oy));
    }

    const atExit=Math.hypot(player.x-exit.x,player.y-exit.y)<.95;
    if(atExit && state.kills>=state.totalKills && hasKeycard()) {
      toast("SALIDA LISTA · PULSA E",.9);
    }
    if(keys.MouseLeft||keys.Space){
      const w=WEAPONS[player.ready];
      if(w.auto)shoot();
    }
  }

  function wallRGB(tx,ty,side,pos){
    if(tile(tx,ty)==="D"||tile(tx,ty)==="B"){
      const v=55+(Math.floor(pos*12)%2)*12-side*5;
      return [v+38,v+10,v+4];
    }
    const b=70+((tx*13+ty*17)%3)*10-(Math.floor(pos*10)%4===0?15:0)-side*7;
    return [b+25,b+13,Math.max(22,b)];
  }

  const TEXS = {};
  function makeTex(name, fn) {
    const S = 16, data = new Uint8ClampedArray(S * S * 3);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const c = fn(x, y);
      const i = (y * S + x) * 3;
      data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2];
    }
    TEXS[name] = data;
  }
  const texNoise = (x, y) => ((x * 17 + y * 53) ^ (x * 3 * y)) & 255;
  makeTex("brick", (x, y) => {
    const row = Math.floor(y / 4);
    const mortar = y % 4 === 0 || (x + (row % 2) * 8) % 8 === 0;
    if (mortar) return [46, 34, 30];
    const k = texNoise(x, y);
    return [108 + (k % 30), 52 + (k % 14), 40];
  });
  makeTex("metal", (x, y) => {
    const k = texNoise(x, y);
    if (y % 8 === 0 || x % 8 === 0) return [26, 30, 34];
    return [60 + (k % 18), 66 + (k % 14), 72];
  });
  makeTex("stone", (x, y) => {
    const k = texNoise(x, y);
    return [46 + (k % 20), 44 + (k % 12), 40];
  });
  makeTex("tech", (x, y) => {
    const k = texNoise(x, y);
    if (y === 3 || y === 12 || x === 2) return [36, 96, 74];
    return [26 + (k % 10), 46 + (k % 18), 40];
  });
  makeTex("door", (x, y) => {
    if (x < 2 || x > 13) return [40, 26, 20];
    if (y % 5 === 0) return [92, 56, 34];
    return [124, 74, 42];
  });
  makeTex("bdoor", (x, y) => {
    if (x < 2 || x > 13) return [16, 32, 54];
    if (y > 5 && y < 11 && x > 5 && x < 11) return [86, 168, 220];
    return [32, 68, 112];
  });
  makeTex("switch", (x, y) => {
    if (x > 4 && x < 12 && y > 3 && y < 13) return [214, 168, 54];
    return [48, 46, 42];
  });
  makeTex("secret", (x, y) => {
    const k = texNoise(x, y);
    if (x === 8 || (y === 11 && x > 3 && x < 13)) return [18, 16, 14];
    return [68 + (k % 16), 60, 52];
  });
  makeTex("floor", (x, y) => {
    const k = texNoise(x, y);
    if ((x + y) % 5 === 0) return [36, 30, 26];
    return [54 + (k % 12), 40, 34];
  });
  makeTex("floorb", (x, y) => {
    const k = texNoise(x, y);
    return [30 + (k % 8), 46 + (k % 12), 40];
  });
  makeTex("ceil", (x, y) => {
    const k = texNoise(x, y);
    if (x > 6 && x < 10 && y > 6 && y < 10) return [92, 78, 46];
    return [20 + (k % 8), 22, 26];
  });
  function texAt(name, u, v) {
    const data = TEXS[name] || TEXS.metal;
    const i = (((v & 15) * 16) + (u & 15)) * 3;
    return [data[i], data[i + 1], data[i + 2]];
  }
  function wallName(tx, ty) {
    const t = tile(tx, ty);
    if (t === "D") return "door";
    if (t === "B") return "bdoor";
    if (t === "=") return "switch";
    if (t === "+") return "secret";
    if (ty >= 13) return "brick";
    if (tx >= 21) return "tech";
    if (tx < 8) return "stone";
    return "metal";
  }
  function floorName(tx, ty) {
    return tx >= 22 && ty < 12 ? "floorb" : "floor";
  }

  function drawWorld(){
    const img = ctx.createImageData(W, VIEW_H);
    const px = img.data;
    const dirX = Math.cos(player.a), dirY = Math.sin(player.a);
    const planeX = -dirY * Math.tan(FOV / 2), planeY = dirX * Math.tan(FOV / 2);
    const plot = (x, y, r, g, b, fog) => {
      const i = (y * W + x) * 4;
      px[i] = r * (1 - fog) + 12 * fog;
      px[i + 1] = g * (1 - fog) + 10 * fog;
      px[i + 2] = b * (1 - fog) + 14 * fog;
      px[i + 3] = 255;
    };
    for (let y = 81; y < VIEW_H; y++) {
      const rowDist = (VIEW_H * 0.5) / (y - 80);
      const leftX = player.x + rowDist * (dirX - planeX);
      const leftY = player.y + rowDist * (dirY - planeY);
      const stepX = (rowDist * 2 * planeX) / W;
      const stepY = (rowDist * 2 * planeY) / W;
      let fx = leftX, fy = leftY;
      const fog = clamp(rowDist / 15, 0, 0.9);
      for (let x = 0; x < W; x++) {
        const tx = Math.floor(fx), ty = Math.floor(fy);
        const fu = Math.floor((fx - tx) * 16), fv = Math.floor((fy - ty) * 16);
        const fl = texAt(floorName(tx, ty), fu, fv);
        plot(x, y, fl[0] * 0.8, fl[1] * 0.8, fl[2] * 0.8, fog);
        const cl = texAt("ceil", fu, fv);
        plot(x, 159 - y, cl[0] * 0.7, cl[1] * 0.7, cl[2] * 0.7, fog);
        fx += stepX; fy += stepY;
      }
    }
    for(let i=0;i<W;i++){
      const a=player.a+(i/W-.5)*FOV;
      const r=rayCast(player.x,player.y,a);
      const d=r.dist*Math.cos(angleDiff(a,player.a));
      zBuffer[i]=d;
      const wh=Math.min(178,160/Math.max(.01,d));
      const top=Math.floor((160-wh)/2)+Math.floor(player.recoil);
      const shade=r.side ? 0.58 : 0.9;
      const fog=clamp(d/16,0,.84);
      const u=Math.floor(r.wallPos*16)&15;
      const y0=Math.max(0, top), y1=Math.min(VIEW_H, Math.floor(top+wh));
      for(let y=y0;y<y1;y++){
        const v=Math.floor(((y-top)/Math.max(1,wh))*16)&15;
        const c=texAt(wallName(r.mx,r.my), u, v);
        plot(i, y, c[0]*shade, c[1]*shade, c[2]*shade, fog);
      }
    }
    ctx.putImageData(img, 0, 0);

    const vis=[];
    for(const e of enemies){
      if(!(e.alive || (e.dead && e.deathTimer < 1)))continue;
      const dx=e.x-player.x,dy=e.y-player.y,d=Math.hypot(dx,dy),da=angleDiff(Math.atan2(dy,dx),player.a);
      if(Math.abs(da)<FOV*.80&&lineOfSight(player.x,player.y,e.x,e.y))vis.push({type:"enemy",d,da,o:e});
    }
    for(const p of pickups){
      if(p.taken)continue;
      const dx=p.x-player.x,dy=p.y-player.y,d=Math.hypot(dx,dy),da=angleDiff(Math.atan2(dy,dx),player.a);
      if(Math.abs(da)<FOV*.80&&lineOfSight(player.x,player.y,p.x,p.y))vis.push({type:"pickup",d,da,o:p});
    }
    for(const p of projectiles){
      const dx=p.x-player.x,dy=p.y-player.y,d=Math.hypot(dx,dy),da=angleDiff(Math.atan2(dy,dx),player.a);
      if(Math.abs(da)<FOV*.80)vis.push({type:"projectile",d,da,o:p});
    }
    for(const b of barrels){
      if(!b.alive)continue;
      const dx=b.x-player.x,dy=b.y-player.y,d=Math.hypot(dx,dy),da=angleDiff(Math.atan2(dy,dx),player.a);
      if(Math.abs(da)<FOV*.80&&lineOfSight(player.x,player.y,b.x,b.y))vis.push({type:"barrel",d,da,o:b});
    }
    {
      const dx=exit.x-player.x,dy=exit.y-player.y,d=Math.hypot(dx,dy),da=angleDiff(Math.atan2(dy,dx),player.a);
      if(Math.abs(da)<FOV*.80&&lineOfSight(player.x,player.y,exit.x,exit.y))vis.push({type:"exit",d,da,o:exit});
    }
    vis.sort((a,b)=>b.d-a.d);
    for(const s of vis){
      const sx=Math.round(W/2+(s.da/FOV)*W);
      const col=clamp(sx,0,W-1);
      if(zBuffer[col]<s.d*Math.cos(s.da)-.08)continue;
      if(s.type==="enemy")drawEnemy(s.o,sx,s.d);
      else if(s.type==="pickup")drawPickup(s.o,sx,s.d);
      else if(s.type==="exit")drawExit(sx,s.d);
      else if(s.type==="barrel")drawBarrel(s.o,sx,s.d);
      else drawFireball(sx,s.d,s.o);
    }
    drawParticles();
    drawTracers();
    drawWeapon();
  }

  function spriteRect(a,b,w,h,color,depth){
    const left=Math.max(0,Math.floor(a)),right=Math.min(W-1,Math.ceil(a+w)-1);
    const d=depth*Math.max(.72,1);
    for(let sx=left;sx<=right;sx++)if(zBuffer[sx]>=d)rect(sx,b,1,h,color);
  }

  const bakedSprites = {};
  function bakeSprite(name, paint, bw, bh) {
    const c = document.createElement("canvas");
    c.width = bw || 24;
    c.height = bh || 36;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    paint(g, c.width, c.height);
    bakedSprites[name] = c;
  }
  function blob(g, x, y, rx, ry, inner, outer) {
    const grd = g.createRadialGradient(x - rx * .28, y - ry * .34, Math.min(rx, ry) * .12, x, y, Math.max(rx, ry));
    grd.addColorStop(0, inner);
    grd.addColorStop(1, outer);
    g.fillStyle = grd;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  }
  function paintShadow(g, w, h) {
    g.fillStyle = "rgba(0,0,0,.38)";
    g.beginPath();
    g.ellipse(w * .5, h - 7, w * .24, 5, 0, 0, Math.PI * 2);
    g.fill();
  }
  function paintTurned(g, w, h, o) {
    paintShadow(g, w, h);
    const skin = o.skin || o.body || "#c08060";
    if (o.view === "back") {
      g.fillStyle = o.boot || "#161412";
      g.fillRect(w * .32, h * .78, w * .14, h * .14);
      g.fillRect(w * .54, h * .78, w * .14, h * .14);
      blob(g, w * .50, h * .52, w * .22, h * .18, o.lite || "#6a645c", o.cloth || o.body || "#3a342c");
      blob(g, w * .50, h * .26, w * .13, h * .10, o.skinLite || "#b09078", skin);
      g.fillStyle = "#141210";
      g.fillRect(w * .40, h * .46, w * .20, h * .11);
      return;
    }
    g.fillStyle = o.boot || o.dark || "#161412";
    g.fillRect(w * .40, h * .76 + (o.step || 0), w * .18, h * .16);
    blob(g, w * .46, h * .52, w * .16, h * .18, o.lite || "#a06050", o.cloth || o.body || "#5a3030");
    blob(g, w * .60, h * .28, w * .11, h * .10, o.skinLite || "#f0c8a8", skin);
    if (!o.dead) {
      g.fillStyle = "#f4efe4";
      g.fillRect(w * .66, h * .26, w * .045, h * .03);
      g.fillStyle = "#111";
      g.fillRect(w * .675, h * .265, w * .018, h * .02);
    }
    if (o.gun === "rifle" || o.gun === "shotgun") {
      g.fillStyle = o.gun === "shotgun" ? "#3a2a22" : "#1b1d20";
      g.fillRect(w * .58, h * .48, w * .30, h * .04);
    } else if (o.horn || o.horns) {
      g.fillStyle = o.horn || "#e7d7a2";
      g.beginPath();
      g.moveTo(w * .52, h * .18); g.lineTo(w * .44, h * .03); g.lineTo(w * .60, h * .16); g.fill();
    }
  }
  function paintHuman(g, w, h, o) {
    if (o.view === "back" || o.view === "side") { paintTurned(g, w, h, o); return; }
    const step = o.step || 0;
    paintShadow(g, w, h);
    g.fillStyle = o.boot;
    g.fillRect(w * .30, h * .78 + step, w * .15, h * .16);
    g.fillRect(w * .55, h * .78 - step, w * .15, h * .16);
    g.fillStyle = o.dark;
    g.fillRect(w * .32, h * .58 + step, w * .13, h * .24);
    g.fillRect(w * .55, h * .58 - step, w * .13, h * .24);
    blob(g, w * .50, h * .50, w * .24, h * .20, o.lite, o.cloth);
    g.fillStyle = o.trim;
    g.fillRect(w * .32, h * .56, w * .36, h * .035);
    g.fillStyle = o.dark;
    g.fillRect(w * .16, h * .42, w * .12, h * .22);
    g.fillRect(w * .72, h * .40 - (o.attack ? h * .04 : 0), w * .12, h * .24);
    blob(g, w * .50, h * .24, w * .15, h * .12, o.skinLite, o.skin);
    if (o.horns) {
      g.fillStyle = o.horn;
      g.beginPath();
      g.moveTo(w * .36, h * .16); g.lineTo(w * .30, h * .02); g.lineTo(w * .44, h * .14); g.fill();
      g.beginPath();
      g.moveTo(w * .64, h * .16); g.lineTo(w * .70, h * .02); g.lineTo(w * .56, h * .14); g.fill();
    } else {
      g.fillStyle = o.helm;
      g.beginPath();
      g.ellipse(w * .50, h * .16, w * .16, h * .07, 0, Math.PI, 0);
      g.fill();
    }
    if (!o.dead) {
      blob(g, w * .44, h * .24, w * .035, h * .02, "#fff8e8", "#d9c89a");
      blob(g, w * .56, h * .24, w * .035, h * .02, "#fff8e8", "#d9c89a");
      g.fillStyle = "#1a120e";
      g.fillRect(w * .435, h * .232, w * .016, h * .022);
      g.fillRect(w * .555, h * .232, w * .016, h * .022);
      g.fillStyle = o.skin;
      g.fillRect(w * .47, h * .30, w * .06, h * .012);
    }
    if (o.gun === "rifle") {
      g.fillStyle = "#1b1d20";
      g.fillRect(w * .70, h * .48, w * .24, h * .035);
      g.fillStyle = "#8d9298";
      g.fillRect(w * .90, h * .472, w * .06, h * .02);
    } else if (o.gun === "shotgun") {
      g.fillStyle = "#3a2a22";
      g.fillRect(w * .68, h * .46, w * .26, h * .045);
      g.fillStyle = "#c8c2b4";
      g.fillRect(w * .90, h * .45, w * .07, h * .028);
      g.fillRect(w * .90, h * .478, w * .07, h * .02);
    } else if (o.gun === "claws") {
      g.fillStyle = "#e6c56a";
      g.fillRect(w * .14, h * .60, w * .04, h * .05);
      g.fillRect(w * .82, h * .58, w * .04, h * .05);
      if (o.attack) blob(g, w * .90, h * .52, w * .06, h * .04, "#ffe08a", "#e25822");
    }
  }
  function paintBeast(g, w, h, o) {
    if (o.view === "back" || o.view === "side") { paintTurned(g, w, h, o); return; }
    const step = o.step || 0;
    paintShadow(g, w, h);
    g.fillStyle = o.dark;
    g.fillRect(w * .28, h * .72 + step, w * .16, h * .16);
    g.fillRect(w * .56, h * .72 - step, w * .16, h * .16);
    blob(g, w * .50, h * .52, w * .30, h * .22, o.lite, o.body);
    blob(g, w * .50, h * .34, w * .20, h * .14, o.lite, o.body);
    g.fillStyle = o.horn;
    g.beginPath();
    g.moveTo(w * .32, h * .24); g.lineTo(w * .22, h * .04); g.lineTo(w * .42, h * .22); g.fill();
    g.beginPath();
    g.moveTo(w * .68, h * .24); g.lineTo(w * .78, h * .04); g.lineTo(w * .58, h * .22); g.fill();
    g.fillStyle = o.dark;
    g.beginPath();
    g.moveTo(w * .08, h * .46); g.lineTo(w * .02, h * .62); g.lineTo(w * .20, h * .58); g.fill();
    g.beginPath();
    g.moveTo(w * .92, h * .46); g.lineTo(w * .98, h * .62); g.lineTo(w * .80, h * .58); g.fill();
    if (!o.dead) {
      blob(g, w * .42, h * .33, w * .04, h * .025, "#fff1c4", "#e0b85a");
      blob(g, w * .58, h * .33, w * .04, h * .025, "#fff1c4", "#e0b85a");
      g.fillStyle = "#140e0c";
      g.fillRect(w * .412, h * .322, w * .018, h * .02);
      g.fillRect(w * .572, h * .322, w * .018, h * .02);
      g.fillStyle = o.dark;
      g.fillRect(w * .44, h * .40, w * .12, h * .03);
      if (o.attack) blob(g, w * .50, h * .46, w * .08, h * .04, "#ffe7a2", "#ff6a2a");
    }
  }
  function paintCaco(g, w, h, o) {
    if (o.view === "back" || o.view === "side") { paintTurned(g, w, h, { ...o, lite:o.lite, body:o.body, skin:o.lite }); return; }
    paintShadow(g, w, h);
    blob(g, w * .50, h * .48, w * .36, h * .28, o.lite, o.body);
    g.fillStyle = o.dark;
    g.beginPath();
    g.moveTo(w * .18, h * .36); g.lineTo(w * .08, h * .22); g.lineTo(w * .28, h * .34); g.fill();
    g.beginPath();
    g.moveTo(w * .82, h * .36); g.lineTo(w * .92, h * .22); g.lineTo(w * .72, h * .34); g.fill();
    if (!o.dead) {
      blob(g, w * .50, h * .46, w * .16, h * .11, "#f8f1d8", "#c9b27a");
      blob(g, w * .50, h * .47, w * .08, h * .055, "#1a100c", "#0c0806");
      g.fillStyle = "#fff";
      g.beginPath();
      g.arc(w * .47, h * .44, w * .02, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = o.dark;
      g.beginPath();
      g.ellipse(w * .50, h * .64, w * .12, h * .045, 0, 0, Math.PI);
      g.fill();
      g.fillStyle = "#f3e4d8";
      for (let i = 0; i < 4; i++) g.fillRect(w * (.40 + i * .05), h * .62, w * .02, h * .03);
      if (o.attack) blob(g, w * .50, h * .70, w * .07, h * .035, "#ffd27a", "#e24a22");
    }
  }
  const LOOKS = {
    zombieman: { skin:"#e2b494", skin2:"#a87858", cloth:"#4a6438", cloth2:"#24341c", metal:"#b4bcc0", dark:"#121410", boot:"#1a1612", helm:"#314028", gun:"#2c241c", eye:"#f4f0e4", horn:"" },
    shotguy: { skin:"#f0c8a4", skin2:"#b88860", cloth:"#6a4c38", cloth2:"#3a281c", metal:"#d2c8b4", dark:"#16100c", boot:"#140e0a", helm:"#4a3c30", gun:"#6a4030", eye:"#f6f1e6", horn:"" },
    imp: { skin:"#d46840", skin2:"#8a301c", cloth:"#b44a30", cloth2:"#6a2014", metal:"#f0d48a", dark:"#240e0a", boot:"#3a140e", helm:"#c45030", gun:"#f2d078", eye:"#ffe090", horn:"#f3e2a4" },
    demon: { skin:"#d85848", skin2:"#7a281c", cloth:"#e87868", cloth2:"#8a3428", metal:"#f0d0a0", dark:"#240c0a", boot:"#4a1812", helm:"#a83428", gun:"#1a0a08", eye:"#ffe08a", horn:"#1c0c0a" },
    baron: { skin:"#3c8a50", skin2:"#1a4a2c", cloth:"#2c6840", cloth2:"#143022", metal:"#f2e4b4", dark:"#0c1a12", boot:"#102016", helm:"#206038", gun:"#f2e4b4", eye:"#dfffc4", horn:"#f4e8b8" },
    cacodemon: { skin:"#d05848", skin2:"#7a2218", cloth:"#e87860", cloth2:"#5c1c16", metal:"#f6ecd0", dark:"#1a0a08", boot:"#3a1210", helm:"#a83428", gun:"#f0d070", eye:"#f7f3e2", horn:"#4a1612" }
  };
  const ACTOR_H = { zombieman: 0.86, shotguy: 0.86, imp: 0.82, demon: 0.98, cacodemon: 0.70, baron: 1.16 };
  const ACTOR_LIFT = { cacodemon: 0.26 };
  const FOCAL = (W * 0.5) / Math.tan(FOV * 0.5);

  function pix(g, x, y, w, h, c) {
    if (!c || w < 1 || h < 1) return;
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  }
  function cloth(g, x, y, w, h, a, b) {
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      const edge = xx === 0 || yy === 0 || xx === w - 1 || yy === h - 1;
      pix(g, x + xx, y + yy, 1, 1, edge ? b : (((xx + yy) & 1) ? b : a));
    }
  }
  function stamp(g, art, pal, ox, oy) {
    const rows = art.split("\n");
    for (let y = 0; y < rows.length; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const c = pal[row[x]];
        if (!c) continue;
        g.fillStyle = c;
        g.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  }
  const TROOP_A = [
    "......hhhhhh........",
    ".....hssssssh.......",
    ".....hsEkkEsh.......",
    ".....hssmmssh.......",
    "......hmmmmh........",
    "....cccccccccc......",
    "...cccuuuuuuccrrr...",
    "...cccuuBBuuccrrR...",
    "....ccuuuuuucc......",
    ".....cccccccc.......",
    ".....cc....cc.......",
    ".....pp....pp.......",
    ".....bb....bb.......",
    ".....kk....kk......."
  ].join("\n");
  const TROOP_B = [
    "......hhhhhh........",
    ".....hssssssh.......",
    ".....hsEkkEsh.......",
    ".....hssmmssh.......",
    "......hmmmmh........",
    "....cccccccccc......",
    "...cccuuuuuuccrrr...",
    "...cccuuBBuuccrrR...",
    "....ccuuuuuucc......",
    ".....cccccccc.......",
    "....pp......pp......",
    "....bb......bb......",
    "....kk......kk......",
    "...................."
  ].join("\n");
  const TROOP_S = [
    "........hhhhhh......",
    ".......hsssssh......",
    ".......hsEksh.......",
    ".......hssssh.......",
    "........hmmh........",
    "......ccccccccrrr...",
    "......cuuuuucccrR...",
    "......cccccccc......",
    "......ccc...........",
    "......pp............",
    "......bb............",
    "......kk............",
    "....................",
    "...................."
  ].join("\n");
  const TROOP_K = [
    "......hhhhhh........",
    ".....hhhhhhhh.......",
    ".....hhhmmhh........",
    ".....hhhhhhhh.......",
    "......hhhhhh........",
    "....cccccccccc......",
    "...cccuuuuuuccc.....",
    "...cccDDDDuuccc.....",
    "....ccuuuuuucc......",
    ".....cccccccc.......",
    ".....cc....cc.......",
    ".....pp....pp.......",
    ".....bb....bb.......",
    ".....kk....kk......."
  ].join("\n");
  const BEAST_A = [
    "..HH........HH......",
    "...HH.hhhh.HH.......",
    "....hhssssshh.......",
    "....hhsEkkEsh.......",
    "....hhssmmssh.......",
    ".....hhmmmhh........",
    "...cccccccccccc.....",
    "..cccuuuuuuuuccc....",
    "..cccuuuBBuuuccc....",
    "...cccccccccccc.....",
    "....ccc....ccc......",
    "....bbb....bbb......",
    "....kkk....kkk......",
    "...................."
  ].join("\n");
  const BEAST_B = [
    "..HH........HH......",
    "...HH.hhhh.HH.......",
    "....hhssssshh.......",
    "....hhsEkkEsh.......",
    "....hhssmmssh.......",
    ".....hhmmmhh........",
    "...cccccccccccc.....",
    "..cccuuuuuuuuccc....",
    "..cccuuuBBuuuccc....",
    "...cccccccccccc.....",
    "...ccc......ccc.....",
    "...bbb......bbb.....",
    "...kkk......kkk.....",
    "...................."
  ].join("\n");
  const BEAST_S = [
    "......HH............",
    ".....HHhhh..........",
    ".....hssssh.........",
    ".....hsEkh..........",
    ".....hssmh..........",
    "......cccooo........",
    "....cccccccc........",
    "...ccuuuuuuc........",
    "....cccccccc........",
    "......ccc...........",
    "......bbb...........",
    "......kkk...........",
    "....................",
    "...................."
  ].join("\n");
  const BEAST_K = [
    "..HH........HH......",
    "...HHHHHHHHHH.......",
    "....hhhhhhhhh.......",
    "....hhhDDDhhh.......",
    "....hhhhhhhhh.......",
    ".....hhhhhhh........",
    "...cccccccccccc.....",
    "..cccccccccccccc....",
    "..ccccDDDDcccccc....",
    "...cccccccccccc.....",
    "....ccc....ccc......",
    "....bbb....bbb......",
    "....kkk....kkk......",
    "...................."
  ].join("\n");
  const CACO_A = [
    "......HH..HH........",
    "....hhccccccch......",
    "..hhcccccccccchh....",
    ".hhcccMMMMMcccch....",
    ".hcccMEkkkEMccch....",
    ".hcccMkkkkkkMccc....",
    ".hhccMMMMMMMMccc....",
    "..hhcccccccccch.....",
    "...hhcccccccch......",
    ".....hhcccchh.......",
    "......mmmmmm........",
    "....................",
    "....................",
    "...................."
  ].join("\n");
  const DEAD = [
    "....................",
    "....................",
    "....................",
    "....................",
    "....................",
    "....................",
    "....................",
    ".....hssEsh.........",
    "...cccccccccccc.....",
    "..cccuuuuuuuucck....",
    "...bbb......bbb.....",
    "....................",
    "....................",
    "...................."
  ].join("\n");
  function actorPal(type) {
    const L = LOOKS[type];
    return {
      h: L.helm, s: L.skin, E: L.eye, k: "#140e0c", m: L.skin2, c: L.cloth, u: L.cloth,
      B: L.metal, p: L.cloth2, b: L.cloth2, R: "#f2f2f2", r: L.gun, D: L.dark,
      H: L.horn || L.helm, o: L.gun, M: L.metal, K: L.boot
    };
  }
  function paintActor(g, o) {
    const pal = actorPal(o.type);
    // Se tramó la tela para que el uniforme no sea un bloque plano.
    pal.u = LOOKS[o.type].cloth2;
    let art = DEAD;
    if (!o.dead) {
      const beast = o.type === "demon" || o.type === "baron";
      const caco = o.type === "cacodemon";
      const imp = o.type === "imp";
      if (caco) art = CACO_A;
      else if (o.view === "back") art = beast || imp ? BEAST_K : TROOP_K;
      else if (o.view === "side") art = beast || imp ? BEAST_S : TROOP_S;
      else if (beast || imp) art = o.frame === "b" ? BEAST_B : BEAST_A;
      else art = o.frame === "b" ? TROOP_B : TROOP_A;
    }
    const rows = art.split("\n");
    stamp(g, art, pal, 2, Math.max(0, 36 - rows.length - 1));
    if (o.attack && !o.dead) {
      g.fillStyle = o.type === "baron" ? "#9dffb0" : "#ffd060";
      g.fillRect(o.type === "cacodemon" ? 9 : 16, o.type === "cacodemon" ? 14 : 16, 3, 2);
    }
  }
  function paintItemSprite(g, type) {
    const items = {
      stim: ["......vvvv......",".....vvvvvv.....",".....vWWvWvv....",".....vvvvvv.....",".....vWWWWv.....",".....vvvvvv.....","......vvvv......"],
      medkit: ["..MMMMMMMMMMMM..","..MWWWWWWWWWWM..","..MWWWWRRWWWM..","..MWWWWWRWWWWM..","..MWRRRRRRRRWM..","..MWWWWWRWWWWM..","..MWWWWRRWWWM..","..MWWWWWWWWWWM..","..MMMMMMMMMMMM.."],
      armor: ["....aaaaaaaa....","...aaaaaaaaaa...","...aVVVVVVVVa...","..aaVVVVVVVVaa..","..aVVVaaaaVVVa..","...aVVVVVVVVa...","....aaaaaaaa...."],
      megaarmor: ["....aaaaaaaa....","...aaaaaaaaaa...","...aBBBBBBBBa...","..aaBBBBBBBBaa..","..aBBBaaaaBBBa..","...aBBBBBBBBa...","....aaaaaaaa...."],
      keyblue: ["....kkkkkkkk....","...kbbbbbbbbk...","...kbWWWWWWbk...","...kbbbbbbbbk...","...kbWWWWWbbk...","...kbWWWbbbbk...","....kkkkkkkk...."],
      soulsphere: ["......ssss......","....ssBBBBss....","...sBBkkkkBBs...","...sBkEkkEkBs...","...sBBkkkkBBs...","....ssBBBBss....","......ssss......"],
      shells: ["....YY..YY......","....YY..YY......","....yy..yy......","....yy..yy......","....yy..yy......","....RR..RR......"],
      rockets: [".....R....R.....","....RRR..RRR....","....RyR..RyR....","....RRR..RRR....",".....R....R....."],
      clip: [".....yyyyyy.....",".....yYYYYYy....",".....yYYYYyy....",".....yyyyyy....."],
      cells: [".....cccccc.....",".....cCCCCc.....",".....cCkkCc.....",".....cCCCCc.....",".....cccccc....."],
      shotgun: ["..wwwwwwwwwwRR..","...wwwwwwwwRr...","....WWWWWW......",".....wwww......."],
      chaingun: ["..ggggggggggRR..","..gGGGGGGGGgRr..","...gggggggg.....","....WWWW........"],
      rocketlauncher: ["....ttttttRRRR..","...ttttttttRr...","....WWWWWW......",".....tttt......."],
      plasmagun: ["....ppppppCCCC..","...ppppppppCc...","....PPPPPP......",".....pppp......."],
      bfg: [".....gggggg.....","....gGGGGGGg....","....gGkkkkGg....","....gGGGGGGg....",".....gggggg....."],
      chainsaw: ["....wwwwwwww....","...wTTTTTTTTw...","..wTTttttttTw...","...wTTTTTTTTw...","....wwwwwwww...."],
      barrel: ["...bbbbbbbbbb...","...bBBBBBBBBb...","...bbbbbbbbbb...","...bBBBBBBBBb...","...bbbbkkbbbb...","...bBBBBBBBBb...","...bbbbbbbbbb..."],
      clipbox: ["..CCCCCCCCCCCC..","..CyyyyyyyyyyC..","..CyyMMMMMyyC..","..CyyyyyyyyyyC..","..CCCCCCCCCCCC.."],
      shellbox: ["..YYYYYYYYYYYY..","..YyyRRRRyyRY..","..YyyyyyyyyyY..","..YyyRRRRyyRY..","..YYYYYYYYYYYY.."],
      rocketbox: ["..RRRRRRRRRRRR..","..RrrMMMMMrrR..","..RrrrrrrrrrR..","..RRRRRRRRRRRR.."],
      cellpack: ["..cccccccccccc..","..ccCCCCccccc..","..ccCkkCccccc..","..cccccccccccc.."]
    };
    const pal = {
      v:"#14663a", W:"#f4fff6", M:"#f2f2f2", R:"#d23a3a", r:"#8a241c",
      a:"#1e6a48", V:"#3dce86", B:"#8ec8ee", b:"#2a62c8", k:"#d6e4ff",
      s:"#2078b8", E:"#16324a", Y:"#e6c86a", y:"#8a6428",
      c:"#3aa0d0", C:"#d4f4ff", w:"#6a4630", t:"#5c584e", p:"#2f8f96",
      P:"#bffff6", g:"#6a9a72", G:"#d8ffe4", T:"#d8d4c8",
      K:"#14110e"
    };
    // Los alias de arriba ya cubren los glifos. Estos quedan explícitos:
    pal.k = type === "keyblue" ? "#9ec0ff" : pal.k;
    if (type === "soulsphere") pal.k = "#16324a";
    const rows = items[type] || items.clipbox;
    stamp(g, rows.join("\n"), pal, 2, Math.max(1, 20 - rows.length - 2));
  }
  function bakeRoster() {
    for (const type of Object.keys(LOOKS)) {
      for (const frame of ["a", "b"]) {
        for (const view of ["front", "side", "back"]) {
          const name = view === "front" ? type + "-" + frame : type + "-" + view + "-" + frame;
          bakeSprite(name, (g) => paintActor(g, { type, frame, view }), 24, 36);
        }
        bakeSprite(type + "-" + frame + "-dead", (g) => paintActor(g, { type, frame, dead: true }), 24, 36);
      }
      bakeSprite(type + "-atk", (g) => paintActor(g, { type, frame: "a", view: "front", attack: true }), 24, 36);
    }
    for (const type of ["stim","medkit","armor","megaarmor","keyblue","soulsphere","shells","rockets","clip","cells","clipbox","shellbox","rocketbox","cellpack","shotgun","chaingun","rocketlauncher","plasmagun","bfg","chainsaw","barrel"]) {
      bakeSprite("item-" + type, (g) => paintItemSprite(g, type), 20, 20);
    }
  }
  try { bakeRoster(); } catch {}

  const spriteScratch = document.createElement("canvas");
  const spriteG = spriteScratch.getContext("2d");
  function blitOccluded(img, left, top, dw, dh, dist, flip) {
    if (!img || dw < 1 || dh < 1) return;
    if (spriteScratch.width !== dw || spriteScratch.height !== dh) {
      spriteScratch.width = dw;
      spriteScratch.height = dh;
    }
    spriteG.imageSmoothingEnabled = false;
    spriteG.clearRect(0, 0, dw, dh);
    spriteG.save();
    if (flip) { spriteG.translate(dw, 0); spriteG.scale(-1, 1); }
    spriteG.drawImage(img, 0, 0, dw, dh);
    spriteG.restore();
    const prev = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    for (let x = 0; x < dw; x++) {
      const screen = left + x;
      if (screen < 0 || screen >= W) continue;
      if (zBuffer[screen] < dist) continue;
      ctx.drawImage(spriteScratch, x, 0, 1, dh, screen, top, 1, dh);
    }
    ctx.imageSmoothingEnabled = prev;
  }
  function projectSprite(dist, worldH, lift) {
    const d = Math.max(0.45, dist);
    const scale = FOCAL / d;
    const dh = clamp(worldH * scale, 8, 104);
    const feet = VIEW_H * 0.5 + (0.46 - (lift || 0)) * scale;
    return { dh: Math.floor(dh), feet };
  }
  function drawEnemy(e,sx,d){
    const dead=e.dead&&!e.alive;
    const fall=dead?Math.min(1,e.deathTimer):0;
    const frame=Math.floor(performance.now()/180+e.phase)%2===0?"a":"b";
    const attacking=!dead&&e.attackFlash>0;
    const toPlayer=Math.atan2(player.y-e.y, player.x-e.x);
    const rel=Math.abs(angleDiff(toPlayer, e.angle||0));
    const view=rel>2.15?"back":rel>0.85?"side":"front";
    const flip=view==="side" && angleDiff(toPlayer, e.angle||0) < 0;
    const key=dead ? e.type+"-"+frame+"-dead" : attacking ? e.type+"-atk" : (view==="front" ? e.type+"-"+frame : e.type+"-"+view+"-"+frame);
    const img=bakedSprites[key]||bakedSprites[e.type+"-"+frame]||bakedSprites[e.type+"-a"];
    const world = (ACTOR_H[e.type] || 0.9) * (dead ? 0.42 : 1);
    const lift = dead ? 0 : (ACTOR_LIFT[e.type] || 0);
    const proj = projectSprite(d, world, lift);
    const dh = Math.max(8, Math.floor(proj.dh * (dead ? 1 : 1)));
    const dw = Math.max(6, Math.floor(dh * ((img ? img.width : 24) / (img ? img.height : 36))));
    const bob = dead ? fall * dh * 0.15 : Math.sin(performance.now()/200+e.phase) * Math.min(1.5, dh * 0.04);
    const left = Math.floor(sx - dw / 2);
    const top = Math.floor(proj.feet - dh + bob);
    if(!img){
      spriteRect(left, top, dw, dh, dead?"#4a403c":"#8d3424", d);
      return;
    }
    blitOccluded(img, left, top, dw, dh, d, flip);
    if(!dead&&e.pain>0) spriteRect(left, top, dw, dh, "rgba(255,255,255,.28)", d);
    if(!dead&&e.hp<e.maxHp){
      spriteRect(left, top-3, dw, 2, "#120e0c", d);
      spriteRect(left, top-3, Math.max(1, dw*clamp(e.hp/e.maxHp,0,1)), 2, "#d13b2c", d);
    }
  }


  function pickupColor(t){
    return {
      clip:"#c9bd7b",clipbox:"#a58e55",shells:"#dbc58c",shellbox:"#b08d5a",
      rockets:"#a64b34",rocketbox:"#734333",cells:"#64b6cf",cellpack:"#3d7f91",
      stim:"#52a86a",medkit:"#e7e7e7",armor:"#3f8d94",megaarmor:"#6da8b0",shotgun:"#89633d",
      chaingun:"#707678",rocketlauncher:"#4d4b48",plasmagun:"#477d83",bfg:"#617a68",
      chainsaw:"#7f402d",keyblue:"#4a87ea",soulsphere:"#59aaa3"
    }[t]||"#ddd";
  }
  function drawExit(sx,d){
    const proj = projectSprite(d, 1.15, 0);
    const h = proj.dh;
    const w = Math.max(6, Math.floor(h * 0.55));
    const y = Math.floor(proj.feet - h);
    const ready=hasKeycard()&&state.kills>=state.totalKills;
    spriteRect(sx-w/2,y,w,h,"#0c1014",d);
    spriteRect(sx-w*.28,y+h*.1,w*.56,h*.8,ready?"#1c6a58":"#1a3344",d);
    const scan=(performance.now()/140)%Math.max(4,h);
    spriteRect(sx-w*.28,y+(scan%h)*.65, w*.56, Math.max(1,h*.08), ready?"#d8fff2":"#9fd0ea", d);
    spriteRect(sx-w*.5,y,Math.max(1,w*.08),h,ready?"#7dffe0":"#6aa0b8",d);
    spriteRect(sx+w*.42,y,Math.max(1,w*.08),h,ready?"#7dffe0":"#6aa0b8",d);
  }
  function drawBarrel(b,sx,d){
    const img = bakedSprites["item-barrel"];
    const proj = projectSprite(d, 0.46, 0);
    const dh = proj.dh;
    const dw = Math.floor(dh);
    blitOccluded(img, Math.floor(sx-dw/2), Math.floor(proj.feet-dh), dw, dh, d, false);
  }

  function drawPickup(p,sx,d){
    const img = bakedSprites["item-"+p.type];
    const tall = p.type==="soulsphere" || p.type==="bfg" || p.type==="megaarmor";
    const proj = projectSprite(d, tall ? 0.42 : 0.34, 0);
    const bob = Math.sin(performance.now()/280+p.phase) * Math.min(2, proj.dh * 0.12);
    const dh = proj.dh;
    const dw = Math.max(6, Math.floor(dh * (img ? img.width / img.height : 1)));
    const top = Math.floor(proj.feet - dh + bob);
    if (!img) {
      spriteRect(sx-dw/2, top, dw, dh, pickupColor(p.type), d);
      return;
    }
    blitOccluded(img, Math.floor(sx-dw/2), top, dw, dh, d, false);
  }


  function drawFireball(sx,d,p){
    const heavy = p?.type==="bfg" || p?.type==="rocket";
    const proj = projectSprite(d, heavy ? 0.5 : 0.4, 0.32);
    const r = Math.max(4, Math.floor(proj.dh * 0.55));
    const y = Math.floor(proj.feet - r);
    const color=p?.type==="baronball"?"#39d56a":p?.type==="plasma"?"#3ad4ff":p?.type==="bfg"?"#b6ffc8":"#ff5a1e";
    const mid=p?.type==="baronball"?"#b6ffc4":p?.type==="plasma"?"#d8fbff":p?.type==="bfg"?"#f4fff6":"#ffb020";
    const core=p?.type==="baronball"?"#f4fff8":p?.type==="plasma"?"#ffffff":"#fff6c8";
    spriteRect(sx-r,y-r,r*2,r*2,color,d);
    spriteRect(sx-r*.62,y-r*.62,r*1.24,r*1.24,mid,d);
    spriteRect(sx-r*.28,y-r*.28,r*.56,r*.56,core,d);
  }
  function drawTracers() {
    ctx.save();
    ctx.lineWidth = 2;
    ctx.lineCap = "butt";
    for (const t of tracers) {
      const proj = (x, y) => {
        const dx = x - player.x, dy = y - player.y, dist = Math.hypot(dx, dy);
        const da = angleDiff(Math.atan2(dy, dx), player.a);
        if (dist < 0.35) return { sx: W / 2, sy: VIEW_H / 2 };
        if (Math.abs(da) > FOV * 0.95) return null;
        return { sx: W / 2 + (da / FOV) * W, sy: VIEW_H * 0.48 };
      };
      const a = proj(t.x, t.y);
      const b = proj(t.tx, t.ty);
      if (!a || !b) continue;
      ctx.globalAlpha = clamp(t.life / t.max, 0.45, 1);
      ctx.strokeStyle = "rgb(" + t.color + ")";
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
      ctx.fillStyle = "#fff4c8";
      ctx.fillRect(b.sx - 2, b.sy - 2, 5, 5);
    }
    ctx.restore();
  }


  function drawParticles(){
    for(const p of particles){
      const dx=p.x-player.x,dy=p.y-player.y,d=Math.hypot(dx,dy),a=angleDiff(Math.atan2(dy,dx),player.a);
      if(Math.abs(a)>FOV*.8)continue;
      const sx=W/2+(a/FOV)*W;
      if(sx<0||sx>=W)continue;
      const size=clamp(2/Math.max(.3,d),1,5);
      rect(sx-size/2,80-size/2,size,size,"rgba("+p.rgb+","+clamp(p.life/p.max,0,1)+")");
    }
  }

  function drawWeapon() {
    const speed=Math.hypot(player.vx,player.vy);
    const bob=Math.sin(player.bob)*Math.min(2.5,speed*.9);
    let switchOffset=0;
    if(player.weaponState==="lowering") switchOffset=24*(1-player.weaponTimer/0.09);
    else if(player.weaponState==="raising") switchOffset=24*(player.weaponTimer/0.11);
    const y=137+bob+player.recoil+switchOffset,cx=160;
    const ready=player.ready;
    const skin="#c48a62", skin2="#8d5a3e";
    if(ready==="shotgun"){
      rect(cx-16,y+2,32,18,"#5a4030"); rect(cx-14,y+4,28,6,"#3a281c");
      rect(cx-7,y-18,5,24,"#b7b2a6"); rect(cx+2,y-18,5,24,"#8d887e");
      rect(cx-8,y-20,16,4,"#d9d3c6"); rect(cx-12,y+16,24,8,"#6d4a32");
      rect(cx+10,y+6,6,4,"#c8a15a");
    } else if(ready==="chaingun"){
      rect(cx-20,y,40,16,"#3e4244"); rect(cx-16,y+4,32,6,"#2a2c2e");
      rect(cx-12,y-16,6,20,"#9a9d98"); rect(cx+6,y-16,6,20,"#6e726e");
      rect(cx-14,y-8,8,8,"#1b1c1e"); rect(cx+6,y-8,8,8,"#1b1c1e");
      rect(cx-18,y+14,36,8,"#2c2e30"); rect(cx-4,y+6,8,10,"#5c5348");
    } else if(ready==="rocket"){
      rect(cx-18,y+2,36,16,"#4a463f"); rect(cx-6,y-20,12,24,"#8d8e86");
      rect(cx-8,y-22,16,5,"#d0cbb8"); rect(cx-10,y+14,20,8,"#6a5644");
      rect(cx-3,y-8,6,8,"#222"); rect(cx+12,y+4,8,5,"#a84832");
    } else if(ready==="plasma"){
      rect(cx-14,y+4,28,16,"#1c3338"); rect(cx-10,y-12,20,18,"#3f8d96");
      rect(cx-6,y-18,12,8,"#b8fff4"); rect(cx-4,y-8,8,8,"#e8ffff");
      rect(cx-12,y+16,24,6,"#122226"); rect(cx+8,y+6,5,4,"#7ee0ff");
    } else if(ready==="bfg"){
      rect(cx-20,y,40,18,"#31483a"); rect(cx-12,y-14,24,16,"#6e9678");
      rect(cx-8,y-24,16,12,"#c6f0cf"); rect(cx-5,y-20,10,8,"#f4fff6");
      rect(cx-16,y+14,32,8,"#1d2e24"); rect(cx+14,y+2,6,6,"#d6ffe0");
    } else if(ready==="chainsaw"){
      rect(cx-20,y+4,18,16,"#6a3324"); rect(cx-2,y-8,16,28,"#8a4630");
      rect(cx+8,y-14,8,34,"#c8c6ba");
      for(let i=0;i<7;i++) rect(cx+14,y-12+i*5,4,3,"#eee");
      rect(cx-22,y+16,20,5,"#2a2a2a");
    } else if(ready==="fist"){
      rect(cx-18,y+6,14,18,skin); rect(cx+4,y+2,14,22,skin);
      rect(cx-16,y+8,10,5,skin2); rect(cx+6,y+6,10,5,skin2);
      rect(cx-14,y+16,8,3,"#f0d2b4"); rect(cx+6,y+14,8,3,"#f0d2b4");
    } else {
      rect(cx-12,y+8,24,12,"#4a382c"); rect(cx-4,y-12,8,22,"#8a8a8a");
      rect(cx-5,y-16,10,5,"#d0d0d0"); rect(cx-8,y+16,16,7,"#241c16");
      rect(cx+6,y+10,4,3,"#e2b15a");
    }
    if(player.muzzle>0){
      const glow=ready==="rocket"||ready==="bfg"?10:ready==="chainsaw"?3:6;
      rect(cx-glow/2,y-23,glow,5,ready==="plasma"?"#72e8ff":"#ff672b");
      rect(cx-2,y-31,4,10,ready==="plasma"?"#d4ffff":"#ffe76a");
    }
  }
  function rect(a,b,c,d,color){ctx.fillStyle=color;ctx.fillRect(Math.floor(a),Math.floor(b),Math.ceil(c),Math.ceil(d));}
  function label(t,x,y,size,color,align){const text=window.XLFR4N_I18N?window.XLFR4N_I18N.t(t):t;ctx.font="700 "+size+"px monospace";ctx.textAlign=align||"left";ctx.textBaseline="top";ctx.fillStyle=color;ctx.fillText(text,Math.floor(x),Math.floor(y));}

  function drawFace(){
    const cx=158, cy=180;
    const pain = state.damageFlash > 0.04;
    const low = player.hp < 40;
    const dead = state.mode === "dead" || player.hp <= 0;
    rect(cx-16, cy-16, 32, 32, "#0c0a08");
    rect(cx-14, cy-14, 28, 28, dead ? "#4a2420" : low ? "#8d4032" : "#c48a62");
    rect(cx-14, cy-14, 28, 6, "#2c241c");
    rect(cx-14, cy-9, 28, 2, "#6a5340");
    if (pain || dead) {
      rect(cx-10, cy-2, 8, 2, "#1a100c");
      rect(cx+2, cy-2, 8, 2, "#1a100c");
    } else {
      const look = Math.sin(state.time * 0.7) > 0.82 ? 2 : 0;
      rect(cx-10, cy-6, 7, 5, "#f4ecd4");
      rect(cx+3, cy-6, 7, 5, "#f4ecd4");
      rect(cx-8+look, cy-5, 3, 4, "#14110e");
      rect(cx+5+look, cy-5, 3, 4, "#14110e");
    }
    rect(cx-5, cy+5, 10, dead ? 2 : 3, low ? "#6a1814" : "#3a1612");
    if (low && !dead) rect(cx-2, cy+7, 4, 2, "#a02018");
  }

  function drawHUD(){
    rect(0,160,W,40,"#241e18");
    rect(0,160,W,2,"#8a6a42");
    rect(0,162,W,1,"#3a3026");
    rect(0,198,W,2,"#0c0a08");

    rect(4,166,72,28,"#100e0c");
    const w=WEAPONS[player.ready];
    const ammo=w.ammo?player.ammo[w.ammo]:"--";
    const short={fist:"PUÑOS",pistol:"PISTOLA",shotgun:"ESCOPETA",chaingun:"CADENA",rocket:"COHETE",plasma:"PLASMA",bfg:"BFG",chainsaw:"SIERRA"};
    label(short[player.ready]||w.name, 8, 167, 5, "#b7ad9e");
    label(String(ammo).padStart(3,"0"), 8, 176, 12, ammo===0?"#ff5360":"#e7c56a");

    rect(80,166,54,28,"#100e0c");
    label("SALUD", 84, 167, 5, "#b7ad9e");
    label(String(Math.max(0,player.hp|0)).padStart(3,"0"), 84, 176, 12, player.hp<35?"#ff5360":"#f4f1ea");

    drawFace();

    rect(190,166,50,28,"#100e0c");
    label(player.armorType===2?"AZUL":player.armorType===1?"VERDE":"ARMOR", 194, 167, 5, "#b7ad9e");
    label(String(Math.max(0,player.armor|0)).padStart(3,"0"), 194, 176, 12, player.armorType===2?"#8fd4ff":"#d5ece4");

    const slots=["pistol","shotgun","chaingun","rocket","plasma","bfg","chainsaw","fist"];
    const nums=["2","3","4","5","6","7","8","1"];
    for(let i=0;i<8;i++){
      const col=i%4, row=i<4?0:1;
      const x=250+col*16, y=166+row*14;
      const on=player.owned[slots[i]];
      const cur=player.ready===slots[i];
      rect(x, y, 14, 12, cur?"#7f2331":on?"#3a3228":"#14110e");
      label(nums[i], x+4, y+3, 6, on?"#f3ead8":"#4e473e");
    }
    if(hasKeycard()){
      rect(176, 186, 10, 8, "#2a62c8");
      rect(177, 188, 8, 2, "#d6e4ff");
    }
  }

  function drawAutomap(){
    if(!state.automap)return;
    rect(0,0,W,VIEW_H,"rgba(0,0,0,.82)");
    const s=6;
    const ox=Math.floor(W/2 - player.x*s);
    const oy=Math.floor(VIEW_H/2 - player.y*s);
    const winX=36, winY=18, winW=248, winH=124;
    rect(winX-3, winY-3, winW+6, winH+6, "#0c1014");
    rect(winX-2, winY-2, winW+4, winH+4, "#1a1e24");
    ctx.save();
    ctx.beginPath();
    ctx.rect(winX, winY, winW, winH);
    ctx.clip();
    for(let y=0;y<MAP.length;y++)for(let x=0;x<MAP[y].length;x++){
      if(!explored.has(key(x,y)))continue;
      const t=tile(x,y);
      const px=ox+x*s, py=oy+y*s;
      if(t==="#")rect(px,py,s,s,"#3a4148");
      else if(t==="=")rect(px,py,s,s,"#c6a15a");
      else if(t==="+"||t==="D"||t==="B")rect(px,py,s,s,doorOpen(x,y)?"#6f8f78":"#9b5335");
      else rect(px,py,s,s,"#171c22");
    }
    if(explored.has(key(Math.floor(exit.x),Math.floor(exit.y)))) rect(ox+exit.x*s-2, oy+exit.y*s-2, 5, 5, "#7dffe0");
    for(const e of enemies)if(e.alive&&explored.has(key(Math.floor(e.x),Math.floor(e.y))))rect(ox+e.x*s-1,oy+e.y*s-1,3,3,"#d14433");
    for(const p of pickups)if(!p.taken&&explored.has(key(Math.floor(p.x),Math.floor(p.y))))rect(ox+p.x*s-1,oy+p.y*s-1,2,2,"#e6c56a");
    rect(ox+player.x*s-2,oy+player.y*s-2,5,5,"#ff3344");
    rect(ox+player.x*s+Math.cos(player.a)*8,oy+player.y*s+Math.sin(player.a)*8,3,3,"#fff");
    ctx.restore();
    label("MAPA", W/2, winY-1, 6, "#e6c56a", "center");
  }

  function overlays(){
    if(state.mode==="playing"&&!state.paused){
      if(state.automap) return;
      if(state.messageUntil<=performance.now()) {
        label(objectiveText(),160,20,5,"#9aa1ab","center");
      }
      const atExit=Math.hypot(player.x-exit.x,player.y-exit.y)<.95;
      if(atExit && state.kills>=state.totalKills && hasKeycard()) {
        label("E // SALIR DEL SECTOR",160,31,6,"#dfffeF","center");
      }
      return;
    }
    rect(0,0,W,VIEW_H,"rgba(0,0,0,.58)");
  }

  function drawCrosshair() {
    if (!settings.crosshair) return;
    const x = W / 2, y = VIEW_H / 2;
    const hit = player.muzzle > 0;
    const c = hit ? "#ffffff" : "#d9d9d9";
    rect(x - 4, y - 1, 3, 2, c);
    rect(x + 1, y - 1, 3, 2, c);
    rect(x - 1, y - 4, 2, 3, c);
    rect(x - 1, y + 1, 2, 3, c);
    rect(x - 1, y - 1, 2, 2, hit ? "#ff5968" : "#111");
  }

  function drawTopStatus() {
    label("SEC "+state.secrets+"/"+state.totalSecrets, 8, 6, 5, state.secrets ? "#e6c56a" : "#d5d0c6");
    label(String(state.kills).padStart(2,"0")+"/"+String(state.totalKills).padStart(2,"0"), W-8, 6, 5, "#d5d0c6", "right");
  }

  function render(){
    if (music?.g) {
      const on = state.mode === "playing" && !state.paused;
      music.g.gain.value = (on ? 0.02 : 0.005) * clamp(settings.masterVolume, 0, 1);
    }
    drawWorld();
    drawTopStatus();
    drawCrosshair();
    drawHUD();
    drawAutomap();
    if(state.damageFlash>0)rect(0,0,W,160,"rgba(220,30,25,"+clamp(state.damageFlash*(settings.reducedFlash?1.05:2.4),0,settings.reducedFlash?.18:.42)+")");
    if(state.pickupFlash>0)rect(0,0,W,160,"rgba(80,200,160,"+clamp(state.pickupFlash*(settings.reducedFlash?.45:1),0,settings.reducedFlash?.06:.12)+")");
    if(state.messageUntil>performance.now()&&state.mode==="playing"){
      rect(36,7,248,13,"rgba(0,0,0,.72)");
      label(state.message,160,10,5,"#f1f1f1","center");
    }
    overlays();
    syncMenu();
  }

  function saveGame(){
    const payload={
      version:3,
      state:{
        time:state.time,
        kills:state.kills,
        items:state.items,
        totalKills:state.totalKills,
        totalItems:state.totalItems,
        automap:state.automap,
        secrets:state.secrets
      },
      barrels:barrels.map((b,i)=>({index:i,alive:b.alive})),
      player:{
        x:player.x,y:player.y,a:player.a,hp:player.hp,armor:player.armor,armorType:player.armorType,
        ammo:{...player.ammo},owned:{...player.owned},
        ready:player.ready,pending:player.pending,weaponState:player.weaponState,
        weaponTimer:player.weaponTimer,attackTimer:player.attackTimer
      },
      doors:[...doors.entries()].map(([k,v])=>[k,{...v}]),
      explored:[...explored],
      enemies:enemies.map((e,i)=>({
        index:i,x:e.x,y:e.y,hp:e.hp,maxHp:e.maxHp,alive:e.alive,type:e.type,cd:e.cd,
        targetIndex:e.target===player?null:enemies.indexOf(e.target)
      })),
      pickups:pickups.map(p=>({type:p.type,x:p.x,y:p.y,value:p.value,taken:p.taken,phase:p.phase}))
    };
    toast(writeStore(SAVE_KEY,JSON.stringify(payload))?"PARTIDA GUARDADA":"NO SE PUDO GUARDAR",1.2);
  }

  function loadGame(){
    try{
      const raw=readStore(SAVE_KEY);
      if(!raw){toast("NO HAY PARTIDA GUARDADA",1.2);return;}
      const s=JSON.parse(raw);
      if(s.version!==2&&s.version!==3)throw new Error("unsupported save");
      // Validar antes de tocar la partida actual.
      if(!s.state||!s.player||![s.player.x,s.player.y,s.player.a,s.player.hp].every(Number.isFinite)||!WEAPONS[s.player.ready]||!Array.isArray(s.enemies)||!Array.isArray(s.pickups))throw new Error("corrupt save");
      setupLevel();
      Object.assign(player,s.player);
      player.weaponState="ready"; player.pending=null; player.weaponTimer=0;
      player.ammo={bullets:0,shells:0,rockets:0,cells:0,...s.player.ammo};
      player.owned={fist:true,pistol:true,shotgun:false,chaingun:false,rocket:false,plasma:false,bfg:false,chainsaw:false,...s.player.owned};
      player.armorType=Number(s.player.armorType)||0;
      for(const [k,v] of s.doors||[])doors.set(k,v);
      for(const saved of s.enemies||[]){
        if(enemies[saved.index])Object.assign(enemies[saved.index],saved);
      }
      for(const e of enemies){
        e.target=(e.targetIndex==null)?player:enemies[e.targetIndex]||player;
        delete e.index; delete e.targetIndex;
      }
      pickups.length=0;
      for(const saved of s.pickups||[])pickups.push({...saved});
      state.time=Number(s.state.time)||0;
      state.kills=Number(s.state.kills)||0;
      state.totalKills=Math.max(state.kills,Number(s.state.totalKills)||enemies.length);
      state.items=Number(s.state.items)||0;
      state.totalItems=Math.max(state.items,Number(s.state.totalItems)||pickups.length);
      state.automap=!!s.state.automap;
      state.secrets=Number(s.state.secrets)||0;
      if (Array.isArray(s.barrels)) {
        for (const saved of s.barrels) if (barrels[saved.index]) barrels[saved.index].alive = !!saved.alive;
      }
      explored.clear();
      for(const cell of s.explored||[])explored.add(cell);
      explored.add(key(Math.floor(player.x),Math.floor(player.y)));
      state.mode="playing";
      state.paused=false;
      soundAlert=0;
      toast("PARTIDA CARGADA",1.2);
    }catch(e){
      toast("DATOS DE GUARDADO NO VÁLIDOS",1.3);
    }
  }


  function lockMouse(){
    initAudio();
    if(state.mode!=="playing"||state.paused) return false;
    if(isTouch) return true;
    if(document.pointerLockElement===canvas||pointerLockRequested) return true;
    pointerLockRequested=true;
    pointerLockFailed=false;
    canvas.focus({preventScroll:true});
    try {
      const result=canvas.requestPointerLock?.();
      if(result?.catch) result.catch(()=>{
        pointerLockRequested=false;
        pointerLockFailed=true;
        canvas.classList.remove("mouse-locked");
      });
      return true;
    } catch {
      pointerLockRequested=false;
      pointerLockFailed=true;
      canvas.classList.remove("mouse-locked");
      return false;
    }
  }

  canvas.addEventListener("pointerdown",(e)=>{
    if(e.button!==0||e.target!==canvas)return;
    e.preventDefault();
    initAudio();
    if(state.mode==="playing"&&state.paused){
      resumeGame();
      return;
    }
    if(state.mode==="playing"&&document.pointerLockElement!==canvas) lockMouse();
  });

  for(const button of gameUI?.querySelectorAll("[data-action]")||[]){
    button.addEventListener("click",()=>buttonAction(button.dataset.action));
  }

  document.getElementById("setting-sensitivity")?.addEventListener("input",(e)=>{
    settings.mouseSensitivity = clamp(Number(e.target.value) / 100000, 0.00035, 0.0022);
    persistSettings();
    const out=document.getElementById("setting-sensitivity-value");
    if(out)out.textContent=(settings.mouseSensitivity*1000).toFixed(2);
  });

  document.getElementById("setting-volume")?.addEventListener("input",(e)=>{
    settings.masterVolume = clamp(Number(e.target.value) / 100, 0, 1);
    persistSettings();
    const out=document.getElementById("setting-volume-value");
    if(out)out.textContent=String(Math.round(settings.masterVolume*100))+"%";
  });

  document.getElementById("setting-reduced-flash")?.addEventListener("change",(e)=>{
    settings.reducedFlash=!!e.target.checked;
    persistSettings();
  });

  document.getElementById("setting-crosshair")?.addEventListener("change",(e)=>{
    settings.crosshair=!!e.target.checked;
    persistSettings();
  });

  document.addEventListener("mousemove",(e)=>{
    if(state.mode==="playing"&&!state.paused&&document.pointerLockElement===canvas){
      const movement=Number(e.movementX)||0;
      if(movement!==0) player.a=wrapAngle(player.a+movement*settings.mouseSensitivity);
    }
  });

  document.addEventListener("pointerlockchange",()=>{
    const captured=document.pointerLockElement===canvas;
    pointerLockRequested=false;
    canvas.classList.toggle("mouse-locked",captured);
    canvas.classList.toggle("mouse-unlocked",!captured);
    if(captured){
      pointerLockFailed=false;
      pointerWasLocked=true;
      return;
    }
    if(pointerWasLocked&&state.mode==="playing"&&!state.paused) pauseGame();
    pointerWasLocked=false;
  });

  document.addEventListener("pointerlockerror",()=>{
    pointerLockRequested=false;
    pointerLockFailed=true;
    if(state.mode==="playing"&&!state.paused) toast("HAZ CLIC PARA CAPTURAR EL RATÓN",1.6);
  });

  addEventListener("mousedown",(e)=>{
    if(isTouch||e.button!==0||e.target!==canvas)return;
    keys.MouseLeft=true;initAudio();
    if(state.mode==="playing"&&!state.paused) shoot();
  });
  addEventListener("mouseup",(e)=>{if(e.button===0)keys.MouseLeft=false;});
  addEventListener("blur",()=>{
    for(const k of Object.keys(keys))keys[k]=false;
    if(state.mode==="playing"&&!state.paused)pauseGame();
  });

  document.addEventListener("visibilitychange",()=>{ if(document.hidden){releaseTouch();pauseGame();} });

  addEventListener("keydown",(e)=>{
    const live=state.mode==="playing"&&!state.paused;
    if(!live&&e.target.closest?.("button,input,select,a")&&/^(Enter|Space|Tab|Arrow)/.test(e.code))return;
    keys[e.code]=true;
    if(live&&["Space","Tab","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","F2","F3"].includes(e.code))e.preventDefault();
    initAudio();

    if(e.code==="Enter"&&!e.repeat&&(state.mode==="title"||state.mode==="dead"||state.mode==="won")){
      newGame(); showMenu(""); lockMouse();
    }
    if(e.code==="KeyR"&&!e.repeat&&(state.mode==="dead"||state.mode==="won")){
      newGame(); showMenu(""); lockMouse();
    }
    if(e.code==="KeyP"&&!e.repeat&&state.mode==="playing"){
      if(state.paused)resumeGame(); else pauseGame();
    }
    if(e.code==="Escape"&&!e.repeat){
      if(visibleMenu==="options"||visibleMenu==="controls"){
        showMenu(state.mode==="playing"&&state.paused ? "pause" : "title");
      }else if(state.mode==="playing"&&!state.paused){
        pauseGame();
      }else if(state.mode==="playing"&&state.paused){
        if(performance.now()-pausedAt>300)resumeGame();
      }else if(state.mode==="dead"||state.mode==="won"){
        returnToTitle();
      }
    }
    if((e.code==="Tab"||e.code==="KeyM")&&!e.repeat)state.automap=!state.automap;
    if(e.code==="KeyE"&&!e.repeat&&state.mode==="playing"&&!state.paused)useDoor();
    if(e.code==="Digit1"&&!e.repeat)selectWeapon("fist");
    if(e.code==="Digit2"&&!e.repeat)selectWeapon("pistol");
    if(e.code==="Digit3"&&!e.repeat)selectWeapon("shotgun");
    if(e.code==="Digit4"&&!e.repeat)selectWeapon("chaingun");
    if(e.code==="Digit5"&&!e.repeat)selectWeapon("rocket");
    if(e.code==="Digit6"&&!e.repeat)selectWeapon("plasma");
    if(e.code==="Digit7"&&!e.repeat)selectWeapon("bfg");
    if(e.code==="Digit8"&&!e.repeat)selectWeapon("chainsaw");
    if(e.code==="KeyQ"&&!e.repeat)nextWeapon();
    if(e.code==="F2"&&!e.repeat&&state.mode==="playing"&&!state.paused&&player.weaponState==="ready")saveGame();
    if(e.code==="F3"&&!e.repeat&&state.mode==="playing")loadGame();
    if(e.code==="Space"&&!e.repeat&&state.mode==="playing"&&!state.paused)shoot();
  });

  addEventListener("keyup",(e)=>{keys[e.code]=false;});

  function resetInput() {
    for (const k of Object.keys(keys)) keys[k] = false;
    releaseTouch();
    touchRun = false;
    document.querySelector('.md-buttons [data-t="run"]')?.setAttribute("aria-pressed", "false");
  }

  // Controles táctiles (iPhone/iPad). No usan Pointer Lock.
  const stick = { x: 0, y: 0 };
  let touchRun = false;
  const releaseTouch = () => { stick.x = stick.y = 0; keys.MouseLeft = false; const n = document.querySelector(".md-knob"); if (n) n.style.transform = ""; };
  function setupTouch() {
    if (!isTouch) return;
    const pad = document.createElement("div");
    pad.className = "md-touch";
    pad.innerHTML = '<div class="md-look" aria-label="Arrastra para girar"></div><div class="md-stick" aria-label="Joystick"><i class="md-knob"></i></div><div class="md-buttons"><button data-t="map">MAPA</button><button data-t="pause">PAUSA</button><button data-t="weapon">ARMA</button><button data-t="run">CORRER</button><button data-t="use">USAR</button><button data-t="fit">VENTANA</button><button data-t="fire">FUEGO</button></div>';
    frame.appendChild(pad);
    const drag = (el, down, move, up) => {
      let id = null;
      el.addEventListener("pointerdown", e => { e.preventDefault(); if (id !== null) return; id = e.pointerId; el.setPointerCapture?.(id); initAudio(); down(e); });
      el.addEventListener("pointermove", e => { if (e.pointerId === id) move(e); });
      for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) el.addEventListener(t, e => { if (e.pointerId === id) { id = null; up(); } });
    };
    const base = pad.querySelector(".md-stick"), knob = pad.querySelector(".md-knob");
    const steer = e => {
      const r = base.getBoundingClientRect(), R = r.width / 2;
      let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R;
      const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
      stick.x = Math.abs(x) < .12 ? 0 : x; stick.y = Math.abs(y) < .12 ? 0 : y;
      knob.style.transform = "translate(" + x * R * .6 + "px," + y * R * .6 + "px)";
    };
    drag(base, steer, steer, releaseTouch);
    let lx = 0;
    drag(pad.querySelector(".md-look"), e => { lx = e.clientX; }, e => {
      if (state.mode === "playing" && !state.paused) player.a = wrapAngle(player.a + (e.clientX - lx) * settings.mouseSensitivity * 8);
      lx = e.clientX;
    }, () => {});
    for (const b of pad.querySelectorAll("button")) {
      drag(b, () => {
        const t = b.dataset.t;
        if (t === "fit") {
          state.preferWindow = !state.preferWindow;
          applyFrame();
          b.setAttribute("aria-pressed", String(state.preferWindow));
          return;
        }
        if (state.mode !== "playing" || state.paused) return;
        if (t === "fire") { keys.MouseLeft = true; shoot(); }
        else if (t === "use") useDoor();
        else if (t === "weapon") nextWeapon();
        else if (t === "map") state.automap = !state.automap;
        else if (t === "run") { touchRun = !touchRun; b.setAttribute("aria-pressed", String(touchRun)); }
      }, () => {}, () => {
        if (b.dataset.t === "fire") keys.MouseLeft = false;
        else if (b.dataset.t === "pause") pauseGame();
      });
    }
    pad.addEventListener("contextmenu", e => e.preventDefault());
  }

  function loop(now){
    if (document.hidden) {
      last = now;
      requestAnimationFrame(loop);
      return;
    }
    const dt=Math.min(MAX_DT,Math.max(.001,(now-last)/1000));
    last=now;
    accumulator=Math.min(accumulator+dt,.2);
    let steps=0;
    while(accumulator>=SIM_DT&&steps<5){
      update(SIM_DT);
      accumulator-=SIM_DT;
      steps++;
    }
    render();
    requestAnimationFrame(loop);
  }

  frame.addEventListener("dblclick", (e) => e.preventDefault());
  document.addEventListener("gesturestart", (e) => e.preventDefault(), { passive: false });
  let lastTapEnd = 0;
  document.addEventListener("touchend", (e) => {
    const now = performance.now();
    if (now - lastTapEnd < 320 && e.cancelable) e.preventDefault();
    lastTapEnd = now;
  }, { passive: false });
  document.addEventListener("touchend", initAudio, { passive: true });
  setupTouch();
  newGame();
  state.mode="title";
  state.paused=false;
  showMenu("title");
  requestAnimationFrame(loop);
})();