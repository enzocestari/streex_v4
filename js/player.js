// js/player.js — Motor HD 2.5D de STREEX v3.8 PRO
// Calibración exacta del arma en las manos de STREEX en el HUB (por arquetipo + sombra de contacto),
// Pasos (SFX.footstep) y aterrizajes (SFX.land) conectados al motor de audio y vibración háptica,
// Recorte limpio de huecos blancos internos en armas (.jpg), Curva lenta de XP,
// Motor de Construcción por Hora Reloj en Laboratorio (labBuilds), ULTI "Furia Abisal", DASH 6.0s y Rig 2D

const SHARK_ASSET_CACHE = (() => {
  "use strict";

  const cache = {
    started: false,
    hubHeroDone: false,
    totalTasks: 0,
    doneTasks: 0,
    sprites: {
      hubHero: null,
      parado: { abajo: null, frente: null, arriba: null },
      correr: { abajo: [null, null], frente: [null, null], arriba: [null, null] },
      rig: { legs: new Array(8).fill(null), legsReady: false, torso: null, torsoReady: false }
    },
    weapons: {},
    drops: { orb: null, potion_hp: null, potion_mp: null }
  };

  function isValidDrawable(img) {
    if (!img) return false;
    if (img instanceof HTMLCanvasElement) return img.width > 0 && img.height > 0;
    return Boolean(img.complete && img.naturalWidth > 0 && img.naturalHeight > 0);
  }

  function cleanAndBakeRegion(img, sx, sy, sw, sh, maxDim, options, onBaked) {
    if (!sw || !sh) {
      onBaked(img);
      return;
    }

    const scale = Math.max(sw, sh) > maxDim ? maxDim / Math.max(sw, sh) : 1;
    const w = Math.max(1, Math.round(sw * scale));
    const h = Math.max(1, Math.round(sh * scale));

    const temp = document.createElement("canvas");
    temp.width = w;
    temp.height = h;
    const tctx = temp.getContext("2d", { willReadFrequently: true });
    tctx.imageSmoothingEnabled = true;
    tctx.imageSmoothingQuality = "high";
    tctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);

    let outCanvas = temp;

    try {
      const imageData = tctx.getImageData(0, 0, w, h);
      const data = imageData.data;
      const total = w * h;

      const corners = [0, w - 1, (h - 1) * w, (h - 1) * w + (w - 1)];
      let transparentCorners = 0;
      let whiteCorners = 0;
      let darkCorners = 0;

      for (const ci of corners) {
        const p = ci * 4;
        if (data[p + 3] < 25) transparentCorners++;
        else if (data[p] > 210 && data[p + 1] > 210 && data[p + 2] > 210) whiteCorners++;
        else if (data[p] < 26 && data[p + 1] < 26 && data[p + 2] < 32) darkCorners++;
      }

      const hasAlpha = transparentCorners >= 2;
      const isWhiteBg = !hasAlpha && whiteCorners >= 2;
      const isDarkBg = !hasAlpha && !isWhiteBg && darkCorners >= 2;

      if (isWhiteBg || isDarkBg) {
        const visited = new Uint8Array(total);
        const queue = new Int32Array(total);
        let head = 0;
        let tail = 0;

        const isBg = (i) => {
          const p = i * 4;
          if (data[p + 3] < 25) return true;
          const r = data[p];
          const g = data[p + 1];
          const b = data[p + 2];
          if (isWhiteBg) {
            const sat = Math.max(r, g, b) - Math.min(r, g, b);
            return r > 202 && g > 202 && b > 202 && sat < 38;
          }
          return r < 24 && g < 24 && b < 30;
        };

        const push = (x, y) => {
          if (x < 0 || x >= w || y < 0 || y >= h) return;
          const i = y * w + x;
          if (visited[i]) return;
          visited[i] = 1;
          if (isBg(i)) queue[tail++] = i;
        };

        for (let x = 0; x < w; x++) {
          push(x, 0);
          push(x, h - 1);
        }
        for (let y = 0; y < h; y++) {
          push(0, y);
          push(w - 1, y);
        }

        while (head < tail) {
          const i = queue[head++];
          data[i * 4 + 3] = 0;
          const x = i % w;
          const y = (i - x) / w;
          push(x + 1, y);
          push(x - 1, y);
          push(x, y + 1);
          push(x, y - 1);
        }

        // Limpieza de huecos blancos cerrados (ej. interior del guardamonte en armas .jpg)
        if (isWhiteBg && options && options.removeInnerWhite) {
          const innerVisited = new Uint8Array(total);
          const compQueue = new Int32Array(total);
          const isPureWhite = (idx) => {
            const p = idx * 4;
            if (data[p + 3] < 25) return false;
            const r = data[p];
            const g = data[p + 1];
            const b = data[p + 2];
            const sat = Math.max(r, g, b) - Math.min(r, g, b);
            return r > 226 && g > 226 && b > 226 && sat < 22;
          };

          for (let start = 0; start < total; start++) {
            if (innerVisited[start] || !isPureWhite(start)) continue;
            let cHead = 0;
            let cTail = 0;
            innerVisited[start] = 1;
            compQueue[cTail++] = start;

            while (cHead < cTail) {
              const cur = compQueue[cHead++];
              const cx = cur % w;
              const cy = (cur - cx) / w;
              const neighbors = [
                cx + 1 < w ? cur + 1 : -1,
                cx - 1 >= 0 ? cur - 1 : -1,
                cy + 1 < h ? cur + w : -1,
                cy - 1 >= 0 ? cur - w : -1
              ];
              for (let n = 0; n < 4; n++) {
                const ni = neighbors[n];
                if (ni >= 0 && !innerVisited[ni] && isPureWhite(ni)) {
                  innerVisited[ni] = 1;
                  compQueue[cTail++] = ni;
                }
              }
            }

            // Solo borra islas blancas internas de tamaño real (guardamonte / huecos), preservando microbrillos
            if (cTail >= 18) {
              for (let k = 0; k < cTail; k++) {
                data[compQueue[k] * 4 + 3] = 0;
              }
            }
          }
        }

        // Suavizado anti-halo blanco en bordes
        if (isWhiteBg) {
          for (let y = 1; y < h - 1; y++) {
            for (let x = 1; x < w - 1; x++) {
              const i = y * w + x;
              const p = i * 4;
              if (data[p + 3] === 0) continue;
              const r = data[p];
              const g = data[p + 1];
              const b = data[p + 2];
              const lum = (r + g + b) / 3;
              const sat = Math.max(r, g, b) - Math.min(r, g, b);
              if (lum > 186 && sat < 46) {
                const adj =
                  data[(i - 1) * 4 + 3] === 0 ||
                  data[(i + 1) * 4 + 3] === 0 ||
                  data[(i - w) * 4 + 3] === 0 ||
                  data[(i + w) * 4 + 3] === 0;
                if (adj) {
                  data[p + 3] = Math.round(data[p + 3] * Math.max(0, (238 - lum) / 54));
                }
              }
            }
          }
        }

        tctx.putImageData(imageData, 0, 0);
      }

      if (!options || !options.skipCrop) {
        let minX = w;
        let minY = h;
        let maxX = 0;
        let maxY = 0;

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            if (data[(y * w + x) * 4 + 3] > 24) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }

        if (maxX > minX + 4 && maxY > minY + 4) {
          const cropW = maxX - minX + 1;
          const cropH = maxY - minY + 1;
          const cropped = document.createElement("canvas");
          cropped.width = cropW;
          cropped.height = cropH;
          const cctx = cropped.getContext("2d");
          cctx.imageSmoothingEnabled = true;
          cctx.imageSmoothingQuality = "high";
          cctx.drawImage(temp, minX, minY, cropW, cropH, 0, 0, cropW, cropH);
          outCanvas = cropped;
        }
      }

      const dataUrl = outCanvas.toDataURL("image/png");
      const baked = new Image();
      baked.onload = () => onBaked(baked);
      baked.onerror = () => onBaked(img);
      baked.src = dataUrl;
    } catch (_) {
      onBaked(img);
    }

    temp.width = 1;
    temp.height = 1;
    if (outCanvas !== temp) {
      outCanvas.width = 1;
      outCanvas.height = 1;
    }
  }

  function cleanAndBakeSprite(img, maxDim, options, onBaked) {
    const rawW = img.naturalWidth || img.width;
    const rawH = img.naturalHeight || img.height;
    cleanAndBakeRegion(img, 0, 0, rawW, rawH, maxDim, options, onBaked);
  }

  function loadExact(candidateUrls, maxDim, onResolved, options = {}) {
    const seen = new Set();
    const queue = candidateUrls.filter((u) => {
      if (!u || seen.has(u)) return false;
      seen.add(u);
      return true;
    });

    const trackProgress = !options.optional;
    if (trackProgress) cache.totalTasks++;
    let idx = 0;

    function finish(ok) {
      if (trackProgress) cache.doneTasks++;
      if (options.onDone) options.onDone(ok);
    }

    function tryNext() {
      if (idx >= queue.length) {
        finish(false);
        return;
      }
      const url = queue[idx++];
      const img = new Image();
      img.onload = () => {
        if (img.naturalWidth > 0) {
          cleanAndBakeSprite(img, maxDim, options, (bakedImg) => {
            onResolved(bakedImg);
            finish(true);
          });
        } else {
          tryNext();
        }
      };
      img.onerror = tryNext;
      img.src = url;
    }

    tryNext();
  }

  function createFallbackWeaponImage(wpn) {
    const c = document.createElement("canvas");
    c.width = 48;
    c.height = 20;
    const ctx = c.getContext("2d");

    const type = (wpn && wpn.type) || "single";
    const body = (wpn && wpn.bodyColor) || "#334155";
    const glow = (wpn && wpn.color) || "#22d3ee";

    ctx.fillStyle = "#0f172a";
    ctx.fillRect(4, 10, 7, 8);
    ctx.fillRect(1, 7, 5, 5);

    if (type === "bomb") {
      ctx.fillStyle = body;
      ctx.fillRect(5, 3, 29, 11);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(32, 2, 9, 13);
      ctx.fillStyle = glow;
      ctx.fillRect(11, 6, 18, 4);
    } else if (type === "shotgun") {
      ctx.fillStyle = body;
      ctx.fillRect(4, 4, 36, 8);
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(16, 11, 14, 3);
      ctx.fillStyle = glow;
      ctx.fillRect(9, 6, 25, 3);
    } else if (type === "lightning") {
      ctx.fillStyle = body;
      ctx.fillRect(4, 4, 28, 8);
      ctx.fillStyle = glow;
      ctx.fillRect(9, 6, 30, 3);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(30, 3, 4, 10);
      ctx.fillRect(37, 4, 4, 8);
    } else {
      ctx.fillStyle = body;
      ctx.fillRect(4, 4, 32, 8);
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(6, 3, 25, 2);
      ctx.fillStyle = glow;
      ctx.fillRect(10, 6, 19, 3);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(12, 7, 13, 1);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(35, 4, 6, 8);
      ctx.fillStyle = glow;
      ctx.fillRect(40, 5, 3, 6);
    }

    const img = new Image();
    try {
      img.src = c.toDataURL("image/png");
    } catch (_) {}
    c.width = 1;
    c.height = 1;
    return img;
  }

  function drawableToIconUrl(drawable, fallbackSrc = "assets/img/ArmaBase.png") {
    if (!drawable) return fallbackSrc;
    if (drawable instanceof HTMLImageElement) return drawable.src || fallbackSrc;
    return fallbackSrc;
  }

  function ensureWeaponLoaded(wpn) {
    if (!wpn) return null;
    const id = wpn.templateId || wpn.id || "base_blaster";
    const resolvedWpn = (typeof GAME_DATA !== "undefined" && GAME_DATA.WEAPONS && GAME_DATA.WEAPONS[id]) || wpn;

    if (!cache.weapons[id]) {
      cache.weapons[id] = {
        img: createFallbackWeaponImage(resolvedWpn),
        loading: true
      };

      const fileBase = id === "base_blaster" ? "ArmaBase" : id;
      const urls = [
        `assets/img/${fileBase}.png`,
        `assets/img/${fileBase}.jpg`,
        `${fileBase}.png`,
        `${fileBase}.jpg`
      ];

      loadExact(
        urls,
        256,
        (loadedImg) => {
          cache.weapons[id].img = loadedImg;
          cache.weapons[id].loading = false;
          wpn.sprite = loadedImg;
          resolvedWpn.sprite = loadedImg;

          const freshUrl = drawableToIconUrl(loadedImg, `assets/img/${fileBase}.png`);
          if (typeof document !== "undefined") {
            document.querySelectorAll(`img[data-wpn-icon="${id}"]`).forEach((imgEl) => {
              imgEl.src = freshUrl;
              imgEl.style.display = "block";
            });
          }
        },
        { removeInnerWhite: true }
      );
    }

    wpn.sprite = cache.weapons[id].img;
    return wpn.sprite;
  }

  function getWeaponIconUrl(wpnOrId) {
    const wpn =
      typeof wpnOrId === "string"
        ? (typeof GAME_DATA !== "undefined" && GAME_DATA.WEAPONS && GAME_DATA.WEAPONS[wpnOrId]) || {
            templateId: wpnOrId
          }
        : wpnOrId;
    const id = (wpn && (wpn.templateId || wpn.id)) || "base_blaster";
    const fileBase = id === "base_blaster" ? "ArmaBase" : id;
    const fallbackSrc = `assets/img/${fileBase}.png`;
    const drawable = ensureWeaponLoaded(wpn);
    return drawableToIconUrl(drawable, fallbackSrc);
  }

  function sharkUrls(baseName) {
    return [
      `assets/img/${baseName}.jpg`,
      `assets/img/${baseName}.png`,
      `${baseName}.jpg`,
      `${baseName}.png`
    ];
  }

  function loadDropSprites() {
    loadExact(
      ["assets/img/drop_orb.png", "assets/img/drop_orb.jpg", "assets/img/drop_orb.jpeg"],
      160,
      (img) => {
        cache.drops.orb = img;
      },
      { optional: true }
    );
    loadExact(
      ["assets/img/drop_potion_hp.png", "assets/img/drop_potion_hp.jpg", "assets/img/drop_potion_hp.jpeg"],
      160,
      (img) => {
        cache.drops.potion_hp = img;
      },
      { optional: true }
    );
    loadExact(
      ["assets/img/drop_potion_mp.png", "assets/img/drop_potion_mp.jpg", "assets/img/drop_potion_mp.jpeg"],
      160,
      (img) => {
        cache.drops.potion_mp = img;
      },
      { optional: true }
    );
  }

  function getDropSprite(key) {
    const img = cache.drops[key];
    return isValidDrawable(img) ? img : null;
  }

  function loadCombatSprites() {
    loadExact(sharkUrls("tiburon_frente"), 300, (img) => {
      cache.sprites.parado.frente = img;
    });
    loadExact(sharkUrls("tiburon_arriba"), 280, (img) => {
      cache.sprites.parado.arriba = img;
    });
    loadExact(sharkUrls("tiburon_abajo"), 280, (img) => {
      cache.sprites.parado.abajo = img;
    });

    loadExact(sharkUrls("tiburon_correr_1"), 280, (img) => {
      cache.sprites.correr.frente[0] = img;
    });
    loadExact(sharkUrls("tiburon_correr_2"), 280, (img) => {
      cache.sprites.correr.frente[1] = img;
    });

    loadExact(sharkUrls("tiburon_correr_arriba_1"), 280, (img) => {
      cache.sprites.correr.arriba[0] = img;
    });
    loadExact(sharkUrls("tiburon_correr_arriba_2"), 280, (img) => {
      cache.sprites.correr.arriba[1] = img;
    });

    loadExact(sharkUrls("tiburon_correr_abajo_1"), 280, (img) => {
      cache.sprites.correr.abajo[0] = img;
    });
    loadExact(sharkUrls("tiburon_correr_abajo_2"), 280, (img) => {
      cache.sprites.correr.abajo[1] = img;
    });
  }

  function preloadAll() {
    if (cache.started) return;
    cache.started = true;

    loadExact(
      [
        "assets/img/hub_streex.png",
        "assets/img/hub_streex.jpg",
        "hub_streex.png",
        "hub_streex.jpg"
      ],
      512,
      (img) => {
        cache.sprites.hubHero = img;
      },
      {
        onDone: () => {
          cache.hubHeroDone = true;
        }
      }
    );

    if (typeof GAME_DATA !== "undefined" && GAME_DATA.WEAPONS) {
      Object.values(GAME_DATA.WEAPONS).forEach((w) => ensureWeaponLoaded(w));
    } else {
      ensureWeaponLoaded({ templateId: "base_blaster", color: "#22d3ee", bodyColor: "#334155" });
      ensureWeaponLoaded({ templateId: "ArmaEscopeta", type: "shotgun", color: "#4ade80", bodyColor: "#14532d" });
      ensureWeaponLoaded({ templateId: "ArmaBombas", type: "bomb", color: "#fb923c", bodyColor: "#7c2d12" });
      ensureWeaponLoaded({ templateId: "ArmaRayos", type: "lightning", color: "#e879f9", bodyColor: "#4c1d95" });
    }

    if (typeof window !== "undefined" && window.PlayerRig && typeof window.PlayerRig.preload === "function") {
      window.PlayerRig.preload();
    }

    loadDropSprites();
    loadCombatSprites();
  }

  function isModularRigReady() {
    return Boolean(
      cache.sprites.rig.legsReady &&
        cache.sprites.rig.torsoReady &&
        isValidDrawable(cache.sprites.rig.torso) &&
        isValidDrawable(cache.sprites.rig.legs[0])
    );
  }

  function isHeroReady() {
    if (isValidDrawable(cache.sprites.hubHero)) return true;
    return cache.hubHeroDone && isValidDrawable(cache.sprites.parado.frente);
  }

  function getLoadProgress() {
    if (cache.totalTasks <= 0) return 0.15;
    return Math.min(1, cache.doneTasks / cache.totalTasks);
  }

  preloadAll();

  return {
    sprites: cache.sprites,
    preloadAll,
    ensureWeaponLoaded,
    getWeaponIconUrl,
    getDropSprite,
    isValidDrawable,
    isModularRigReady,
    isHeroReady,
    getLoadProgress
  };
})();

function drawSafeRoundRect(ctx, x, y, w, h, r) {
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  const rad = Math.min(typeof r === "number" ? r : Array.isArray(r) ? r[0] || 0 : 0, w * 0.5, h * 0.5);
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

class Player {
  constructor(x, y) {
    this.width = 42;
    this.height = 58;
    this.radius = 22;
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;

    // Apuntado Twin-Stick 360° Libre y Articulación Continua
    this.aimAngle = 0;
    this.smoothAimAngle = 0;
    this.aimWorldAngle = 0;
    this.torsoPitch = 0;
    this.runLean = 0;
    this.isAimingManual = false;
    this.aimStrength = 0;
    this.isBackpedaling = false;
    this.moveSpeedRatio = 0;
    this.isCrouching = false;

    this.level = 1;
    this.xp = 0;
    this.xpToNext =
      typeof GAME_DATA !== "undefined" && typeof GAME_DATA.getXpRequiredForLevel === "function"
        ? GAME_DATA.getXpRequiredForLevel(1)
        : 115;
    this.gold = 15;
    this.skillPoints = 1;
    this.maxDungeonUnlocked = 1;

    this.world1Cleared = false;
    this.world2Cleared = false;
    this.hardcoreClears = {};

    this.skills = {
      vitality: 0,
      defense: 0,
      strength: 0,
      agility: 0,
      fireRate: 0
    };

    this.potions = {
      hp: 0,
      mp: 0
    };

    this.visualConfig = {
      paletteId: "cyan",
      aurasEnabled: true,
      selectedAuraTier: null
    };

    // ==================== LABORATORIO PERMANENTE (5 ESTACIONES NV. 0-10) + CONSTRUCCIÓN EN TIEMPO REAL ====================
    this.orbFragments = 0;
    this.equippedOrbId = null;
    this.labLevels = {
      terminal: 0,
      reactor: 0,
      shield: 0,
      vampiric: 0,
      drone: 0
    };
    this.labBuilds = {};

    // Escudo absorbente multicapa del Generador de Escudo (1 capa Nv.1-5 -> 2 capas Nv.6+)
    this.labShieldLayers = 0;
    this.labShieldMaxLayers = 0;
    this.labShieldTimer = 0;
    this.labShieldMaxCd = 0;
    this.orbShieldReady = false;
    this.orbShieldTimer = 0;
    this.orbShieldMaxCd = 840;
    this.orbHitCounter = 0;
    this.lastDamageBlockedByOrb = false;
    this.lastDamageBlockedByShield = false;
    this.fellInAbyss = false;

    // ==================== ATAQUE DEFINITIVO: ULTI "FURIA ABISAL" ====================
    const ultCfg = (typeof GAME_DATA !== "undefined" && GAME_DATA.ULTIMATE_CONFIG) || {};
    this.ultCharge = 0;
    this.ultMaxCharge = ultCfg.maxCharge || 100;
    this.ultActiveTimer = 0;
    this.ultDurationMax = ultCfg.durationFrames || 300;
    this.ultReadyFlashTimer = 0;
    this.ultBeamTimer = 0;
    this.ultBeamAngle = 0;
    this.ultBeamOriginX = x;
    this.ultBeamOriginY = y;

    // Dron acompañante autónomo (Bahía de Dron del Laboratorio)
    this.drone = {
      x: x + 10,
      y: y - 24,
      vx: 0,
      vy: 0,
      aimAngle: 0,
      fireTimer: 24,
      muzzleFlash: 0,
      hasTarget: false
    };

    const baseWeapon = GAME_DATA.createWeaponInstance("base_blaster", 1);
    SHARK_ASSET_CACHE.ensureWeaponLoaded(baseWeapon);
    this.inventory = [baseWeapon];
    this.equippedWeapon = baseWeapon;

    this.swapTimer = 0;
    this.swapDuration = 18;
    this.swapRingColor = "#22d3ee";
    this.upgradeBurstTimer = 0;
    this.potionFlashTimer = 0;
    this.potionFlashColor = "#4ade80";
    this.hitFlashTimer = 0;

    this.onGround = false;
    this.standingSurfaceY = y + this.height;
    this.jumpCount = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.jumpHeld = false;
    this.dropThroughTimer = 0;

    // DASH Base: 6.0 segundos (360 frames) escalable con Movilidad + Reactor de Rayos
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.dashMaxCooldown = (typeof GAME_DATA !== "undefined" && GAME_DATA.DASH_BASE_COOLDOWN_FRAMES) || 360;
    this.dashReadyFlashTimer = 0;
    this.dashHeld = false;

    this.invulnTimer = 0;
    this.nextShotAllowedAt = 0;
    this.muzzleFlash = 0;
    this.muzzleFlashMax = 6;
    this.muzzlePowerFlash = false;
    this.weaponRecoil = 0;
    this.recoilAngle = 0;

    this.runAnimTime = 0;
    this.lastRunStep = -1;
    this.idleAnimTime = 0;
    this.doubleJumpAnimTimer = 0;
    this.squashX = 1;
    this.squashY = 1;
    this.jumpPushRings = [];
    this.afterimages = [];
    this.motionPuffs = [];
    this.shellCasings = [];

    SHARK_ASSET_CACHE.preloadAll();
    this.sprites = SHARK_ASSET_CACHE.sprites;

    this.recalcStats(true);
  }

  get centerX() {
    return this.x + this.width * 0.5;
  }

  get centerY() {
    return this.y + this.height * 0.5;
  }

  get orbs() {
    return this.orbFragments || 0;
  }

  isSkeletalRigReady() {
    return Boolean(
      typeof window !== "undefined" &&
        window.PlayerRig &&
        typeof window.PlayerRig.isReady === "function" &&
        window.PlayerRig.isReady()
    );
  }

  getDashCooldownRatio() {
    if (this.dashCooldown <= 0 || this.dashMaxCooldown <= 0) return 0;
    return Math.max(0, Math.min(1, this.dashCooldown / this.dashMaxCooldown));
  }

  getEnergyAccentColor() {
    if (this.ultActiveTimer > 0) return "#facc15";
    const cfg = this.visualConfig;
    if (cfg && typeof STREEX_COLOR_PALETTES !== "undefined") {
      const pal = STREEX_COLOR_PALETTES.find((c) => c.id === cfg.paletteId);
      if (pal && pal.primary) return pal.primary;
    }
    return (this.equippedWeapon && this.equippedWeapon.color) || "#22d3ee";
  }

  clearMotionFX() {
    this.jumpPushRings.length = 0;
    this.afterimages.length = 0;
    this.motionPuffs.length = 0;
    this.shellCasings.length = 0;
  }

  spawnFootPuff(x, y, dirX, count = 4, color = "#bae6fd", speedMult = 1.0) {
    for (let i = 0; i < count; i++) {
      if (this.motionPuffs.length >= 42) this.motionPuffs.shift();
      const spread = (Math.random() - 0.5) * 2.4 * speedMult;
      this.motionPuffs.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y - Math.random() * 3,
        vx: dirX * (0.9 + Math.random() * 1.8) * speedMult + spread,
        vy: -(0.6 + Math.random() * 1.9) * speedMult,
        r: 2.2 + Math.random() * 2.6,
        grow: 0.14,
        color: i % 2 === 0 ? "#ffffff" : color,
        life: 16 + Math.floor(Math.random() * 8),
        maxLife: 24
      });
    }
  }

  spawnShellCasing(x, y, weaponType, accentColor) {
    if (this.shellCasings.length >= 22) this.shellCasings.shift();
    const isShotgun = weaponType === "shotgun";
    this.shellCasings.push({
      x,
      y,
      vx: -this.facing * (1.8 + Math.random() * 1.8),
      vy: -(2.6 + Math.random() * 2.0),
      rot: Math.random() * Math.PI,
      vRot: -this.facing * (0.28 + Math.random() * 0.25),
      w: isShotgun ? 5.5 : 4.2,
      h: isShotgun ? 2.6 : 2.0,
      color: isShotgun ? "#4ade80" : weaponType === "bomb" ? "#fb923c" : "#facc15",
      tipColor: accentColor || "#ffffff",
      life: 36,
      maxLife: 36
    });
  }

  // ==================== LABORATORIO PERMANENTE + OBRAS EN TIEMPO REAL ====================
  canOpenLab() {
    const reqLvl = (typeof GAME_DATA !== "undefined" && GAME_DATA.LAB_UNLOCK_LEVEL) || 6;
    return (this.level || 1) >= reqLvl;
  }

  getLabEffects() {
    if (typeof GAME_DATA !== "undefined" && typeof GAME_DATA.computeLabEffects === "function") {
      return GAME_DATA.computeLabEffects(this.labLevels);
    }
    return {
      terminalLevel: 0,
      reactorLevel: 0,
      shieldLevel: 0,
      vampiricLevel: 0,
      droneLevel: 0,
      critChance: 0,
      critMultiplier: 1.65,
      magnetBonus: 0,
      fireRateMult: 1,
      speedMult: 1,
      dashCdMult: 1,
      shieldLayers: 0,
      shieldCooldownFrames: 0,
      bonusDefense: 0,
      vampHealEveryHits: 0,
      vampHitHeal: 0,
      vampKillHealBonus: 0,
      mpRegenMult: 1,
      mpCostMult: 1,
      droneEnabled: false,
      droneDamageRatio: 0,
      droneFireIntervalFrames: 60,
      droneRange: 0
    };
  }

  getLabStationLevel(stationId) {
    if (!this.labLevels || !(stationId in this.labLevels)) return 0;
    return Math.max(0, Math.floor(Number(this.labLevels[stationId]) || 0));
  }

  getLabUpgradeCost(stationId) {
    const lvl = this.getLabStationLevel(stationId);
    if (typeof GAME_DATA !== "undefined" && typeof GAME_DATA.getLabUpgradeCost === "function") {
      return GAME_DATA.getLabUpgradeCost(lvl);
    }
    return lvl >= 10 ? null : lvl + 1;
  }

  getLabBuildState(stationId, now = Date.now()) {
    if (!this.labBuilds || !this.labBuilds[stationId]) return null;
    const b = this.labBuilds[stationId];
    const endsAt = Number(b.endsAt) || 0;
    const startedAt = Number(b.startedAt) || 0;
    const durationMs = Math.max(1000, Number(b.durationMs) || Math.max(1000, endsAt - startedAt));
    const remainingMs = Math.max(0, endsAt - now);
    const progress = Math.max(0, Math.min(1, 1 - remainingMs / durationMs));
    return {
      stationId,
      targetLevel: Math.max(1, Math.floor(Number(b.targetLevel) || this.getLabStationLevel(stationId) + 1)),
      startedAt,
      endsAt,
      durationMs,
      remainingMs,
      progress
    };
  }

  isLabStationBuilding(stationId, now = Date.now()) {
    const st = this.getLabBuildState(stationId, now);
    return Boolean(st && st.remainingMs > 0);
  }

  hasAnyLabBuilding(now = Date.now()) {
    if (!this.labBuilds) return false;
    return Object.keys(this.labBuilds).some((id) => this.isLabStationBuilding(id, now));
  }

  processCompletedLabBuilds(now = Date.now()) {
    if (!this.labBuilds || typeof this.labBuilds !== "object") return [];
    const maxLvl = (typeof GAME_DATA !== "undefined" && GAME_DATA.MAX_LAB_LEVEL) || 10;
    const completed = [];

    Object.keys(this.labBuilds).forEach((stationId) => {
      const b = this.labBuilds[stationId];
      if (!b) {
        delete this.labBuilds[stationId];
        return;
      }
      if (now >= (Number(b.endsAt) || 0)) {
        const nextLvl = Math.max(
          this.getLabStationLevel(stationId) + 1,
          Math.min(maxLvl, Math.floor(Number(b.targetLevel) || 1))
        );
        this.labLevels[stationId] = Math.min(maxLvl, nextLvl);
        delete this.labBuilds[stationId];
        this.upgradeBurstTimer = 32;

        if (stationId === "drone") {
          this.drone.x = this.centerX - this.facing * 26;
          this.drone.y = this.y - 26;
          this.drone.vx = 0;
          this.drone.vy = 0;
          this.drone.fireTimer = 18;
        }

        completed.push({ stationId, level: this.labLevels[stationId] });
      }
    });

    if (completed.length > 0) {
      this.recalcStats(false);
      if (completed.some((c) => c.stationId === "shield")) {
        this.labShieldLayers = this.labShieldMaxLayers;
        this.labShieldTimer = 0;
        this.orbShieldReady = this.labShieldLayers > 0;
      }
    }

    return completed;
  }

  canUpgradeLabStation(stationId) {
    if (!this.canOpenLab()) return false;
    if (this.isLabStationBuilding(stationId)) return false;
    const cost = this.getLabUpgradeCost(stationId);
    if (cost === null) return false;
    return (this.orbFragments || 0) >= cost;
  }

  upgradeLabStation(stationId) {
    this.processCompletedLabBuilds();
    if (!this.canUpgradeLabStation(stationId)) return { ok: false };

    const curLvl = this.getLabStationLevel(stationId);
    const cost = this.getLabUpgradeCost(stationId);
    const durationMs =
      typeof GAME_DATA !== "undefined" && typeof GAME_DATA.getLabBuildDurationMs === "function"
        ? GAME_DATA.getLabBuildDurationMs(curLvl)
        : 10 * 60 * 1000;

    this.orbFragments = Math.max(0, (this.orbFragments || 0) - cost);

    if (durationMs > 0) {
      const now = Date.now();
      const endsAt = now + durationMs;
      if (!this.labBuilds || typeof this.labBuilds !== "object") this.labBuilds = {};
      this.labBuilds[stationId] = {
        targetLevel: curLvl + 1,
        startedAt: now,
        endsAt,
        durationMs
      };
      this.upgradeBurstTimer = 24;
      return {
        ok: true,
        startedBuild: true,
        stationId,
        targetLevel: curLvl + 1,
        durationMs,
        endsAt,
        cost
      };
    }

    this.labLevels[stationId] = curLvl + 1;
    this.upgradeBurstTimer = 32;
    this.recalcStats(false);
    if (stationId === "shield") {
      this.labShieldLayers = this.labShieldMaxLayers;
      this.labShieldTimer = 0;
      this.orbShieldReady = this.labShieldLayers > 0;
    }
    return {
      ok: true,
      startedBuild: false,
      stationId,
      level: this.labLevels[stationId],
      cost
    };
  }

  resetLabShields() {
    const lab = this.getLabEffects();
    this.labShieldMaxLayers = lab.shieldLayers || 0;
    this.labShieldMaxCd = lab.shieldCooldownFrames || 0;
    this.labShieldLayers = this.labShieldMaxLayers;
    this.labShieldTimer = 0;
    this.orbShieldReady = this.labShieldLayers > 0;
    this.orbShieldTimer = 0;
    this.orbShieldMaxCd = this.labShieldMaxCd;
  }

  getLabShieldProgress() {
    if (this.labShieldMaxLayers <= 0) return 0;
    if (this.labShieldLayers >= this.labShieldMaxLayers) return 1;
    if (this.labShieldMaxCd <= 0) return 0;
    return Math.max(0, Math.min(1, 1 - this.labShieldTimer / this.labShieldMaxCd));
  }

  getOrbShieldProgress() {
    return this.getLabShieldProgress();
  }

  getEquippedOrb() {
    return null;
  }

  getMagnetBonus() {
    const lab = this.getLabEffects();
    return lab.magnetBonus || 0;
  }

  addOrbFragments(amount = 1) {
    const inc = Math.max(1, Math.round(amount || 1));
    this.orbFragments = Math.max(0, (this.orbFragments || 0) + inc);
    return this.orbFragments;
  }

  addOrbs(amount = 1) {
    return this.addOrbFragments(amount);
  }

  loseEquippedOrbOnDeath() {
    return null;
  }

  // ==================== MÉTODOS DEL ATAQUE DEFINITIVO (ULTI "FURIA ABISAL") ====================
  addUltCharge(amount = 0) {
    const inc = Number(amount) || 0;
    if (inc <= 0 || this.ultActiveTimer > 0) return this.ultCharge;
    const wasReady = this.ultCharge >= this.ultMaxCharge;
    this.ultCharge = Math.min(this.ultMaxCharge, this.ultCharge + inc);
    if (!wasReady && this.ultCharge >= this.ultMaxCharge) {
      this.ultReadyFlashTimer = 30;
    }
    return this.ultCharge;
  }

  isUltReady() {
    return this.ultCharge >= this.ultMaxCharge && this.ultActiveTimer <= 0;
  }

  isUltActive() {
    return this.ultActiveTimer > 0;
  }

  getUltChargeRatio() {
    if (this.ultActiveTimer > 0 && this.ultDurationMax > 0) {
      return Math.max(0, Math.min(1, this.ultActiveTimer / this.ultDurationMax));
    }
    if (this.ultMaxCharge <= 0) return 0;
    return Math.max(0, Math.min(1, this.ultCharge / this.ultMaxCharge));
  }

  activateUltimate() {
    if (!this.isUltReady()) return null;
    const cfg = (typeof GAME_DATA !== "undefined" && GAME_DATA.ULTIMATE_CONFIG) || {};
    this.ultCharge = 0;
    this.ultDurationMax = cfg.durationFrames || 300;
    this.ultActiveTimer = this.ultDurationMax;
    this.ultBeamTimer = 28;
    this.invulnTimer = Math.max(this.invulnTimer, 48);
    this.upgradeBurstTimer = 34;
    this.weaponRecoil = 9.5;
    this.recoilAngle = 0.12;
    this.squashX = 0.84;
    this.squashY = 1.2;

    const wpn = this.equippedWeapon;
    const isRunning = this.onGround && Math.abs(this.vx) > 0.22;
    const anchor = this.getDynamicWeaponAnchor(wpn, isRunning, false);
    const shootLocalAngle = anchor.angle;
    const cosA = Math.cos(shootLocalAngle);
    const sinA = Math.sin(shootLocalAngle);
    const tipLocalX = anchor.x + (anchor.muzzleLocalX * cosA - anchor.muzzleLocalY * sinA);
    const tipLocalY = anchor.y + (anchor.muzzleLocalX * sinA + anchor.muzzleLocalY * cosA);

    const originX = this.centerX + this.facing * tipLocalX;
    const originY = this.y + this.height + tipLocalY;
    const angle = Math.atan2(Math.sin(shootLocalAngle), Math.cos(shootLocalAngle) * this.facing);

    this.ultBeamOriginX = originX;
    this.ultBeamOriginY = originY;
    this.ultBeamAngle = angle;

    return {
      originX,
      originY,
      angle,
      damage: Math.round(this.totalDamage * (cfg.initialBeamDamageMult || 4.6)),
      width: cfg.initialBeamWidth || 78,
      shieldBreak: cfg.initialBeamShieldBreak || 3,
      durationFrames: this.ultDurationMax
    };
  }

  // ==================== CURACIÓN BASE + CÁMARA BIO-VAMPÍRICA + CRÍTICOS ====================
  onEnemyKilledBaseHeal(amount = 1) {
    const inc = Math.max(0, Number(amount) || 0);
    if (inc <= 0 || this.hp <= 0 || this.hp >= this.maxHp) return 0;
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + inc);
    const healed = Math.round(this.hp - before);
    if (healed > 0 && this.potionFlashTimer < 6) {
      this.potionFlashTimer = 8;
      this.potionFlashColor = "#4ade80";
    }
    return healed;
  }

  onPlayerAttackHit(killed = false) {
    const lab = this.getLabEffects();
    if (lab.vampiricLevel <= 0) return 0;

    this.orbHitCounter = (this.orbHitCounter || 0) + 1;
    let healTotal = 0;

    if (lab.vampHealEveryHits > 0 && this.orbHitCounter >= lab.vampHealEveryHits) {
      this.orbHitCounter = 0;
      healTotal += lab.vampHitHeal || 1;
    }

    if (killed && lab.vampKillHealBonus > 0) {
      healTotal += lab.vampKillHealBonus;
    }

    if (healTotal > 0 && this.hp < this.maxHp) {
      const before = this.hp;
      this.hp = Math.min(this.maxHp, this.hp + healTotal);
      return Math.round(this.hp - before);
    }
    return 0;
  }

  onEnemyShieldBroken() {
    const lab = this.getLabEffects();
    if (lab.vampiricLevel <= 0) return 0;
    const mpGain = Math.max(1, Math.ceil(lab.vampiricLevel * 0.7));
    return this.addMp(mpGain);
  }

  rollCriticalHit(weaponPerks = null) {
    const lab = this.getLabEffects();
    let critChance = ((weaponPerks && weaponPerks.critChanceBonus) || 0) + (lab.critChance || 0);
    let critMult = Math.max(1.65, lab.critMultiplier || 1.65);

    if (this.ultActiveTimer > 0) {
      critChance += 0.2;
      critMult += 0.15;
    }

    if (critChance <= 0) return { isCrit: false, multiplier: 1 };
    const isCrit = Math.random() < Math.min(0.85, critChance);
    return { isCrit, multiplier: isCrit ? critMult : 1 };
  }

  // ==================== DRON AUTÓNOMO DE LA BAHÍA DE DRON (NV. 1 - 10) ====================
  updateDrone(enemies, boss, obstacles, projectiles, getPanForX, vfxManager = null) {
    const lab = this.getLabEffects();
    if (!lab.droneEnabled) return;

    const targetX = this.centerX - this.facing * 28;
    const targetY = this.y - 28 + Math.sin(this.idleAnimTime * 1.45) * 4.5;

    this.drone.vx = (targetX - this.drone.x) * 0.16;
    this.drone.vy = (targetY - this.drone.y) * 0.16;
    this.drone.x += this.drone.vx;
    this.drone.y += this.drone.vy;
    if (this.drone.muzzleFlash > 0) this.drone.muzzleFlash--;

    let bestTarget = null;
    let bestDist = lab.droneRange || 460;

    if (Array.isArray(enemies)) {
      for (const e of enemies) {
        if (!e || e.hp <= 0) continue;
        const tx = e.x + e.width * 0.5;
        const ty = e.y + e.height * 0.5;
        const d = Math.hypot(tx - this.drone.x, ty - this.drone.y);
        if (d < bestDist) {
          bestDist = d;
          bestTarget = { x: tx, y: ty };
        }
      }
    }

    if (boss && boss.hp > 0 && boss.state !== "reviving") {
      const bx = boss.x + boss.width * 0.5;
      const by = boss.y + boss.height * 0.5;
      const d = Math.hypot(bx - this.drone.x, by - this.drone.y);
      if (d < bestDist) {
        bestDist = d;
        bestTarget = { x: bx, y: by };
      }
    }

    if (!bestTarget && Array.isArray(obstacles)) {
      for (const obs of obstacles) {
        if (!obs || obs.destroyed || obs.type !== "destructible_wall") continue;
        const wx = obs.x + (obs.width || 46) * 0.5;
        const wy = (obs.y || 0) + (obs.height || 140) * 0.65;
        const d = Math.hypot(wx - this.drone.x, wy - this.drone.y);
        if (d < bestDist * 0.78) {
          bestDist = d;
          bestTarget = { x: wx, y: wy };
        }
      }
    }

    this.drone.hasTarget = Boolean(bestTarget);

    if (bestTarget) {
      const desiredAng = Math.atan2(bestTarget.y - this.drone.y, bestTarget.x - this.drone.x);
      let diff = desiredAng - this.drone.aimAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.drone.aimAngle += diff * 0.35;
      this.drone.fireTimer--;

      if (this.drone.fireTimer <= 0) {
        const baseInterval = lab.droneFireIntervalFrames || 46;
        this.drone.fireTimer =
          this.ultActiveTimer > 0 ? Math.max(14, Math.round(baseInterval * 0.65)) : baseInterval;
        this.drone.muzzleFlash = 5;
        const spd = 13.0;
        const dmgMult = this.ultActiveTimer > 0 ? 1.25 : 1.0;
        const dmg = Math.max(4, Math.round(this.totalDamage * (lab.droneDamageRatio || 0.24) * dmgMult));
        const mx = this.drone.x + Math.cos(desiredAng) * 14;
        const my = this.drone.y + Math.sin(desiredAng) * 14;
        const shotCol = lab.droneLevel >= 8 ? "#facc15" : "#67e8f9";

        projectiles.push({
          kind: "single",
          isDroneShot: true,
          isPower: lab.droneLevel >= 9,
          justSpawned: true,
          prevX: this.drone.x,
          prevY: this.drone.y,
          x: mx,
          y: my,
          vx: Math.cos(desiredAng) * spd,
          vy: Math.sin(desiredAng) * spd,
          radius: lab.droneLevel >= 6 ? 5.2 : 4.4,
          damage: dmg,
          shieldBreak: 1,
          fromPlayer: true,
          color: shotCol
        });

        if (vfxManager && typeof vfxManager.spawnMuzzleBurst === "function") {
          vfxManager.spawnMuzzleBurst(mx, my, desiredAng, shotCol, "single", false);
        }

        if (typeof SFX !== "undefined" && typeof SFX.droneShoot === "function") {
          const pan = typeof getPanForX === "function" ? getPanForX(this.drone.x) : 0;
          SFX.droneShoot(pan);
        }
      }
    } else {
      const restAng = this.facing === 1 ? 0 : Math.PI;
      this.drone.aimAngle = restAng;
      this.drone.fireTimer = Math.min(this.drone.fireTimer, 14);
    }
  }

  getWeaponMpCost(wpn = this.equippedWeapon) {
    if (this.ultActiveTimer > 0) return 0;
    let base =
      typeof GAME_DATA !== "undefined" && typeof GAME_DATA.getWeaponMpCost === "function"
        ? GAME_DATA.getWeaponMpCost(wpn)
        : (wpn && wpn.mpCost) || 22;

    const lab = this.getLabEffects();
    if (lab.mpCostMult && lab.mpCostMult < 1) {
      base = Math.max(8, Math.round(base * lab.mpCostMult));
    }
    return base;
  }

  getChargeProgress() {
    const wpn = this.equippedWeapon;
    const count = wpn ? wpn.shotCounter || 0 : 0;
    const mpCost = this.getWeaponMpCost(wpn);
    const hasMp = this.ultActiveTimer > 0 || this.mp >= mpCost;
    return {
      count,
      ready: count >= 2 && hasMp,
      noMp: count >= 2 && !hasMp,
      hasMp,
      mpCost,
      color: this.ultActiveTimer > 0 ? "#facc15" : (wpn && wpn.color) || "#22d3ee"
    };
  }

  getWorldProgress() {
    return {
      maxDungeonUnlocked: this.maxDungeonUnlocked || 1,
      world1Cleared: Boolean(this.world1Cleared || (this.maxDungeonUnlocked || 1) >= 6),
      world2Cleared: Boolean(this.world2Cleared),
      hardcoreClears: this.hardcoreClears || {}
    };
  }

  markDungeonCleared(dungeonId, difficulty = "normal") {
    const id = Math.max(1, Number(dungeonId) || 1);
    let newlyUnlockedHardWorld = 0;

    if (id >= 5 && !this.world1Cleared) {
      this.world1Cleared = true;
      newlyUnlockedHardWorld = 1;
    }
    if (id >= 10 && !this.world2Cleared) {
      this.world2Cleared = true;
      newlyUnlockedHardWorld = 2;
    }

    if (difficulty === "hard") {
      if (!this.hardcoreClears || typeof this.hardcoreClears !== "object") {
        this.hardcoreClears = {};
      }
      this.hardcoreClears[id] = true;
    }

    return newlyUnlockedHardWorld;
  }

  addMp(amount) {
    if (!amount || amount <= 0) return 0;
    const before = this.mp;
    this.mp = Math.min(this.maxMp, this.mp + amount);
    return Math.round(this.mp - before);
  }

  addPotion(type, amount = 1) {
    if (type !== "hp" && type !== "mp") return 0;
    const maxStack =
      (GAME_DATA.POTIONS && GAME_DATA.POTIONS[type] && GAME_DATA.POTIONS[type].maxStack) ||
      GAME_DATA.MAX_POTION_STACK ||
      25;
    const current = this.potions[type] || 0;
    const next = Math.min(maxStack, current + Math.max(1, amount));
    const added = next - current;
    this.potions[type] = next;
    return added;
  }

  canUsePotion(type) {
    if (type !== "hp" && type !== "mp") return false;
    if ((this.potions[type] || 0) <= 0) return false;
    if (type === "hp") return this.hp < this.maxHp;
    return this.mp < this.maxMp;
  }

  usePotion(type) {
    if (!this.canUsePotion(type)) return { ok: false, restored: 0, type };
    const cfg = (GAME_DATA.POTIONS && GAME_DATA.POTIONS[type]) || {};

    if (type === "hp") {
      const amount = Math.max(
        cfg.minRestore || 90,
        Math.round(this.maxHp * (cfg.restoreRatio || 0.65))
      );
      const before = this.hp;
      this.hp = Math.min(this.maxHp, this.hp + amount);
      this.potions.hp = Math.max(0, (this.potions.hp || 0) - 1);
      this.potionFlashTimer = 24;
      this.potionFlashColor = "#4ade80";
      return { ok: true, restored: Math.round(this.hp - before), type: "hp" };
    }

    const amount = Math.max(
      cfg.minRestore || 100,
      Math.round(this.maxMp * (cfg.restoreRatio || 1.0))
    );
    const before = this.mp;
    this.mp = Math.min(this.maxMp, this.mp + amount);
    this.potions.mp = Math.max(0, (this.potions.mp || 0) - 1);
    this.potionFlashTimer = 24;
    this.potionFlashColor = "#818cf8";
    return { ok: true, restored: Math.round(this.mp - before), type: "mp" };
  }

  reviveAfterDefeat() {
    const ratio = GAME_DATA.REVIVE_HP_RATIO || 0.1;
    this.hp = Math.max(1, Math.ceil(this.maxHp * ratio));
    this.mp = Math.min(this.maxMp, Math.max(0, this.mp));
    this.dashCooldown = 0;
    this.dashTimer = 0;
    this.dashReadyFlashTimer = 0;
    this.invulnTimer = 0;
    this.ultActiveTimer = 0;
    this.ultBeamTimer = 0;
    this.fellInAbyss = false;
    this.resetLabShields();
    this.clearMotionFX();
  }

  unlockDungeon(dungeonId) {
    const id = Math.max(1, Number(dungeonId) || 1);
    if (id > (this.maxDungeonUnlocked || 1)) {
      this.maxDungeonUnlocked = id;
    }
    if (this.maxDungeonUnlocked >= 6) {
      this.world1Cleared = true;
    }
  }

  exportState(playerName, dungeonMeta, score) {
    const dObj =
      typeof dungeonMeta === "object" && dungeonMeta !== null
        ? dungeonMeta
        : { id: Number(dungeonMeta) || 1, name: "Fosa Coralina", sector: 1 };

    const activeId = Number(dObj.id) || 1;
    const unlocked = Math.max(this.maxDungeonUnlocked || 1, activeId);

    const exportedBuilds = {};
    if (this.labBuilds && typeof this.labBuilds === "object") {
      Object.entries(this.labBuilds).forEach(([k, b]) => {
        if (b && Number(b.endsAt) > 0) {
          exportedBuilds[k] = {
            targetLevel: Math.max(1, Math.floor(Number(b.targetLevel) || 1)),
            startedAt: Number(b.startedAt) || 0,
            endsAt: Number(b.endsAt) || 0,
            durationMs: Number(b.durationMs) || 600000
          };
        }
      });
    }

    return {
      playerName: playerName || "STREEX",
      level: this.level,
      xp: this.xp,
      xpToNext: this.xpToNext,
      gold: this.gold,
      orbFragments: Math.max(0, Math.round(this.orbFragments || 0)),
      equippedOrbId: null,
      labLevels: {
        terminal: this.getLabStationLevel("terminal"),
        reactor: this.getLabStationLevel("reactor"),
        shield: this.getLabStationLevel("shield"),
        vampiric: this.getLabStationLevel("vampiric"),
        drone: this.getLabStationLevel("drone")
      },
      labBuilds: exportedBuilds,
      hp: Math.max(0, Math.round(this.hp)),
      mp: Math.max(0, Math.round(this.mp)),
      potions: {
        hp: Math.max(0, Math.round((this.potions && this.potions.hp) || 0)),
        mp: Math.max(0, Math.round((this.potions && this.potions.mp) || 0))
      },
      visualConfig: {
        paletteId: (this.visualConfig && this.visualConfig.paletteId) || "cyan",
        aurasEnabled: !this.visualConfig || this.visualConfig.aurasEnabled !== false,
        selectedAuraTier: (this.visualConfig && this.visualConfig.selectedAuraTier) || null
      },
      skillPoints: this.skillPoints,
      maxDungeonUnlocked: unlocked,
      world1Cleared: Boolean(this.world1Cleared || unlocked >= 6),
      world2Cleared: Boolean(this.world2Cleared),
      hardcoreClears: { ...(this.hardcoreClears || {}) },
      skills: { ...this.skills },
      inventory: this.inventory.map((w) => ({
        templateId: w.templateId,
        level: w.level
      })),
      equippedTemplateId: this.equippedWeapon ? this.equippedWeapon.templateId : "base_blaster",
      dungeonId: activeId,
      dungeonName: dObj.name || "Fosa Coralina",
      sector: dObj.sector || 1,
      score: score || 0,
      x: Math.round(this.x)
    };
  }

  importState(saved, floorY) {
    if (!saved) return;

    SHARK_ASSET_CACHE.preloadAll();
    this.sprites = SHARK_ASSET_CACHE.sprites;

    this.level = Math.max(1, Number(saved.level) || 1);
    this.xp = Math.max(0, Number(saved.xp) || 0);
    const targetXpReq =
      typeof GAME_DATA !== "undefined" && typeof GAME_DATA.getXpRequiredForLevel === "function"
        ? GAME_DATA.getXpRequiredForLevel(this.level)
        : 115;
    this.xpToNext = Math.max(targetXpReq, Number(saved.xpToNext) || targetXpReq);
    this.gold = saved.gold !== undefined ? saved.gold : 15;
    this.orbFragments = Math.max(0, Number(saved.orbFragments) || 0);
    this.equippedOrbId = null;

    const maxLab = (typeof GAME_DATA !== "undefined" && GAME_DATA.MAX_LAB_LEVEL) || 10;
    const savedLab = saved.labLevels && typeof saved.labLevels === "object" ? saved.labLevels : {};
    this.labLevels = {
      terminal: Math.max(0, Math.min(maxLab, Math.floor(Number(savedLab.terminal) || 0))),
      reactor: Math.max(0, Math.min(maxLab, Math.floor(Number(savedLab.reactor) || 0))),
      shield: Math.max(0, Math.min(maxLab, Math.floor(Number(savedLab.shield) || 0))),
      vampiric: Math.max(0, Math.min(maxLab, Math.floor(Number(savedLab.vampiric) || 0))),
      drone: Math.max(0, Math.min(maxLab, Math.floor(Number(savedLab.drone) || 0)))
    };

    this.labBuilds = {};
    if (saved.labBuilds && typeof saved.labBuilds === "object") {
      Object.entries(saved.labBuilds).forEach(([k, b]) => {
        if (k in this.labLevels && b && Number(b.endsAt) > 0) {
          this.labBuilds[k] = {
            targetLevel: Math.max(1, Math.min(maxLab, Math.floor(Number(b.targetLevel) || 1))),
            startedAt: Number(b.startedAt) || 0,
            endsAt: Number(b.endsAt) || 0,
            durationMs: Math.max(1000, Number(b.durationMs) || 600000)
          };
        }
      });
    }

    if (saved.visualConfig && typeof saved.visualConfig === "object") {
      this.visualConfig = {
        paletteId: saved.visualConfig.paletteId || "cyan",
        aurasEnabled: saved.visualConfig.aurasEnabled !== false,
        selectedAuraTier: saved.visualConfig.selectedAuraTier || null
      };
    }

    this.skillPoints = saved.skillPoints !== undefined ? saved.skillPoints : 1;
    this.maxDungeonUnlocked = Math.max(1, Number(saved.maxDungeonUnlocked || saved.dungeonId) || 1);

    this.world1Cleared = Boolean(saved.world1Cleared || this.maxDungeonUnlocked >= 6);
    this.world2Cleared = Boolean(saved.world2Cleared);
    this.hardcoreClears =
      saved.hardcoreClears && typeof saved.hardcoreClears === "object"
        ? { ...saved.hardcoreClears }
        : {};

    if (saved.skills) {
      this.skills = {
        vitality: saved.skills.vitality || 0,
        defense: saved.skills.defense || 0,
        strength: saved.skills.strength || 0,
        agility: saved.skills.agility || 0,
        fireRate: saved.skills.fireRate || 0
      };
    }

    const maxStack = GAME_DATA.MAX_POTION_STACK || 25;
    if (saved.potions && typeof saved.potions === "object") {
      this.potions = {
        hp: Math.max(0, Math.min(maxStack, Number(saved.potions.hp) || 0)),
        mp: Math.max(0, Math.min(maxStack, Number(saved.potions.mp) || 0))
      };
    } else {
      this.potions = { hp: 0, mp: 0 };
    }

    if (Array.isArray(saved.inventory) && saved.inventory.length > 0) {
      this.inventory = saved.inventory.map((item) => {
        const inst = GAME_DATA.createWeaponInstance(item.templateId || "base_blaster", item.level || 1);
        SHARK_ASSET_CACHE.ensureWeaponLoaded(inst);
        return inst;
      });
      const eq = this.inventory.find((w) => w.templateId === saved.equippedTemplateId);
      this.equippedWeapon = eq || this.inventory[0];
    } else {
      const baseWeapon = GAME_DATA.createWeaponInstance("base_blaster", 1);
      SHARK_ASSET_CACHE.ensureWeaponLoaded(baseWeapon);
      this.inventory = [baseWeapon];
      this.equippedWeapon = baseWeapon;
    }

    if (this.equippedWeapon) {
      SHARK_ASSET_CACHE.ensureWeaponLoaded(this.equippedWeapon);
    }

    if (typeof saved.x === "number") {
      this.x = Math.max(20, saved.x);
    }
    this.y = floorY - this.height;
    this.standingSurfaceY = floorY;
    this.vx = 0;
    this.vy = 0;
    this.onGround = true;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.dashReadyFlashTimer = 0;
    this.ultCharge = 0;
    this.ultActiveTimer = 0;
    this.ultBeamTimer = 0;
    this.fellInAbyss = false;
    this.clearMotionFX();

    this.processCompletedLabBuilds();

    this.recalcStats(false);
    this.resetLabShields();

    const minReviveHp = Math.max(1, Math.ceil(this.maxHp * (GAME_DATA.REVIVE_HP_RATIO || 0.1)));
    if (typeof saved.hp === "number" && !Number.isNaN(saved.hp)) {
      this.hp = saved.hp <= 0 ? minReviveHp : Math.max(1, Math.min(this.maxHp, saved.hp));
    } else {
      this.hp = this.maxHp;
    }

    if (typeof saved.mp === "number" && !Number.isNaN(saved.mp)) {
      this.mp = Math.max(0, Math.min(this.maxMp, saved.mp));
    } else {
      this.mp = this.maxMp;
    }
  }

  recalcStats(fullHeal = false) {
    const mpCfg = GAME_DATA.MP_CONFIG || {
      baseMaxMp: 100,
      mpPerVitality: 8,
      passiveRegenPerSec: 3.4,
      regenBonusPerFireRate: 0.45
    };
    const lab = this.getLabEffects();

    this.maxHp = 100 + this.skills.vitality * 20;
    this.maxMp = (mpCfg.baseMaxMp || 100) + this.skills.vitality * (mpCfg.mpPerVitality || 8);

    const baseRegen =
      (mpCfg.passiveRegenPerSec || 3.4) + this.skills.fireRate * (mpCfg.regenBonusPerFireRate || 0.45);
    this.mpRegenPerSec = baseRegen * (lab.mpRegenMult || 1);

    this.defense = 1 + this.skills.defense * 2 + (lab.bonusDefense || 0);

    const baseSpd = 3.5 + this.skills.agility * 0.28;
    this.speed = Number((baseSpd * (lab.speedMult || 1)).toFixed(2));
    this.jumpForce = 11.4 + this.skills.agility * 0.32;

    const baseDashFrames = (typeof GAME_DATA !== "undefined" && GAME_DATA.DASH_BASE_COOLDOWN_FRAMES) || 360;
    const afterAgility = Math.max(150, baseDashFrames - this.skills.agility * 10);
    this.dashMaxCooldown = Math.max(90, Math.round(afterAgility * (lab.dashCdMult || 1)));

    this.gravity = 0.54;
    this.maxFallSpeed = 13.0;

    const wpnDamage = this.equippedWeapon ? GAME_DATA.getWeaponDamage(this.equippedWeapon) : 18;
    this.totalDamage = Math.round(wpnDamage + this.skills.strength * 5);

    const baseRate = this.equippedWeapon ? GAME_DATA.getWeaponFireRate(this.equippedWeapon) : 335;
    const afterSkillRate = Math.max(95, baseRate - this.skills.fireRate * 18);
    this.fireRate = Math.max(78, Math.round(afterSkillRate * (lab.fireRateMult || 1)));

    this.labShieldMaxLayers = lab.shieldLayers || 0;
    this.labShieldMaxCd = lab.shieldCooldownFrames || 0;
    this.orbShieldMaxCd = this.labShieldMaxCd;
    if (this.labShieldLayers > this.labShieldMaxLayers) {
      this.labShieldLayers = this.labShieldMaxLayers;
    }

    if (fullHeal || this.hp === undefined) {
      this.hp = this.maxHp;
      this.dashCooldown = 0;
      this.dashTimer = 0;
      this.resetLabShields();
    } else if (this.hp > this.maxHp) {
      this.hp = this.maxHp;
    }

    if (fullHeal || this.mp === undefined) {
      this.mp = this.maxMp;
    } else if (this.mp > this.maxMp) {
      this.mp = this.maxMp;
    }
  }

  upgradeSkill(skillKey) {
    if (this.skillPoints <= 0 || !(skillKey in this.skills)) return false;
    this.skills[skillKey]++;
    this.skillPoints--;
    this.upgradeBurstTimer = 24;
    const prevMaxHp = this.maxHp;
    const prevMaxMp = this.maxMp;
    this.recalcStats(false);
    if (skillKey === "vitality") {
      this.hp = Math.min(this.maxHp, this.hp + Math.max(0, this.maxHp - prevMaxHp));
      this.mp = Math.min(this.maxMp, this.mp + Math.max(0, this.maxMp - prevMaxMp));
    }
    return true;
  }

  triggerWeaponSwap(weapon) {
    if (weapon) SHARK_ASSET_CACHE.ensureWeaponLoaded(weapon);
    this.equippedWeapon = weapon;
    this.swapTimer = this.swapDuration;
    this.swapRingColor = weapon ? weapon.color : "#22d3ee";
    this.squashX = 0.88;
    this.squashY = 1.14;
    this.recalcStats(false);
    if (typeof SFX !== "undefined" && SFX.swap) SFX.swap();
  }

  equipWeaponByUid(uid) {
    const wpn = this.inventory.find((w) => w.uid === uid);
    if (!wpn) return null;
    if (this.equippedWeapon && this.equippedWeapon.uid === wpn.uid) return wpn;
    this.triggerWeaponSwap(wpn);
    return wpn;
  }

  cycleWeapon() {
    if (this.inventory.length <= 1) return null;
    const idx = this.inventory.findIndex(
      (w) => this.equippedWeapon && w.uid === this.equippedWeapon.uid
    );
    const next = this.inventory[(idx + 1) % this.inventory.length];
    this.triggerWeaponSwap(next);
    return next;
  }

  upgradeWeapon(uid) {
    const wpn = this.inventory.find((w) => w.uid === uid);
    if (!wpn) return false;
    const cost = GAME_DATA.getWeaponUpgradeCost(wpn);
    if (this.gold < cost) return false;
    this.gold -= cost;
    wpn.level++;
    this.upgradeBurstTimer = 24;
    this.recalcStats(false);
    return true;
  }

  addXp(amount) {
    this.xp += amount;
    let leveledUp = false;
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level++;
      this.xpToNext =
        typeof GAME_DATA !== "undefined" && typeof GAME_DATA.getXpRequiredForLevel === "function"
          ? GAME_DATA.getXpRequiredForLevel(this.level)
          : Math.round(this.xpToNext * 1.42 + 35);
      this.skillPoints += 1;
      this.upgradeBurstTimer = 28;
      this.recalcStats(false);
      this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * 0.3));
      this.mp = Math.min(this.maxMp, this.mp + Math.round(this.maxMp * 0.45));
      leveledUp = true;
    }
    return leveledUp;
  }

  triggerDash(spawnBubble, preferredDir = 0) {
    if (this.dashCooldown > 0 || this.dashTimer > 0) return false;
    const dir = preferredDir !== 0 ? Math.sign(preferredDir) : this.facing;
    if (!this.isAimingManual) this.facing = dir;
    this.dashTimer = 14;
    this.dashCooldown = this.dashMaxCooldown;
    this.invulnTimer = Math.max(this.invulnTimer, 18);
    this.vx = dir * Math.max(9.8, this.speed * 2.55);
    this.vy = Math.min(0, this.vy * 0.25);
    this.squashX = 1.24;
    this.squashY = 0.82;

    this.spawnFootPuff(
      this.centerX - dir * 10,
      this.y + this.height - 4,
      -dir,
      7,
      this.getEnergyAccentColor(),
      1.35
    );
    if (typeof spawnBubble === "function") {
      for (let i = 0; i < 6; i++) {
        spawnBubble(
          this.centerX - dir * 12,
          this.centerY + (Math.random() - 0.5) * 20,
          -dir * (1.8 + Math.random() * 2.2),
          (Math.random() - 0.5) * 1.4
        );
      }
    }
    if (typeof SFX !== "undefined" && typeof SFX.dash === "function") {
      SFX.dash(dir * 0.3);
    }
    return true;
  }

  triggerAirDash(spawnBubble) {
    return this.triggerDash(spawnBubble, 0);
  }

  isOverAbyssPit(pits) {
    if (!Array.isArray(pits) || !pits.length) return false;
    const cx = this.centerX;
    return pits.some((pit) => cx > pit.x + 8 && cx < pit.x + pit.width - 8);
  }

  computeGroundSurfaceY(platforms, floorY, overAbyss) {
    const bottom = this.y + this.height;
    let bestY = overAbyss ? null : floorY;
    if (Array.isArray(platforms)) {
      for (const p of platforms) {
        if (this.x + this.width * 0.8 > p.x && this.x + this.width * 0.2 < p.x + p.width) {
          if (p.y >= bottom - 8 && (bestY === null || p.y < bestY)) {
            bestY = p.y;
          }
        }
      }
    }
    return bestY;
  }

  // ==================== SIMULACIÓN FÍSICA + AUDIO/HÁPTICA DE PASOS Y ATERRIZAJE ====================
  update(input, platforms, minWorldX, maxWorldX, floorY, spawnBubble, pits = []) {
    this.idleAnimTime += 0.055;
    if (this.swapTimer > 0) this.swapTimer--;
    if (this.upgradeBurstTimer > 0) this.upgradeBurstTimer--;
    if (this.potionFlashTimer > 0) this.potionFlashTimer--;
    if (this.hitFlashTimer > 0) this.hitFlashTimer--;
    if (this.dashTimer > 0) this.dashTimer--;
    if (this.dashReadyFlashTimer > 0) this.dashReadyFlashTimer--;
    if (this.invulnTimer > 0) this.invulnTimer--;
    if (this.muzzleFlash > 0) this.muzzleFlash--;
    if (this.doubleJumpAnimTimer > 0) this.doubleJumpAnimTimer--;
    if (this.dropThroughTimer > 0) this.dropThroughTimer--;
    if (this.ultReadyFlashTimer > 0) this.ultReadyFlashTimer--;
    if (this.ultActiveTimer > 0) this.ultActiveTimer--;
    if (this.ultBeamTimer > 0) this.ultBeamTimer--;

    if (this.dashCooldown > 0) {
      this.dashCooldown--;
      if (this.dashCooldown === 0) {
        this.dashReadyFlashTimer = 18;
      }
    }

    this.weaponRecoil *= 0.72;
    this.recoilAngle *= 0.74;
    this.squashX += (1 - this.squashX) * 0.22;
    this.squashY += (1 - this.squashY) * 0.22;

    if (this.mp < this.maxMp) {
      this.mp = Math.min(this.maxMp, this.mp + (this.mpRegenPerSec || 3.4) / 60);
    }

    if (this.labShieldMaxLayers > 0 && this.labShieldLayers < this.labShieldMaxLayers) {
      if (this.labShieldTimer <= 0) {
        this.labShieldTimer = this.labShieldMaxCd || 720;
      } else {
        this.labShieldTimer--;
        if (this.labShieldTimer <= 0) {
          this.labShieldLayers = Math.min(this.labShieldMaxLayers, this.labShieldLayers + 1);
          this.upgradeBurstTimer = 18;
          if (this.labShieldLayers < this.labShieldMaxLayers) {
            this.labShieldTimer = this.labShieldMaxCd || 720;
          }
        }
      }
    }
    this.orbShieldReady = this.labShieldLayers > 0;
    this.orbShieldTimer = this.labShieldTimer;

    // 1. Apuntado Twin-Stick 360° independiente
    const moveAxis =
      typeof input.moveX === "number" ? input.moveX : (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const hasManualAim = Boolean(input.hasAim);
    this.isAimingManual = hasManualAim;
    this.aimStrength = hasManualAim ? input.aimStrength || 1 : 0;

    if (hasManualAim) {
      if (input.aimFacing && input.aimFacing !== 0) {
        this.facing = input.aimFacing > 0 ? 1 : -1;
      } else if (Math.abs(moveAxis) > 0.12 && !input.isRightStickAim) {
        this.facing = moveAxis > 0 ? 1 : -1;
      }
      this.aimAngle = typeof input.aimAngle === "number" ? input.aimAngle : 0;
    } else {
      if (input.turnDir && input.turnDir !== 0) {
        this.facing = input.turnDir > 0 ? 1 : -1;
      } else if (Math.abs(moveAxis) > 0.12) {
        this.facing = moveAxis > 0 ? 1 : -1;
      }
      this.aimAngle = 0;
    }

    const targetLocalAim = this.onGround
      ? Math.max(-Math.PI * 0.5, Math.min(Math.PI * 0.32, this.aimAngle))
      : Math.max(-Math.PI * 0.5, Math.min(Math.PI * 0.5, this.aimAngle));
    this.smoothAimAngle += (targetLocalAim - this.smoothAimAngle) * 0.36;

    const effAim = this.getEffectiveAimAngle();
    this.aimWorldAngle = Math.atan2(Math.sin(effAim), Math.cos(effAim) * this.facing);

    // 2. Locomoción analógica progresiva + bonificador de Sobrecarga ULTI
    if (input.dash && !this.dashHeld) {
      const dashDir = Math.abs(moveAxis) > 0.12 ? Math.sign(moveAxis) : this.facing;
      this.triggerDash(spawnBubble, dashDir);
    }
    this.dashHeld = Boolean(input.dash);

    this.isCrouching = Boolean(
      input.down && this.onGround && Math.abs(moveAxis) < 0.25 && this.dashTimer <= 0
    );

    const movingDir = Math.abs(moveAxis) > 0.06 ? Math.sign(moveAxis) : 0;
    this.isBackpedaling = Boolean(
      this.onGround && movingDir !== 0 && movingDir !== this.facing && this.dashTimer <= 0
    );

    const ultCfg = (typeof GAME_DATA !== "undefined" && GAME_DATA.ULTIMATE_CONFIG) || {};
    const ultSpdMult = this.ultActiveTimer > 0 ? ultCfg.overdriveSpeedMult || 1.18 : 1.0;

    if (this.dashTimer > 0) {
      this.vy = 0;
      if (this.dashTimer % 2 === 0) {
        const snap = this.getCurrentSpriteData();
        this.afterimages.push({
          x: this.centerX,
          y: this.y + this.height,
          facing: this.facing,
          sprite: snap.sprite,
          color: this.getEnergyAccentColor(),
          life: 12,
          maxLife: 12
        });
        if (this.afterimages.length > 7) this.afterimages.shift();
      }
    } else {
      const backpedalMult = this.isBackpedaling ? 0.86 : 1.0;
      const crouchMult = this.isCrouching ? 0.45 : 1.0;
      const targetVx = moveAxis * this.speed * ultSpdMult * backpedalMult * crouchMult;
      const accelRate = this.onGround ? (Math.abs(moveAxis) > 0.06 ? 0.26 : 0.28) : 0.16;
      this.vx += (targetVx - this.vx) * accelRate;
      if (Math.abs(this.vx) < 0.04 && Math.abs(moveAxis) < 0.06) this.vx = 0;
    }

    this.moveSpeedRatio = Math.min(1, Math.abs(this.vx) / Math.max(0.5, this.speed * ultSpdMult));

    let targetTorsoPitch = 0;
    if (effAim < 0) {
      const upFrac = Math.min(1, -effAim / (Math.PI * 0.5));
      targetTorsoPitch = -0.34 * Math.pow(upFrac, 0.92);
    } else if (effAim > 0) {
      const downFrac = Math.min(1, effAim / (Math.PI * 0.5));
      targetTorsoPitch = (this.onGround ? 0.22 : 0.38) * Math.pow(downFrac, 0.92);
    }

    const targetRunLean =
      this.dashTimer > 0
        ? 0.22
        : this.onGround
        ? (this.isBackpedaling ? -0.11 : 0.13) * this.moveSpeedRatio
        : Math.max(-0.14, Math.min(0.14, this.vy * 0.012));

    this.torsoPitch += (targetTorsoPitch - this.torsoPitch) * 0.28;
    this.runLean += (targetRunLean - this.runLean) * 0.22;

    // 3. Salto, doble salto, coyote time y bajar plataforma
    if (input.jump && !this.jumpHeld) {
      if (input.down && this.onGround && this.y + this.height < floorY - 6) {
        this.dropThroughTimer = 14;
        this.onGround = false;
        this.y += 4;
        this.vy = 2.6;
        this.jumpBufferTimer = 0;
      } else {
        this.jumpBufferTimer = 8;
      }
    }
    this.jumpHeld = Boolean(input.jump);

    if (this.jumpBufferTimer > 0) this.jumpBufferTimer--;
    if (this.onGround) {
      this.coyoteTimer = 7;
      this.jumpCount = 0;
    } else if (this.coyoteTimer > 0) {
      this.coyoteTimer--;
    }

    if (this.jumpBufferTimer > 0) {
      if (this.coyoteTimer > 0) {
        this.vy = -this.jumpForce;
        this.onGround = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.jumpCount = 1;
        this.squashX = 0.82;
        this.squashY = 1.2;
        this.spawnFootPuff(
          this.centerX,
          this.y + this.height,
          -Math.sign(this.vx || this.facing),
          5,
          "#bae6fd",
          1.0
        );
        if (typeof SFX !== "undefined" && typeof SFX.jump === "function") SFX.jump(1, 0);
      } else if (this.jumpCount < 2) {
        this.vy = -this.jumpForce * 0.92;
        this.jumpCount = 2;
        this.jumpBufferTimer = 0;
        this.doubleJumpAnimTimer = 14;
        this.squashX = 0.84;
        this.squashY = 1.18;
        this.jumpPushRings.push({
          x: this.centerX,
          y: this.y + this.height - 2,
          r: 10,
          maxR: 34,
          color: this.getEnergyAccentColor(),
          life: 16,
          maxLife: 16
        });
        if (typeof spawnBubble === "function") {
          for (let i = 0; i < 5; i++) {
            spawnBubble(
              this.centerX + (Math.random() - 0.5) * 20,
              this.y + this.height,
              (Math.random() - 0.5) * 1.8,
              1.2 + Math.random()
            );
          }
        }
        if (typeof SFX !== "undefined" && typeof SFX.jump === "function") SFX.jump(2, 0);
      }
    }

    if (!input.jump && this.vy < -4.5 && this.dashTimer <= 0) {
      this.vy *= 0.84;
    }

    // 4. Integración y colisión con plataformas / piso / abismos
    const prevBottom = this.y + this.height;
    const wasOnGround = this.onGround;

    if (this.dashTimer <= 0) {
      this.vy = Math.min(this.maxFallSpeed, this.vy + this.gravity);
    }
    const fallVyBeforeLand = this.vy;

    this.x += this.vx;
    this.y += this.vy;

    const minX = Math.max(0, minWorldX || 0);
    const maxX = Math.max(minX + this.width, (maxWorldX || 4000) - this.width);
    if (this.x < minX) {
      this.x = minX;
      this.vx = 0;
    }
    if (this.x > maxX) {
      this.x = maxX;
      this.vx = 0;
    }

    this.onGround = false;
    let standingPlatform = null;

    if (this.vy >= 0 && this.dropThroughTimer <= 0 && Array.isArray(platforms)) {
      const nextBottom = this.y + this.height;
      for (const p of platforms) {
        if (this.x + this.width * 0.78 > p.x && this.x + this.width * 0.22 < p.x + p.width) {
          if (prevBottom <= p.y + 10 && nextBottom >= p.y) {
            this.y = p.y - this.height;
            this.vy = 0;
            this.onGround = true;
            standingPlatform = p;
            break;
          }
        }
      }
    }

    if (standingPlatform && typeof standingPlatform.dx === "number" && standingPlatform.dx !== 0) {
      this.x = Math.max(minX, Math.min(maxX, this.x + standingPlatform.dx));
    }

    const overAbyss = this.isOverAbyssPit(pits);
    if (!this.onGround && !overAbyss && this.y + this.height >= floorY) {
      this.y = floorY - this.height;
      this.vy = 0;
      this.onGround = true;
    }

    if (overAbyss && this.y > floorY + 72) {
      this.fellInAbyss = true;
      this.hp = 0;
    }

    if (!wasOnGround && this.onGround) {
      this.squashX = 1.18;
      this.squashY = 0.84;
      this.spawnFootPuff(this.centerX, this.y + this.height, 0, 6, "#bae6fd", 1.15);
      if (fallVyBeforeLand > 2.2 && typeof SFX !== "undefined" && typeof SFX.land === "function") {
        SFX.land(Math.min(1, fallVyBeforeLand / 11));
      }
    }

    this.standingSurfaceY = this.computeGroundSurfaceY(platforms, floorY, overAbyss);

    if (this.onGround && this.moveSpeedRatio > 0.06) {
      const stepDelta = 0.08 + this.moveSpeedRatio * 0.26;
      this.runAnimTime += this.isBackpedaling ? -stepDelta : stepDelta;
      const curContact = Math.floor((((this.runAnimTime % 8) + 8) % 8) / 4);
      if (curContact !== this.lastRunStep && this.moveSpeedRatio > 0.32) {
        this.lastRunStep = curContact;
        if (this.moveSpeedRatio > 0.48) {
          this.spawnFootPuff(
            this.centerX - Math.sign(this.vx) * 6,
            this.y + this.height,
            -Math.sign(this.vx),
            this.moveSpeedRatio > 0.8 ? 3 : 2,
            this.ultActiveTimer > 0 ? "#facc15" : "#94a3b8",
            0.5 + this.moveSpeedRatio * 0.55
          );
        }
        if (typeof SFX !== "undefined" && typeof SFX.footstep === "function") {
          SFX.footstep(this.moveSpeedRatio);
        }
      }
    } else {
      this.lastRunStep = -1;
    }

    for (let i = this.jumpPushRings.length - 1; i >= 0; i--) {
      const r = this.jumpPushRings[i];
      r.life--;
      if (r.life <= 0) this.jumpPushRings.splice(i, 1);
    }
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const a = this.afterimages[i];
      a.life--;
      if (a.life <= 0) this.afterimages.splice(i, 1);
    }
    for (let i = this.motionPuffs.length - 1; i >= 0; i--) {
      const p = this.motionPuffs[i];
      p.life--;
      if (p.life <= 0) {
        this.motionPuffs.splice(i, 1);
        continue;
      }
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.92;
      p.vy *= 0.92;
      p.r += p.grow;
    }
    for (let i = this.shellCasings.length - 1; i >= 0; i--) {
      const s = this.shellCasings[i];
      s.life--;
      if (s.life <= 0) {
        this.shellCasings.splice(i, 1);
        continue;
      }
      s.vy += 0.24;
      s.x += s.vx;
      s.y += s.vy;
      s.rot += s.vRot;
      if (s.y >= floorY - 2) {
        s.y = floorY - 2;
        s.vy *= -0.42;
        s.vx *= 0.72;
        s.vRot *= 0.65;
      }
    }
  }

  takeDamage(rawAmount, source = null) {
    this.lastDamageBlockedByOrb = false;
    this.lastDamageBlockedByShield = false;
    if (this.invulnTimer > 0 || this.dashTimer > 0) return 0;

    if (this.labShieldLayers > 0) {
      this.labShieldLayers--;
      if (this.labShieldTimer <= 0) {
        this.labShieldTimer = this.labShieldMaxCd || 720;
      }
      this.orbShieldReady = this.labShieldLayers > 0;
      this.orbShieldTimer = this.labShieldTimer;
      this.invulnTimer = 46;
      this.lastDamageBlockedByOrb = true;
      this.lastDamageBlockedByShield = true;
      return 0;
    }

    const mitigated = Math.max(1, Math.round(rawAmount - this.defense * 0.65));
    this.hp = Math.max(0, this.hp - mitigated);
    this.invulnTimer = 60;
    this.hitFlashTimer = 10;
    this.vy = -4.2;

    if (source && typeof source.x === "number") {
      const pushDir = this.centerX < source.x ? -1 : 1;
      this.vx = pushDir * 3.6;
    } else {
      this.vx = -this.facing * 3.4;
    }

    return mitigated;
  }

  // ==================== APUNTADO LIBRE 360° Y ARTICULACIÓN DE TORSO ====================
  getEffectiveAimAngle() {
    if (this.dashTimer > 0) return -0.12;
    const minUp = -Math.PI * 0.5;
    const maxDown = this.onGround ? Math.PI * 0.32 : Math.PI * 0.5;
    return Math.max(minUp, Math.min(maxDown, this.smoothAimAngle));
  }

  getAimPoseKey() {
    const eff = this.getEffectiveAimAngle();
    if (eff <= -0.52) return "arriba";
    if (eff >= 0.32) return "abajo";
    return "frente";
  }

  getBodyLeanMetrics() {
    const bodyLean = this.torsoPitch * 0.52 + this.runLean * 0.58;
    const shearX = Math.max(-0.2, Math.min(0.2, -Math.sin(bodyLean) * 0.65));
    const microRot = Math.max(-0.09, Math.min(0.09, bodyLean * 0.24));
    return { bodyLean, shearX, microRot };
  }

  getDynamicWeaponAnchor(wpn, isRunning = false, forceShowcase = false) {
    if (!forceShowcase && this.isSkeletalRigReady()) {
      return window.PlayerRig.getWeaponMount(this, wpn);
    }

    const type = wpn ? wpn.type : "single";
    const lenBonus = type === "lightning" ? 5 : type === "shotgun" ? 4 : type === "bomb" ? 2 : 0;
    const angle = forceShowcase ? 0 : this.getEffectiveAimAngle();
    const pitch = forceShowcase ? 0 : this.torsoPitch;

    const waistX = isRunning ? 0.5 : 0;
    const waistY = -24;
    const shoulderRelX = 1.5;
    const shoulderRelY = -11;

    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);
    const shoulderX = waistX + (shoulderRelX * cosP - shoulderRelY * sinP);
    const shoulderY = waistY + (shoulderRelX * sinP + shoulderRelY * cosP);

    const upLift = Math.max(0, -Math.sin(angle));
    const downDrop = Math.max(0, Math.sin(angle));

    let gripX = shoulderX + 1.0 - upLift * 2.0 - downDrop * 1.2;
    let gripY = shoulderY + 3.0 - upLift * 4.5 + downDrop * 3.6;

    if (!forceShowcase && !SHARK_ASSET_CACHE.isModularRigReady()) {
      const { shearX } = this.getBodyLeanMetrics();
      gripX += shearX * gripY * 0.55;
    }

    return {
      x: gripX,
      y: gripY,
      angle,
      drawW: 40 + lenBonus,
      muzzleLocalX: 33 + lenBonus,
      muzzleLocalY: -1
    };
  }

  getCurrentSpriteData() {
    const poseKey = this.getAimPoseKey();
    const isMoving = this.onGround && Math.abs(this.vx) > 0.22;
    const frameFloat = ((this.runAnimTime % 8) + 8) % 8;
    const legFrame8 = Math.floor(frameFloat) % 8;
    const runStep = isMoving ? Math.floor(frameFloat * 0.5) % 4 : 0;

    let sprite = null;
    if (isMoving) {
      const pair = this.sprites.correr[poseKey] || this.sprites.correr.frente;
      if (runStep === 0 || runStep === 2) {
        sprite = pair[0] || this.sprites.parado[poseKey] || this.sprites.parado.frente;
      } else {
        sprite = pair[1] || pair[0] || this.sprites.parado[poseKey] || this.sprites.parado.frente;
      }
    } else {
      sprite = this.sprites.parado[poseKey] || this.sprites.parado.frente;
    }

    return { sprite, poseKey, isRunning: isMoving, runStep, legFrame8 };
  }

  // ==================== DISPARO 360° SINCRONIZADO CON RIG + SOBRECARGA ULTI ====================
  shoot(projectiles, panOffset = null, vfxManager = null) {
    const now = Date.now();
    if (now < this.nextShotAllowedAt) return false;

    const wpn = this.equippedWeapon;
    if (!wpn) return false;

    const ultCfg = (typeof GAME_DATA !== "undefined" && GAME_DATA.ULTIMATE_CONFIG) || {};
    const inUlt = this.ultActiveTimer > 0;
    const mpCost = this.getWeaponMpCost(wpn);
    const nextCounter = (wpn.shotCounter || 0) + 1;
    let isPowerShot = false;

    if (nextCounter >= 3) {
      if (inUlt || this.mp >= mpCost) {
        if (!inUlt) this.mp = Math.max(0, this.mp - mpCost);
        isPowerShot = true;
        wpn.shotCounter = 0;
      } else {
        wpn.shotCounter = 2;
        isPowerShot = false;
      }
    } else {
      wpn.shotCounter = nextCounter;
    }

    const effectiveRate = inUlt
      ? Math.max(58, Math.round(this.fireRate * (ultCfg.overdriveFireRateMult || 0.62)))
      : this.fireRate;
    const windupDelay =
      !inUlt && wpn.shotCounter === 2 && this.mp >= mpCost ? Math.round(effectiveRate * 0.34) : 0;
    this.nextShotAllowedAt = now + effectiveRate + windupDelay;

    const ultDmgMult = inUlt ? ultCfg.overdriveDamageMult || 1.25 : 1.0;
    const effectiveBaseDmg = Math.round(this.totalDamage * ultDmgMult);

    const type = wpn.type || "single";
    const wpnLvl = Math.max(1, wpn.level || 1);
    const perks =
      typeof GAME_DATA !== "undefined" && typeof GAME_DATA.getWeaponPerks === "function"
        ? GAME_DATA.getWeaponPerks(wpn)
        : {};
    const projSpeed =
      typeof GAME_DATA !== "undefined" && typeof GAME_DATA.getWeaponProjectileSpeed === "function"
        ? GAME_DATA.getWeaponProjectileSpeed(wpn)
        : wpn.speed || 10.5;

    this.muzzleFlashMax = isPowerShot ? 8 : 5;
    this.muzzleFlash = this.muzzleFlashMax;
    this.muzzlePowerFlash = isPowerShot || inUlt;
    this.weaponRecoil = isPowerShot ? 7.8 : type === "shotgun" || type === "bomb" ? 5.8 : 3.8;
    this.recoilAngle = isPowerShot ? 0.09 : 0.045;
    const pan = panOffset !== null ? panOffset : this.facing * 0.14;
    if (typeof SFX !== "undefined" && SFX.shoot) SFX.shoot(type, isPowerShot, pan, wpnLvl);

    const isRunning = this.onGround && Math.abs(this.vx) > 0.22;
    const anchor = this.getDynamicWeaponAnchor(wpn, isRunning, false);

    const shootLocalAngle = anchor.angle;
    const dirX = Math.cos(shootLocalAngle) * this.facing;
    const dirY = Math.sin(shootLocalAngle);
    const aimWorldAngle = Math.atan2(dirY, dirX);

    const crouchScaleY = this.isCrouching && !this.isSkeletalRigReady() ? 0.84 : 1;
    const cosA = Math.cos(shootLocalAngle);
    const sinA = Math.sin(shootLocalAngle);
    const tipLocalX = anchor.x + (anchor.muzzleLocalX * cosA - anchor.muzzleLocalY * sinA);
    const tipLocalY = (anchor.y + (anchor.muzzleLocalX * sinA + anchor.muzzleLocalY * cosA)) * crouchScaleY;

    const bodyOriginX = this.centerX - this.facing * 4;
    const bodyOriginY = this.y + this.height + anchor.y * crouchScaleY;
    const muzzleX = this.centerX + this.facing * tipLocalX;
    const muzzleY = this.y + this.height + tipLocalY;

    if (vfxManager && typeof vfxManager.spawnMuzzleBurst === "function") {
      vfxManager.spawnMuzzleBurst(
        muzzleX,
        muzzleY,
        aimWorldAngle,
        isPowerShot || inUlt ? "#fef08a" : wpn.color || "#22d3ee",
        type,
        isPowerShot || inUlt
      );
    }

    if (type !== "lightning") {
      const ejectX = this.centerX + this.facing * (anchor.x + 8);
      const ejectY = this.y + this.height + anchor.y * crouchScaleY;
      this.spawnShellCasing(ejectX, ejectY, type, inUlt ? "#facc15" : wpn.color);
    }

    if (type === "bomb") {
      const dmg = Math.round(effectiveBaseDmg * (isPowerShot ? 1.62 : 1));
      const baseBlast = (wpn.blastRadius + wpnLvl * 6) * (perks.blastRadiusMult || 1);
      const blast = baseBlast * (isPowerShot ? 1.42 : 1.12);
      const shieldBreak = isPowerShot ? perks.shieldBreakPower || 1 : perks.shieldBreakNormal || 1;
      const clusterCount = isPowerShot ? perks.clusterPower || 0 : perks.clusterNormal || 0;

      projectiles.push({
        kind: "bomb",
        weaponId: wpn.templateId,
        weaponLevel: wpnLvl,
        isPower: isPowerShot,
        isUltShot: inUlt,
        justSpawned: true,
        prevX: bodyOriginX,
        prevY: bodyOriginY,
        x: muzzleX,
        y: muzzleY,
        vx: dirX * projSpeed * (isPowerShot ? 1.08 : 1),
        vy: dirY * projSpeed - 2.7,
        gravity: 0.31,
        radius: isPowerShot ? 11.5 : 8.5,
        blastRadius: blast,
        damage: dmg,
        shieldBreak,
        clusterCount,
        fuse: 95,
        fromPlayer: true,
        color: isPowerShot || inUlt ? "#fef08a" : wpn.color
      });
    } else if (type === "lightning") {
      const boltCount = isPowerShot && perks.powerDoubleBolt ? 2 : 1;
      const dmg = Math.round(effectiveBaseDmg * (isPowerShot ? 1.48 : 1));
      const chainJumps = perks.chainEnabled
        ? isPowerShot
          ? perks.chainPower || 5
          : perks.chainNormal || 2
        : 0;
      const shieldBreak = isPowerShot ? perks.shieldBreakPower || 1 : perks.shieldBreakNormal || 1;
      const shieldDamageMult = perks.shieldDamageMult || 1;

      for (let b = 0; b < boltCount; b++) {
        const offsetPx = boltCount > 1 ? (b === 0 ? -6 : 6) : 0;
        const spreadOffset = boltCount > 1 ? (b === 0 ? -0.04 : 0.04) : 0;
        const randomAngle = aimWorldAngle + spreadOffset + (Math.random() - 0.5) * 0.08;
        projectiles.push({
          kind: "lightning",
          weaponId: wpn.templateId,
          weaponLevel: wpnLvl,
          isPower: isPowerShot,
          isUltShot: inUlt,
          justSpawned: true,
          prevX: bodyOriginX,
          prevY: bodyOriginY + offsetPx,
          thickness: isPowerShot || inUlt ? 6 : 4,
          x: muzzleX,
          y: muzzleY + offsetPx,
          vx: Math.cos(randomAngle) * projSpeed,
          vy: Math.sin(randomAngle) * projSpeed,
          radius: isPowerShot ? 8.5 : 6.2,
          damage: dmg,
          shieldBreak,
          shieldDamageMult,
          chainLeft: chainJumps,
          fromPlayer: true,
          color: inUlt ? "#fde047" : isPowerShot ? "#f0abfc" : wpn.color
        });
      }
    } else if (type === "shotgun") {
      const basePellets = (wpn.pellets || 4) + (perks.extraPellets || 0);
      const count = isPowerShot ? basePellets + 2 : basePellets;
      const dmg = Math.round(effectiveBaseDmg * (isPowerShot ? 1.4 : 1));
      const pelletR = isPowerShot ? 7.8 : 5.8;
      const lifeFrames = Math.round(38 * (perks.pelletRangeMult || 1));
      const spreadAngle =
        isPowerShot && wpnLvl >= 10 ? (wpn.spread || 0.34) * 0.78 : wpn.spread || 0.34;
      const shieldBreak = isPowerShot ? perks.shieldBreakPower || 1 : perks.shieldBreakNormal || 1;
      const pierceCount =
        (isPowerShot ? (perks.piercePower ? 1 : 0) : perks.pierceNormal ? 1 : 0) + (inUlt ? 1 : 0);

      for (let i = 0; i < count; i++) {
        const offset = i - (count - 1) / 2;
        const ang =
          aimWorldAngle +
          offset * (spreadAngle / Math.max(1, count - 1)) +
          (Math.random() - 0.5) * 0.04;
        const spd = projSpeed * (0.94 + Math.random() * 0.12);
        projectiles.push({
          kind: "pellet",
          weaponId: wpn.templateId,
          weaponLevel: wpnLvl,
          isPower: isPowerShot,
          isUltShot: inUlt,
          justSpawned: true,
          prevX: bodyOriginX,
          prevY: bodyOriginY,
          x: muzzleX,
          y: muzzleY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          radius: pelletR,
          damage: dmg,
          shieldBreak,
          pierceLeft: pierceCount,
          closeRangeBonus: perks.closeRangeBonus || 0,
          closeRangeDist: 165,
          life: lifeFrames,
          fromPlayer: true,
          color: inUlt ? "#fde047" : isPowerShot ? "#86efac" : wpn.color
        });
      }
      this.vx -= dirX * (isPowerShot ? 2.2 : 1.2);
    } else {
      const dmg = Math.round(effectiveBaseDmg * (isPowerShot ? 1.65 : 1));
      const shieldBreak = isPowerShot ? perks.shieldBreakPower || 1 : perks.shieldBreakNormal || 1;
      const pierceCount = (isPowerShot && perks.piercePower ? 1 : 0) + (inUlt ? 1 : 0);

      if (isPowerShot && perks.powerTrident) {
        [-0.16, 0, 0.16].forEach((angOff) => {
          const ang = aimWorldAngle + angOff;
          projectiles.push({
            kind: "single",
            weaponId: wpn.templateId,
            weaponLevel: wpnLvl,
            isPower: true,
            isUltShot: inUlt,
            justSpawned: true,
            prevX: bodyOriginX,
            prevY: bodyOriginY,
            x: muzzleX,
            y: muzzleY,
            vx: Math.cos(ang) * (projSpeed * 1.16),
            vy: Math.sin(ang) * (projSpeed * 1.16),
            radius: 9.5,
            damage: dmg,
            shieldBreak,
            pierceLeft: pierceCount,
            critChanceBonus: perks.critChanceBonus || 0,
            fromPlayer: true,
            color: inUlt ? "#fde047" : "#67e8f9"
          });
        });
      } else {
        projectiles.push({
          kind: "single",
          weaponId: wpn.templateId,
          weaponLevel: wpnLvl,
          isPower: isPowerShot,
          isUltShot: inUlt,
          justSpawned: true,
          prevX: bodyOriginX,
          prevY: bodyOriginY,
          x: muzzleX,
          y: muzzleY,
          vx: dirX * projSpeed * (isPowerShot ? 1.15 : 1),
          vy: dirY * projSpeed * (isPowerShot ? 1.15 : 1),
          radius: isPowerShot ? 9.5 : 5.8,
          damage: dmg,
          shieldBreak,
          pierceLeft: pierceCount,
          critChanceBonus: perks.critChanceBonus || 0,
          fromPlayer: true,
          color: inUlt ? "#fde047" : isPowerShot ? "#67e8f9" : wpn.color
        });

        const triggerDouble =
          perks.alwaysDouble || (perks.doubleShotChance > 0 && Math.random() < perks.doubleShotChance);
        if (triggerDouble) {
          const twinMult = perks.alwaysDouble ? 0.72 : 0.55;
          projectiles.push({
            kind: "single",
            weaponId: wpn.templateId,
            weaponLevel: wpnLvl,
            isPower: isPowerShot,
            isUltShot: inUlt,
            justSpawned: true,
            prevX: bodyOriginX,
            prevY: bodyOriginY - 6,
            x: muzzleX - dirX * 10,
            y: muzzleY - 8,
            vx: dirX * projSpeed * (isPowerShot ? 1.15 : 1),
            vy: dirY * projSpeed * (isPowerShot ? 1.15 : 1),
            radius: isPowerShot ? 7.5 : 4.8,
            damage: Math.max(4, Math.round(dmg * twinMult)),
            shieldBreak: 1,
            pierceLeft: inUlt ? 1 : 0,
            critChanceBonus: perks.critChanceBonus || 0,
            fromPlayer: true,
            color: inUlt ? "#fef08a" : "#a5f3fc"
          });
        }
      }
    }
    return true;
  }

  // ==================== RENDER DE EQUIPAMIENTO DEL LABORATORIO (ESCUDO MULTICAPA + DRON HD) ====================
  drawLabShieldVisual(ctx, cx, cy, radiusX, radiusY, t) {
    if (this.labShieldMaxLayers <= 0) return;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    if (this.labShieldLayers > 0) {
      const pulse = 0.62 + Math.sin(t * 2.4) * 0.16;
      const dome = ctx.createRadialGradient(cx, cy, radiusX * 0.2, cx, cy, radiusX * 1.08);
      dome.addColorStop(0, "rgba(56, 189, 248, 0)");
      dome.addColorStop(0.76, "rgba(56, 189, 248, 0.10)");
      dome.addColorStop(1, "rgba(96, 165, 250, 0.36)");
      ctx.fillStyle = dome;
      ctx.beginPath();
      ctx.ellipse(cx, cy, radiusX, radiusY, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#60a5fa";
      ctx.globalAlpha = pulse;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(cx, cy, radiusX, radiusY, 0, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 3; i++) {
        const ang = t * 1.45 + (i * Math.PI * 2) / 3;
        const nx = cx + Math.cos(ang) * radiusX;
        const ny = cy + Math.sin(ang) * radiusY;
        ctx.fillStyle = "#e0f2fe";
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.arc(nx, ny, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      if (this.labShieldLayers >= 2) {
        ctx.strokeStyle = "#67e8f9";
        ctx.globalAlpha = pulse * 0.88;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.ellipse(cx, cy, radiusX + 5, radiusY + 5, 0, t * 0.8, t * 0.8 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    } else {
      const prog = this.getLabShieldProgress();
      if (prog > 0.04) {
        ctx.strokeStyle = "rgba(96, 165, 250, 0.55)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(cx, cy, radiusX * 0.92, -Math.PI * 0.5, -Math.PI * 0.5 + prog * Math.PI * 2);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  drawLabDroneVisual(ctx, dx, dy, aimAngle, muzzleFlash, droneLevel, t) {
    if (droneLevel <= 0) return;
    const isHigh = droneLevel >= 5;
    const isElite = droneLevel >= 8;
    const accent = isElite ? "#facc15" : isHigh ? "#38bdf8" : "#22d3ee";

    ctx.save();
    ctx.translate(dx, dy);

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const glow = ctx.createRadialGradient(0, 8, 1, 0, 8, 14);
    glow.addColorStop(0, "#ffffff");
    glow.addColorStop(0.4, accent);
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.globalAlpha = 0.6 + Math.sin(t * 9) * 0.2;
    ctx.beginPath();
    ctx.arc(0, 8, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.3;
    const wingSpan = isHigh ? 14 : 10;
    ctx.beginPath();
    ctx.moveTo(-wingSpan, 1);
    ctx.lineTo(-6, -4);
    ctx.lineTo(6, -4);
    ctx.lineTo(wingSpan, 1);
    ctx.lineTo(8, 5);
    ctx.lineTo(-8, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const bodyGrad = ctx.createLinearGradient(0, -8, 0, 7);
    bodyGrad.addColorStop(0, "#64748b");
    bodyGrad.addColorStop(0.45, "#1e293b");
    bodyGrad.addColorStop(1, "#0f172a");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9.5, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(Math.cos(aimAngle) * 3, Math.sin(aimAngle) * 2, 3.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(Math.cos(aimAngle) * 3.5, Math.sin(aimAngle) * 2, 1.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.rotate(aimAngle);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(5, -2.2, 9, 4.4);
    ctx.fillStyle = accent;
    ctx.fillRect(11, -1.3, 4, 2.6);
    if (muzzleFlash > 0) {
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(16, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.restore();
  }

  // ==================== VITRINA HD EN EL LABORATORIO (ARMA CALZADA EN AMBAS MANOS) ====================
  drawHubShowcase(ctx, centerX, floorY, viewH, vfxManager = null) {
    const t = this.idleAnimTime;
    const estViewH = viewH || floorY + 64;
    const pedestalY = Math.round(estViewH * 0.825);
    const drawH = Math.max(122, Math.min(206, Math.round(estViewH * 0.47)));
    const breath = Math.sin(t * 0.95) * 0.015;
    const wpn = this.equippedWeapon;
    const wpnColor = (wpn && wpn.color) || "#22d3ee";
    const useHubHero = SHARK_ASSET_CACHE.isValidDrawable(this.sprites.hubHero);
    const hasHardcorePrestige = Boolean(this.world1Cleared || this.world2Cleared);
    const lab = this.getLabEffects();

    ctx.save();

    if (typeof AURA_SYSTEM !== "undefined" && AURA_SYSTEM.drawBack) {
      AURA_SYSTEM.drawBack(ctx, centerX, pedestalY, drawH, this.level, t, {
        isShowcase: true,
        isCharging: false
      });
    }

    if (hasHardcorePrestige) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = this.world2Cleared ? "#e879f9" : "#facc15";
      ctx.globalAlpha = 0.28 + Math.sin(t * 1.4) * 0.1;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(centerX, pedestalY - 2, drawH * 0.45, drawH * 0.09, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "#ffffff";
      ctx.globalAlpha = 0.16 + Math.cos(t * 1.8) * 0.08;
      ctx.lineWidth = 1.0;
      ctx.setLineDash([10, 10]);
      ctx.beginPath();
      ctx.ellipse(centerX, pedestalY - 2, drawH * 0.51, drawH * 0.105, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = "rgba(2, 8, 22, 0.64)";
    ctx.beginPath();
    ctx.ellipse(centerX, pedestalY + 1, drawH * 0.32, Math.max(6, drawH * 0.055), 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(centerX, pedestalY);
    ctx.scale(1 - breath * 0.45, 1 + breath);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    if (useHubHero) {
      const heroImg = this.sprites.hubHero;
      const aspect =
        (heroImg.naturalWidth || heroImg.width) /
        Math.max(1, heroImg.naturalHeight || heroImg.height);
      const drawW = drawH * aspect;

      ctx.drawImage(heroImg, -drawW * 0.47, -drawH, drawW, drawH);

      if (wpn) {
        const wpnDrawable = SHARK_ASSET_CACHE.ensureWeaponLoaded(wpn);
        const type = wpn.type || "single";
        // Calibración exacta sobre el puño derecho (empuñadura) y la palma izquierda (cañón) de hub_streex
        const hubCalib =
          type === "shotgun"
            ? { size: 0.53, x: 0.025, y: -0.43, tilt: 0.04, pivotX: 0.28, pivotY: 0.48 }
            : type === "bomb"
            ? { size: 0.5, x: 0.02, y: -0.435, tilt: 0.03, pivotX: 0.28, pivotY: 0.5 }
            : type === "lightning"
            ? { size: 0.54, x: 0.025, y: -0.43, tilt: 0.035, pivotX: 0.27, pivotY: 0.48 }
            : { size: 0.47, x: 0.015, y: -0.432, tilt: 0.045, pivotX: 0.3, pivotY: 0.46 };

        const wpnW = drawH * hubCalib.size;
        const wNat = (wpnDrawable && (wpnDrawable.naturalWidth || wpnDrawable.width)) || 48;
        const hNat = (wpnDrawable && (wpnDrawable.naturalHeight || wpnDrawable.height)) || 20;
        const wpnH = Math.max(18, wpnW * (hNat / Math.max(1, wNat)));

        const handX = drawW * hubCalib.x;
        const handY = drawH * hubCalib.y + Math.sin(t * 0.95) * 0.9;
        const aimTilt = hubCalib.tilt + Math.sin(t * 0.85) * 0.012;

        ctx.save();
        ctx.translate(handX, handY);
        ctx.rotate(aimTilt);

        // Brillo energético suave detrás del cañón
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const wGlow = ctx.createRadialGradient(wpnW * 0.18, 0, 3, wpnW * 0.18, 0, wpnW * 0.36);
        wGlow.addColorStop(0, wpnColor);
        wGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.globalAlpha = 0.18;
        ctx.fillStyle = wGlow;
        ctx.beginPath();
        ctx.arc(wpnW * 0.18, 0, wpnW * 0.36, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Sombra de contacto para asentar el arma sobre las manos y el pecho de STREEX
        if (SHARK_ASSET_CACHE.isValidDrawable(wpnDrawable)) {
          ctx.save();
          ctx.shadowColor = "rgba(2, 8, 22, 0.58)";
          ctx.shadowBlur = 7;
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = 3;
          ctx.drawImage(
            wpnDrawable,
            -wpnW * hubCalib.pivotX,
            -wpnH * hubCalib.pivotY,
            wpnW,
            wpnH
          );
          ctx.restore();
        }

        const wpnLvl = wpn.level || 1;
        if (wpnLvl > 1) {
          const glintCount = Math.min(4, wpnLvl - 1);
          const glintColor = wpnLvl >= 5 ? "#fef08a" : wpnColor;
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          for (let g = 0; g < glintCount; g++) {
            const ph = (t * 1.1 + g * 1.55) % (Math.PI * 2);
            const gx = -wpnW * 0.14 + ((g + 0.5) / glintCount) * (wpnW * 0.72);
            const gy = Math.sin(ph + g) * (wpnH * 0.22);
            ctx.globalAlpha = Math.max(0.12, 0.35 + Math.cos(ph * 2) * 0.35);
            ctx.fillStyle = g % 2 === 0 ? glintColor : "#ffffff";
            ctx.fillRect(gx - 2.6, gy - 0.6, 5.2, 1.2);
            ctx.fillRect(gx - 0.6, gy - 2.6, 1.2, 5.2);
          }
          ctx.restore();
        }

        ctx.restore();
      }
    } else {
      const fallbackScale = drawH / 66;
      ctx.scale(fallbackScale, fallbackScale);
      const activeSprite =
        this.sprites.parado.frente || this.sprites.parado.arriba || this.sprites.parado.abajo;
      if (SHARK_ASSET_CACHE.isValidDrawable(activeSprite)) {
        const aspect =
          (activeSprite.naturalWidth || activeSprite.width) /
          Math.max(1, activeSprite.naturalHeight || activeSprite.height);
        const w = 66 * aspect;
        ctx.drawImage(activeSprite, -w * 0.48, -66, w, 66);
      } else {
        this.drawFallbackStreex(ctx);
      }
      if (wpn) {
        this.drawSynchronizedWeapon(ctx, wpn, false, 0, true);
      }
    }

    ctx.restore();

    if (typeof AURA_SYSTEM !== "undefined" && AURA_SYSTEM.drawFront) {
      AURA_SYSTEM.drawFront(ctx, centerX, pedestalY, drawH, this.level, t, {
        isShowcase: true,
        isCharging: false
      });
    }

    if (this.labShieldMaxLayers > 0) {
      this.drawLabShieldVisual(ctx, centerX, pedestalY - drawH * 0.5, drawH * 0.44, drawH * 0.54, t);
    }
    if (lab.droneEnabled) {
      const droneX = centerX - drawH * 0.38;
      const droneY = pedestalY - drawH * 0.92 + Math.sin(t * 2.2) * 5;
      this.drawLabDroneVisual(ctx, droneX, droneY, -0.08, 0, lab.droneLevel, t);
    }

    if (this.potionFlashTimer > 0) {
      const p = 1 - this.potionFlashTimer / 24;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = this.potionFlashColor || "#4ade80";
      ctx.globalAlpha = (1 - p) * 0.9;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(centerX, pedestalY - drawH * 0.35, 34 + p * 46, 14 + p * 22, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  // ==================== RENDER PRINCIPAL EN COMBATE 2.5D (RIG 2D + ULTI + LAB SHIELD/DRON) ====================
  draw(ctx, floorY = null, vfxManager = null, isOverAbyss = false) {
    const cxWorld = this.x + this.width * 0.5;
    const cyWorld = this.y + this.height * 0.5;
    const footY = this.y + this.height;
    const wpnColor = (this.equippedWeapon && this.equippedWeapon.color) || "#22d3ee";
    const energyCol = this.getEnergyAccentColor();
    const charge = this.getChargeProgress();
    const isCharging =
      charge.ready || this.dashTimer > 0 || this.upgradeBurstTimer > 0 || this.ultActiveTimer > 0;
    const surfaceY =
      typeof this.standingSurfaceY === "number" ? this.standingSurfaceY : isOverAbyss ? null : floorY;
    const useSkeletalRig = this.isSkeletalRigReady();
    const lab = this.getLabEffects();

    if (this.motionPuffs.length) {
      ctx.save();
      for (const p of this.motionPuffs) {
        const t = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = t * 0.52;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (this.jumpPushRings.length) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const r of this.jumpPushRings) {
        const prog = 1 - r.life / r.maxLife;
        const rad = r.r + (r.maxR - r.r) * prog;
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = (1 - prog) * 0.8;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, rad, Math.max(4, rad * 0.28), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (this.shellCasings.length) {
      ctx.save();
      for (const s of this.shellCasings) {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.globalAlpha = Math.min(1, s.life / 12);
        ctx.fillStyle = s.color;
        ctx.fillRect(-s.w * 0.5, -s.h * 0.5, s.w, s.h);
        ctx.fillStyle = s.tipColor;
        ctx.fillRect(s.w * 0.15, -s.h * 0.5, s.w * 0.35, s.h);
        ctx.restore();
      }
      ctx.restore();
    }

    if (surfaceY !== null && !isOverAbyss) {
      const airDist = Math.max(0, surfaceY - footY);
      const shadowScale = Math.max(0.32, 1 - airDist / 240);
      ctx.save();
      ctx.fillStyle = `rgba(2, 8, 22, ${0.58 * shadowScale})`;
      ctx.beginPath();
      ctx.ellipse(cxWorld, surfaceY + 1, 21 * shadowScale, 5.2 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (this.afterimages.length) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const imgSnap of this.afterimages) {
        const alpha = (imgSnap.life / imgSnap.maxLife) * 0.44;
        ctx.save();
        ctx.translate(imgSnap.x, imgSnap.y);
        ctx.scale(imgSnap.facing, 1);
        if (useSkeletalRig && typeof window.PlayerRig.drawDashGhost === "function") {
          window.PlayerRig.drawDashGhost(ctx, imgSnap.color, alpha);
        } else if (SHARK_ASSET_CACHE.isValidDrawable(imgSnap.sprite)) {
          ctx.globalAlpha = alpha;
          const drawH = 66;
          const aspect =
            (imgSnap.sprite.naturalWidth || imgSnap.sprite.width) /
            Math.max(1, imgSnap.sprite.naturalHeight || imgSnap.sprite.height);
          const drawW = drawH * aspect;
          ctx.drawImage(imgSnap.sprite, -drawW * 0.48, -drawH, drawW, drawH);
        }
        ctx.restore();
      }
      ctx.restore();
    }

    if (typeof AURA_SYSTEM !== "undefined" && AURA_SYSTEM.drawBack) {
      AURA_SYSTEM.drawBack(ctx, cxWorld, footY, 66, this.level, this.idleAnimTime, {
        isShowcase: false,
        isCharging
      });
    }

    if (this.ultActiveTimer > 0) {
      const t = this.idleAnimTime;
      const ultFade = Math.min(1, this.ultActiveTimer / 35);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const auraGrad = ctx.createRadialGradient(cxWorld, cyWorld, 6, cxWorld, cyWorld, 48);
      auraGrad.addColorStop(0, `rgba(254, 240, 138, ${0.42 * ultFade})`);
      auraGrad.addColorStop(0.55, `rgba(250, 204, 21, ${0.24 * ultFade})`);
      auraGrad.addColorStop(1, "rgba(34, 211, 238, 0)");
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(cxWorld, cyWorld, 48 + Math.sin(t * 8) * 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#fde047";
      ctx.globalAlpha = 0.72 * ultFade;
      ctx.lineWidth = 2.0;
      for (let r = 0; r < 2; r++) {
        const cyc = (t * 1.2 + r * 0.5) % 1;
        ctx.beginPath();
        ctx.ellipse(cxWorld, footY - cyc * 58, 22 + Math.sin(cyc * Math.PI) * 10, 6, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    const invulnBlink = this.invulnTimer > 0 && Math.floor(this.invulnTimer / 3) % 2 === 0;
    const { sprite, isRunning, runStep } = this.getCurrentSpriteData();

    ctx.save();
    ctx.translate(cxWorld, footY);

    if (this.dashTimer > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.scale(this.facing, 1);
      const dashGrad = ctx.createLinearGradient(28, -32, -24, -32);
      dashGrad.addColorStop(0, "rgba(255, 255, 255, 0.85)");
      dashGrad.addColorStop(0.45, energyCol);
      dashGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.strokeStyle = dashGrad;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-18, -56);
      ctx.quadraticCurveTo(22, -44, 30, -32);
      ctx.quadraticCurveTo(22, -20, -18, -8);
      ctx.stroke();
      ctx.restore();
    }

    const stepBob = isRunning
      ? Math.abs(Math.sin(this.runAnimTime * (Math.PI * 0.5))) * (1.2 + this.moveSpeedRatio * 2.2)
      : Math.sin(this.idleAnimTime * 1.4) * 0.85;
    const crouchScaleY = this.isCrouching && !useSkeletalRig ? 0.84 : 1;

    ctx.scale(this.facing * this.squashX, this.squashY * crouchScaleY);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    if (invulnBlink) {
      ctx.globalAlpha = 0.45;
    }

    if (useSkeletalRig) {
      window.PlayerRig.draw(ctx, this, (rigMount) => {
        if (this.equippedWeapon) {
          this.drawSynchronizedWeapon(ctx, this.equippedWeapon, isRunning, runStep, false, 0, rigMount);
        }
      });
    } else {
      ctx.save();
      const { shearX, microRot } = this.getBodyLeanMetrics();
      ctx.transform(1, 0, shearX, 1, 0, -stepBob);
      ctx.rotate(microRot);

      if (SHARK_ASSET_CACHE.isValidDrawable(sprite)) {
        const drawH = 66;
        const aspect =
          (sprite.naturalWidth || sprite.width) /
          Math.max(1, sprite.naturalHeight || sprite.height);
        const drawW = drawH * aspect;
        ctx.drawImage(sprite, -drawW * 0.48, -drawH, drawW, drawH);

        if (this.hitFlashTimer > 0) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = (this.hitFlashTimer / 10) * 0.65;
          ctx.drawImage(sprite, -drawW * 0.48, -drawH, drawW, drawH);
          ctx.restore();
        }
      } else {
        this.drawFallbackStreex(ctx);
      }
      ctx.restore();

      if (this.equippedWeapon) {
        this.drawSynchronizedWeapon(ctx, this.equippedWeapon, isRunning, runStep, false, stepBob, null);
      }
    }

    ctx.restore();

    if (typeof AURA_SYSTEM !== "undefined" && AURA_SYSTEM.drawFront) {
      AURA_SYSTEM.drawFront(ctx, cxWorld, footY, 66, this.level, this.idleAnimTime, {
        isShowcase: false,
        isCharging
      });
    }

    if (this.labShieldMaxLayers > 0) {
      this.drawLabShieldVisual(ctx, cxWorld, cyWorld - 2, 30, 35, this.idleAnimTime);
    }
    if (lab.droneEnabled) {
      this.drawLabDroneVisual(
        ctx,
        this.drone.x,
        this.drone.y,
        this.drone.aimAngle,
        this.drone.muzzleFlash,
        lab.droneLevel,
        this.idleAnimTime
      );
    }

    if (this.ultReadyFlashTimer > 0) {
      const p = 1 - this.ultReadyFlashTimer / 30;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = "#facc15";
      ctx.globalAlpha = (1 - p) * 0.92;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(cxWorld, cyWorld, 20 + p * 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (this.dashReadyFlashTimer > 0) {
      const p = 1 - this.dashReadyFlashTimer / 18;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = energyCol;
      ctx.globalAlpha = (1 - p) * 0.72;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cxWorld, cyWorld, 24 + p * 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (this.potionFlashTimer > 0) {
      const p = 1 - this.potionFlashTimer / 24;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = this.potionFlashColor || "#4ade80";
      ctx.globalAlpha = Math.max(0, (1 - p) * 0.75);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(cxWorld, footY - 24, 20 + p * 26, 8 + p * 12, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (this.upgradeBurstTimer > 0) {
      const p = 1 - this.upgradeBurstTimer / 28;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = this.ultActiveTimer > 0 ? "#facc15" : wpnColor;
      ctx.globalAlpha = (1 - p) * 0.85;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(cxWorld, cyWorld, 18 + p * 36, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // ==================== ARMA SINCRONIZADA 360° LIBRE + MIRA TÁCTICA DIRECCIONAL ====================
  drawSynchronizedWeapon(ctx, wpn, isRunning, runStep, isShowcase = false, stepBob = 0, rigMount = null) {
    ctx.save();

    let swapScale = 1;
    let swapAngle = 0;
    let swapOffsetX = 0;
    let swapOffsetY = 0;

    if (!isShowcase && this.swapTimer > 0) {
      const progress = 1 - this.swapTimer / this.swapDuration;
      if (progress < 0.35) {
        const t = progress / 0.35;
        swapScale = 1 - t * 0.85;
        swapAngle = t * 0.75;
        swapOffsetX = -t * 10;
        swapOffsetY = t * 6;
      } else {
        const t = (progress - 0.35) / 0.65;
        const overshoot = Math.sin(t * Math.PI) * 0.28;
        swapScale = 0.15 + t * 0.85 + overshoot;
        swapAngle = (1 - t) * -0.55;
        swapOffsetX = (1 - t) * -8;
      }
    }

    const type = (wpn && wpn.type) || "single";
    const lenBonus = type === "lightning" ? 5 : type === "shotgun" ? 4 : type === "bomb" ? 2 : 0;
    const anchor = rigMount
      ? {
          x: rigMount.x,
          y: rigMount.y,
          angle: rigMount.angle,
          drawW: 40 + lenBonus,
          muzzleLocalX: 33 + lenBonus,
          muzzleLocalY: -1
        }
      : this.getDynamicWeaponAnchor(wpn, isRunning, isShowcase);

    const recoil = isShowcase || (rigMount && rigMount.recoilAlreadyApplied) ? 0 : this.weaponRecoil;
    const bobOff = rigMount ? 0 : stepBob * 0.85;
    const posX = anchor.x + swapOffsetX - recoil * Math.cos(anchor.angle);
    const posY = anchor.y - bobOff + swapOffsetY - recoil * Math.sin(anchor.angle);

    ctx.translate(posX, posY);
    ctx.rotate(anchor.angle - (isShowcase ? 0 : this.recoilAngle) + swapAngle);
    ctx.scale(swapScale, swapScale);

    if (!isShowcase && this.swapTimer > 0) {
      const ringAlpha = this.swapTimer / this.swapDuration;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = this.swapRingColor;
      ctx.globalAlpha = ringAlpha * 0.9;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(16, 0, (1 - ringAlpha) * 28 + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const weaponDrawable = SHARK_ASSET_CACHE.ensureWeaponLoaded(wpn);
    const wpnCol = this.ultActiveTimer > 0 ? "#facc15" : wpn.color || "#22d3ee";

    if (SHARK_ASSET_CACHE.isValidDrawable(weaponDrawable)) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      const drawW = anchor.drawW;
      const wNat = weaponDrawable.naturalWidth || weaponDrawable.width;
      const hNat = weaponDrawable.naturalHeight || weaponDrawable.height;
      const aspect = hNat / Math.max(1, wNat);
      const drawH = Math.max(15, Math.round(drawW * aspect));
      ctx.drawImage(weaponDrawable, -8, -drawH * 0.5, drawW, drawH);
    } else {
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      drawSafeRoundRect(ctx, -4, 1, 6, 8, 2);
      ctx.fill();

      ctx.fillStyle = wpn.bodyColor || "#334155";
      ctx.beginPath();
      drawSafeRoundRect(ctx, -7, -5, anchor.muzzleLocalX + 4, 9, 2.5);
      ctx.fill();

      ctx.fillStyle = wpnCol;
      ctx.fillRect(0, -2, anchor.muzzleLocalX - 8, 3.5);
    }

    const wpnLvl = wpn.level || 1;
    if (wpnLvl > 1 || this.ultActiveTimer > 0) {
      const glintCount = this.ultActiveTimer > 0 ? 4 : Math.min(4, wpnLvl - 1);
      const glintColor = this.ultActiveTimer > 0 || wpnLvl >= 10 ? "#fef08a" : wpnCol;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let g = 0; g < glintCount; g++) {
        const t = (this.idleAnimTime * 1.4 + g * 1.6) % (Math.PI * 2);
        const gx = 2 + ((g + 0.5) / glintCount) * (anchor.muzzleLocalX - 8);
        const gy = Math.sin(t + g) * 5.5;
        const alpha = 0.36 + Math.cos(t * 2) * 0.36;
        ctx.globalAlpha = Math.max(0.14, alpha);
        ctx.fillStyle = g % 2 === 0 ? glintColor : "#ffffff";
        ctx.fillRect(Math.round(gx) - 1.5, Math.round(gy), 3.5, 1.2);
        ctx.fillRect(Math.round(gx), Math.round(gy) - 1.5, 1.2, 3.5);
      }
      ctx.restore();
    }

    if (!isShowcase) {
      const tipX = anchor.muzzleLocalX + 1;
      const tipY = anchor.muzzleLocalY;
      const mpCost = this.getWeaponMpCost(wpn);
      const powerReady = (wpn.shotCounter || 0) === 2 && (this.ultActiveTimer > 0 || this.mp >= mpCost);

      if (powerReady) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const pulseR = 7 + Math.sin(this.idleAnimTime * 5.2) * 2.2;

        const cg = ctx.createRadialGradient(tipX, tipY, 1, tipX, tipY, pulseR * 2.1);
        cg.addColorStop(0, "#ffffff");
        cg.addColorStop(0.45, wpnCol);
        cg.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = cg;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.arc(tipX, tipY, pulseR * 2.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#fef08a";
        ctx.globalAlpha = 0.88;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(tipX, tipY, pulseR + 3, this.idleAnimTime * 4.5, this.idleAnimTime * 4.5 + Math.PI * 1.35);
        ctx.stroke();

        if (type === "lightning") {
          ctx.strokeStyle = "#e0f2fe";
          ctx.lineWidth = 1.2;
          for (let a = 0; a < 2; a++) {
            const ang = this.idleAnimTime * 11 + a * 3.1;
            ctx.beginPath();
            ctx.moveTo(tipX, tipY);
            ctx.lineTo(tipX + Math.cos(ang) * 7, tipY + Math.sin(ang) * 7);
            ctx.lineTo(tipX + Math.cos(ang + 0.6) * 12, tipY + Math.sin(ang + 0.6) * 12);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const activeAim = this.isAimingManual && this.aimStrength > 0.05;
      const sightLen = activeAim ? 78 + this.aimStrength * 52 : powerReady ? 46 : 30;
      const sightCol = powerReady || this.ultActiveTimer > 0 ? "#fef08a" : wpnCol;
      const sightGrad = ctx.createLinearGradient(tipX, tipY, tipX + sightLen, tipY);
      sightGrad.addColorStop(0, sightCol);
      sightGrad.addColorStop(0.7, sightCol);
      sightGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.strokeStyle = sightGrad;
      ctx.globalAlpha = activeAim ? 0.72 : powerReady ? 0.68 : 0.42;
      ctx.lineWidth = activeAim || powerReady ? 1.8 : 1.2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(tipX + sightLen, tipY);
      ctx.stroke();
      ctx.setLineDash([]);

      if (activeAim) {
        const retX = tipX + sightLen * 0.82;
        ctx.strokeStyle = sightCol;
        ctx.globalAlpha = 0.85;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(retX, tipY, 5.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(retX, tipY, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (this.muzzleFlash > 0) {
        const mfRatio = this.muzzleFlash / Math.max(1, this.muzzleFlashMax || 6);
        const big = this.muzzlePowerFlash;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.translate(tipX, tipY);

        const fg = ctx.createRadialGradient(0, 0, 1, 0, 0, (big ? 22 : 14) * mfRatio);
        fg.addColorStop(0, "#ffffff");
        fg.addColorStop(0.45, big ? "#fef08a" : wpnCol);
        fg.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(0, 0, (big ? 22 : 14) * mfRatio, 0, Math.PI * 2);
        ctx.fill();

        const coneLen =
          (type === "shotgun" ? 26 : type === "lightning" ? 30 : 20) * (big ? 1.35 : 1) * mfRatio;
        const coneHalf = (type === "shotgun" ? 11 : 6.5) * (big ? 1.3 : 1) * mfRatio;

        ctx.fillStyle = big ? "#fef08a" : wpnCol;
        ctx.globalAlpha = mfRatio * 0.9;
        ctx.beginPath();
        ctx.moveTo(0, -coneHalf * 0.35);
        ctx.lineTo(coneLen, 0);
        ctx.lineTo(0, coneHalf * 0.35);
        ctx.closePath();
        ctx.fill();

        if (type === "shotgun") {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(coneLen * 0.85, -coneHalf);
          ctx.lineTo(coneLen * 0.65, 0);
          ctx.lineTo(coneLen * 0.85, coneHalf);
          ctx.closePath();
          ctx.fill();
        } else if (type === "lightning") {
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(coneLen * 0.45, -5);
          ctx.lineTo(coneLen * 0.78, 4);
          ctx.lineTo(coneLen * 1.1, 0);
          ctx.stroke();
        }

        ctx.fillStyle = "#ffffff";
        ctx.globalAlpha = mfRatio;
        ctx.beginPath();
        ctx.arc(2, 0, (big ? 5.5 : 3.8) * mfRatio, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }

    ctx.restore();
  }

  drawFallbackStreex(ctx) {
    const w = this.width;
    const h = this.height;
    ctx.fillStyle = "#0284c7";
    ctx.beginPath();
    ctx.moveTo(-4, -h + 10);
    ctx.lineTo(-12, -h - 4);
    ctx.lineTo(4, -h + 10);
    ctx.fill();

    ctx.fillStyle = "#2563eb";
    ctx.fillRect(-w / 2 + 4, -h + 8, w - 8, h - 18);

    ctx.fillStyle = "#facc15";
    ctx.fillRect(-w / 2 + 6, -22, w - 12, 11);

    ctx.fillStyle = "#2563eb";
    ctx.fillRect(-13, -11, 9, 11);
    ctx.fillRect(4, -11, 9, 11);

    ctx.fillStyle = "#fff";
    ctx.fillRect(6, -h + 15, 7, 5);
    ctx.fillStyle = "#000";
    ctx.fillRect(10, -h + 16, 3, 3);
  }
}

if (typeof window !== "undefined") {
  window.SHARK_ASSET_CACHE = SHARK_ASSET_CACHE;
  window.Player = Player;
}
