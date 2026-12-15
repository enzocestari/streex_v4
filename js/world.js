// js/world.js — Motor de Escenarios Mobile AAA 2.5D de STREEX v3.6 PRO
// Delega los 9 obstáculos HD a js/world_obstacles.js (WorldObstacles),
// Estándares Mobile Action-2D: Indicadores Vectoriales de Dirección en Bloques Móviles sobre Abismos,
// Bordes de Despegue Biselados con Chevrons de Advertencia en Fosas, Precarga Silenciosa de lab_interior,
// Escalado Adaptativo de Calidad (setQualityTier 0..2) para 60 FPS firmes, Limpieza Additive de VFX y Auto-Rotación 90°

window.AbyssWorld = (() => {
  "use strict";

  const DEFAULT_THEME = {
    universe: "abyss",
    skyTop: "#041326",
    skyMid: "#071c36",
    skyBot: "#040d1b",
    rayColor: "rgba(34, 211, 238, 0.14)",
    floorGlow: "rgba(34, 211, 238, 0.28)",
    floorLine: "#22d3ee"
  };

  // Rutas de escenarios y VFX HD con respaldos automáticos (.png / .jpg / .jpeg)
  const ASSET_SPECS = {
    hubLab: {
      sources: ["assets/img/world/hub_lab.jpg", "assets/img/world/hub_lab.png", "hub_lab.jpg", "hub_lab.png"],
      cleanBg: false
    },
    labInterior: {
      sources: ["assets/img/world/lab_interior.jpg", "assets/img/world/lab_interior.png"],
      cleanBg: false
    },
    bgAbyss: {
      sources: ["assets/img/world/bg_abyss.jpg", "assets/img/world/bg_abyss.png"],
      cleanBg: false
    },
    floorAbyss: {
      sources: ["assets/img/world/floor_abyss.jpg", "assets/img/world/floor_abyss.png"],
      cleanBg: false,
      topCropRatio: 0.175
    },
    platformAbyss: {
      sources: [
        "assets/img/world/platform_abyss.png",
        "assets/img/world/platform_abyss.jpg",
        "assets/img/world/platform_abyys.png",
        "assets/img/world/platform_abyys.jpg",
        "assets/img/platform_abyss.png",
        "assets/img/platform_abyss.jpg",
        "platform_abyss.png",
        "platform_abyss.jpg"
      ],
      cleanBg: true
    },
    bgAstral: {
      sources: ["assets/img/world/bg_astral.jpg", "assets/img/world/bg_astral.png"],
      cleanBg: false
    },
    floorAstral: {
      sources: ["assets/img/world/floor_astral.jpg", "assets/img/world/floor_astral.png"],
      cleanBg: false,
      topCropRatio: 0.02
    },
    platformAstral: {
      sources: [
        "assets/img/world/platform_astral.png",
        "assets/img/world/platform_astral.jpg",
        "assets/img/platform_astral.png",
        "assets/img/platform_astral.jpg",
        "platform_astral.png",
        "platform_astral.jpg"
      ],
      cleanBg: true
    },
    vfxFirePillar: {
      sources: [
        "assets/img/world/vfx_fire_pillar.png",
        "assets/img/world/vfx_fire_pillar.jpg",
        "assets/img/world/vfx_fire_pillar.jpeg",
        "assets/img/world/fire_pillar.png",
        "assets/img/world/fire_pillar.jpg",
        "assets/img/vfx_fire_pillar.png",
        "assets/img/vfx_fire_pillar.jpg",
        "vfx_fire_pillar.png",
        "vfx_fire_pillar.jpg"
      ],
      cleanBg: true,
      additiveVfx: true,
      forceVertical: true,
      maxDim: 512
    },
    vfxLaserBeam: {
      sources: [
        "assets/img/world/vfx_laser_beam.png",
        "assets/img/world/vfx_laser_beam.jpg",
        "assets/img/world/vfx_laser_beam.jpeg",
        "assets/img/world/laser_beam.png",
        "assets/img/world/laser_beam.jpg",
        "assets/img/world/laser_beam.jpeg",
        "assets/img/world/beam.png",
        "assets/img/world/beam.jpg",
        "assets/img/world/beam.jpeg",
        "assets/img/world/vfx_beam.png",
        "assets/img/world/vfx_beam.jpg",
        "assets/img/world/laser.png",
        "assets/img/world/laser.jpg",
        "assets/img/vfx_laser_beam.png",
        "assets/img/vfx_laser_beam.jpg",
        "assets/img/beam.png",
        "assets/img/beam.jpg",
        "vfx_laser_beam.png",
        "vfx_laser_beam.jpg",
        "beam.png",
        "beam.jpg"
      ],
      cleanBg: true,
      additiveVfx: true,
      forceVertical: true,
      maxDim: 512
    }
  };

  // ==================== ATLAS 5x2 ORTOGRÁFICO 2.5D DE 10 OBSTÁCULOS HD ====================
  const OBSTACLE_CELL_SPECS = [
    { key: "hammer", col: 0, row: 0 },
    { key: "saw_disc", col: 1, row: 0 },
    { key: "destructible_wall", col: 2, row: 0 },
    { key: "geyser", col: 3, row: 0 },
    { key: "laser_gate", col: 4, row: 0 },
    { key: "pit_block", col: 0, row: 1 },
    { key: "wrecking_ball", col: 1, row: 1 },
    { key: "floor_spikes", col: 2, row: 1 },
    { key: "fire_burner", col: 3, row: 1 },
    { key: "gravity_well", col: 4, row: 1 }
  ];

  const assets = {};
  const obstacleAtlas = { started: false, loaded: false, sprites: {} };

  const state = {
    time: 0,
    lastTime: 0,
    frame: 0,
    lastCamX: 0,
    qualityTier: 2,
    maxWorldParticles: 140,
    worldParticles: [],
    bgStructures: Array.from({ length: 14 }, (_, i) => ({
      x: i * 250 + ((i * 73) % 95),
      w: 56 + ((i * 29) % 74),
      h: 120 + ((i * 47) % 165),
      parallax: 0.28 + (i % 3) * 0.08,
      hasPipe: i % 2 === 0,
      lights: 2 + (i % 3)
    })),
    stars: Array.from({ length: 64 }, (_, i) => ({
      x: (i * 197.3) % 1600,
      y: 12 + ((i * 83.7) % 320),
      size: i % 5 === 0 ? 2.6 : 1.3 + (i % 3) * 0.45,
      parallax: 0.08 + (i % 4) * 0.05,
      twinkle: i * 1.15,
      isSparkle: i % 7 === 0,
      color: i % 3 === 0 ? "#e879f9" : i % 3 === 1 ? "#67e8f9" : "#ffffff"
    })),
    plankton: Array.from({ length: 30 }, (_, i) => ({
      x: (i * 213.7) % 1500,
      y: 26 + ((i * 67.1) % 320),
      r: 1.1 + (i % 3) * 0.65,
      parallax: 0.22 + (i % 3) * 0.14,
      speedY: -0.05 - (i % 4) * 0.025,
      drift: i * 0.9,
      color: i % 2 === 0 ? "#22d3ee" : "#a5f3fc"
    })),
    fishSchools: Array.from({ length: 4 }, (_, i) => ({
      x: i * 380 + 120,
      y: 78 + (i % 3) * 62,
      dir: i % 2 === 0 ? 1 : -1,
      speed: 0.26 + (i % 3) * 0.09,
      count: 4 + (i % 3)
    }))
  };

  function safeRoundRect(ctx, x, y, w, h, r) {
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

  function setQualityTier(tier = 2) {
    const clamped = Math.max(0, Math.min(2, Math.floor(Number(tier) || 0)));
    state.qualityTier = clamped;
    state.maxWorldParticles = clamped === 2 ? 140 : clamped === 1 ? 92 : 52;
    if (state.worldParticles.length > state.maxWorldParticles) {
      state.worldParticles.splice(0, state.worldParticles.length - state.maxWorldParticles);
    }
  }

  // ==================== MOTOR INTERNO DE PARTÍCULAS MECÁNICAS Y AMBIENTALES ====================
  function clearWorldFX() {
    state.worldParticles.length = 0;
  }

  function emitWorldParticle(p) {
    if (state.worldParticles.length >= state.maxWorldParticles) {
      state.worldParticles.shift();
    }
    state.worldParticles.push({
      kind: p.kind || "spark",
      x: p.x,
      y: p.y,
      vx: p.vx || 0,
      vy: p.vy || 0,
      r: p.r || 2.5,
      grow: p.grow || 0,
      gravity: p.gravity || 0,
      drag: p.drag !== undefined ? p.drag : 0.96,
      color: p.color || "#22d3ee",
      alpha: p.alpha !== undefined ? p.alpha : 0.9,
      life: p.life || 24,
      maxLife: p.life || 24
    });
  }

  function stepAndDrawWorldParticles(ctx, cameraX, viewW, dtScale) {
    const list = state.worldParticles;
    if (!list.length) return;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.life -= dtScale;
      if (p.life <= 0) {
        list.splice(i, 1);
        continue;
      }

      p.x += p.vx * dtScale;
      p.y += p.vy * dtScale;
      p.vx *= Math.pow(p.drag, dtScale);
      p.vy = p.vy * Math.pow(p.drag, dtScale) + p.gravity * dtScale;
      if (p.grow) p.r += p.grow * dtScale;

      const sx = p.x - cameraX;
      if (sx < -40 || sx > viewW + 40) continue;

      const ratio = Math.max(0, p.life / Math.max(1, p.maxLife));
      ctx.globalAlpha = ratio * p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sx, p.y, Math.max(0.8, p.r), 0, Math.PI * 2);
      ctx.fill();

      if (p.kind === "spark" && ratio > 0.35) {
        ctx.fillStyle = "#ffffff";
        ctx.globalAlpha = ratio * 0.75;
        ctx.beginPath();
        ctx.arc(sx, p.y, Math.max(0.6, p.r * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  // ==================== LIMPIEZA Y HORNEADO DE SPRITES (ALPHA POR LUMINANCIA + AUTO-ROTACIÓN VERTICAL) ====================
  function cleanAndBakeRegion(img, sx, sy, sw, sh, maxDim, onReady, opts = {}) {
    if (!sw || !sh) {
      onReady(img, { sx: 0, sy: 0, sw: 1, sh: 1 });
      return;
    }

    const rotate90 = Boolean(opts.forceVertical && sw > sh * 1.15);
    const baseW = rotate90 ? sh : sw;
    const baseH = rotate90 ? sw : sh;
    const scale = Math.max(baseW, baseH) > maxDim ? maxDim / Math.max(baseW, baseH) : 1;
    const w = Math.max(1, Math.round(baseW * scale));
    const h = Math.max(1, Math.round(baseH * scale));

    const temp = document.createElement("canvas");
    temp.width = w;
    temp.height = h;
    const tctx = temp.getContext("2d", { willReadFrequently: true });
    tctx.imageSmoothingEnabled = true;
    tctx.imageSmoothingQuality = "high";

    if (rotate90) {
      tctx.save();
      tctx.translate(w * 0.5, h * 0.5);
      tctx.rotate(Math.PI * 0.5);
      tctx.drawImage(img, sx, sy, sw, sh, -h * 0.5, -w * 0.5, h, w);
      tctx.restore();
    } else {
      tctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
    }

    let outCanvas = temp;
    let outW = w;
    let outH = h;

    try {
      const imgData = tctx.getImageData(0, 0, w, h);
      const data = imgData.data;
      const total = w * h;

      if (opts.additiveVfx) {
        // Limpieza por luminancia para gráficos de fuego y láser (0 caja negra al usar blend aditivo)
        for (let i = 0; i < total; i++) {
          const p = i * 4;
          const r = data[p];
          const g = data[p + 1];
          const b = data[p + 2];
          const a = data[p + 3];
          if (a < 8) {
            data[p + 3] = 0;
            continue;
          }
          const maxCh = Math.max(r, g, b);
          if (maxCh < 22) {
            data[p + 3] = 0;
          } else if (maxCh < 88) {
            const ramp = (maxCh - 22) / 66;
            data[p + 3] = Math.round(a * ramp * ramp);
          }
        }
        tctx.putImageData(imgData, 0, 0);
      } else {
        const corners = [0, w - 1, (h - 1) * w, (h - 1) * w + (w - 1)];
        let transparentCorners = 0;
        let whiteCorners = 0;
        let darkCorners = 0;

        for (const ci of corners) {
          const p = ci * 4;
          if (data[p + 3] < 24) transparentCorners++;
          else if (data[p] > 208 && data[p + 1] > 208 && data[p + 2] > 208) whiteCorners++;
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
              return r > 198 && g > 198 && b > 198 && sat < 40;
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
      baked.onerror = () => onReady(img, { sx, sy, sw, sh });
      baked.src = outCanvas.toDataURL("image/png");
    } catch (_) {
      onReady(img, { sx, sy, sw, sh });
    }

    temp.width = 1;
    temp.height = 1;
    if (outCanvas !== temp) {
      outCanvas.width = 1;
      outCanvas.height = 1;
    }
  }

  function preloadObstacleAtlas() {
    if (obstacleAtlas.started) return;
    obstacleAtlas.started = true;

    const urls = [
      "assets/img/world/obstacles_sheet.png",
      "assets/img/world/obstacles_sheet.jpg",
      "assets/img/world/obstacles_sheet.jpeg",
      "assets/img/obstacles_sheet.png",
      "assets/img/obstacles_sheet.jpg",
      "obstacles_sheet.png",
      "obstacles_sheet.jpg"
    ];
    let idx = 0;

    function tryNext() {
      if (idx >= urls.length) return;
      const img = new Image();
      img.onload = () => {
        const nw = img.naturalWidth || img.width;
        const nh = img.naturalHeight || img.height;
        if (nw >= 120 && nh >= 60) {
          obstacleAtlas.loaded = true;
          const cellW = Math.floor(nw / 5);
          const cellH = Math.floor(nh / 2);
          OBSTACLE_CELL_SPECS.forEach((spec) => {
            cleanAndBakeRegion(
              img,
              spec.col * cellW,
              spec.row * cellH,
              cellW,
              cellH,
              256,
              (bakedImg, crop) => {
                obstacleAtlas.sprites[spec.key] = {
                  img: bakedImg,
                  w: crop.sw,
                  h: crop.sh
                };
              }
            );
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

  function getObstacleSprite(key) {
    const entry = obstacleAtlas.sprites[key];
    if (!entry || !entry.img || !entry.img.complete || (entry.img.naturalWidth || entry.img.width) <= 0) {
      return null;
    }
    return entry;
  }

  function getReadyAsset(key) {
    const entry = assets[key];
    if (!entry || !entry.loaded || !entry.img || !entry.crop) return null;
    if (!entry.img.complete || (entry.img.naturalWidth || entry.img.width) <= 0) return null;
    return entry;
  }

  function loadAsset(key, spec) {
    const entry = { img: null, crop: null, loaded: false, failed: false };
    assets[key] = entry;
    const queue = Array.isArray(spec.sources) ? spec.sources : [];
    let idx = 0;

    function tryNext() {
      if (idx >= queue.length) {
        entry.failed = true;
        return;
      }
      const url = queue[idx++];
      const img = new Image();
      img.onload = () => {
        const nw = img.naturalWidth || img.width;
        const nh = img.naturalHeight || img.height;
        if (nw < 16 || nh < 16) {
          tryNext();
          return;
        }

        if (spec.cleanBg || spec.additiveVfx) {
          cleanAndBakeRegion(
            img,
            0,
            0,
            nw,
            nh,
            spec.maxDim || 384,
            (bakedImg, crop) => {
              entry.img = bakedImg;
              entry.crop = crop;
              entry.loaded = true;
            },
            { additiveVfx: Boolean(spec.additiveVfx), forceVertical: Boolean(spec.forceVertical) }
          );
        } else {
          const topCrop = Math.round(nh * (spec.topCropRatio || 0));
          entry.img = img;
          entry.crop = { sx: 0, sy: topCrop, sw: nw, sh: Math.max(1, nh - topCrop) };
          entry.loaded = true;
        }
      };
      img.onerror = tryNext;
      img.src = url;
    }

    tryNext();
  }

  function preloadAll() {
    Object.entries(ASSET_SPECS).forEach(([key, spec]) => {
      if (!assets[key]) loadAsset(key, spec);
    });
    preloadObstacleAtlas();
  }

  preloadAll();

  // ==================== FONDOS PARALLAX Y PLANO MEDIO 2.5D ====================
  function drawCoverImage(ctx, img, destX, destY, destW, destH) {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;

    const imgAspect = iw / ih;
    const boxAspect = destW / Math.max(1, destH);
    let drawW = destW;
    let drawH = destH;
    let ox = destX;
    let oy = destY;

    if (boxAspect > imgAspect) {
      drawH = destW / imgAspect;
      oy = destY + (destH - drawH) * 0.5;
    } else {
      drawW = destH * imgAspect;
      ox = destX + (destW - drawW) * 0.5;
    }

    ctx.drawImage(img, ox, oy, drawW, drawH);
  }

  function drawMirroredParallaxBg(ctx, entry, cameraX, viewW, drawH, parallax = 0.16) {
    if (!entry || !entry.loaded || !entry.img || !entry.crop) return false;
    const img = entry.img;
    const crop = entry.crop;
    const aspect = crop.sw / Math.max(1, crop.sh);
    const tileW = Math.max(viewW, Math.round(drawH * aspect));
    const scrollX = cameraX * parallax;
    const startCol = Math.floor(scrollX / tileW) - 1;
    const endCol = startCol + Math.ceil(viewW / tileW) + 2;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    for (let c = startCol; c <= endCol; c++) {
      const dx = Math.round(c * tileW - scrollX);
      const flipped = ((c % 2) + 2) % 2 === 1;
      if (flipped) {
        ctx.save();
        ctx.translate(dx + tileW + 1, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, tileW + 2, drawH);
        ctx.restore();
      } else {
        ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, dx - 1, 0, tileW + 2, drawH);
      }
    }

    ctx.restore();
    return true;
  }

  function drawMidgroundDepthLayer(ctx, cameraX, viewW, floorY, isAstral, accent) {
    const span = 3520;
    const t = state.time;

    ctx.save();
    for (const st of state.bgStructures) {
      const rawX = (((st.x - cameraX * st.parallax) % span) + span) % span - 160;
      if (rawX + st.w < -40 || rawX > viewW + 40) continue;

      const topY = floorY - st.h;
      const bodyGrad = ctx.createLinearGradient(rawX, topY, rawX + st.w, floorY);
      if (isAstral) {
        bodyGrad.addColorStop(0, "rgba(28, 12, 58, 0.42)");
        bodyGrad.addColorStop(1, "rgba(10, 4, 24, 0.65)");
      } else {
        bodyGrad.addColorStop(0, "rgba(8, 30, 58, 0.42)");
        bodyGrad.addColorStop(1, "rgba(3, 14, 30, 0.68)");
      }

      ctx.fillStyle = bodyGrad;
      ctx.fillRect(rawX, topY, st.w, st.h);

      ctx.fillStyle = isAstral ? "rgba(192, 132, 252, 0.14)" : "rgba(56, 189, 248, 0.14)";
      ctx.fillRect(rawX, topY, 3, st.h);

      if (st.hasPipe) {
        ctx.fillStyle = isAstral ? "rgba(42, 16, 78, 0.45)" : "rgba(10, 38, 72, 0.48)";
        ctx.fillRect(rawX - 10, topY + 18, st.w + 20, 8);
      }

      for (let k = 0; k < st.lights; k++) {
        const pulse = 0.25 + 0.2 * Math.sin(t * 2.2 + st.x * 0.01 + k * 1.7);
        ctx.fillStyle = accent;
        ctx.globalAlpha = pulse;
        ctx.fillRect(rawX + 10 + k * 14, topY + 34 + (k % 2) * 26, 7, 3);
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawDistantFishSchools(ctx, cameraX, viewW, floorY) {
    if (state.qualityTier === 0) return;
    const t = state.time;
    const span = viewW + 320;
    ctx.save();
    ctx.fillStyle = "rgba(14, 58, 96, 0.48)";

    for (const sc of state.fishSchools) {
      const baseRaw = (sc.x + t * sc.speed * 42 * sc.dir - cameraX * 0.22) % span;
      const bx = ((baseRaw + span) % span) - 160;
      for (let f = 0; f < sc.count; f++) {
        const fx = bx + f * 14 * -sc.dir + Math.sin(t * 2.4 + f) * 3;
        const fy = Math.min(floorY - 40, sc.y + (f % 3 - 1) * 9 + Math.cos(t * 2 + f) * 3);
        ctx.beginPath();
        ctx.ellipse(fx, fy, 5.5, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(fx - sc.dir * 5, fy);
        ctx.lineTo(fx - sc.dir * 9, fy - 2.6);
        ctx.lineTo(fx - sc.dir * 9, fy + 2.6);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawAmbientEffects(ctx, cameraX, viewW, floorY, bubbles, isAstral, t) {
    ctx.save();

    if (isAstral) {
      const starStep = state.qualityTier === 0 ? 2 : 1;
      for (let i = 0; i < state.stars.length; i += starStep) {
        const s = state.stars[i];
        const tw = s.twinkle + state.time * 2.4;
        const sx = (((s.x - cameraX * s.parallax) % viewW) + viewW) % viewW;
        const alpha = 0.28 + Math.sin(tw) * 0.35;
        ctx.globalAlpha = Math.max(0.06, alpha);
        ctx.fillStyle = s.color;
        if (s.isSparkle) {
          const r = s.size * (0.85 + Math.sin(tw) * 0.35);
          ctx.fillRect(sx - r, s.y - 0.6, r * 2, 1.2);
          ctx.fillRect(sx - 0.6, s.y - r, 1.2, r * 2);
        } else {
          ctx.fillRect(sx, s.y, s.size, s.size);
        }
      }
      ctx.globalAlpha = 1;

      const shootCycle = state.time * 0.22;
      const shootFrac = shootCycle - Math.floor(shootCycle);
      if (shootFrac < 0.16) {
        const p = shootFrac / 0.16;
        const sx = viewW * (0.86 - p * 0.46);
        const sy = floorY * (0.09 + p * 0.22);
        const tailGrad = ctx.createLinearGradient(sx, sy, sx + 56, sy - 24);
        tailGrad.addColorStop(0, "rgba(255, 255, 255, 0.85)");
        tailGrad.addColorStop(1, "rgba(192, 132, 252, 0)");
        ctx.strokeStyle = tailGrad;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 56, sy - 24);
        ctx.stroke();
      }
    } else {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const rayCount = state.qualityTier === 0 ? 2 : 4;
      for (let i = 0; i < rayCount; i++) {
        const baseX =
          (((i * 420 - cameraX * 0.14) % (viewW + 420)) + (viewW + 420)) % (viewW + 420) - 210;
        const sway = Math.sin(state.time * 0.6 + i * 1.6) * 26;
        const rayGrad = ctx.createLinearGradient(baseX, 0, baseX + 90, floorY);
        rayGrad.addColorStop(0, t.rayColor || "rgba(34, 211, 238, 0.12)");
        rayGrad.addColorStop(0.65, "rgba(56, 189, 248, 0.03)");
        rayGrad.addColorStop(1, "rgba(56, 189, 248, 0)");

        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(baseX - 36, 0);
        ctx.lineTo(baseX + 52, 0);
        ctx.lineTo(baseX + 185 + sway, floorY);
        ctx.lineTo(baseX + 24 + sway, floorY);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      drawDistantFishSchools(ctx, cameraX, viewW, floorY);
    }

    const plankStep = state.qualityTier === 0 ? 2 : 1;
    for (let i = 0; i < state.plankton.length; i += plankStep) {
      const p = state.plankton[i];
      const screenX = (((p.x - cameraX * p.parallax) % viewW) + viewW) % viewW;
      const py = (((p.y + state.time * p.speedY * 44) % floorY) + floorY) % floorY;
      const screenY = py + Math.sin(p.drift + state.time * 1.5) * 4;
      ctx.fillStyle = isAstral ? (p.color === "#22d3ee" ? "#c084fc" : p.color) : p.color;
      ctx.globalAlpha = 0.34 + Math.sin(p.drift + state.time * 2.1) * 0.2;
      ctx.beginPath();
      ctx.arc(screenX, screenY, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (!isAstral && Array.isArray(bubbles)) {
      ctx.globalAlpha = 1;
      for (const b of bubbles) {
        ctx.strokeStyle = "rgba(186, 230, 253, 0.42)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
        ctx.beginPath();
        ctx.arc(b.x - b.r * 0.32, b.y - b.r * 0.32, Math.max(0.7, b.r * 0.24), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  // ==================== ABISMOS SIN FONDO 3D Y PISO CONTINUO ====================
  function applySolidFloorClip(ctx, pits, cameraX, viewW, viewH, topY) {
    if (!Array.isArray(pits) || !pits.length) return;
    const intervals = [];
    for (const pit of pits) {
      const x1 = Math.round(pit.x - cameraX);
      const x2 = Math.round(pit.x + pit.width - cameraX);
      if (x2 <= 0 || x1 >= viewW) continue;
      intervals.push([Math.max(0, x1), Math.min(viewW, x2)]);
    }
    if (!intervals.length) return;
    intervals.sort((a, b) => a[0] - b[0]);

    ctx.beginPath();
    let curX = 0;
    const h = viewH - topY + 24;
    for (const [p1, p2] of intervals) {
      if (p1 > curX) ctx.rect(curX, topY, p1 - curX, h);
      curX = Math.max(curX, p2);
    }
    if (curX < viewW) ctx.rect(curX, topY, viewW - curX, h);
    ctx.clip();
  }

  function drawAbyssPitsBack(ctx, pits, cameraX, viewW, viewH, floorY, isAstral, accent) {
    if (!Array.isArray(pits) || !pits.length) return;
    const t = state.time;

    for (const pit of pits) {
      const sx = Math.round(pit.x - cameraX);
      const pw = Math.round(pit.width);
      if (sx + pw < -50 || sx > viewW + 50) continue;

      ctx.save();
      ctx.beginPath();
      ctx.rect(sx, floorY - 2, pw, viewH - floorY + 8);
      ctx.clip();

      const pitGrad = ctx.createLinearGradient(0, floorY, 0, viewH);
      pitGrad.addColorStop(0, isAstral ? "#060212" : "#010510");
      pitGrad.addColorStop(0.55, "#000105");
      pitGrad.addColorStop(1, isAstral ? "#220636" : "#061d38");
      ctx.fillStyle = pitGrad;
      ctx.fillRect(sx, floorY, pw, viewH - floorY);

      const colSpan = 72;
      const startPillar = Math.floor((pit.x - cameraX * 0.42) / colSpan);
      const endPillar = startPillar + Math.ceil(pw / colSpan) + 2;
      for (let k = startPillar; k <= endPillar; k++) {
        const px = sx + ((((k * colSpan - (pit.x - cameraX * 0.42)) % pw) + pw) % pw);
        ctx.fillStyle = isAstral ? "rgba(32, 12, 66, 0.52)" : "rgba(6, 26, 54, 0.52)";
        ctx.fillRect(px, floorY + 6, 20, viewH - floorY);
        ctx.fillStyle = isAstral ? "rgba(192, 132, 252, 0.1)" : "rgba(34, 211, 238, 0.1)";
        ctx.fillRect(px, floorY + 6, 2, viewH - floorY);
      }

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const dangerPulse = 0.34 + Math.sin(t * 4.0 + pit.x * 0.02) * 0.16;
      const bottomGlow = ctx.createLinearGradient(0, viewH - 36, 0, viewH);
      bottomGlow.addColorStop(0, "rgba(0, 0, 0, 0)");
      bottomGlow.addColorStop(
        1,
        isAstral ? `rgba(232, 121, 249, ${dangerPulse})` : `rgba(244, 63, 94, ${dangerPulse})`
      );
      ctx.fillStyle = bottomGlow;
      ctx.fillRect(sx, viewH - 36, pw, 36);

      const mistCount = Math.max(4, Math.min(8, Math.round(pw / 90)));
      for (let m = 0; m < mistCount; m++) {
        const cyc = (t * 0.5 + m / mistCount) % 1;
        const mx = sx + ((m + 0.5) / mistCount) * pw + Math.sin(t * 2.1 + m * 1.4) * 14;
        const my = viewH - cyc * (viewH - floorY + 12);
        ctx.globalAlpha = Math.sin(cyc * Math.PI) * 0.34;
        ctx.fillStyle = m % 2 === 0 ? accent : isAstral ? "#e879f9" : "#fb7185";
        ctx.beginPath();
        ctx.arc(mx, my, 4 + cyc * 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.restore();

      if (state.frame % 12 === 0 && sx > -40 && sx + pw < viewW + 40) {
        emitWorldParticle({
          kind: "mote",
          x: pit.x + 24 + Math.random() * Math.max(10, pit.width - 48),
          y: floorY + 10,
          vx: (Math.random() - 0.5) * 0.4,
          vy: -(0.55 + Math.random() * 0.6),
          r: 2.2 + Math.random() * 1.8,
          color: isAstral ? "#e879f9" : "#38bdf8",
          alpha: 0.42,
          life: 44
        });
      }
    }
  }

  // Bordes biselados con señalización táctica en labios del abismo (lectura clara de despegue móvil)
  function drawAbyssPitEdges(ctx, pits, cameraX, viewW, viewH, floorY, isAstral, accent) {
    if (!Array.isArray(pits) || !pits.length) return;
    const edgeH = Math.max(40, viewH - floorY + 6);
    const dangerCol = isAstral ? "#e879f9" : "#fb7185";

    ctx.save();
    for (const pit of pits) {
      const leftX = Math.round(pit.x - cameraX);
      const rightX = Math.round(pit.x + pit.width - cameraX);
      if (rightX < -30 || leftX > viewW + 30) continue;

      [
        { x: leftX - 10, lipX: leftX - 14, side: -1 },
        { x: rightX, lipX: rightX, side: 1 }
      ].forEach((b) => {
        // Pilar lateral del borde del abismo
        const g = ctx.createLinearGradient(b.x, floorY, b.x + 10, floorY);
        g.addColorStop(0, "#0f172a");
        g.addColorStop(0.5, "#334155");
        g.addColorStop(1, "#020617");
        ctx.fillStyle = g;
        ctx.fillRect(b.x, floorY, 10, edgeH);

        // Labio de advertencia luminoso en la esquina exacta de salto
        ctx.fillStyle = dangerCol;
        ctx.fillRect(b.lipX, floorY - 2, 14, 4);
        ctx.fillStyle = "#fef08a";
        ctx.fillRect(b.side < 0 ? leftX - 4 : rightX, floorY - 2, 4, 4);

        // Línea vertical de profundidad
        ctx.fillStyle = accent;
        ctx.globalAlpha = 0.45;
        ctx.fillRect(b.side < 0 ? leftX - 2 : rightX, floorY + 2, 2, edgeH);
        ctx.globalAlpha = 1;
      });
    }
    ctx.restore();
  }

  function drawSeamlessFloorStrip(ctx, entry, cameraX, viewW, viewH, floorY, accentColor, pits = []) {
    if (!entry || !entry.loaded || !entry.img || !entry.crop) return false;
    const img = entry.img;
    const crop = entry.crop;
    const floorH = Math.max(76, viewH - floorY + 6);
    const aspect = crop.sw / Math.max(1, crop.sh);
    const tileW = Math.max(240, Math.round(floorH * aspect));

    const startCol = Math.floor(cameraX / tileW) - 1;
    const endCol = startCol + Math.ceil(viewW / tileW) + 2;

    ctx.save();
    applySolidFloorClip(ctx, pits, cameraX, viewW, viewH, floorY);

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    for (let c = startCol; c <= endCol; c++) {
      const dx = Math.round(c * tileW - cameraX);
      const flipped = ((c % 2) + 2) % 2 === 1;

      if (flipped) {
        ctx.save();
        ctx.translate(dx + tileW + 1, floorY);
        ctx.scale(-1, 1);
        ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, tileW + 2, floorH);
        ctx.restore();
      } else {
        ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, dx - 1, floorY, tileW + 2, floorH);
      }
    }

    const depthGrad = ctx.createLinearGradient(0, floorY + floorH * 0.42, 0, viewH);
    depthGrad.addColorStop(0, "rgba(2, 8, 18, 0)");
    depthGrad.addColorStop(1, "rgba(2, 8, 18, 0.62)");
    ctx.fillStyle = depthGrad;
    ctx.fillRect(0, floorY + floorH * 0.42, viewW, viewH - floorY);

    ctx.globalCompositeOperation = "lighter";
    const caustSpan = 135;
    const caustStart = Math.floor(cameraX / caustSpan) - 1;
    const caustEnd = caustStart + Math.ceil(viewW / caustSpan) + 2;
    for (let k = caustStart; k <= caustEnd; k++) {
      const cx = k * caustSpan - cameraX + Math.sin(state.time * 1.5 + k * 1.3) * 20;
      const cw = 42 + Math.sin(state.time * 2.2 + k) * 14;
      const ca = 0.26 + Math.sin(state.time * 2.0 + k * 0.9) * 0.14;
      ctx.fillStyle = accentColor || "#22d3ee";
      ctx.globalAlpha = Math.max(0.06, ca);
      ctx.fillRect(cx, floorY - 1, cw, 2.5);
    }

    ctx.restore();
    return true;
  }

  // ==================== PLATAFORMAS HD 2.5D Y BLOQUES PROPULSADOS DE PARKOUR ====================
  function drawPlatformsHD(ctx, platforms, cameraX, viewW, floorY, isAstral, t) {
    if (!Array.isArray(platforms) || !platforms.length) return;
    const entry = isAstral ? assets.platformAstral : assets.platformAbyss;
    const hasTex = Boolean(entry && entry.loaded && entry.img && entry.crop);
    const cubeSprite = getObstacleSprite("pit_block");
    const accent = t.floorLine || (isAstral ? "#c084fc" : "#22d3ee");
    const time = state.time;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    for (const p of platforms) {
      const sx = Math.round(p.x - cameraX);
      const pw = Math.round(p.width);
      const ph = Math.round(p.height || 14);
      if (sx + pw < -40 || sx > viewW + 40) continue;

      const anim = typeof p.spawnAnim === "number" ? Math.max(0.05, Math.min(1, p.spawnAnim)) : 1;
      const py = Math.round(p.y);
      const cx = sx + pw * 0.5;
      const cy = py + ph * 0.5;

      ctx.save();
      if (anim < 1) {
        ctx.translate(cx, cy);
        ctx.scale(anim, anim);
        ctx.translate(-cx, -cy);
        ctx.globalAlpha = anim;
      }

      // 1. Cuadraditos propulsados de parkour sobre abismos
      if (p.isPitBlock || p.style === "pit_block") {
        // Chorro propulsor inferior
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const jetH = 14 + Math.sin(time * 24 + p.baseX * 0.1) * 5;
        const jg = ctx.createLinearGradient(cx, py + ph, cx, py + ph + jetH);
        jg.addColorStop(0, "#ffffff");
        jg.addColorStop(0.45, p.moveAxis ? "#facc15" : accent);
        jg.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = jg;
        ctx.beginPath();
        ctx.moveTo(cx - pw * 0.28, py + ph - 1);
        ctx.lineTo(cx, py + ph + jetH);
        ctx.lineTo(cx + pw * 0.28, py + ph - 1);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        if (cubeSprite && cubeSprite.img) {
          ctx.drawImage(cubeSprite.img, sx - 2, py - 2, pw + 4, ph + 8);
        } else {
          const bg = ctx.createLinearGradient(sx, py, sx, py + ph + 4);
          bg.addColorStop(0, "#475569");
          bg.addColorStop(0.5, "#1e293b");
          bg.addColorStop(1, "#0f172a");
          ctx.fillStyle = bg;
          ctx.strokeStyle = p.moveAxis ? "#facc15" : accent;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          safeRoundRect(ctx, sx, py, pw, ph + 2, 4);
          ctx.fill();
          ctx.stroke();
        }

        // Labio superior brillante de aterrizaje
        ctx.fillStyle = p.moveAxis ? "#fef08a" : "#e0f2fe";
        ctx.fillRect(sx + 4, py, pw - 8, 2.2);

        // Flechas vectoriales direccionales si el bloque es móvil (lectura instantánea en móvil)
        if (p.moveAxis) {
          ctx.save();
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 1.6;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          if (p.moveAxis === "y") {
            ctx.beginPath();
            ctx.moveTo(cx - 4, py + 7);
            ctx.lineTo(cx, py + 4);
            ctx.lineTo(cx + 4, py + 7);
            ctx.moveTo(cx - 4, py + 11);
            ctx.lineTo(cx, py + 14);
            ctx.lineTo(cx + 4, py + 11);
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.moveTo(cx - 6, py + 6);
            ctx.lineTo(cx - 10, py + 9);
            ctx.lineTo(cx - 6, py + 12);
            ctx.moveTo(cx + 6, py + 6);
            ctx.lineTo(cx + 10, py + 9);
            ctx.lineTo(cx + 6, py + 12);
            ctx.stroke();
          }
          ctx.restore();
        }

        ctx.restore();
        continue;
      }

      // 2. Plataformas flotantes estándar y de Modo Furia del Jefe
      const platAccent = p.isFuryPlatform ? "#facc15" : accent;
      if (hasTex) {
        const crop = entry.crop;
        const drawH = Math.max(ph + 12, 24);
        ctx.drawImage(entry.img, crop.sx, crop.sy, crop.sw, crop.sh, sx - 3, py - 3, pw + 6, drawH);

        if (p.isFuryPlatform) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.strokeStyle = "#facc15";
          ctx.globalAlpha = 0.65;
          ctx.lineWidth = 2;
          ctx.beginPath();
          safeRoundRect(ctx, sx, py, pw, ph, 4);
          ctx.stroke();
          ctx.restore();
        }
      } else {
        const pg = ctx.createLinearGradient(sx, py, sx, py + ph);
        pg.addColorStop(0, "#334155");
        pg.addColorStop(1, "#0f172a");
        ctx.fillStyle = pg;
        ctx.strokeStyle = platAccent;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        safeRoundRect(ctx, sx, py, pw, ph, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = platAccent;
        ctx.fillRect(sx + 6, py + 1, pw - 12, 2.5);
      }

      ctx.restore();
    }

    ctx.restore();
  }

  // ==================== PORTAL DE ARENA DEL JEFE FINAL ====================
  function drawBossGate(ctx, gateScreenX, floorY, isAstral) {
    const pulse = 0.55 + Math.sin(state.time * 5.2) * 0.28;
    const outerCol = isAstral ? "rgba(217, 70, 239," : "rgba(244, 63, 94,";
    const coreCol = isAstral ? "#f5d0fe" : "#fecdd3";
    const accentCol = isAstral ? "#e879f9" : "#fb7185";

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    const grad = ctx.createLinearGradient(gateScreenX - 40, 0, gateScreenX + 40, 0);
    grad.addColorStop(0, `${outerCol} 0)`);
    grad.addColorStop(0.5, `${outerCol} ${pulse * 0.36})`);
    grad.addColorStop(1, `${outerCol} 0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(gateScreenX - 40, 0, 80, floorY);

    ctx.fillStyle = accentCol;
    ctx.globalAlpha = pulse * 0.85;
    ctx.fillRect(gateScreenX - 2.5, 0, 5, floorY);

    ctx.fillStyle = coreCol;
    ctx.globalAlpha = pulse;
    ctx.fillRect(gateScreenX - 1, 0, 2, floorY);

    for (let i = 0; i < 6; i++) {
      const cyc = (state.time * 0.65 + i * 0.166) % 1;
      const py = floorY - cyc * (floorY - 20);
      ctx.strokeStyle = accentCol;
      ctx.globalAlpha = Math.sin(cyc * Math.PI) * 0.72;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.ellipse(gateScreenX, py, 16 + Math.sin(cyc * 6) * 4, 4.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  // ==================== PANTALLA DE INICIO: LABORATORIO SUBMARINO ====================
  function drawHubLaboratory(ctx, viewW, viewH, floorY, bubbles) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const hub = assets.hubLab;
    if (hub && hub.loaded && hub.img) {
      drawCoverImage(ctx, hub.img, 0, 0, viewW, viewH);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, viewH);
      grad.addColorStop(0, "#051b38");
      grad.addColorStop(1, "#020a18");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const pulse = 0.78 + Math.sin(state.time * 1.6) * 0.16;
    const cx = viewW * 0.5;
    const pedestalY = viewH * 0.805;

    const beam = ctx.createLinearGradient(cx, 0, cx, pedestalY);
    beam.addColorStop(0, `rgba(103, 232, 249, ${0.15 * pulse})`);
    beam.addColorStop(0.55, `rgba(34, 211, 238, ${0.06 * pulse})`);
    beam.addColorStop(1, "rgba(34, 211, 238, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(cx - viewW * 0.08, 0);
    ctx.lineTo(cx + viewW * 0.08, 0);
    ctx.lineTo(cx + viewW * 0.17, pedestalY);
    ctx.lineTo(cx - viewW * 0.17, pedestalY);
    ctx.closePath();
    ctx.fill();

    const ringCyc = (state.time * 0.3) % 1;
    ctx.strokeStyle = "#67e8f9";
    ctx.globalAlpha = Math.sin(ringCyc * Math.PI) * 0.34;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(
      cx,
      pedestalY - ringCyc * (viewH * 0.12),
      viewW * 0.085 + ringCyc * 16,
      viewH * 0.022 + ringCyc * 3.5,
      0,
      0,
      Math.PI * 2
    );
    ctx.stroke();

    for (let i = 0; i < 12; i++) {
      const cyc = (state.time * 0.22 + i * 0.083) % 1;
      const px = cx + Math.sin(state.time * 0.7 + i * 1.7) * (viewW * 0.13);
      const py = pedestalY - cyc * (viewH * 0.5);
      ctx.globalAlpha = Math.sin(cyc * Math.PI) * 0.45;
      ctx.fillStyle = i % 3 === 0 ? "#facc15" : "#67e8f9";
      ctx.beginPath();
      ctx.arc(px, py, i % 4 === 0 ? 2.0 : 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (Array.isArray(bubbles)) {
      ctx.save();
      for (const b of bubbles) {
        if (b.x < viewW * 0.2 || b.x > viewW * 0.8 || b.y > viewH * 0.62) continue;
        ctx.strokeStyle = "rgba(186, 230, 253, 0.24)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r * 0.85, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  // ==================== RENDER PRINCIPAL UNIFICADO 2.5D ====================
  function render(
    ctx,
    cameraX,
    viewW,
    viewH,
    floorY,
    platforms,
    bubbles,
    theme,
    bossGateX,
    isHub,
    obstacles = [],
    pits = []
  ) {
    const nowSec = performance.now() * 0.001;
    const rawDt = state.lastTime > 0 ? Math.min(0.05, Math.max(0.005, nowSec - state.lastTime)) : 1 / 60;
    const dtScale = rawDt * 60;
    state.lastTime = nowSec;
    state.time = nowSec;
    state.frame++;

    if (Math.abs(cameraX - state.lastCamX) > 700) {
      clearWorldFX();
    }
    state.lastCamX = cameraX;

    const t = theme || DEFAULT_THEME;
    const inHub =
      typeof isHub === "boolean"
        ? isHub
        : Array.isArray(platforms) &&
          platforms.length === 0 &&
          typeof bossGateX === "number" &&
          bossGateX >= viewW * 6;

    if (inHub) {
      drawHubLaboratory(ctx, viewW, viewH, floorY, bubbles);
      return;
    }

    const isAstral = t.universe === "astral";
    const bgEntry = isAstral ? assets.bgAstral : assets.bgAbyss;
    const floorEntry = isAstral ? assets.floorAstral : assets.floorAbyss;
    const accent = t.floorLine || (isAstral ? "#c084fc" : "#22d3ee");

    const drewBg = drawMirroredParallaxBg(ctx, bgEntry, cameraX, viewW, floorY + 20, 0.16);
    if (!drewBg) {
      const bgGrad = ctx.createLinearGradient(0, 0, 0, floorY);
      bgGrad.addColorStop(0, t.skyTop || DEFAULT_THEME.skyTop);
      bgGrad.addColorStop(0.55, t.skyMid || DEFAULT_THEME.skyMid);
      bgGrad.addColorStop(1, t.skyBot || DEFAULT_THEME.skyBot);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, viewW, viewH);
    } else {
      ctx.save();
      ctx.fillStyle = t.skyTop || (isAstral ? "#120424" : "#041b33");
      ctx.globalAlpha = 0.22;
      ctx.fillRect(0, 0, viewW, floorY + 8);
      ctx.restore();
    }

    drawMidgroundDepthLayer(ctx, cameraX, viewW, floorY, isAstral, accent);
    drawAmbientEffects(ctx, cameraX, viewW, floorY, bubbles, isAstral, t);

    const mist = ctx.createLinearGradient(0, floorY - 105, 0, floorY + 4);
    mist.addColorStop(0, "rgba(0, 0, 0, 0)");
    mist.addColorStop(1, isAstral ? "rgba(18, 6, 38, 0.45)" : "rgba(3, 16, 34, 0.4)");
    ctx.fillStyle = mist;
    ctx.fillRect(0, floorY - 105, viewW, 109);

    const gateScreenX = (typeof bossGateX === "number" ? bossGateX : viewW * 6) - cameraX;
    if (gateScreenX > -90 && gateScreenX < viewW + 90) {
      drawBossGate(ctx, gateScreenX, floorY, isAstral);
    }

    drawAbyssPitsBack(ctx, pits, cameraX, viewW, viewH, floorY, isAstral, accent);

    ctx.save();
    applySolidFloorClip(ctx, pits, cameraX, viewW, viewH, floorY - 18);
    const glowGrad = ctx.createLinearGradient(0, floorY - 16, 0, floorY + 4);
    glowGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
    glowGrad.addColorStop(1, t.floorGlow || DEFAULT_THEME.floorGlow);
    ctx.fillStyle = glowGrad;
    ctx.fillRect(0, floorY - 16, viewW, 20);
    ctx.restore();

    const drewFloor = drawSeamlessFloorStrip(ctx, floorEntry, cameraX, viewW, viewH, floorY, accent, pits);
    if (!drewFloor) {
      ctx.save();
      applySolidFloorClip(ctx, pits, cameraX, viewW, viewH, floorY);
      ctx.fillStyle = isAstral ? "#110a26" : "#0b2545";
      ctx.fillRect(0, floorY, viewW, viewH - floorY);
      ctx.fillStyle = accent;
      ctx.fillRect(0, floorY, viewW, 2.5);
      ctx.restore();
    }

    drawAbyssPitEdges(ctx, pits, cameraX, viewW, viewH, floorY, isAstral, accent);

    drawPlatformsHD(ctx, platforms, cameraX, viewW, floorY, isAstral, t);

    if (window.WorldObstacles && typeof window.WorldObstacles.drawObstaclesHD === "function") {
      window.WorldObstacles.drawObstaclesHD(ctx, obstacles, cameraX, viewW, floorY, isAstral, {
        time: state.time,
        frame: state.frame,
        safeRoundRect,
        getObstacleSprite,
        getReadyAsset,
        emitWorldParticle
      });
    }

    stepAndDrawWorldParticles(ctx, cameraX, viewW, dtScale);
  }

  return {
    render,
    preloadAll,
    getObstacleSprite,
    clearWorldFX,
    setQualityTier
  };
})();
