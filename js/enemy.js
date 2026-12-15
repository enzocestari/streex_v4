// js/enemy.js — Renderizador HD 2.5D de Enemigos, Guardianes Élite y Jefes de STREEX v3.6 PRO
// Estándares Modernos Mobile Action-2D (0 shadowBlur, 0 Emojis, Alta Lectura en 6"):
// - Barra de Daño con Estela Blanca Retardada (Ghost HP Trail) en Enemigos y Jefes
// - Aura Dorada, Anillo Táctico y Pill "ÉLITE" para los 2 Guardianes Élite por Mazmorra
// - Squash-and-Stretch Cinético al Recibir Impacto (Hit-Squish) + Flash Aditivo Limpio
// - Escudos Cristalinos Translúcidos 3D (Efecto Fresnel Nítido en Reposo + Reactivo al Impacto)
// - Telegrafiado Vectorial Puro (0 emojis: ! / Rayo / Furia) + Signo ? Amarillo de Detección en Pantalla

const ENEMY_SPRITE_SPECS = {
  // ===== MUNDO 1 · OCÉANO ABISAL =====
  crab: {
    sources: ["assets/img/crab.png", "assets/img/crab.jpg", "crab.png"],
    nativeFacing: -1,
    drawH: 42,
    anchorBottom: true,
    auraColor: "rgba(56, 189, 248, 0.16)"
  },
  jelly: {
    sources: ["assets/img/jelly.png", "assets/img/jelly.jpg", "jelly.png"],
    nativeFacing: -1,
    drawH: 48,
    anchorBottom: false,
    auraColor: "rgba(232, 121, 249, 0.18)"
  },
  puffer: {
    sources: ["assets/img/puffer.png", "assets/img/puffer.jpg", "puffer.png"],
    nativeFacing: -1,
    drawH: 46,
    anchorBottom: false,
    auraColor: "rgba(250, 204, 21, 0.16)"
  },
  eel: {
    sources: ["assets/img/eel.png", "assets/img/eel.jpg", "eel.png"],
    nativeFacing: -1,
    drawH: 38,
    anchorBottom: false,
    auraColor: "rgba(34, 211, 238, 0.18)"
  },

  // ===== MUNDO 2 · DIMENSIÓN ASTRAL (4 MONSTRUOS EXCLUSIVOS) =====
  astral_crab: {
    sources: [
      "assets/img/astral_crab.png",
      "assets/img/astral_crab.jpg",
      "astral_crab.png",
      "assets/img/crab.png"
    ],
    nativeFacing: -1,
    drawH: 50,
    anchorBottom: true,
    auraColor: "rgba(192, 132, 252, 0.16)"
  },
  astral_jelly: {
    sources: [
      "assets/img/astral_jelly.png",
      "assets/img/astral_jelly.jpg",
      "astral_jelly.png",
      "assets/img/jelly.png"
    ],
    nativeFacing: -1,
    drawH: 54,
    anchorBottom: false,
    auraColor: "rgba(216, 180, 254, 0.18)"
  },
  astral_puffer: {
    sources: [
      "assets/img/astral_puffer.png",
      "assets/img/astral_puffer.jpg",
      "astral_puffer.png",
      "assets/img/puffer.png"
    ],
    nativeFacing: -1,
    drawH: 50,
    anchorBottom: false,
    auraColor: "rgba(232, 121, 249, 0.16)"
  },
  astral_eel: {
    sources: [
      "assets/img/astral_eel.png",
      "assets/img/astral_eel.jpg",
      "astral_eel.png",
      "assets/img/eel.png"
    ],
    nativeFacing: -1,
    drawH: 48,
    anchorBottom: false,
    auraColor: "rgba(56, 189, 248, 0.16)"
  }
};

const ENEMY_SPRITE_CACHE = {};

function enemySafeRoundRect(ctx, x, y, w, h, r) {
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

// Limpia fondo sólido (blanco o negro si se guardó .jpg), recorta bordes vacíos y hornea a Image (0 fugas GPU)
function cleanAndBakeEnemySprite(img, maxDim, onReady) {
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  const fullCrop = { sx: 0, sy: 0, sw: Math.max(1, natW), sh: Math.max(1, natH) };
  if (!natW || !natH) {
    onReady(img, fullCrop);
    return;
  }

  const scale = Math.max(natW, natH) > maxDim ? maxDim / Math.max(natW, natH) : 1;
  const w = Math.max(1, Math.round(natW * scale));
  const h = Math.max(1, Math.round(natH * scale));

  const temp = document.createElement("canvas");
  temp.width = w;
  temp.height = h;
  const tctx = temp.getContext("2d", { willReadFrequently: true });
  tctx.imageSmoothingEnabled = true;
  tctx.imageSmoothingQuality = "high";
  tctx.drawImage(img, 0, 0, natW, natH, 0, 0, w, h);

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
      else if (data[p] > 210 && data[p + 1] > 210 && data[p + 2] > 210) whiteCorners++;
      else if (data[p] < 26 && data[p + 1] < 26 && data[p + 2] < 34) darkCorners++;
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
          return r > 198 && g > 198 && b > 198 && sat < 40;
        }
        return r < 24 && g < 24 && b < 32;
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
            if (lum > 186 && sat < 44) {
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
    baked.onload = () => onReady(baked, { sx: 0, sy: 0, sw: outW, sh: outH });
    baked.onerror = () => onReady(img, fullCrop);
    baked.src = outCanvas.toDataURL("image/png");
  } catch (_) {
    onReady(img, fullCrop);
  }

  temp.width = 1;
  temp.height = 1;
  if (outCanvas !== temp) {
    outCanvas.width = 1;
    outCanvas.height = 1;
  }
}

function loadSpriteWithFallbacks(key, spec) {
  const entry = { img: null, crop: null, loaded: false, failed: false, spec };
  const sources = Array.isArray(spec.sources) ? spec.sources : [spec.src];
  let idx = 0;

  function tryNext() {
    if (idx >= sources.length) {
      entry.failed = true;
      return;
    }
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth > 0) {
        cleanAndBakeEnemySprite(img, 320, (bakedImg, crop) => {
          entry.img = bakedImg;
          entry.crop = crop;
          entry.loaded = true;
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
    img.src = sources[idx];
  }

  tryNext();
  ENEMY_SPRITE_CACHE[key] = entry;
}

function preloadEnemySprites() {
  Object.entries(ENEMY_SPRITE_SPECS).forEach(([key, spec]) => {
    if (!ENEMY_SPRITE_CACHE[key]) {
      loadSpriteWithFallbacks(key, spec);
    }
  });
}

preloadEnemySprites();

const EnemyRenderer = {
  preloadAll: preloadEnemySprites,

  getSpriteKey(kind, universe) {
    if (universe === "astral") {
      if (kind === "crab" || kind === "astral_crab") return "astral_crab";
      if (kind === "jelly" || kind === "jellyfish" || kind === "astral_jelly") return "astral_jelly";
      if (kind === "puffer" || kind === "astral_puffer") return "astral_puffer";
      if (kind === "eel" || kind === "angler" || kind === "astral_eel") return "astral_eel";
    }
    if (kind === "jellyfish") return "jelly";
    if (kind === "angler") return "eel";
    return ENEMY_SPRITE_CACHE[kind] ? kind : "crab";
  },

  // ==================== ESCUDO CRISTALINO TRANSLÚCIDO 3D (EFECTO FRESNEL + REACTIVO AL IMPACTO) ====================
  drawVibratingEnergyShield(ctx, cx, cy, rx, ry, layers, t, options = {}) {
    if (!layers || layers <= 0) return;

    const isAstral = Boolean(options.isAstral);
    const isBoss = Boolean(options.isBoss);
    const isFury = Boolean(options.isFury);
    const isElite = Boolean(options.isElite);
    const hitFlash = Math.max(0, Number(options.hitFlash) || 0);
    const hitBoost = hitFlash > 0 ? Math.min(1, hitFlash / 7) : 0;

    const primary = isFury
      ? "#facc15"
      : isElite
      ? "#fde047"
      : isAstral
      ? "#e879f9"
      : "#38bdf8";
    const secondary = isFury
      ? "#fb923c"
      : isElite
      ? "#f59e0b"
      : isAstral
      ? "#c084fc"
      : "#67e8f9";

    const vibX = hitBoost > 0 ? Math.sin(t * 95) * (isBoss ? 3.2 : 2.0) * hitBoost : 0;
    const vibY = hitBoost > 0 ? Math.cos(t * 82) * (isBoss ? 2.4 : 1.5) * hitBoost : 0;
    const breath = 1 + Math.sin(t * 3.8) * 0.024 + hitBoost * 0.05;

    ctx.save();
    ctx.translate(cx + vibX, cy + vibY);
    ctx.globalCompositeOperation = "lighter";

    const drawRx = rx * breath;
    const drawRy = ry * breath;

    // 1. Interior cristalino ultra-limpio (borde Fresnel que no tapa al enemigo)
    const fresnel = ctx.createRadialGradient(
      -drawRx * 0.2,
      -drawRy * 0.25,
      Math.min(drawRx, drawRy) * 0.15,
      0,
      0,
      Math.max(drawRx, drawRy) * 1.05
    );
    fresnel.addColorStop(0, "rgba(255, 255, 255, 0)");
    fresnel.addColorStop(0.68, "rgba(56, 189, 248, 0.03)");
    fresnel.addColorStop(
      0.9,
      hitBoost > 0
        ? "rgba(255, 255, 255, 0.34)"
        : isFury
        ? "rgba(250, 204, 21, 0.24)"
        : isAstral
        ? "rgba(232, 121, 249, 0.22)"
        : "rgba(56, 189, 248, 0.22)"
    );
    fresnel.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = fresnel;
    ctx.beginPath();
    ctx.ellipse(0, 0, drawRx, drawRy, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Borde principal nítido
    ctx.strokeStyle = hitBoost > 0.35 ? "#ffffff" : primary;
    ctx.globalAlpha = 0.72 + hitBoost * 0.28;
    ctx.lineWidth = (isBoss ? 2.6 : 1.8) + hitBoost * 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, drawRx, drawRy, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 3. Reflejo especular curvo de cristal (arriba-izquierda)
    ctx.strokeStyle = "#ffffff";
    ctx.globalAlpha = 0.44 + hitBoost * 0.4;
    ctx.lineWidth = isBoss ? 2.4 : 1.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.ellipse(0, 0, drawRx * 0.88, drawRy * 0.88, 0, Math.PI * 1.12, Math.PI * 1.46);
    ctx.stroke();

    // 4. Anillo secundario rotatorio si tiene 2+ capas de escudo
    if (layers >= 2) {
      ctx.strokeStyle = secondary;
      ctx.globalAlpha = 0.62 + hitBoost * 0.3;
      ctx.lineWidth = isBoss ? 1.9 : 1.3;
      ctx.setLineDash(isBoss ? [12, 8] : [7, 5]);
      ctx.beginPath();
      ctx.ellipse(0, 0, drawRx + (isBoss ? 6 : 4), drawRy + (isBoss ? 6 : 4), 0, t * 1.2, t * 1.2 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  },

  // Pips de capas de escudo encima de la barra de HP de enemigos comunes
  drawShieldPips(ctx, cx, barY, shields, maxShields, isAstral, isElite = false) {
    const count = Math.max(0, Number(shields) || 0);
    if (count <= 0) return;
    const total = Math.max(count, Number(maxShields) || count);
    const pipW = 10;
    const gap = 3;
    const totalW = total * pipW + (total - 1) * gap;
    const startX = cx - totalW * 0.5;
    const py = barY - 6;

    for (let i = 0; i < total; i++) {
      const px = startX + i * (pipW + gap);
      const active = i < count;
      ctx.fillStyle = "rgba(2, 10, 24, 0.9)";
      ctx.fillRect(px - 0.5, py - 0.5, pipW + 1, 4);
      if (active) {
        ctx.fillStyle = isElite ? "#fde047" : isAstral ? "#e879f9" : "#38bdf8";
        ctx.fillRect(px, py, pipW, 3);
      }
    }
  },

  // ==================== BARRA DE SALUD CON ESTELA BLANCA RETARDADA (MOBILE AAA) ====================
  drawHealthBar(ctx, cx, topY, hp, maxHp, isBoss = false, isFury = false, shieldInfo = null, entityRef = null) {
    const hasShields = shieldInfo && (shieldInfo.shields || 0) > 0;
    const isElite = Boolean(shieldInfo && shieldInfo.isElite);
    if (!isBoss && !isElite && hp >= maxHp && !hasShields) return;

    // Estela blanca retardada de daño reciente (se actualiza suavemente frame a frame)
    const clampedHp = Math.max(0, Math.min(maxHp, hp));
    let lagRatio = clampedHp / Math.max(1, maxHp);
    if (entityRef) {
      if (typeof entityRef._hpLag !== "number" || entityRef._hpLag < clampedHp) {
        entityRef._hpLag = clampedHp;
      } else if (entityRef._hpLag > clampedHp) {
        entityRef._hpLag += (clampedHp - entityRef._hpLag) * 0.14;
        if (entityRef._hpLag - clampedHp < 0.5) entityRef._hpLag = clampedHp;
      }
      lagRatio = Math.max(0, Math.min(1, entityRef._hpLag / Math.max(1, maxHp)));
    }

    const barW = isBoss ? 138 : isElite ? 56 : 42;
    const barH = isBoss ? 8.5 : isElite ? 5.5 : 4.5;
    const barX = cx - barW * 0.5;
    const barY = topY - (isBoss ? 16 : isElite ? 12 : 10);
    const ratio = Math.max(0, Math.min(1, clampedHp / Math.max(1, maxHp)));

    ctx.save();
    ctx.fillStyle = "rgba(2, 10, 24, 0.9)";
    ctx.strokeStyle = isElite ? "rgba(250, 204, 21, 0.72)" : "rgba(148, 163, 184, 0.35)";
    ctx.lineWidth = isElite ? 1.2 : 0.8;
    ctx.beginPath();
    enemySafeRoundRect(ctx, barX - 1.5, barY - 1.5, barW + 3, barH + 3, 3);
    ctx.fill();
    ctx.stroke();

    // Estela blanca de daño reciente
    if (lagRatio > ratio + 0.008) {
      ctx.fillStyle = "rgba(254, 249, 195, 0.85)";
      ctx.beginPath();
      enemySafeRoundRect(ctx, barX, barY, barW * lagRatio, barH, 2);
      ctx.fill();
    }

    // Relleno principal de vida
    if (isBoss && isFury) {
      ctx.fillStyle = "#facc15";
    } else if (isElite) {
      ctx.fillStyle = ratio < 0.35 ? "#fb7185" : "#f59e0b";
    } else {
      ctx.fillStyle = isBoss ? (ratio < 0.5 ? "#fb923c" : "#f43f5e") : "#22d3ee";
    }
    ctx.beginPath();
    enemySafeRoundRect(ctx, barX, barY, barW * ratio, barH, 2);
    ctx.fill();

    if (ratio > 0.05) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.3)";
      ctx.fillRect(barX + 1, barY + 0.5, Math.max(2, barW * ratio - 2), Math.max(1, barH * 0.32));
    }

    if (isBoss && hasShields) {
      const shBarY = barY - 7;
      const shBarH = 4.5;
      const layers = Math.max(1, shieldInfo.shields || 1);
      const maxLayers = Math.max(layers, shieldInfo.maxShields || layers);
      const curRatio =
        typeof shieldInfo.layerHp === "number" &&
        typeof shieldInfo.maxLayerHp === "number" &&
        shieldInfo.maxLayerHp > 0
          ? Math.max(0.08, Math.min(1, shieldInfo.layerHp / shieldInfo.maxLayerHp))
          : 1;

      ctx.fillStyle = "rgba(2, 10, 24, 0.9)";
      ctx.beginPath();
      enemySafeRoundRect(ctx, barX - 1.5, shBarY - 1.5, barW + 3, shBarH + 3, 2.5);
      ctx.fill();

      const segGap = 2;
      const segW = (barW - segGap * (maxLayers - 1)) / maxLayers;
      for (let s = 0; s < layers; s++) {
        const sx = barX + s * (segW + segGap);
        const fillRatio = s === layers - 1 ? curRatio : 1;
        ctx.fillStyle = isFury ? "#facc15" : shieldInfo.isAstral ? "#e879f9" : "#38bdf8";
        ctx.beginPath();
        enemySafeRoundRect(ctx, sx, shBarY, segW * fillRatio, shBarH, 2);
        ctx.fill();
      }
    } else if (!isBoss && hasShields) {
      this.drawShieldPips(ctx, cx, barY, shieldInfo.shields, shieldInfo.maxShields, shieldInfo.isAstral, isElite);
    }

    // Pill táctico "ÉLITE" encima de los guardianes dorados (0 emojis)
    if (isElite && !isBoss) {
      const pillY = hasShields ? barY - 21 : barY - 15;
      const pillW = 38;
      const pillH = 11.5;
      ctx.fillStyle = "rgba(18, 12, 2, 0.92)";
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      enemySafeRoundRect(ctx, cx - pillW * 0.5, pillY, pillW, pillH, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fef08a";
      ctx.font = '900 7.5px "Orbitron", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("ÉLITE", cx, pillY + pillH * 0.5 + 0.5);
    }

    ctx.restore();
  },

  // ==================== TELEGRAFIADO VECTORIAL PURO (0 EMOJIS: ALERT / SPECIAL / FURY) ====================
  drawTelegraphBadge(ctx, cx, topY, color = "#facc15", kind = "alert") {
    const cy = topY - 22;
    ctx.save();
    ctx.translate(cx, cy);

    // Círculo táctico de advertencia
    ctx.fillStyle = color;
    ctx.strokeStyle = "rgba(2, 8, 22, 0.92)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#090d16";
    ctx.strokeStyle = "#090d16";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (kind === "special") {
      // Rayo vectorial limpio
      ctx.beginPath();
      ctx.moveTo(1.5, -5.5);
      ctx.lineTo(-4, 0.5);
      ctx.lineTo(0, 0.5);
      ctx.lineTo(-1.5, 5.5);
      ctx.lineTo(4, -0.5);
      ctx.lineTo(0, -0.5);
      ctx.closePath();
      ctx.fill();
    } else if (kind === "fury") {
      // Doble chevron ascendente de Modo Furia
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(-4, 3.5);
      ctx.lineTo(0, -0.5);
      ctx.lineTo(4, 3.5);
      ctx.moveTo(-4, -0.5);
      ctx.lineTo(0, -4.5);
      ctx.lineTo(4, -0.5);
      ctx.stroke();
    } else {
      // Exclamación nítida
      ctx.font = '900 12px "Orbitron", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("!", 0, 0.5);
    }

    ctx.restore();
  },

  // ==================== SIGNO ? AMARILLO ANIMADO AL DETECTAR A STREEX EN PANTALLA ====================
  drawAlertQuestionBadge(ctx, cx, baseY, alertTimer, maxTimer = 46, nowSec = 0) {
    if (!alertTimer || alertTimer <= 0) return;
    const progress = 1 - alertTimer / Math.max(1, maxTimer);
    let pop = 1;
    if (progress < 0.2) {
      pop = 0.55 + (progress / 0.2) * 0.65;
    } else if (progress < 0.35) {
      pop = 1.2 - ((progress - 0.2) / 0.15) * 0.2;
    }
    const fade = alertTimer < 12 ? alertTimer / 12 : 1;
    const bob = Math.sin(nowSec * 14) * 2.2;

    ctx.save();
    ctx.translate(cx, baseY + bob);
    ctx.scale(pop, pop);
    ctx.globalAlpha = Math.max(0, Math.min(1, fade));

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 15);
    g.addColorStop(0, "rgba(254, 240, 138, 0.72)");
    g.addColorStop(1, "rgba(250, 204, 21, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = "#facc15";
    ctx.strokeStyle = "rgba(2, 8, 22, 0.94)";
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#090d16";
    ctx.font = '900 13px "Orbitron", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("?", 0, 0.8);

    ctx.restore();
  },

  drawFallbackVector(ctx, e, cx, cy, halfW, halfH, phase, isHit) {
    const kind = e.type || e.kind || "crab";
    const facing = e.facing || -1;
    const isAstral = e.universe === "astral";

    ctx.save();
    ctx.translate(cx, cy);

    if (kind === "jelly" || kind === "jellyfish" || kind === "astral_jelly") {
      const bellGrad = ctx.createRadialGradient(0, -4, 2, 0, -2, halfW);
      bellGrad.addColorStop(0, isHit ? "#ffffff" : isAstral ? "#fef08a" : "#f5d0fe");
      bellGrad.addColorStop(0.55, isHit ? "#e0f2fe" : isAstral ? "#6d28d9" : "#c026d3");
      bellGrad.addColorStop(1, "rgba(59, 7, 100, 0.85)");

      ctx.fillStyle = bellGrad;
      ctx.strokeStyle = isAstral ? "#c084fc" : "#f0abfc";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -2, halfW * 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (kind === "puffer" || kind === "astral_puffer") {
      const puffScale = e.inflateTimer > 0 ? 1 + (e.inflateTimer / 54) * 0.45 : 1;
      ctx.scale(puffScale, puffScale);
      ctx.fillStyle = isHit ? "#ffffff" : isAstral ? "#7e22ce" : "#eab308";
      ctx.beginPath();
      ctx.arc(0, 0, halfW * 0.9, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === "eel" || kind === "angler" || kind === "astral_eel") {
      ctx.scale(facing, 1);
      const wave = Math.sin(phase * 1.6) * 4;
      ctx.strokeStyle = isHit ? "#ffffff" : isAstral ? "#a855f7" : "#0284c7";
      ctx.lineWidth = 12;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-halfW, wave);
      ctx.quadraticCurveTo(0, -wave, halfW * 0.85, 0);
      ctx.stroke();
    } else {
      ctx.fillStyle = isHit ? "#ffffff" : isAstral ? "#3b0764" : "#1e3a8a";
      ctx.strokeStyle = isAstral ? "#e879f9" : "#38bdf8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 4, halfW, halfH * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  },

  // ==================== RENDER ENEMIGO COMÚN + GUARDIÁN ÉLITE ====================
  drawEnemy(ctx, e, camOffset = 0) {
    if (!e) return;
    const kind = e.type || e.kind || "crab";
    const w = e.width || 42;
    const h = e.height || 34;
    const left = e.x - camOffset;
    const top = e.y;
    const cx = left + w * 0.5;
    const cy = top + h * 0.5;
    const bottomY = top + h;

    const phase = e.phase || 0;
    const nowSec = performance.now() * 0.001;
    const isHit = (e.hitFlash || 0) > 0;
    const isElite = Boolean(e.isElite);
    const hitSquish = isHit ? (e.hitFlash / 6) * 0.12 : 0;
    const shieldHitFlash = Math.max(e.shieldHitFlash || 0, isHit && (e.shields || 0) > 0 ? e.hitFlash : 0);
    if (e.shieldHitFlash > 0) e.shieldHitFlash--;

    const facing = e.facing || -1;
    const isAstral = e.universe === "astral";
    const spriteKey = this.getSpriteKey(kind, e.universe);
    const spriteEntry = ENEMY_SPRITE_CACHE[spriteKey];

    // Aura dorada de Guardián ÉLITE detrás del cuerpo
    if (isElite) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const er = Math.max(w, h) * 0.86;
      const eg = ctx.createRadialGradient(cx, cy, er * 0.18, cx, cy, er);
      eg.addColorStop(0, "rgba(254, 240, 138, 0.34)");
      eg.addColorStop(0.58, "rgba(245, 158, 11, 0.22)");
      eg.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(cx, cy, er, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(cx, cy);
      ctx.rotate(nowSec * 1.4);
      ctx.strokeStyle = "#facc15";
      ctx.globalAlpha = 0.58;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(w, h) * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    let shieldRx = w * 0.62;
    let shieldRy = h * 0.62;

    if (spriteEntry && spriteEntry.loaded && !spriteEntry.failed && spriteEntry.img && spriteEntry.crop) {
      const spec = spriteEntry.spec;
      const img = spriteEntry.img;
      const crop = spriteEntry.crop;
      const aspect = crop.sw / Math.max(1, crop.sh);
      const drawH = Math.round(spec.drawH * (isElite ? 1.18 : 1));
      const drawW = Math.round(drawH * aspect);
      shieldRx = Math.max(w * 0.58, drawW * 0.54);
      shieldRy = Math.max(h * 0.58, drawH * 0.54);

      let scaleX = (facing === spec.nativeFacing ? 1 : -1) * (1 + hitSquish);
      let scaleY = 1 - hitSquish * 0.85;
      let tilt = 0;

      if (spec.anchorBottom) {
        const moving = Math.abs(e.vx || 0) > 0.12;
        const walkPhase = e.walkPhase || 0;
        if (moving) {
          tilt = Math.sin(walkPhase) * (isAstral ? 0.08 : 0.065);
          scaleY *= 1 - Math.abs(Math.sin(walkPhase)) * 0.045;
          scaleX *= 1 + Math.abs(Math.sin(walkPhase)) * 0.03;
        } else {
          scaleY *= 1 + Math.sin(phase) * 0.025;
        }

        // Sombra de contacto 2.5D en el suelo
        ctx.save();
        ctx.fillStyle = isAstral ? "rgba(68, 18, 108, 0.5)" : "rgba(2, 8, 20, 0.55)";
        ctx.beginPath();
        ctx.ellipse(cx, bottomY, drawW * 0.42, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.translate(cx, bottomY + 1);
        ctx.rotate(tilt);
        ctx.scale(scaleX, scaleY);
        ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, -drawW * 0.5, -drawH, drawW, drawH);

        if (isHit) {
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = 0.72;
          ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, -drawW * 0.5, -drawH, drawW, drawH);
        }
        ctx.restore();
      } else {
        let extraWarningGlow = null;

        if (spriteKey === "astral_jelly") {
          const pulse = Math.sin(phase * 1.4) * 0.05;
          scaleX *= 1 + pulse;
          scaleY *= 1 - pulse * 0.6;
          tilt = Math.sin(phase * 0.9) * 0.08 + Math.max(-0.14, Math.min(0.14, (e.vx || 0) * 0.08));
        } else if (kind === "jelly" || kind === "jellyfish") {
          const swimPhase = e.swimPhase !== undefined ? e.swimPhase : phase * 1.4;
          const stroke = Math.pow(0.5 + 0.5 * Math.sin(swimPhase), 2.2);
          scaleX *= 1.13 - stroke * 0.27;
          scaleY *= 0.88 + stroke * 0.28;
          tilt = Math.max(-0.22, Math.min(0.22, (e.vx || 0) * 0.14));
        } else if (kind === "puffer" || spriteKey === "astral_puffer") {
          const ratio = Math.max(0, Math.min(1, (e.inflateTimer || 0) / 54));
          const tremble = ratio > 0.65 ? Math.sin(phase * 18) * 0.06 : 0;
          const inflateBonus = 1 + ratio * 0.48 + tremble;
          const breath = 1 + Math.sin(phase) * 0.035;
          scaleX *= inflateBonus * breath;
          scaleY *= inflateBonus * breath;
          shieldRx *= inflateBonus;
          shieldRy *= inflateBonus;
          tilt = isAstral
            ? Math.sin(phase * 1.2) * 0.16 + ratio * 0.35
            : Math.max(-0.12, Math.min(0.12, (e.vy || 0) * 0.06));
          if (ratio > 0.45) {
            extraWarningGlow = ratio > 0.75 ? "rgba(244, 63, 94, 0.45)" : "rgba(250, 204, 21, 0.36)";
          }
        } else if (kind === "eel" || kind === "angler" || spriteKey === "astral_eel") {
          if (e.state === "lunge") {
            scaleX *= 1.2;
            scaleY *= 0.85;
          } else if (e.state === "charge") {
            scaleX *= 0.88;
            scaleY *= 1.12;
          } else if (isAstral) {
            scaleY *= 1 + Math.sin(phase * 2.2) * 0.04;
          }
          tilt = Math.max(-0.24, Math.min(0.24, (e.vy || 0) * 0.09 * facing));
        }

        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";

        const glowCol = extraWarningGlow || spec.auraColor;
        if (glowCol) {
          const glowR = drawW * (extraWarningGlow ? 0.78 : 0.56);
          const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, glowR);
          glow.addColorStop(0, glowCol);
          glow.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.translate(cx, cy);
        ctx.rotate(tilt);
        ctx.scale(scaleX, scaleY);
        ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, -drawW * 0.5, -drawH * 0.5, drawW, drawH);

        if (
          isHit ||
          ((kind === "puffer" || spriteKey === "astral_puffer") &&
            (e.inflateTimer || 0) > 40 &&
            Math.floor(phase * 14) % 2 === 0)
        ) {
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = isHit ? 0.72 : 0.4;
          ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
        }
        ctx.restore();
      }
    } else {
      this.drawFallbackVector(ctx, e, cx, cy, w * 0.5, h * 0.5, phase, isHit);
    }

    // Escudo cristalino transparente (1 capa voladores, 2 capas terrestres, +1 si es ÉLITE)
    const activeShields = Math.max(0, Number(e.shields) || 0);
    if (activeShields > 0) {
      this.drawVibratingEnergyShield(ctx, cx, cy, shieldRx, shieldRy, activeShields, nowSec + (e.phase || 0), {
        isAstral,
        isBoss: false,
        isElite,
        hitFlash: shieldHitFlash
      });
    }

    const showingAttackTelegraph =
      e.state === "charge" ||
      ((kind === "puffer" || spriteKey === "astral_puffer") && (e.inflateTimer || 0) > 36);

    const badgeOffset = (activeShields > 0 ? 8 : 0) + (isElite ? 14 : 0);
    if (showingAttackTelegraph) {
      this.drawTelegraphBadge(ctx, cx, top - badgeOffset, "#fb923c", "alert");
    } else if ((e.alertTimer || 0) > 0) {
      const alertBaseY = top - (activeShields > 0 ? 30 : 20) - (isElite ? 12 : 0);
      this.drawAlertQuestionBadge(ctx, cx, alertBaseY, e.alertTimer, e.alertMaxTimer || 46, nowSec);
    }

    this.drawHealthBar(
      ctx,
      cx,
      top,
      e.hp,
      e.maxHp,
      false,
      false,
      {
        shields: activeShields,
        maxShields: e.maxShields || activeShields,
        isAstral,
        isElite
      },
      e
    );
  },

  // ==================== RENDER JEFE FINAL (MULTICAPA + MODO FURIA + 0 EMOJIS) ====================
  drawBoss(ctx, boss, camOffset = 0) {
    if (!boss) return;
    const w = boss.width || 110;
    const h = boss.height || 108;
    const left = boss.x - camOffset;
    const top = boss.y;
    const cx = left + w * 0.5;
    const cy = top + h * 0.5;
    const phase = boss.phase || 0;
    const nowSec = performance.now() * 0.001;
    const isHit = (boss.hitFlash || 0) > 0;
    const hitSquish = isHit ? (boss.hitFlash / 6) * 0.08 : 0;
    const shieldHitFlash = Math.max(boss.shieldHitFlash || 0, isHit && (boss.shieldLayers || 0) > 0 ? boss.hitFlash : 0);
    if (boss.shieldHitFlash > 0) boss.shieldHitFlash--;

    const isAstral = boss.universe === "astral";
    const isFury = Boolean(boss.furyMode || (boss.currentPhase || 1) >= 2);
    const isReviving = boss.state === "reviving";
    const isTelegraph = boss.state === "telegraph" || boss.state === "special_telegraph";
    const isSpecial = boss.state === "special_active";
    const facing = boss.facing || -1;

    const archetype = boss.archetype || "crab";
    const spriteKey = this.getSpriteKey(archetype, boss.universe);
    const spriteEntry = ENEMY_SPRITE_CACHE[spriteKey];

    ctx.save();
    ctx.translate(cx, cy);

    // 1. Contraluz perimetral del Jefe
    const auraRadius = w * (isReviving ? 1.14 : isFury ? 0.94 : isTelegraph || isSpecial ? 0.86 : 0.72);
    const auraGrad = ctx.createRadialGradient(0, 0, auraRadius * 0.28, 0, 0, auraRadius);
    if (isReviving || isFury) {
      auraGrad.addColorStop(0, "rgba(254, 240, 138, 0.42)");
      auraGrad.addColorStop(0.48, "rgba(249, 115, 22, 0.36)");
      auraGrad.addColorStop(0.78, "rgba(225, 29, 72, 0.2)");
    } else if (isTelegraph || isSpecial) {
      auraGrad.addColorStop(0, "rgba(250, 204, 21, 0.38)");
      auraGrad.addColorStop(0.58, "rgba(244, 63, 94, 0.24)");
    } else {
      auraGrad.addColorStop(0, isAstral ? "rgba(192, 132, 252, 0.24)" : "rgba(34, 211, 238, 0.22)");
      auraGrad.addColorStop(0.62, isAstral ? "rgba(168, 85, 247, 0.1)" : "rgba(14, 165, 233, 0.08)");
    }
    auraGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(0, 0, auraRadius, 0, Math.PI * 2);
    ctx.fill();

    // Brasas ascendentes en Modo Furia / Reviviendo
    if (isFury || isReviving) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const flameCount = isReviving ? 12 : 8;
      for (let i = 0; i < flameCount; i++) {
        const ang = phase * 1.9 + (i * Math.PI * 2) / flameCount;
        const rad = w * (0.5 + Math.sin(phase * 3.5 + i) * 0.1);
        const fx = Math.cos(ang) * rad;
        const fy = Math.sin(ang) * rad * 0.85 - ((phase * 22 + i * 14) % 24);
        ctx.fillStyle = i % 2 === 0 ? "#facc15" : "#fb7185";
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.arc(fx, fy, i % 2 === 0 ? 3.8 : 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. Anillo táctico giratorio
    ctx.save();
    ctx.rotate(phase * (isFury ? 2.1 : isSpecial ? 1.8 : 0.65));
    ctx.strokeStyle = isReviving
      ? "#fef08a"
      : isFury
      ? "#facc15"
      : isTelegraph
      ? "#facc15"
      : isAstral
      ? "#e879f9"
      : "#22d3ee";
    ctx.globalAlpha = isFury || isReviving || isTelegraph ? 0.72 : 0.34;
    ctx.lineWidth = isFury || isSpecial ? 2.8 : 2.0;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.56, 0, Math.PI * 2);
    ctx.stroke();

    if (isFury || isReviving) {
      ctx.rotate(-phase * 3.4);
      ctx.strokeStyle = "#f43f5e";
      ctx.globalAlpha = 0.68;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.66, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 3. Cuerpo HD del Jefe Final
    if (spriteEntry && spriteEntry.loaded && !spriteEntry.failed && spriteEntry.img && spriteEntry.crop) {
      const img = spriteEntry.img;
      const crop = spriteEntry.crop;
      const spec = spriteEntry.spec;
      const aspect = crop.sw / Math.max(1, crop.sh);
      const drawH = h * (isFury ? 1.03 : 0.96);
      const drawW = Math.round(drawH * aspect);

      let sx = (facing === spec.nativeFacing ? 1 : -1) * (1 + hitSquish);
      let sy = 1 - hitSquish * 0.8;

      if (isReviving) {
        const shake = 1 + Math.sin(phase * 24) * 0.08;
        sx *= shake;
        sy *= 2 - shake;
      } else if (archetype === "jelly" || spriteKey === "astral_jelly") {
        const stroke = Math.pow(0.5 + 0.5 * Math.sin(phase * 1.5), 2);
        sx *= 1.12 - stroke * 0.24;
        sy *= 0.89 + stroke * 0.24;
      } else if (isTelegraph) {
        sx *= 0.92;
        sy *= 1.1;
      } else {
        sy *= 1 + Math.sin(phase * 1.5) * 0.038;
      }

      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.scale(sx, sy);
      ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, -drawW * 0.5, -drawH * 0.5, drawW, drawH);

      if (isHit || isReviving || (isTelegraph && Math.floor(phase * 14) % 2 === 0)) {
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = isHit ? 0.72 : isReviving ? 0.52 : 0.34;
        ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
      }
      ctx.restore();

      // Corona real de Jefe
      const crownY = -drawH * 0.5 - 6;
      ctx.fillStyle = isFury ? "#f43f5e" : "#facc15";
      ctx.strokeStyle = isFury ? "#fef08a" : "rgba(2, 8, 22, 0.75)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-16, crownY + 6);
      ctx.lineTo(-12, crownY - 7);
      ctx.lineTo(-3, crownY + 1);
      ctx.lineTo(0, crownY - 12);
      ctx.lineTo(3, crownY + 1);
      ctx.lineTo(12, crownY - 7);
      ctx.lineTo(16, crownY + 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = isHit ? "#ffffff" : isAstral ? "#3b0764" : "#0f294a";
      ctx.strokeStyle = isFury ? "#facc15" : isAstral ? "#e879f9" : "#22d3ee";
      ctx.lineWidth = 3;
      ctx.beginPath();
      enemySafeRoundRect(ctx, -w * 0.42, -h * 0.36, w * 0.84, h * 0.72, 18);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isFury ? "#f43f5e" : "#22d3ee";
      ctx.beginPath();
      enemySafeRoundRect(ctx, -22, -10, 44, 12, 6);
      ctx.fill();
    }

    ctx.restore();

    // 4. Barrera Protectora Cristalina Multicapa del Jefe Final
    const bossShieldLayers = Math.max(0, Number(boss.shieldLayers) || 0);
    if (bossShieldLayers > 0 && !isReviving) {
      this.drawVibratingEnergyShield(ctx, cx, cy, w * 0.62, h * 0.6, bossShieldLayers, nowSec, {
        isAstral,
        isBoss: true,
        isFury,
        hitFlash: shieldHitFlash
      });
    }

    if (isTelegraph || isReviving) {
      this.drawTelegraphBadge(
        ctx,
        cx,
        top - (bossShieldLayers > 0 ? 12 : 6),
        isReviving ? "#fb923c" : boss.state === "special_telegraph" ? "#facc15" : "#f43f5e",
        isReviving ? "fury" : boss.state === "special_telegraph" ? "special" : "alert"
      );
    }

    this.drawHealthBar(
      ctx,
      cx,
      top - 6,
      boss.hp,
      boss.maxHp,
      true,
      isFury,
      {
        shields: bossShieldLayers,
        maxShields: boss.maxShieldLayers || bossShieldLayers,
        layerHp: boss.shieldLayerHp,
        maxLayerHp: boss.maxShieldLayerHp,
        isAstral
      },
      boss
    );
  }
};

if (typeof window !== "undefined") {
  window.EnemyRenderer = EnemyRenderer;
}
