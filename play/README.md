# 🎮 xLFr4n // MICRODOOM

## 🇪🇸 Español

MICRODOOM es un playground FPS retro original dentro del laboratorio público xLFr4n.

El objetivo es reproducir el tipo de experiencia y sensaciones mecánicas del DOOM clásico sin copiar sus recursos originales ni depender de su código.

### 🎯 Motor actual

- movimiento con aceleración, fricción y colisión;
- giro por mouse mediante Pointer Lock y por flechas;
- strafe con A/D;
- carrera con Shift;
- Fist, Pistol, Shotgun, Chaingun, Rocket Launcher, Plasma Rifle, BFG9000 y Chainsaw;
- daño hitscan y dispersión de escopeta;
- seis tipos de enemigo con perfiles de combate diferenciados;
- proyectiles enemigos;
- pickups de salud, armadura verde/azul, munición, armas y keycard;
- un sector con tarjeta azul, panel secreto, barriles y salida;
- paredes, suelo y techo con textura; armas y enemigos de perfil;
- automapa explorado;
- menú principal, pausa, opciones persistentes, controles, muerte y victoria;
- contador de kills/items;
- save/load local con F2/F3, incluyendo estado de puertas, enemigos, armadura y automapa;
- sonido procedural mediante Web Audio;
- HUD retro rehecho con objetivo, salud/armadura, munición, arma, kills/items, keycard y cronómetro;
- captura y liberación del mouse.

### ⌨️ Controles

| Tecla | Acción |
|---|---|
| WASD | movimiento y strafe |
| Mouse | girar |
| ← / → | girar |
| Shift | correr |
| 1–8 | cambiar arma |
| Q | siguiente arma disponible |
| Click izquierdo | disparar |
| Espacio | disparar |
| E | usar puerta |
| Tab / M | automapa |
| P | pausa |
| Esc | pausa / menú principal / salir a opciones |
| F2 | guardar |
| F3 | cargar |
| R | reiniciar |

### 📱 iPhone / iPad

Joystick a la izquierda, arrastre a la derecha para girar y botones de fuego, usar, arma, correr, mapa y pausa. Guardar y cargar desde los menús. Zombis, escopeteros y demonios ahora hacen daño (antes nunca lo hacían). Probado solo con emulación táctil; falta validar en dispositivo real.

### 🧪 Verificación

node --check play/microdoom.js
node tests/microdoom-static.mjs

---

## 🇺🇸 English

MICRODOOM is an original retro FPS playground inside the public xLFr4n lab.

The goal is to reproduce the feel and class of mechanics associated with classic DOOM without copying its original assets or external game code.

### Current engine

Movement physics, mouse look, strafing, sprinting, eight weapons, hitscan and projectile damage, shotgun spread, six differentiated enemy types, enemy projectiles, health/armor pickups including mega-armor, weapon acquisition with weapon switching, doors, a blue keycard, a visible exit, automap, death/victory states, counters, versioned local save/load, procedural Web Audio, retro HUD and weapon bob/recoil are implemented.

### Verification

node --check play/microdoom.js
node tests/microdoom-static.mjs

> ⚡ xLFr4n · Build the experiment · Verify the mechanics
