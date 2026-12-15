// js/vfx.js — Motor VFX Mobile AAA 2.5D de STREEX v3.6 PRO
// Estándares Modernos Mobile Action-2D:
// - Trauma² Camera Shake + Retroceso Direccional (triggerDirectionalKick / getShakeOffset)
// - Números de Daño Anti-Solapamiento con Curva Elástica Pop-In y Tipografía Táctica (0 emojis)
// - Destellos de Corte Cinético (Hit-Slices) en Críticos, Escudos Rotos y Bajas Élite
// - Escalado Dinámico de Presupuesto de Partículas (setQualityTier 0..2) para 60 FPS firmes (0 shadowBlur)
// - Mega Rayo Abisal ULTI en 6 Capas, Aura Bio-Eléctrica Sutil (5 Tiers) y Atlas 3x2 de Poderes Enemigos

const ENEMY_VFX_ATLAS = (() => {
  "use strict";

  const CELL_SPECS = [
    { key: "blue_fire", col: 0, row: 0, nativeAngle: 2.62, drawSize: 54, glow: "#38bdf8", core: "#e0f2fe" },
    { key: "missile", col: 1, row: 0, nativeAngle: 2.52, drawSize: 48, glow: "#fb923c", core: "#fef08a" },
    { key: "dark_orb", col: 2, row: 0, nativeAngle: 0, drawSize: 48, glow: "#a855f7", core: "#1e0536" },
    { key: "electric_orb", col: 0, row: 1, nativeAngle: 0, drawSize: 42, glow: "#22d3ee", core: "#ffffff" },
    { key: "crystal_wave", col: 1, row: 1, nativeAngle: Math.PI, drawSize: 58, glow: "#e879f9", core: "#f5d0fe" },
    { key: "bio_dart", col: 2, row: 1, nativeAngle: 2.48, drawSize: 34, glow: "#f472b6", core: "#fef08a" }
  ];

  const state = { started: false, loaded: false, sprites: {} };

  function isValidImg(img) {
    return Boolean(img && img.complete && (img.naturalWidth || img.width) > 0);
  }

  function cleanAndBakeCell(sourceImg, sx, sy, sw, sh, onDone) {
    const maxDim = 180;
    const scale = Math.max(sw, sh) > maxDim ? maxDim / Math.max(sw, sh) : 1;
    const w = Math.max(1, Math.round(sw * scale));
    const h = Math.max(1, Math.round(sh * scale));

    const temp = document.createElement("canvas");
    temp.width = w;
    temp.height = h;
    const tctx = temp.getContext("2d", { willReadFrequently: true });
    tctx.imageSmoothingEnabled = true;
    tctx.imageSmoothingQuality = "high";
    tctx.drawImage(sourceImg, sx, sy, sw, sh, 0, 0, w, h);

    let outCanvas = temp;
    let outW = w;
    let outH = h;

    try {
      const imgData = tctx.getImageData(0, 0, w, h);
      const data = imgData.data;
      const total = w * h;
      const corners = [0, w - 1, (h - 1) * w, (h - 1) * w + (w - 1)];

      let transparentCorners = 0;
      let whiteCorners = 0;
      let darkCorners = 0;
      for (const ci of corners) {
        const p = ci * 4;
        if (data[p + 3] < 24) transparentCorners++;
        else if (data[p] > 205 && data[p + 1] > 205 && data[p + 2] > 205) whiteCorners++;
        else if (data[p] < 28 && data[p + 1] < 28 && data[p + 2] < 36) darkCorners++;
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
          if (data[p + 3] < 24) return true;
          const r = data[p];
          const g = data[p + 1];
          const b = data[p + 2];
          if (isWhiteBg) {
            const sat = Math.max(r, g, b) - Math.min(r, g, b);
            return r > 196 && g > 196 && b > 196 && sat < 42;
          }
          return r < 26 && g < 26 && b < 34;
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
        tctx.putImageData(imgData, 0, 0);
      }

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
        outW = maxX - minX + 1;
        outH = maxY - minY + 1;
        const cropped = document.createElement("canvas");
        cropped.width = outW;
        cropped.height = outH;
        const cctx = cropped.getContext("2d");
        cctx.imageSmoothingEnabled = true;
        cctx.imageSmoothingQuality = "high";
        cctx.drawImage(temp, minX, minY, outW, outH, 0, 0, outW, outH);
        outCanvas = cropped;
      }

      const baked = new Image();
      baked.onload = () => onDone(baked, outW, outH);
      baked.onerror = () => onDone(null, 0, 0);
      baked.src = outCanvas.toDataURL("image/png");
    } catch (_) {
      onDone(null, 0, 0);
    }

    temp.width = 1;
    temp.height = 1;
    if (outCanvas !== temp) {
      outCanvas.width = 1;
      outCanvas.height = 1;
    }
  }

  function preload() {
    if (state.started) return;
    state.started = true;

    const urls = [
      "assets/img/enemy_vfx_sheet.png",
      "assets/img/enemy_vfx_sheet.jpg",
      "enemy_vfx_sheet.png",
      "enemy_vfx_sheet.jpg"
    ];
    let idx = 0;

    function tryNext() {
      if (idx >= urls.length) return;
      const img = new Image();
      img.onload = () => {
        const nw = img.naturalWidth || img.width;
        const nh = img.naturalHeight || img.height;
        if (nw >= 90 && nh >= 60) {
          state.loaded = true;
          const cellW = Math.floor(nw / 3);
          const cellH = Math.floor(nh / 2);
          CELL_SPECS.forEach((spec) => {
            cleanAndBakeCell(img, spec.col * cellW, spec.row * cellH, cellW, cellH, (bakedImg, bw, bh) => {
              if (bakedImg) {
                state.sprites[spec.key] = { img: bakedImg, w: bw, h: bh, spec };
              }
            });
          });
        } else {
          idx++;
          tryNext();
        }
      };
      img.onerror = () => {
        idx++;
        tryNext();
      };
      img.src = urls[idx];
    }

    tryNext();
  }

  preload();

  return {
    preload,
    get(key) {
      const entry = state.sprites[key];
      if (!entry || !isValidImg(entry.img)) return null;
      return entry;
    },
    getSpec(key) {
      return CELL_SPECS.find((s) => s.key === key) || null;
    }
  };
})();

// ==================== SISTEMA DE PRESENCIA BIO-ELÉCTRICA SUTIL (0 EMOJIS) ====================
const AURA_SYSTEM = (() => {
  "use strict";

  const TIERS = [
    {
      tier: 1,
      minLevel: 1,
      name: "DESTELLO ABISAL",
      badge: "I",
      primary: "#38bdf8",
      secondary: "#bae6fd",
      core: "#ffffff",
      floorRgba: "rgba(56, 189, 248,",
      arcSlots: 2,
      glintCount: 3,
      moteCount: 4,
      ringCount: 0
    },
    {
      tier: 2,
      minLevel: 7,
      name: "CORRIENTE VOLTAICA",
      badge: "II",
      primary: "#22d3ee",
      secondary: "#60a5fa",
      core: "#e0f2fe",
      floorRgba: "rgba(34, 211, 238,",
      arcSlots: 3,
      glintCount: 4,
      moteCount: 5,
      ringCount: 1
    },
    {
      tier: 3,
      minLevel: 15,
      name: "PULSO SOLAR",
      badge: "III",
      primary: "#f97316",
      secondary: "#fde047",
      core: "#fef9c3",
      floorRgba: "rgba(249, 115, 22,",
      arcSlots: 4,
      glintCount: 4,
      moteCount: 6,
      ringCount: 1
    },
    {
      tier: 4,
      minLevel: 25,
      name: "ASCENSIÓN ASTRAL",
      badge: "IV",
      primary: "#c084fc",
      secondary: "#67e8f9",
      core: "#f5d0fe",
      floorRgba: "rgba(192, 132, 252,",
      arcSlots: 4,
      glintCount: 5,
      moteCount: 7,
      ringCount: 1
    },
    {
      tier: 5,
      minLevel: 35,
      name: "SOBERANO SUPREMO",
      badge: "V",
      primary: "#facc15",
      secondary: "#e879f9",
      core: "#ffffff",
      floorRgba: "rgba(250, 204, 21,",
      arcSlots: 5,
      glintCount: 6,
      moteCount: 8,
      ringCount: 2
    }
  ];

  function getTierForLevel(level) {
    const lvl = Math.max(1, Number(level) || 1);
    let chosen = TIERS[0];
    for (const t of TIERS) {
      if (lvl >= t.minLevel) chosen = t;
    }
    return chosen;
  }

  function drawStar(ctx, x, y, outerR, innerR, rot, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (Math.PI * i) / 4;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  function drawBack(ctx, cx, baseY, height, level, time, opts = {}) {
    const spec = getTierForLevel(level);
    const scale = height / 64;
    const isCharging = Boolean(opts.isCharging);
    const isShowcase = Boolean(opts.isShowcase);
    const flare = isCharging ? 1.15 : 1.0;
    const bodyCy = baseY - height * 0.5;
    const auraW = 24 * scale * flare;
    const auraH = height * 0.56 * flare;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    const floorR = (22 + spec.tier * 2.5) * scale * flare;
    const floorBreath = 0.72 + Math.sin(time * 1.6) * 0.22;
    const floorGrad = ctx.createRadialGradient(cx, baseY, floorR * 0.2, cx, baseY, floorR);
    floorGrad.addColorStop(0, `${spec.floorRgba} 0.04)`);
    floorGrad.addColorStop(0.68, `${spec.floorRgba} ${(isShowcase ? 0.2 : 0.24) * floorBreath})`);
    floorGrad.addColorStop(1, `${spec.floorRgba} 0)`);
    ctx.fillStyle = floorGrad;
    ctx.beginPath();
    ctx.ellipse(cx, baseY, floorR, floorR * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();

    const rimR = Math.max(auraW, auraH) * 1.1;
    const rimBreath = 0.8 + Math.sin(time * 1.8) * 0.18;
    const rimGrad = ctx.createRadialGradient(cx, bodyCy, rimR * 0.46, cx, bodyCy, rimR);
    rimGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
    rimGrad.addColorStop(0.56, "rgba(0, 0, 0, 0)");
    rimGrad.addColorStop(0.76, `${spec.floorRgba} ${(isCharging ? 0.17 : isShowcase ? 0.11 : 0.12) * rimBreath})`);
    rimGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.ellipse(cx, bodyCy, auraW * 1.15, auraH * 1.06, 0, 0, Math.PI * 2);
    ctx.fill();

    if (spec.ringCount > 0) {
      for (let r = 0; r < spec.ringCount; r++) {
        const cyc = (time * 0.24 + r / Math.max(1, spec.ringCount)) % 1;
        const rx = (16 + cyc * 18) * scale * flare;
        const ry = rx * 0.22;
        ctx.strokeStyle = r % 2 === 0 ? spec.primary : spec.secondary;
        ctx.globalAlpha = Math.sin(cyc * Math.PI) * (isShowcase ? 0.24 : 0.3);
        ctx.lineWidth = 1.2 * Math.min(1.5, scale);
        ctx.beginPath();
        ctx.ellipse(cx, baseY - 2 * scale, rx, ry, 0, Math.PI, Math.PI * 2);
        ctx.stroke();
      }
    }

    for (let m = 0; m < spec.moteCount; m++) {
      const cyc = (time * (0.14 + (m % 3) * 0.03) + m / spec.moteCount) % 1;
      const side = m % 2 === 0 ? -1 : 1;
      const lane = 0.68 + (m % 3) * 0.18;
      const mx = cx + side * auraW * lane + Math.sin(time * 0.9 + m * 2.1) * (3 * scale);
      const my = baseY - 4 * scale - cyc * (height * 0.96);
      const alpha = Math.sin(cyc * Math.PI) * (isShowcase ? 0.38 : 0.45);
      if (alpha < 0.06) continue;

      ctx.globalAlpha = alpha;
      ctx.fillStyle = m % 2 === 0 ? spec.secondary : spec.primary;
      ctx.beginPath();
      ctx.arc(mx, my, (1.3 + (m % 2) * 0.5) * Math.min(1.5, scale), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawFront(ctx, cx, baseY, height, level, time, opts = {}) {
    const spec = getTierForLevel(level);
    const scale = height / 64;
    const isCharging = Boolean(opts.isCharging);
    const isShowcase = Boolean(opts.isShowcase);
    const flare = isCharging ? 1.14 : 1.0;
    const bodyCy = baseY - height * 0.5;
    const rx = 25 * scale * flare;
    const ry = height * 0.44 * flare;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    const arcCount = Math.max(1, spec.arcSlots || 2);
    for (let a = 0; a < arcCount; a++) {
      const phase = (time * 1.15 + a * 1.73) % 2.4;
      if (phase > 0.48 && !isCharging) continue;
      const lifeAlpha = isCharging ? 0.58 : Math.sin((phase / 0.48) * Math.PI) * (isShowcase ? 0.52 : 0.66);
      if (lifeAlpha < 0.08) continue;

      const bucket = Math.floor(time * 14) + a * 19;
      const baseAng = (a / arcCount) * Math.PI * 2 + Math.sin(bucket * 1.7) * 0.7;
      const spanAng = 0.58 + (a % 2) * 0.24;
      const pts = [];
      for (let s = 0; s <= 4; s++) {
        const frac = s / 4;
        const ang = baseAng + (frac - 0.5) * spanAng;
        const jitter = s === 0 || s === 4 ? 0 : Math.sin(bucket * 9.3 + s * 5.7) * 4.5 * scale;
        pts.push({
          x: cx + Math.cos(ang) * (rx + jitter),
          y: bodyCy + Math.sin(ang) * (ry + jitter * 0.7)
        });
      }

      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = a % 2 === 0 ? spec.primary : spec.secondary;
      ctx.globalAlpha = lifeAlpha * 0.55;
      ctx.lineWidth = 2.4 * Math.min(1.4, scale);
      ctx.beginPath();
      pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();

      ctx.strokeStyle = spec.core;
      ctx.globalAlpha = lifeAlpha * 0.92;
      ctx.lineWidth = 1.0 * Math.min(1.4, scale);
      ctx.beginPath();
      pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
    }

    const glints = spec.glintCount || 3;
    for (let g = 0; g < glints; g++) {
      const cyc = (time * 0.55 + g * (1 / glints)) % 1;
      const alpha = Math.sin(cyc * Math.PI) * (isShowcase ? 0.56 : 0.65);
      if (alpha < 0.1) continue;
      const ang = g * 2.15 + Math.sin(time * 0.4 + g) * 0.5;
      const gx = cx + Math.cos(ang) * rx * 0.95;
      const gy = bodyCy + Math.sin(ang) * ry * 0.88;
      const sz = (3.0 + (g % 2) * 1.4) * Math.min(1.5, scale) * (0.65 + alpha * 0.45);
      ctx.globalAlpha = alpha;
      drawStar(ctx, gx, gy, sz, sz * 0.28, time * 1.6 + g, g % 2 === 0 ? spec.core : spec.secondary);
    }

    ctx.restore();
  }

  return { TIERS, getTierForLevel, drawBack, drawFront };
})();

// ==================== GESTOR PRINCIPAL DE EFECTOS VISUALES DE COMBATE (MOBILE AAA) ====================
class VFXManager {
  constructor() {
    this.particles = [];
    this.explosions = [];
    this.groundRings = [];
    this.hexRipples = [];
    this.impactFlashes = [];
    this.hitSlices = [];
    this.lightningArcs = [];
    this.levelUpEffects = [];
    this.floatingTexts = [];
    this.skyFlashes = [];
    this.ultimateBeams = [];

    // Sistema Trauma² + Retroceso direccional de cámara
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.trauma = 0;
    this.kickX = 0;
    this.kickY = 0;

    this.time = 0;
    this.qualityTier = 2;
    this.MAX_PARTICLES = 260;
  }

  setQualityTier(tier = 2) {
    const clamped = Math.max(0, Math.min(2, Math.floor(Number(tier) || 0)));
    this.qualityTier = clamped;
    this.MAX_PARTICLES = clamped === 2 ? 260 : clamped === 1 ? 175 : 105;
    if (this.particles.length > this.MAX_PARTICLES) {
      this.particles.splice(0, this.particles.length - this.MAX_PARTICLES);
    }
  }

  clear() {
    this.particles.length = 0;
    this.explosions.length = 0;
    this.groundRings.length = 0;
    this.hexRipples.length = 0;
    this.impactFlashes.length = 0;
    this.hitSlices.length = 0;
    this.lightningArcs.length = 0;
    this.levelUpEffects.length = 0;
    this.floatingTexts.length = 0;
    this.skyFlashes.length = 0;
    this.ultimateBeams.length = 0;
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.trauma = 0;
    this.kickX = 0;
    this.kickY = 0;
  }

  triggerShake(frames = 8, intensity = null) {
    this.shakeTimer = Math.max(this.shakeTimer, frames);
    const mag = intensity !== null ? intensity : Math.min(11, frames * 0.72);
    this.shakeIntensity = Math.max(this.shakeIntensity, mag);
    this.trauma = Math.min(1, this.trauma + Math.min(0.65, mag / 14));
  }

  triggerDirectionalKick(dx = 0, dy = 0) {
    this.kickX = Math.max(-10, Math.min(10, this.kickX + dx));
    this.kickY = Math.max(-8, Math.min(8, this.kickY + dy));
  }

  getShakeOffset() {
    if (this.trauma <= 0.004 && Math.abs(this.kickX) <= 0.08 && Math.abs(this.kickY) <= 0.08) {
      return { x: 0, y: 0 };
    }
    const sq = this.trauma * this.trauma;
    const maxPx = Math.max(8, Math.min(13, this.shakeIntensity || 9));
    const seed = this.time * 95;
    const ox = (Math.sin(seed * 1.7) * 0.65 + (Math.random() - 0.5) * 0.7) * maxPx * sq;
    const oy = (Math.cos(seed * 2.3) * 0.65 + (Math.random() - 0.5) * 0.7) * maxPx * sq;
    return { x: ox + this.kickX, y: oy + this.kickY };
  }

  addImpactFlash(x, y, radius = 20, color = "#22d3ee", life = 8) {
    if (this.impactFlashes.length > 28) this.impactFlashes.shift();
    this.impactFlashes.push({ x, y, radius, color, life, maxLife: life, rot: Math.random() * Math.PI });
  }

  // Corte cinético diagonal para Críticos, Escudos Rotos y Bajas Élite (alta lectura en pantallas de 6")
  addHitSlice(x, y, length = 54, angle = null, color = "#facc15", life = 10) {
    if (this.hitSlices.length > 18) this.hitSlices.shift();
    this.hitSlices.push({
      x,
      y,
      length,
      angle: angle !== null ? angle : -0.45 + (Math.random() - 0.5) * 0.9,
      color,
      life,
      maxLife: life
    });
  }

  addGroundShockwave(x, floorY, maxRadius = 90, color = "#e879f9", life = 22) {
    if (this.groundRings.length > 22) this.groundRings.shift();
    this.groundRings.push({ x, y: floorY, rx: 12, maxRx: maxRadius, color, life, maxLife: life });
  }

  // ==================== MEGA RAYO ABISAL CINEMATOGRÁFICO (ULTI "FURIA ABISAL") ====================
  spawnUltimateBeam(x1, y1, x2, y2, width = 78, primaryColor = "#facc15", secondaryColor = "#22d3ee") {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const length = Math.max(240, Math.hypot(dx, dy));
    const angle = Math.atan2(dy, dx);

    this.ultimateBeams.push({
      x1,
      y1,
      x2,
      y2,
      angle,
      length,
      width,
      primaryColor,
      secondaryColor,
      life: 32,
      maxLife: 32,
      seed: Math.random() * 100
    });

    this.addImpactFlash(x1, y1, 68, "#ffffff", 14);
    this.addShockwaveRing(x1, y1, 128, true, primaryColor);
    this.addHitSlice(x1 + Math.cos(angle) * 28, y1 + Math.sin(angle) * 28, 92, angle + Math.PI * 0.5, primaryColor, 14);
    this.triggerDirectionalKick(-Math.cos(angle) * 7, -Math.sin(angle) * 5);

    const available = Math.max(0, this.MAX_PARTICLES - this.particles.length);
    const maxWanted = this.qualityTier === 0 ? 16 : 34;
    const count = Math.min(maxWanted, available);
    const nx = -Math.sin(angle);
    const ny = Math.cos(angle);
    for (let i = 0; i < count; i++) {
      const dist = (i / Math.max(1, count)) * Math.min(length, 980) + Math.random() * 24;
      const lat = (Math.random() - 0.5) * width * 0.9;
      const px = x1 + Math.cos(angle) * dist + nx * lat;
      const py = y1 + Math.sin(angle) * dist + ny * lat;
      const spd = 2.6 + Math.random() * 4.8;
      const side = lat >= 0 ? 1 : -1;
      this.particles.push({
        kind: i % 3 === 0 ? "orb" : "spark",
        x: px,
        y: py,
        vx: Math.cos(angle) * (spd * 0.7) + nx * side * (1.2 + Math.random() * 2.4),
        vy: Math.sin(angle) * (spd * 0.7) + ny * side * (1.2 + Math.random() * 2.4),
        r: i % 3 === 0 ? 3.2 : 2.3,
        len: 14 + Math.random() * 10,
        drag: 0.91,
        buoyancy: 0,
        color: i % 2 === 0 ? primaryColor : secondaryColor,
        life: 16 + Math.floor(Math.random() * 12),
        maxLife: 28
      });
    }
  }

  // ==================== DESTELLO DE BOCA DE ARMA Y RENDER HD DE PROYECTILES DEL JUGADOR ====================
  spawnMuzzleBurst(x, y, angle, color = "#22d3ee", weaponType = "single", isPower = false) {
    this.addImpactFlash(x, y, isPower ? 24 : 14, color, isPower ? 7 : 5);
    if (isPower) {
      this.triggerDirectionalKick(-Math.cos(angle) * 2.4, -Math.sin(angle) * 1.8);
    }
    const available = Math.max(0, this.MAX_PARTICLES - this.particles.length);
    const count = Math.min(isPower ? 7 : 4, available);
    const spread = weaponType === "shotgun" ? 0.95 : 0.55;

    for (let i = 0; i < count; i++) {
      const a = angle + (Math.random() - 0.5) * spread;
      const spd = (isPower ? 4.2 : 2.8) + Math.random() * 2.8;
      this.particles.push({
        kind: "spark",
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: isPower ? 2.0 : 1.5,
        len: isPower ? 10 : 6,
        drag: 0.85,
        buoyancy: 0,
        color: i === 0 ? "#ffffff" : color,
        life: 8 + Math.floor(Math.random() * 5),
        maxLife: 13
      });
    }
  }

  emitPlayerProjectileTrail(p) {
    if (!p || this.particles.length >= this.MAX_PARTICLES - 8) return;
    const kind = p.kind || "single";

    if (kind === "lightning") {
      this.particles.push({
        kind: "spark",
        x: p.x + (Math.random() - 0.5) * 10,
        y: p.y + (Math.random() - 0.5) * 10,
        vx: -p.vx * 0.14 + (Math.random() - 0.5) * 2.6,
        vy: -p.vy * 0.14 + (Math.random() - 0.5) * 2.6,
        r: p.isPower ? 2.0 : 1.5,
        len: p.isPower ? 9 : 6,
        drag: 0.86,
        buoyancy: 0,
        color: Math.random() < 0.4 ? "#ffffff" : p.color || "#e879f9",
        life: 8,
        maxLife: 8
      });
    } else if (kind === "bomb") {
      this.particles.push({
        kind: "smoke",
        x: p.x - (p.vx || 0) * 0.9,
        y: p.y - (p.vy || 0) * 0.9,
        vx: (Math.random() - 0.5) * 0.6,
        vy: -0.4 - Math.random() * 0.4,
        r: p.isPower ? 5.2 : 3.8,
        grow: 0.22,
        drag: 0.93,
        buoyancy: -0.02,
        color: "rgba(30, 24, 42, 0.58)",
        life: 16,
        maxLife: 16
      });
      this.particles.push({
        kind: "ember",
        x: p.x - (p.vx || 0) * 0.6,
        y: p.y - (p.vy || 0) * 0.6,
        vx: (Math.random() - 0.5) * 1.8,
        vy: -0.6 - Math.random() * 1.2,
        r: 2.0,
        drag: 0.9,
        buoyancy: 0.04,
        color: p.isPower ? "#fef08a" : "#fb923c",
        life: 10,
        maxLife: 10
      });
    } else if ((p.isPower || p.isUltShot) && Math.random() < 0.65) {
      this.particles.push({
        kind: "orb",
        x: p.x - (p.vx || 0) * 0.6 + (Math.random() - 0.5) * 5,
        y: p.y - (p.vy || 0) * 0.6 + (Math.random() - 0.5) * 5,
        vx: -(p.vx || 0) * 0.12,
        vy: -(p.vy || 0) * 0.12,
        r: 2.0,
        drag: 0.9,
        buoyancy: 0,
        color: p.color || "#22d3ee",
        life: 9,
        maxLife: 9
      });
    }
  }

  emitPowerTrail(kind, x, y, vx, vy, color) {
    if (this.particles.length >= this.MAX_PARTICLES - 6) return;
    if (kind === "missile") {
      this.particles.push({
        kind: "smoke",
        x: x - vx * 1.2,
        y: y - vy * 1.2,
        vx: (Math.random() - 0.5) * 0.6,
        vy: -0.35 - Math.random() * 0.4,
        r: 4.5,
        grow: 0.25,
        drag: 0.92,
        buoyancy: -0.02,
        color: "rgba(30, 24, 42, 0.55)",
        life: 14,
        maxLife: 14
      });
    }
    this.particles.push({
      kind: kind === "electric_orb" ? "spark" : "orb",
      x: x + (Math.random() - 0.5) * 6,
      y: y + (Math.random() - 0.5) * 6,
      vx: -vx * 0.15 + (Math.random() - 0.5) * 0.8,
      vy: -vy * 0.15 + (Math.random() - 0.5) * 0.8,
      r: 1.9,
      len: 7,
      drag: 0.9,
      buoyancy: 0,
      color: color || "#38bdf8",
      life: 9,
      maxLife: 9
    });
  }

  drawPlayerProjectile(ctx, p) {
    if (!p) return;
    const kind = p.kind || "single";
    const col = p.color || "#22d3ee";
    const isPower = Boolean(p.isPower);
    const vx = p.vx || 0;
    const vy = p.vy || 0;
    const spd = Math.hypot(vx, vy) || 1;
    const ang = Math.atan2(vy, vx);
    const r = p.radius || 6;
    const t = this.time;

    if (kind === "lightning") {
      const boltLen = isPower ? 58 : 42;
      const tailX = p.x - (vx / spd) * boltLen;
      const tailY = p.y - (vy / spd) * boltLen;
      const nx = -vy / spd;
      const ny = vx / spd;
      const segs = isPower ? 7 : 5;
      const amp = isPower ? 9.5 : 6.2;
      const bucket = Math.floor(t * 36);

      const buildZig = (phaseOffset, scaleAmp) => {
        const pts = [{ x: tailX, y: tailY }];
        for (let i = 1; i < segs; i++) {
          const frac = i / segs;
          const seed = bucket * 13 + i * 29 + phaseOffset + Math.round(p.x * 0.1);
          const wave = Math.sin(seed * 4.7) * scaleAmp * Math.sin(frac * Math.PI);
          pts.push({
            x: tailX + (p.x - tailX) * frac + nx * wave,
            y: tailY + (p.y - tailY) * frac + ny * wave
          });
        }
        pts.push({ x: p.x, y: p.y });
        return pts;
      };

      const mainPts = buildZig(0, amp);
      const secPts = buildZig(17, amp * 1.15);

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      const headG = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, r * (isPower ? 3.2 : 2.5));
      headG.addColorStop(0, "#ffffff");
      headG.addColorStop(0.35, col);
      headG.addColorStop(0.7, "rgba(56, 189, 248, 0.35)");
      headG.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = headG;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * (isPower ? 3.2 : 2.5), 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = isPower ? 10 : 7;
      ctx.beginPath();
      mainPts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();

      ctx.strokeStyle = "#38bdf8";
      ctx.globalAlpha = 0.78;
      ctx.lineWidth = isPower ? 2.4 : 1.6;
      ctx.beginPath();
      secPts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();

      ctx.strokeStyle = "#ffffff";
      ctx.globalAlpha = 0.98;
      ctx.lineWidth = isPower ? 3.2 : 2.1;
      ctx.beginPath();
      mainPts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();

      this.drawFourPointStar(ctx, p.x, p.y, isPower ? 13 : 9, isPower ? 3.5 : 2.4, t * 14, "#ffffff");
      ctx.restore();
      return;
    }

    if (kind === "bomb") {
      const spin = t * 12 + (p.x || 0) * 0.05;
      ctx.save();
      ctx.translate(p.x, p.y);

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const bg = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 2.5);
      bg.addColorStop(0, "rgba(254, 240, 138, 0.75)");
      bg.addColorStop(0.5, "rgba(249, 115, 22, 0.42)");
      bg.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.rotate(spin);
      const shellG = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 1, 0, 0, r);
      shellG.addColorStop(0, "#64748b");
      shellG.addColorStop(0.55, "#1e293b");
      shellG.addColorStop(1, "#090d16");
      ctx.fillStyle = shellG;
      ctx.strokeStyle = isPower ? "#fef08a" : "#fb923c";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = isPower ? "#ffffff" : "#facc15";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.8, 0);
      ctx.lineTo(r * 0.8, 0);
      ctx.stroke();

      ctx.fillStyle = isPower ? "#ffffff" : "#facc15";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (kind === "pellet") {
      const len = isPower ? 24 : 16;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);
      ctx.globalCompositeOperation = "lighter";

      const grad = ctx.createLinearGradient(-len, 0, r * 1.4, 0);
      grad.addColorStop(0, "rgba(0, 0, 0, 0)");
      grad.addColorStop(0.5, col);
      grad.addColorStop(1, "#ffffff");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(r * 1.45, 0);
      ctx.lineTo(-len, -r * 0.72);
      ctx.lineTo(-len * 0.55, 0);
      ctx.lineTo(-len, r * 0.72);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(r * 0.25, 0, r * 0.85, r * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    const tailLen = p.isDroneShot ? 20 : isPower ? 40 : 26;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    ctx.globalCompositeOperation = "lighter";

    const halo = ctx.createRadialGradient(0, 0, 1, 0, 0, r * (isPower ? 2.8 : 2.1));
    halo.addColorStop(0, "#ffffff");
    halo.addColorStop(0.4, col);
    halo.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = halo;
    ctx.globalAlpha = isPower ? 0.82 : 0.62;
    ctx.beginPath();
    ctx.arc(0, 0, r * (isPower ? 2.8 : 2.1), 0, Math.PI * 2);
    ctx.fill();

    const wake = ctx.createLinearGradient(-tailLen, 0, r * 1.3, 0);
    wake.addColorStop(0, "rgba(0, 0, 0, 0)");
    wake.addColorStop(0.55, col);
    wake.addColorStop(1, "#ffffff");
    ctx.fillStyle = wake;
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.moveTo(r * 1.3, 0);
    ctx.quadraticCurveTo(0, -r * 0.95, -tailLen, 0);
    ctx.quadraticCurveTo(0, r * 0.95, r * 1.3, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.05, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isPower) {
      this.drawFourPointStar(ctx, r * 0.3, 0, r * 1.5, r * 0.42, t * 12, "#ffffff");
    }

    ctx.restore();
  }

  // ==================== VFX DE ESCUDOS HEXAGONALES, CRÍTICOS, ÉLITE Y ESCOMBROS ====================
  spawnShieldHit(x, y, color = "#38bdf8", radius = 24) {
    if (this.hexRipples.length > 22) this.hexRipples.shift();
    this.hexRipples.push({
      x,
      y,
      radius: radius * 0.65,
      maxRadius: radius * 1.45,
      color,
      rot: Math.random() * Math.PI,
      life: 14,
      maxLife: 14
    });
    this.addImpactFlash(x, y, radius * 0.75, color, 6);
    this.spawnHitSparks(x, y, color, (Math.random() - 0.5) * 2, -1, false);
  }

  spawnShieldBreak(x, y, color = "#38bdf8", isBig = false) {
    this.addImpactFlash(x, y, isBig ? 54 : 32, "#ffffff", isBig ? 12 : 8);
    this.addShockwaveRing(x, y, isBig ? 115 : 64, true, color);
    this.addHitSlice(x, y, isBig ? 96 : 58, null, color, 11);
    if (this.hexRipples.length > 22) this.hexRipples.shift();
    this.hexRipples.push({
      x,
      y,
      radius: isBig ? 28 : 16,
      maxRadius: isBig ? 110 : 62,
      color,
      rot: 0,
      life: 18,
      maxLife: 18
    });

    const available = Math.max(0, this.MAX_PARTICLES - this.particles.length);
    const count = Math.min(isBig ? 14 : 8, available);
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / Math.max(1, count) + (Math.random() - 0.5) * 0.3;
      const spd = (isBig ? 3.2 : 2.2) + Math.random() * 3.4;
      this.particles.push({
        kind: "hex_shard",
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.8,
        r: isBig ? 5.5 + Math.random() * 3.2 : 3.8 + Math.random() * 2.2,
        rot: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 0.28,
        drag: 0.94,
        buoyancy: 0.14,
        color,
        life: 22 + Math.floor(Math.random() * 10),
        maxLife: 32
      });
    }
  }

  spawnCritBurst(x, y, color = "#facc15") {
    this.addImpactFlash(x, y, 38, color, 9);
    this.addShockwaveRing(x, y, 56, true, color);
    this.addHitSlice(x, y, 72, -0.5 + (Math.random() - 0.5) * 0.7, color, 10);
    const available = Math.max(0, this.MAX_PARTICLES - this.particles.length);
    const budget = Math.min(12, available);
    for (let i = 0; i < budget; i++) {
      const ang = (Math.PI * 2 * i) / Math.max(1, budget);
      const spd = 3.8 + Math.random() * 4.0;
      this.particles.push({
        kind: "spark",
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 2.3,
        len: 13 + Math.random() * 6,
        drag: 0.88,
        buoyancy: 0.01,
        color: i % 2 === 0 ? "#ffffff" : color,
        life: 14,
        maxLife: 14
      });
    }
  }

  spawnEliteBurst(x, y) {
    this.addImpactFlash(x, y, 58, "#fef08a", 12);
    this.addShockwaveRing(x, y, 105, true, "#facc15");
    this.addHitSlice(x, y, 88, 0.55, "#facc15", 12);
    this.addHitSlice(x, y, 88, -0.55, "#ffffff", 12);
    this.spawnExplosion(x, y, "#facc15", 20);
  }

  spawnDebrisBurst(x, y, color = "#94a3b8", count = 10) {
    const available = Math.max(0, this.MAX_PARTICLES - this.particles.length);
    const budget = Math.min(count, available);
    for (let i = 0; i < budget; i++) {
      const vx = (Math.random() - 0.5) * 6.4;
      const vy = -(2.8 + Math.random() * 4.8);
      const life = 24 + Math.floor(Math.random() * 14);
      this.particles.push({
        kind: "shard",
        x: x + (Math.random() - 0.5) * 28,
        y: y - 4,
        vx,
        vy,
        r: 3.4 + Math.random() * 3.5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.34,
        drag: 0.96,
        buoyancy: 0.28,
        color: i % 3 === 0 ? "#facc15" : color,
        life,
        maxLife: life
      });
    }
  }

  drawHexagon(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  // ==================== NÚMEROS DE DAÑO Y CALLOUTS ANTI-SOLAPAMIENTO (0 EMOJIS) ====================
  addFloatingText(x, y, text, color = "#ffffff", scale = 1) {
    if (this.floatingTexts.length > 38) this.floatingTexts.shift();
    const str = String(text || "").trim();
    if (!str) return;

    const isHighlight =
      str.startsWith("★") ||
      str.includes("CRIT") ||
      str.includes("ESCUDO") ||
      str.includes("BARRERA") ||
      str.includes("COFRE") ||
      str.includes("FURIA") ||
      str.includes("ORBE") ||
      str.includes("ÉLITE") ||
      str.includes("NIVEL") ||
      str.includes("AURA");
    const finalScale = isHighlight ? Math.max(scale, 1.15) : scale;

    // Anti-solapamiento: empuja ligeramente hacia arriba si hay otro texto muy cerca
    let spawnY = y;
    for (let i = this.floatingTexts.length - 1; i >= Math.max(0, this.floatingTexts.length - 8); i--) {
      const other = this.floatingTexts[i];
      if (Math.abs(other.x - x) < 42 && Math.abs(other.y - spawnY) < 16) {
        spawnY -= 16;
      }
    }

    this.floatingTexts.push({
      x: x + (Math.random() - 0.5) * 16,
      y: spawnY,
      vx: (Math.random() - 0.5) * 0.55,
      vy: isHighlight ? -2.05 : -1.55,
      text: str,
      color,
      scale: finalScale,
      isHighlight,
      life: isHighlight ? 58 : 44,
      maxLife: isHighlight ? 58 : 44
    });
  }

  spawnCrystalShards(x, y, color = "#e879f9", count = 8, dirX = 0) {
    const available = Math.max(0, this.MAX_PARTICLES - this.particles.length);
    const budget = Math.min(count, available);
    for (let i = 0; i < budget; i++) {
      const vx =
        dirX !== 0
          ? dirX * (1.2 + Math.random() * 2.8) + (Math.random() - 0.5) * 1.6
          : (Math.random() - 0.5) * 5.8;
      const vy = -(2.4 + Math.random() * 4.2);
      const life = 22 + Math.floor(Math.random() * 14);
      this.particles.push({
        kind: "shard",
        x: x + (Math.random() - 0.5) * 12,
        y: y - Math.random() * 6,
        vx,
        vy,
        r: 3.2 + Math.random() * 3.4,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.32,
        drag: 0.96,
        buoyancy: 0.22,
        color: i % 3 === 0 ? "#f5d0fe" : color,
        life,
        maxLife: life
      });
    }
  }

  spawnHitSparks(x, y, color = "#22d3ee", dirX = 1, dirY = 0, isPower = false) {
    this.addImpactFlash(x, y, isPower ? 28 : 16, color, isPower ? 8 : 5);
    const count = isPower ? 10 : 5;
    const baseAngle = Math.atan2(dirY, dirX);
    const available = Math.max(0, this.MAX_PARTICLES - this.particles.length);
    const budget = Math.min(count, available);

    for (let i = 0; i < budget; i++) {
      const spread = (Math.random() - 0.5) * (isPower ? 1.45 : 1.05);
      const ang = baseAngle + spread;
      const spd = (isPower ? 3.2 : 2.2) + Math.random() * 3.4;
      const life = 12 + Math.floor(Math.random() * 9);

      this.particles.push({
        kind: "spark",
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: isPower ? 2.2 : 1.7,
        len: isPower ? 10 + Math.random() * 6 : 6 + Math.random() * 4,
        drag: 0.89,
        buoyancy: 0.02,
        color: i % 3 === 0 ? "#ffffff" : color,
        life,
        maxLife: life
      });
    }
  }

  spawnExplosion(x, y, color = "#fb923c", count = 12) {
    if (count >= 4) {
      const flashR = count >= 24 ? 54 : count >= 10 ? 32 : 18;
      this.addImpactFlash(x, y, flashR, color, count >= 24 ? 12 : 7);
    }

    const available = Math.max(0, this.MAX_PARTICLES - this.particles.length);
    const scaledCount = this.qualityTier === 0 ? Math.ceil(count * 0.6) : count;
    const budget = Math.min(scaledCount, available);
    if (budget <= 0) return;

    if (count >= 12 && budget >= 4) {
      for (let s = 0; s < 2; s++) {
        this.particles.push({
          kind: "smoke",
          x: x + (Math.random() - 0.5) * 10,
          y: y + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 1.4,
          vy: -0.5 - Math.random() * 0.9,
          r: 7 + Math.random() * 5,
          grow: 0.35,
          drag: 0.93,
          buoyancy: -0.02,
          color: "rgba(18, 24, 42, 0.55)",
          life: 24,
          maxLife: 24
        });
      }
    }

    for (let i = 0; i < budget; i++) {
      const ang = (Math.PI * 2 * i) / budget + (Math.random() - 0.5) * 0.55;
      const isSpark = i % 3 !== 0;
      const spd = isSpark
        ? 2.2 + Math.random() * (count >= 20 ? 5.8 : 4.3)
        : 0.9 + Math.random() * 2.5;
      const life = isSpark ? 16 + Math.floor(Math.random() * 12) : 24 + Math.floor(Math.random() * 16);

      this.particles.push({
        kind: isSpark ? "spark" : "orb",
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (isSpark ? 0.25 : 0.45),
        r: isSpark ? 1.8 + Math.random() * 1.6 : 2.5 + Math.random() * 2.6,
        len: isSpark ? 6 + Math.random() * 7 : 0,
        drag: isSpark ? 0.91 : 0.95,
        buoyancy: isSpark ? 0.03 : -0.025,
        color: i % 5 === 0 ? "#ffffff" : color,
        life,
        maxLife: life
      });
    }
  }

  spawnDeathBurst(x, y, color = "#22d3ee", isBoss = false) {
    this.addImpactFlash(x, y, isBoss ? 72 : 36, "#ffffff", isBoss ? 14 : 9);
    this.addShockwaveRing(x, y, isBoss ? 150 : 48, isBoss, color);
    if (isBoss) {
      this.addShockwaveRing(x, y, 96, true, "#facc15");
      this.addHitSlice(x, y, 130, 0.45, "#facc15", 14);
      this.addHitSlice(x, y, 130, -0.45, "#ffffff", 14);
    }
    this.spawnExplosion(x, y, color, isBoss ? 34 : 15);
  }

  addShockwaveRing(x, y, maxRadius, isPower = false, color = null) {
    if (this.explosions.length > 22) this.explosions.shift();
    this.explosions.push({
      x,
      y,
      radius: 10,
      maxRadius,
      isPower: Boolean(isPower),
      color: color || (isPower ? "#fef08a" : "#fb923c"),
      life: isPower ? 24 : 18,
      maxLife: isPower ? 24 : 18
    });
  }

  _buildBoltPoints(x1, y1, x2, y2, segments = 5, jitter = 16) {
    const pts = [{ x: x1, y: y1 }];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const offset = (Math.random() - 0.5) * 2 * jitter;
      pts.push({
        x: x1 + dx * t + nx * offset,
        y: y1 + dy * t + ny * offset
      });
    }
    pts.push({ x: x2, y: y2 });
    return pts;
  }

  addLightningArc(x1, y1, x2, y2, thickness = 3, color = "#e879f9") {
    if (this.lightningArcs.length > 22) this.lightningArcs.shift();
    const pts = this._buildBoltPoints(x1, y1, x2, y2, 5, 14);
    const mid = pts[2] || pts[1];
    const branch = {
      x1: mid.x,
      y1: mid.y,
      x2: mid.x + (Math.random() - 0.5) * 42,
      y2: mid.y + (Math.random() - 0.5) * 42
    };
    this.lightningArcs.push({
      x1,
      y1,
      x2,
      y2,
      pts,
      branch,
      thickness,
      color,
      life: 11,
      maxLife: 11
    });
    this.addImpactFlash(x2, y2, 16, color, 6);
  }

  addSkyBeam(x, startY, endY, color = "#22d3ee", width = 18) {
    this.skyFlashes.push({ x, startY, endY, color, width, life: 18, maxLife: 18 });
    this.addShockwaveRing(x, endY, 64, true, color);
  }

  triggerNeonLevelUp(cx, cy, newLevel = 2) {
    const tier = AURA_SYSTEM.getTierForLevel(newLevel);
    const isTierBreak = newLevel === 7 || newLevel === 15 || newLevel === 25 || newLevel === 35;
    const starColors = [tier.primary, tier.secondary, "#ffffff", "#facc15"];
    const starCount = isTierBreak ? 28 : 20;
    const stars = [];

    for (let i = 0; i < starCount; i++) {
      const ang = (Math.PI * 2 * i) / starCount + (Math.random() - 0.5) * 0.22;
      const spd = (isTierBreak ? 3.0 : 2.2) + Math.random() * 4.5;
      stars.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.0,
        size: (isTierBreak ? 6.5 : 5.2) + Math.random() * 5.2,
        rot: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 0.24,
        color: starColors[i % starColors.length]
      });
    }

    this.addImpactFlash(cx, cy, isTierBreak ? 76 : 54, tier.secondary, isTierBreak ? 18 : 14);
    this.addShockwaveRing(cx, cy, isTierBreak ? 155 : 95, true, tier.primary);
    this.addGroundShockwave(cx, cy + 28, isTierBreak ? 160 : 95, tier.primary, isTierBreak ? 30 : 22);

    if (tier.tier >= 2) {
      for (let b = 0; b < (isTierBreak ? 6 : 3); b++) {
        const a = (Math.PI * 2 * b) / (isTierBreak ? 6 : 3) + Math.random() * 0.4;
        this.addLightningArc(cx, cy, cx + Math.cos(a) * 85, cy + Math.sin(a) * 85, 3, tier.primary);
      }
    }

    if (isTierBreak) {
      this.triggerShake(14, 8);
      this.addFloatingText(cx, cy - 52, `AURA ${tier.badge} · ${tier.name}`, tier.secondary, 1.3);
    }

    this.levelUpEffects.push({
      x: cx,
      y: cy,
      primary: tier.primary,
      secondary: tier.secondary,
      isTierBreak,
      life: isTierBreak ? 64 : 50,
      maxLife: isTierBreak ? 64 : 50,
      stars
    });
  }

  drawEquippedOrb(ctx, player, orbSpec, droneState) {
    if (!orbSpec || !player) return;
  }

  drawEnemyPower(ctx, proj, floorY) {
    const kind = proj.vfxType || proj.kind;
    if (!kind) return false;
    const entry = ENEMY_VFX_ATLAS.get(kind);
    const spec = (entry && entry.spec) || ENEMY_VFX_ATLAS.getSpec(kind);
    const col = proj.color || (spec && spec.glow) || "#fb7185";
    const size = proj.drawSize || (spec && spec.drawSize) || 42;
    const ang = Math.atan2(proj.vy || 0, proj.vx || 1);

    if (typeof floorY === "number") {
      const distFloor = floorY - proj.y;
      if (distFloor > 0 && distFloor < 150) {
        const prox = 1 - distFloor / 150;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = prox * 0.36;
        const fg = ctx.createRadialGradient(proj.x, floorY, 2, proj.x, floorY, size * 0.68);
        fg.addColorStop(0, col);
        fg.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.ellipse(proj.x, floorY, size * 0.68, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const glowR = size * 0.62;
    const g = ctx.createRadialGradient(proj.x, proj.y, 2, proj.x, proj.y, glowR);
    g.addColorStop(0, (spec && spec.core) || "#ffffff");
    g.addColorStop(0.45, col);
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.globalAlpha = 0.52;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, glowR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (entry && entry.img) {
      ctx.save();
      ctx.translate(proj.x, proj.y);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      if (kind === "crystal_wave") {
        const grow = typeof proj.grow === "number" ? proj.grow : 1;
        const dir = (proj.vx || 1) >= 0 ? -1 : 1;
        ctx.scale(dir * grow, grow);
        const aspect = entry.w / Math.max(1, entry.h);
        const dh = size;
        const dw = Math.round(dh * aspect);
        ctx.drawImage(entry.img, -dw * 0.5, -dh * 0.5, dw, dh);
      } else if (kind === "dark_orb" || kind === "electric_orb") {
        ctx.rotate(this.time * (kind === "electric_orb" ? 8 : -3.5));
        const pulse = 1 + Math.sin(this.time * 12) * 0.08;
        ctx.scale(pulse, pulse);
        ctx.drawImage(entry.img, -size * 0.5, -size * 0.5, size, size);
      } else {
        ctx.rotate(ang - ((spec && spec.nativeAngle) || 0));
        const aspect = entry.w / Math.max(1, entry.h);
        const dh = size * 0.86;
        const dw = Math.round(dh * aspect);
        ctx.drawImage(entry.img, -dw * 0.5, -dh * 0.5, dw, dh);
      }

      ctx.restore();
      return true;
    }

    return false;
  }

  update(isPlaying) {
    this.time += 1 / 60;

    if (isPlaying) {
      if (this.shakeTimer > 0) {
        this.shakeTimer--;
        if (this.shakeTimer === 0) this.shakeIntensity = 0;
      }
      if (this.trauma > 0) {
        this.trauma = Math.max(0, this.trauma - 0.045);
      }
      this.kickX *= 0.78;
      this.kickY *= 0.78;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.x += ft.vx;
      ft.y += ft.vy;
      ft.vy *= 0.92;
      ft.vx *= 0.93;
      ft.life--;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    if (!isPlaying) return;

    for (let i = this.ultimateBeams.length - 1; i >= 0; i--) {
      this.ultimateBeams[i].life--;
      if (this.ultimateBeams[i].life <= 0) this.ultimateBeams.splice(i, 1);
    }

    for (let i = this.hitSlices.length - 1; i >= 0; i--) {
      this.hitSlices[i].life--;
      if (this.hitSlices[i].life <= 0) this.hitSlices.splice(i, 1);
    }

    for (let i = this.impactFlashes.length - 1; i >= 0; i--) {
      this.impactFlashes[i].life--;
      if (this.impactFlashes[i].life <= 0) this.impactFlashes.splice(i, 1);
    }

    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const ex = this.explosions[i];
      ex.radius += (ex.maxRadius - ex.radius) * 0.28;
      ex.life--;
      if (ex.life <= 0) this.explosions.splice(i, 1);
    }

    for (let i = this.hexRipples.length - 1; i >= 0; i--) {
      const hr = this.hexRipples[i];
      hr.radius += (hr.maxRadius - hr.radius) * 0.28;
      hr.rot += 0.08;
      hr.life--;
      if (hr.life <= 0) this.hexRipples.splice(i, 1);
    }

    for (let i = this.groundRings.length - 1; i >= 0; i--) {
      const gr = this.groundRings[i];
      gr.rx += (gr.maxRx - gr.rx) * 0.26;
      gr.life--;
      if (gr.life <= 0) this.groundRings.splice(i, 1);
    }

    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      const arc = this.lightningArcs[i];
      arc.life--;
      if (arc.life > 0 && arc.life % 2 === 0) {
        arc.pts = this._buildBoltPoints(arc.x1, arc.y1, arc.x2, arc.y2, 5, 13);
      }
      if (arc.life <= 0) this.lightningArcs.splice(i, 1);
    }

    for (let i = this.skyFlashes.length - 1; i >= 0; i--) {
      this.skyFlashes[i].life--;
      if (this.skyFlashes[i].life <= 0) this.skyFlashes.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vx *= pt.drag || 0.94;
      pt.vy = pt.vy * (pt.drag || 0.94) + (pt.buoyancy || 0);
      if (pt.grow) pt.r += pt.grow;
      if (typeof pt.vRot === "number") pt.rot += pt.vRot;
      pt.life--;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
  }

  drawFourPointStar(ctx, x, y, outerR, innerR, rotation, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (Math.PI * i) / 4;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  drawLevelUpEffects(ctx) {
    if (!this.levelUpEffects.length) return;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    for (let i = this.levelUpEffects.length - 1; i >= 0; i--) {
      const fx = this.levelUpEffects[i];
      const progress = 1 - fx.life / fx.maxLife;
      const alpha = Math.max(0, fx.life / fx.maxLife);
      const colA = fx.primary || "#22d3ee";
      const colB = fx.secondary || "#facc15";

      const pillarW = (fx.isTierBreak ? 84 : 56) * (1 - progress * 0.35);
      const grad = ctx.createLinearGradient(fx.x, fx.y - 210, fx.x, fx.y + 34);
      grad.addColorStop(0, "rgba(0, 0, 0, 0)");
      grad.addColorStop(0.45, colA);
      grad.addColorStop(1, colB);
      ctx.globalAlpha = alpha * 0.56;
      ctx.fillStyle = grad;
      ctx.fillRect(fx.x - pillarW * 0.5, fx.y - 210, pillarW, 244);

      ctx.globalAlpha = alpha * 0.85;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(fx.x - pillarW * 0.14, fx.y - 190, pillarW * 0.28, 224);

      const rOuter = 14 + progress * (fx.isTierBreak ? 115 : 78);
      ctx.globalAlpha = alpha * 0.35;
      ctx.strokeStyle = colA;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, rOuter, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, rOuter, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = colB;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, 8 + progress * (fx.isTierBreak ? 76 : 52), 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = alpha;
      for (const st of fx.stars) {
        st.x += st.vx;
        st.y += st.vy;
        st.vx *= 0.95;
        st.vy *= 0.95;
        st.rot += st.vRot;
        this.drawFourPointStar(ctx, st.x, st.y, st.size, st.size * 0.34, st.rot, st.color);
        this.drawFourPointStar(ctx, st.x, st.y, st.size * 0.48, st.size * 0.16, st.rot, "#ffffff");
      }
      ctx.globalAlpha = 1;

      fx.life--;
      if (fx.life <= 0) this.levelUpEffects.splice(i, 1);
    }

    ctx.restore();
  }

  _drawUltimateBeams(ctx) {
    if (!this.ultimateBeams.length) return;
    const t = this.time;

    for (const b of this.ultimateBeams) {
      const lifeRatio = Math.max(0, b.life / b.maxLife);
      const intro = Math.min(1, (b.maxLife - b.life + 1) / 4);
      const thickness = b.width * intro * (0.28 + 0.72 * Math.pow(lifeRatio, 0.55));
      const pulse = 1 + Math.sin(t * 48 + b.seed) * 0.12;
      const halfOuter = thickness * 0.85 * pulse;
      const halfMid = thickness * 0.46 * pulse;
      const halfCore = thickness * 0.2 * pulse;

      ctx.save();
      ctx.translate(b.x1, b.y1);
      ctx.rotate(b.angle);

      const outerGrad = ctx.createLinearGradient(0, -halfOuter, 0, halfOuter);
      outerGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
      outerGrad.addColorStop(0.25, b.secondaryColor || "#22d3ee");
      outerGrad.addColorStop(0.5, b.primaryColor || "#facc15");
      outerGrad.addColorStop(0.75, b.secondaryColor || "#22d3ee");
      outerGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.globalAlpha = lifeRatio * 0.56;
      ctx.fillStyle = outerGrad;
      ctx.fillRect(0, -halfOuter, b.length, halfOuter * 2);

      const midGrad = ctx.createLinearGradient(0, -halfMid, 0, halfMid);
      midGrad.addColorStop(0, "rgba(250, 204, 21, 0)");
      midGrad.addColorStop(0.3, b.primaryColor || "#facc15");
      midGrad.addColorStop(0.5, "#ffffff");
      midGrad.addColorStop(0.7, b.primaryColor || "#facc15");
      midGrad.addColorStop(1, "rgba(250, 204, 21, 0)");
      ctx.globalAlpha = lifeRatio * 0.88;
      ctx.fillStyle = midGrad;
      ctx.fillRect(0, -halfMid, b.length, halfMid * 2);

      ctx.globalAlpha = Math.min(1, lifeRatio * 1.15);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, -halfCore, b.length, halfCore * 2);

      const step = 36;
      ctx.lineCap = "round";
      for (let h = 0; h < 2; h++) {
        ctx.strokeStyle = h === 0 ? "#ffffff" : b.secondaryColor || "#22d3ee";
        ctx.globalAlpha = lifeRatio * (h === 0 ? 0.9 : 0.72);
        ctx.lineWidth = h === 0 ? 3.2 : 4.2;
        ctx.beginPath();
        for (let x = 0; x <= b.length; x += step) {
          const wave =
            Math.sin(x * 0.022 - t * 34 + h * Math.PI + b.seed) * (halfMid * (h === 0 ? 0.92 : 1.15));
          if (x === 0) ctx.moveTo(x, wave);
          else ctx.lineTo(x, wave);
        }
        ctx.stroke();
      }

      for (let r = 0; r < 5; r++) {
        const travel = ((t * 4.5 + r * 0.2) % 1) * Math.min(b.length, 920);
        const ringAlpha = lifeRatio * (1 - travel / 920) * 0.82;
        if (ringAlpha <= 0.05) continue;
        ctx.strokeStyle = r % 2 === 0 ? "#ffffff" : b.primaryColor || "#facc15";
        ctx.globalAlpha = ringAlpha;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(travel, 0, 10, halfOuter * 0.76, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      const muzzleR = thickness * 0.92;
      const mg = ctx.createRadialGradient(8, 0, 4, 8, 0, muzzleR);
      mg.addColorStop(0, "#ffffff");
      mg.addColorStop(0.45, b.primaryColor || "#facc15");
      mg.addColorStop(0.78, b.secondaryColor || "#22d3ee");
      mg.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = mg;
      ctx.globalAlpha = lifeRatio;
      ctx.beginPath();
      ctx.arc(8, 0, muzzleR, 0, Math.PI * 2);
      ctx.fill();

      this.drawFourPointStar(ctx, 8, 0, muzzleR * 0.95, muzzleR * 0.22, t * 14, "#ffffff");

      ctx.restore();
    }
  }

  drawCombatVFX(ctx) {
    ctx.save();
    for (const pt of this.particles) {
      if (pt.kind !== "smoke" && pt.kind !== "shard" && pt.kind !== "hex_shard") continue;
      const a = Math.max(0, pt.life / (pt.maxLife || 24));
      if (pt.kind === "smoke") {
        ctx.globalAlpha = a * 0.62;
        ctx.fillStyle = pt.color || "rgba(24, 18, 42, 0.7)";
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.kind === "hex_shard") {
        ctx.save();
        ctx.globalAlpha = a * 0.92;
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot || 0);
        this.drawHexagon(ctx, 0, 0, pt.r);
        ctx.fillStyle = pt.color || "#38bdf8";
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot || 0);
        const s = pt.r;
        ctx.fillStyle = pt.color || "#e879f9";
        ctx.beginPath();
        ctx.moveTo(0, -s * 1.45);
        ctx.lineTo(s * 0.72, 0);
        ctx.lineTo(0, s * 1.1);
        ctx.lineTo(-s * 0.72, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    this._drawUltimateBeams(ctx);

    // Cortes cinéticos (Hit-Slices) para críticos, escudos rotos y élites
    for (const sl of this.hitSlices) {
      const a = Math.max(0, sl.life / sl.maxLife);
      const halfL = sl.length * (0.62 + (1 - a) * 0.55) * 0.5;
      const halfW = Math.max(1.2, 5.5 * a);
      ctx.save();
      ctx.translate(sl.x, sl.y);
      ctx.rotate(sl.angle);
      ctx.globalAlpha = a * 0.85;
      ctx.fillStyle = sl.color;
      ctx.beginPath();
      ctx.moveTo(-halfL, 0);
      ctx.quadraticCurveTo(0, -halfW * 1.8, halfL, 0);
      ctx.quadraticCurveTo(0, halfW * 1.8, -halfL, 0);
      ctx.closePath();
      ctx.fill();

      ctx.globalAlpha = a;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(-halfL * 0.82, 0);
      ctx.quadraticCurveTo(0, -halfW * 0.7, halfL * 0.82, 0);
      ctx.quadraticCurveTo(0, halfW * 0.7, -halfL * 0.82, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    for (const beam of this.skyFlashes) {
      const a = Math.max(0, beam.life / beam.maxLife);
      const w = beam.width * (0.6 + a * 0.6);
      ctx.fillStyle = beam.color;
      ctx.globalAlpha = a * 0.45;
      ctx.fillRect(beam.x - w * 0.75, beam.startY, w * 1.5, beam.endY - beam.startY);
      ctx.fillStyle = "#ffffff";
      ctx.globalAlpha = a * 0.88;
      ctx.fillRect(beam.x - w * 0.22, beam.startY, w * 0.44, beam.endY - beam.startY);
    }

    for (const gr of this.groundRings) {
      const a = Math.max(0, gr.life / gr.maxLife);
      const ry = Math.max(4, gr.rx * 0.16);
      ctx.strokeStyle = gr.color;
      ctx.globalAlpha = a * 0.48;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(gr.x, gr.y, gr.rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "#ffffff";
      ctx.globalAlpha = a * 0.85;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(gr.x, gr.y, gr.rx * 0.86, ry * 0.82, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const ex of this.explosions) {
      const a = Math.max(0, ex.life / ex.maxLife);
      ctx.strokeStyle = ex.color;
      ctx.globalAlpha = a * 0.36;
      ctx.lineWidth = ex.isPower ? 9 : 6;
      ctx.beginPath();
      ctx.arc(ex.x, ex.y, ex.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "#ffffff";
      ctx.globalAlpha = a * 0.92;
      ctx.lineWidth = ex.isPower ? 2.6 : 1.7;
      ctx.beginPath();
      ctx.arc(ex.x, ex.y, ex.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const hr of this.hexRipples) {
      const a = Math.max(0, hr.life / hr.maxLife);
      ctx.save();
      ctx.translate(hr.x, hr.y);
      ctx.rotate(hr.rot);
      ctx.strokeStyle = hr.color;
      ctx.globalAlpha = a * 0.88;
      ctx.lineWidth = 2.6;
      this.drawHexagon(ctx, 0, 0, hr.radius);
      ctx.stroke();

      ctx.strokeStyle = "#ffffff";
      ctx.globalAlpha = a * 0.95;
      ctx.lineWidth = 1.2;
      this.drawHexagon(ctx, 0, 0, hr.radius * 0.84);
      ctx.stroke();
      ctx.restore();
    }

    for (const fl of this.impactFlashes) {
      const a = Math.max(0, fl.life / fl.maxLife);
      const r = fl.radius * (0.7 + (1 - a) * 0.45);
      const g = ctx.createRadialGradient(fl.x, fl.y, 1, fl.x, fl.y, r);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.42, fl.color);
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g;
      ctx.globalAlpha = a * 0.9;
      ctx.beginPath();
      ctx.arc(fl.x, fl.y, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = a * 0.88;
      this.drawFourPointStar(ctx, fl.x, fl.y, r * 0.72, r * 0.14, fl.rot, "#ffffff");
    }

    for (const arc of this.lightningArcs) {
      const a = Math.max(0, arc.life / arc.maxLife);
      const pts = arc.pts;
      if (!pts || pts.length < 2) continue;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      ctx.strokeStyle = arc.color;
      ctx.globalAlpha = a * 0.48;
      ctx.lineWidth = (arc.thickness || 3) * 3.0;
      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();

      ctx.strokeStyle = "#ffffff";
      ctx.globalAlpha = a;
      ctx.lineWidth = Math.max(1.4, (arc.thickness || 3) * 0.72);
      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();

      if (arc.branch) {
        ctx.strokeStyle = arc.color;
        ctx.globalAlpha = a * 0.75;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(arc.branch.x1, arc.branch.y1);
        ctx.lineTo(arc.branch.x2, arc.branch.y2);
        ctx.stroke();
      }
    }

    for (const pt of this.particles) {
      if (pt.kind === "smoke" || pt.kind === "shard" || pt.kind === "hex_shard") continue;
      const a = Math.max(0, pt.life / (pt.maxLife || 16));

      if (pt.kind === "spark") {
        const vx = pt.vx || 0;
        const vy = pt.vy || 0;
        const spd = Math.hypot(vx, vy) || 1;
        const tailLen = (pt.len || 8) * (0.4 + a * 0.75);
        const tx = pt.x - (vx / spd) * tailLen;
        const ty = pt.y - (vy / spd) * tailLen;

        ctx.strokeStyle = pt.color || "#22d3ee";
        ctx.globalAlpha = a * 0.88;
        ctx.lineWidth = Math.max(1.2, pt.r);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(0.9, pt.r * 0.5), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = pt.color || "#38bdf8";
        ctx.globalAlpha = a * 0.75;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r * 1.45, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r * 0.58, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  drawFloatingTexts(ctx) {
    if (!this.floatingTexts.length) return;
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";

    for (const ft of this.floatingTexts) {
      const ratio = Math.max(0, ft.life / Math.max(1, ft.maxLife || 44));
      // Pop-in elástico estilo ARPG mobile (overshoot rápido 1.32× -> 1.0×)
      let pop = 1;
      if (ratio > 0.84) {
        const t = (1 - ratio) / 0.16;
        pop = 0.78 + Math.sin(t * Math.PI * 0.65) * 0.54;
      }
      const fontSize = Math.round(12.5 * (ft.scale || 1) * pop);
      ctx.globalAlpha = Math.min(1, ratio * 1.5);
      ctx.font = ft.isHighlight
        ? `900 ${fontSize}px "Orbitron", system-ui, sans-serif`
        : `800 ${fontSize}px "Rajdhani", system-ui, sans-serif`;
      ctx.strokeStyle = "rgba(2, 6, 18, 0.94)";
      ctx.lineWidth = ft.isHighlight ? 4.0 : 3.2;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color || "#ffffff";
      ctx.fillText(ft.text, ft.x, ft.y);
    }

    ctx.restore();
  }
}

if (typeof window !== "undefined") {
  window.ENEMY_VFX_ATLAS = ENEMY_VFX_ATLAS;
  window.AURA_SYSTEM = AURA_SYSTEM;
  window.VFXManager = VFXManager;
}
