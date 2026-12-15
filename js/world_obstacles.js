// js/world_obstacles.js — Renderizador HD 2.5D de los 9 Obstáculos Tácticos de STREEX v3.8 PRO
// Fix crítico: reconoce estado "erupt" (además de "active") para Columnas de Fuego y Géiseres de Agua,
// Fix telegrafiado de Martillo en estado "drop", Rejas encastradas ADENTRO del piso,
// Texturas verticales espejadas sin costuras horizontales y Compuertas Blindadas con pill ESC/DEF elevado

window.WorldObstacles = (() => {
  "use strict";

  // ==================== TEXTURA VERTICAL CONTINUA ESPEJADA (0 COSTURAS HORIZONTALES) ====================
  function drawScrollingVerticalVfx(
    ctx,
    entry,
    cx,
    topY,
    bottomY,
    width,
    scrollSpeedPxPerSec,
    dirSign = -1,
    alpha = 1,
    time = 0,
    coreColor = "#f97316"
  ) {
    if (!entry || !entry.img || !entry.crop) return false;
    const spanH = Math.max(4, bottomY - topY);
    const crop = entry.crop;
    const aspect = crop.sw / Math.max(1, crop.sh);
    const tileH = Math.max(128, Math.round(width / Math.max(0.22, aspect)));
    const doubleTileH = tileH * 2;
    const rawOff = (time * scrollSpeedPxPerSec * dirSign) % doubleTileH;
    const offset = ((rawOff % doubleTileH) + doubleTileH) % doubleTileH;

    const leftX = Math.round(cx - width * 0.5);

    ctx.save();
    ctx.beginPath();
    ctx.rect(leftX - 6, topY, width + 12, spanH);
    ctx.clip();

    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    // Núcleo continuo aditivo para ocultar cualquier variación de densidad en los bordes de la textura
    const coreW = Math.max(6, width * 0.42);
    const coreGrad = ctx.createLinearGradient(cx - coreW, 0, cx + coreW, 0);
    coreGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
    coreGrad.addColorStop(0.28, coreColor);
    coreGrad.addColorStop(0.5, "#ffffff");
    coreGrad.addColorStop(0.72, coreColor);
    coreGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(0.62, alpha * 0.52));
    ctx.fillStyle = coreGrad;
    ctx.fillRect(cx - coreW, topY, coreW * 2, spanH);
    ctx.restore();

    // Tiling vertical alternando normal y espejado (scale(1, -1)) para unión invisible
    let y = topY - doubleTileH + offset;
    let tileIndex = 0;
    const overlap = 4;

    while (y < bottomY + tileH) {
      const drawY = Math.round(y);
      const drawH = tileH + overlap;
      const flipped = tileIndex % 2 === 1;

      if (flipped) {
        ctx.save();
        ctx.translate(leftX, drawY + drawH);
        ctx.scale(1, -1);
        ctx.drawImage(entry.img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, width, drawH);
        ctx.restore();
      } else {
        ctx.drawImage(entry.img, crop.sx, crop.sy, crop.sw, crop.sh, leftX, drawY, width, drawH);
      }

      y += tileH - 2;
      tileIndex++;
    }

    ctx.restore();
    return true;
  }

  // ==================== REJA / ZÓCALO ENCASTRADO ADENTRO DEL PISO (AL RAS DE FLOORY) ====================
  function drawFloorRecessedSocket(
    ctx,
    cx,
    floorY,
    width,
    glowColor,
    intensity = 0.35,
    _sprite = null,
    safeRoundRect = null
  ) {
    const w = Math.max(34, Math.round(width));
    const halfW = w * 0.5;
    const depth = 16; // Encastrado hacia ADENTRO del piso (de floorY a floorY + 16)
    const cavityX = Math.round(cx - halfW);
    const cavityY = Math.round(floorY);

    ctx.save();

    // 1. Hueco / fosa industrial tallada adentro de la losa del piso
    ctx.fillStyle = "#020612";
    ctx.beginPath();
    if (safeRoundRect) safeRoundRect(ctx, cavityX - 3, cavityY, w + 6, depth + 2, 3);
    else ctx.rect(cavityX - 3, cavityY, w + 6, depth + 2);
    ctx.fill();

    // 2. Cámara interna luminosa DEBAJO de la reja (se ve encender desde adentro del suelo)
    if (intensity > 0.03) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const innerGlow = ctx.createRadialGradient(
        cx,
        cavityY + depth * 0.65,
        2,
        cx,
        cavityY + depth * 0.5,
        halfW * 1.08
      );
      innerGlow.addColorStop(0, "#ffffff");
      innerGlow.addColorStop(0.45, glowColor);
      innerGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.globalAlpha = Math.min(0.95, intensity);
      ctx.fillStyle = innerGlow;
      ctx.fillRect(cavityX, cavityY + 1, w, depth - 1);
      ctx.restore();
    }

    // 3. Rejilla metálica industrial encastrada dentro del hueco (barrotes verticales + travesaño)
    const barCount = Math.max(5, Math.round(w / 8));
    const step = (w - 8) / barCount;
    ctx.fillStyle = "#334155";
    for (let i = 0; i <= barCount; i++) {
      const bx = Math.round(cavityX + 4 + i * step);
      ctx.fillRect(bx - 1, cavityY + 2, 2.5, depth - 4);
    }
    // Travesaño horizontal central de la reja
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(cavityX + 2, cavityY + Math.round(depth * 0.48), w - 4, 2.5);

    // 4. Marco metálico biselado al ras exacto de floorY (1px arriba para encastre limpio)
    const rimGrad = ctx.createLinearGradient(cavityX - 4, cavityY, cavityX + w + 4, cavityY);
    rimGrad.addColorStop(0, "#1e293b");
    rimGrad.addColorStop(0.2, "#64748b");
    rimGrad.addColorStop(0.5, "#94a3b8");
    rimGrad.addColorStop(0.8, "#64748b");
    rimGrad.addColorStop(1, "#1e293b");
    ctx.fillStyle = rimGrad;
    ctx.fillRect(cavityX - 4, cavityY - 1, w + 8, 3.5);

    // Remaches laterales del encastre
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(cavityX - 3, cavityY + 3, 3, depth - 3);
    ctx.fillRect(cavityX + w, cavityY + 3, 3, depth - 3);
    ctx.fillStyle = "#475569";
    ctx.fillRect(cavityX - 3, cavityY + depth - 1, w + 6, 2);

    // 5. Halo sutil en la boca de la reja al cargar o disparar
    if (intensity > 0.25) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const lipGlow = ctx.createRadialGradient(cx, cavityY + 1, 2, cx, cavityY + 1, halfW * 1.15);
      lipGlow.addColorStop(0, "#ffffff");
      lipGlow.addColorStop(0.45, glowColor);
      lipGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.globalAlpha = Math.min(0.85, (intensity - 0.15) * 0.9);
      ctx.fillStyle = lipGlow;
      ctx.beginPath();
      ctx.ellipse(cx, cavityY + 1, halfW * 1.05, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  // ==================== EMISOR INDUSTRIAL SOLDADO AL TECHO ====================
  function drawCeilingEmitter(ctx, cx, topY, width, glowColor, intensity = 0.35, safeRoundRect = null) {
    const w = Math.max(30, Math.round(width));
    const halfW = w * 0.5;
    const h = 18;
    const y = Math.round(topY - h + 6);

    ctx.save();
    const grad = ctx.createLinearGradient(cx - halfW, y, cx + halfW, y);
    grad.addColorStop(0, "#0f172a");
    grad.addColorStop(0.5, "#475569");
    grad.addColorStop(1, "#0f172a");
    ctx.fillStyle = grad;
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    if (safeRoundRect) safeRoundRect(ctx, cx - halfW, y, w, h, 4);
    else ctx.rect(cx - halfW, y, w, h);
    ctx.fill();
    ctx.stroke();

    // Lente inferior emisor
    ctx.fillStyle = intensity > 0.3 ? glowColor : "#1e293b";
    ctx.fillRect(cx - halfW * 0.55, y + h - 4, w * 0.55, 4);

    if (intensity > 0.15) {
      ctx.globalCompositeOperation = "lighter";
      const g = ctx.createRadialGradient(cx, y + h, 1, cx, y + h, halfW * 0.95);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.5, glowColor);
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.globalAlpha = Math.min(0.9, intensity);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, y + h, halfW * 0.95, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ==================== BARRA DE TELEGRAFIADO TÁCTICO EN PISO ====================
  function drawFloorWarningBar(ctx, cx, floorY, width, color, pulseAlpha = 0.75) {
    const halfW = width * 0.5;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = pulseAlpha;

    // Franja luminosa al ras del suelo
    ctx.fillStyle = color;
    ctx.fillRect(cx - halfW, floorY - 2, width, 3);

    // Escuadras tácticas de impacto a ambos lados
    ctx.strokeStyle = "#fef08a";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx - halfW - 6, floorY - 12);
    ctx.lineTo(cx - halfW - 6, floorY - 2);
    ctx.lineTo(cx - halfW + 4, floorY - 2);
    ctx.moveTo(cx + halfW + 6, floorY - 12);
    ctx.lineTo(cx + halfW + 6, floorY - 2);
    ctx.lineTo(cx + halfW - 4, floorY - 2);
    ctx.stroke();

    ctx.restore();
  }

  // ==================== RENDER PRINCIPAL DE TODOS LOS OBSTÁCULOS HD ====================
  function drawObstaclesHD(ctx, obstacles, cameraX, viewW, floorY, isAstral, helpers = {}) {
    if (!Array.isArray(obstacles) || !obstacles.length) return;

    const time = helpers.time || 0;
    const frame = helpers.frame || 0;
    const safeRoundRect = helpers.safeRoundRect || null;
    const getObstacleSprite = helpers.getObstacleSprite || (() => null);
    const getReadyAsset = helpers.getReadyAsset || (() => null);
    const emitWorldParticle = helpers.emitWorldParticle || null;

    const fireVfx = getReadyAsset("vfxFirePillar");
    const laserVfx = getReadyAsset("vfxLaserBeam");

    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (!obs || obs.destroyed) continue;

      const rawX = obs.type === "wrecking_ball" ? obs.pivotX : obs.x;
      const sx = Math.round(rawX - cameraX);
      const ow = obs.width || (obs.radius ? obs.radius * 2 : 52);
      if (sx + ow + 180 < -80 || sx - 180 > viewW + 80) continue;

      // ---------- 1. COLUMNA TÉRMICA (QUEMADOR ENCASTRADO ADENTRO DEL PISO) ----------
      if (obs.type === "fire_burner") {
        const cx = sx + ow * 0.5;
        const isWarn = obs.state === "warn";
        const isActive = obs.state === "erupt" || obs.state === "active";
        const curH = Math.max(0, obs.currentHeight || 0);
        const accent = obs.accent || "#f97316";
        const pulse = 0.55 + 0.45 * Math.sin(time * 18);

        // Zócalo/reja encastrada dentro de la losa del piso
        drawFloorRecessedSocket(
          ctx,
          cx,
          floorY,
          ow + 6,
          isActive ? "#fb923c" : accent,
          isActive ? 0.96 : isWarn ? 0.55 + pulse * 0.35 : 0.24,
          null,
          safeRoundRect
        );

        if (isWarn) {
          drawFloorWarningBar(ctx, cx, floorY, ow + 12, "#f97316", 0.5 + pulse * 0.45);
          // Llamas previas saliendo desde la rejilla
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          const warnH = 26 + pulse * 18;
          const wg = ctx.createLinearGradient(cx, floorY, cx, floorY - warnH);
          wg.addColorStop(0, "#ffffff");
          wg.addColorStop(0.4, "#fb923c");
          wg.addColorStop(1, "rgba(249, 115, 22, 0)");
          ctx.fillStyle = wg;
          ctx.beginPath();
          ctx.moveTo(cx - ow * 0.36, floorY + 2);
          ctx.quadraticCurveTo(cx, floorY - warnH * 1.25, cx + ow * 0.36, floorY + 2);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          if (emitWorldParticle && frame % 5 === 0) {
            emitWorldParticle({
              kind: "spark",
              x: obs.x + ow * 0.5 + (Math.random() - 0.5) * ow * 0.6,
              y: floorY - 2,
              vx: (Math.random() - 0.5) * 1.2,
              vy: -(2.2 + Math.random() * 2.4),
              r: 2.2,
              color: "#fde047",
              life: 18
            });
          }
        } else if (isActive && curH > 4) {
          const topY = Math.max(-16, floorY - curH);
          const colW = Math.round(ow * 1.42);

          const drewTex = drawScrollingVerticalVfx(
            ctx,
            fireVfx,
            cx,
            topY,
            floorY + 3,
            colW,
            460,
            -1,
            0.96,
            time,
            "#f97316"
          );

          if (!drewTex) {
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            const g = ctx.createLinearGradient(cx - ow * 0.65, 0, cx + ow * 0.65, 0);
            g.addColorStop(0, "rgba(234, 88, 12, 0)");
            g.addColorStop(0.24, "rgba(249, 115, 22, 0.86)");
            g.addColorStop(0.5, "#fef9c3");
            g.addColorStop(0.76, "rgba(249, 115, 22, 0.86)");
            g.addColorStop(1, "rgba(234, 88, 12, 0)");
            ctx.fillStyle = g;
            ctx.fillRect(cx - ow * 0.65, topY, ow * 1.3, floorY + 3 - topY);
            ctx.restore();
          }

          if (emitWorldParticle && frame % 3 === 0) {
            emitWorldParticle({
              kind: "spark",
              x: obs.x + ow * 0.5 + (Math.random() - 0.5) * ow * 0.7,
              y: floorY - Math.random() * Math.min(curH, 180),
              vx: (Math.random() - 0.5) * 1.6,
              vy: -(3.5 + Math.random() * 3.2),
              r: 2.4,
              color: Math.random() < 0.5 ? "#fef08a" : "#fb923c",
              life: 20
            });
          }
        } else {
          // Llama piloto sutil saliendo de la rejilla en estado idle
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          const ph = 9 + Math.sin(time * 9 + i) * 3;
          const pg = ctx.createRadialGradient(cx, floorY, 1, cx, floorY - ph * 0.4, ph);
          pg.addColorStop(0, "#fef08a");
          pg.addColorStop(0.55, "#f97316");
          pg.addColorStop(1, "rgba(249, 115, 22, 0)");
          ctx.fillStyle = pg;
          ctx.beginPath();
          ctx.arc(cx, floorY - 2, ph, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        continue;
      }

      // ---------- 2. GÉISER PRESURIZADO DE AGUA (REJA ENCASTRADA ADENTRO DEL PISO) ----------
      if (obs.type === "geyser") {
        const cx = sx + ow * 0.5;
        const isWarn = obs.state === "warn";
        const isActive = obs.state === "erupt" || obs.state === "active";
        const curH = Math.max(0, obs.currentHeight || 0);
        const accent = obs.accent || (isAstral ? "#e879f9" : "#38bdf8");
        const pulse = 0.55 + 0.45 * Math.sin(time * 16);

        drawFloorRecessedSocket(
          ctx,
          cx,
          floorY,
          ow + 6,
          accent,
          isActive ? 0.94 : isWarn ? 0.5 + pulse * 0.35 : 0.22,
          null,
          safeRoundRect
        );

        if (isWarn) {
          drawFloorWarningBar(ctx, cx, floorY, ow + 10, accent, 0.48 + pulse * 0.42);
          // Burbujeo presurizado previo saliendo de la rejilla
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          const warnH = 22 + pulse * 14;
          const wg = ctx.createLinearGradient(cx, floorY, cx, floorY - warnH);
          wg.addColorStop(0, "#ffffff");
          wg.addColorStop(0.45, accent);
          wg.addColorStop(1, "rgba(56, 189, 248, 0)");
          ctx.fillStyle = wg;
          ctx.beginPath();
          ctx.moveTo(cx - ow * 0.34, floorY + 2);
          ctx.quadraticCurveTo(cx, floorY - warnH * 1.2, cx + ow * 0.34, floorY + 2);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          if (emitWorldParticle && frame % 4 === 0) {
            emitWorldParticle({
              kind: "mote",
              x: obs.x + ow * 0.5 + (Math.random() - 0.5) * ow * 0.55,
              y: floorY - 2,
              vx: (Math.random() - 0.5) * 1.1,
              vy: -(2.4 + Math.random() * 2.2),
              r: 3 + Math.random() * 2,
              color: "#e0f2fe",
              alpha: 0.72,
              life: 24
            });
          }
        } else if (isActive && curH > 4) {
          const topY = Math.max(-16, floorY - curH);
          ctx.save();
          ctx.globalCompositeOperation = "lighter";

          const jetW = ow * 1.05;
          const jg = ctx.createLinearGradient(cx - jetW * 0.5, 0, cx + jetW * 0.5, 0);
          jg.addColorStop(0, "rgba(0, 0, 0, 0)");
          jg.addColorStop(0.2, accent);
          jg.addColorStop(0.5, "#ffffff");
          jg.addColorStop(0.8, accent);
          jg.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.globalAlpha = 0.9;
          ctx.fillStyle = jg;
          ctx.fillRect(cx - jetW * 0.5, topY, jetW, floorY + 3 - topY);

          // Vetas ascendentes de agua a presión
          ctx.strokeStyle = "#e0f2fe";
          ctx.lineWidth = 2.2;
          for (let r = 0; r < 6; r++) {
            const cyc = (time * 3.1 + r * 0.17) % 1;
            const ry = floorY - cyc * (floorY - topY);
            ctx.globalAlpha = (1 - cyc * 0.7) * 0.8;
            ctx.beginPath();
            ctx.ellipse(cx, ry, jetW * 0.44, 5.5, 0, 0, Math.PI * 2);
            ctx.stroke();
          }

          // Espuma en la boca de la reja
          const baseFoam = ctx.createRadialGradient(cx, floorY, 2, cx, floorY - 4, jetW * 0.72);
          baseFoam.addColorStop(0, "#ffffff");
          baseFoam.addColorStop(0.5, accent);
          baseFoam.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.globalAlpha = 0.85;
          ctx.fillStyle = baseFoam;
          ctx.beginPath();
          ctx.ellipse(cx, floorY - 2, jetW * 0.68, 12, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          if (emitWorldParticle && frame % 3 === 0) {
            emitWorldParticle({
              kind: "mote",
              x: obs.x + ow * 0.5 + (Math.random() - 0.5) * ow * 0.65,
              y: floorY - Math.random() * Math.min(curH, 200),
              vx: (Math.random() - 0.5) * 1.8,
              vy: -(4.4 + Math.random() * 3.2),
              r: 3.0,
              color: "#bae6fd",
              alpha: 0.82,
              life: 18
            });
          }
        }
        continue;
      }

      // ---------- 3. BARRERA LÁSER (EMISOR EN TECHO + RECEPTOR ENCASTRADO EN PISO) ----------
      if (obs.type === "laser_gate") {
        const cx = sx + ow * 0.5;
        const topY = obs.topY || 16;
        const bottomY = obs.bottomY || floorY;
        const isWarn = obs.state === "warn";
        const isActive = obs.state === "active" || obs.state === "erupt";
        const accent = obs.accent || (isAstral ? "#e879f9" : "#f43f5e");
        const pulse = 0.5 + 0.5 * Math.sin(time * 22);

        drawCeilingEmitter(
          ctx,
          cx,
          topY,
          Math.max(36, ow + 14),
          accent,
          isActive ? 1.0 : isWarn ? 0.6 + pulse * 0.35 : 0.2,
          safeRoundRect
        );

        // Si el láser termina sobre suelo sólido (no sobre un abismo), encastra el receptor en el piso
        if (bottomY <= floorY + 6) {
          drawFloorRecessedSocket(
            ctx,
            cx,
            floorY,
            Math.max(38, ow + 16),
            accent,
            isActive ? 0.95 : isWarn ? 0.5 + pulse * 0.35 : 0.16,
            null,
            safeRoundRect
          );
        }

        if (isWarn) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.strokeStyle = accent;
          ctx.globalAlpha = 0.45 + pulse * 0.5;
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.moveTo(cx, topY + 4);
          ctx.lineTo(cx, bottomY);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();

          if (bottomY <= floorY + 6) {
            drawFloorWarningBar(ctx, cx, floorY, Math.max(36, ow + 14), accent, 0.5 + pulse * 0.45);
          }
        } else if (isActive) {
          const beamW = Math.max(26, ow * 1.35);
          const drewTex = drawScrollingVerticalVfx(
            ctx,
            laserVfx,
            cx,
            topY + 4,
            bottomY + 2,
            beamW,
            520,
            1,
            0.96,
            time,
            accent
          );

          if (!drewTex) {
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            const lg = ctx.createLinearGradient(cx - beamW * 0.5, 0, cx + beamW * 0.5, 0);
            lg.addColorStop(0, "rgba(0, 0, 0, 0)");
            lg.addColorStop(0.26, accent);
            lg.addColorStop(0.5, "#ffffff");
            lg.addColorStop(0.74, accent);
            lg.addColorStop(1, "rgba(0, 0, 0, 0)");
            ctx.fillStyle = lg;
            ctx.fillRect(cx - beamW * 0.5, topY + 4, beamW, bottomY - topY);
            ctx.restore();
          }
        }
        continue;
      }

      // ---------- 4. MARTILLO TITÁN ----------
      if (obs.type === "hammer") {
        const cx = sx + ow * 0.5;
        const headY = Math.round(obs.y || 26);
        const headH = obs.headHeight || 54;
        const accent = obs.accent || "#fb923c";
        const sprite = getObstacleSprite("hammer");

        if (obs.state === "warn" || obs.state === "drop" || obs.state === "slam") {
          const pulse = 0.55 + 0.45 * Math.sin(time * 24);
          drawFloorWarningBar(ctx, cx, floorY, ow + 10, accent, 0.5 + pulse * 0.45);
        }

        // Pistón hidráulico superior
        ctx.save();
        const rodW = Math.max(12, Math.round(ow * 0.24));
        const rodGrad = ctx.createLinearGradient(cx - rodW * 0.5, 0, cx + rodW * 0.5, 0);
        rodGrad.addColorStop(0, "#1e293b");
        rodGrad.addColorStop(0.5, "#94a3b8");
        rodGrad.addColorStop(1, "#0f172a");
        ctx.fillStyle = rodGrad;
        ctx.fillRect(cx - rodW * 0.5, 0, rodW, Math.max(8, headY + 6));

        if (sprite && sprite.img) {
          ctx.drawImage(sprite.img, sx - 4, headY - 4, ow + 8, headH + 8);
        } else {
          const hg = ctx.createLinearGradient(sx, headY, sx, headY + headH);
          hg.addColorStop(0, "#475569");
          hg.addColorStop(0.5, "#1e293b");
          hg.addColorStop(1, "#0f172a");
          ctx.fillStyle = hg;
          ctx.strokeStyle = accent;
          ctx.lineWidth = 2;
          ctx.beginPath();
          if (safeRoundRect) safeRoundRect(ctx, sx, headY, ow, headH, 6);
          else ctx.rect(sx, headY, ow, headH);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = accent;
          ctx.fillRect(sx + 6, headY + headH - 7, ow - 12, 4);
        }
        ctx.restore();
        continue;
      }

      // ---------- 5. DISCO GIRATORIO ----------
      if (obs.type === "saw_disc") {
        const cx = Math.round(obs.x - cameraX);
        const cy = Math.round(obs.y);
        const r = obs.radius || 26;
        const accent = obs.accent || "#22d3ee";
        const sprite = getObstacleSprite("saw_disc");

        // Riel guía
        ctx.save();
        ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        if (obs.mode === "rail_sweep") {
          const bx = Math.round((obs.baseX || obs.x) - cameraX);
          const span = obs.sweepRange || 120;
          ctx.moveTo(bx - span, cy);
          ctx.lineTo(bx + span, cy);
        } else {
          ctx.moveTo(cx, obs.minY || 56);
          ctx.lineTo(cx, obs.maxY || floorY - r);
        }
        ctx.stroke();

        ctx.translate(cx, cy);
        ctx.rotate(obs.angle || 0);

        if (sprite && sprite.img) {
          ctx.drawImage(sprite.img, -r - 4, -r - 4, (r + 4) * 2, (r + 4) * 2);
        } else {
          ctx.fillStyle = "#334155";
          ctx.strokeStyle = accent;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#e2e8f0";
          for (let t = 0; t < 8; t++) {
            const ang = (t * Math.PI * 2) / 8;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang - 0.16) * (r - 3), Math.sin(ang - 0.16) * (r - 3));
            ctx.lineTo(Math.cos(ang) * (r + 5), Math.sin(ang) * (r + 5));
            ctx.lineTo(Math.cos(ang + 0.16) * (r - 3), Math.sin(ang + 0.16) * (r - 3));
            ctx.closePath();
            ctx.fill();
          }

          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        continue;
      }

      // ---------- 6. COMPUERTA BLINDADA (CON PILL ESC/DEF ELEVADO +10PX, 0 EMOJIS) ----------
      if (obs.type === "destructible_wall") {
        const w = obs.width || 52;
        const gateY = obs.gateY !== undefined ? obs.gateY : Math.max(0, floorY - 150);
        const gateH = obs.gateHeight || floorY - gateY;
        const accent = obs.accent || "#22d3ee";
        const sprite = getObstacleSprite("destructible_wall");
        const cx = sx + w * 0.5;

        ctx.save();

        // Columna de sellado superior hasta el techo
        if (gateY > 0) {
          const topGrad = ctx.createLinearGradient(sx, 0, sx + w, 0);
          topGrad.addColorStop(0, "#0f172a");
          topGrad.addColorStop(0.5, "#1e293b");
          topGrad.addColorStop(1, "#020617");
          ctx.fillStyle = topGrad;
          ctx.fillRect(sx + 6, 0, w - 12, gateY + 6);
          ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
          ctx.lineWidth = 1.2;
          ctx.strokeRect(sx + 6, 0, w - 12, gateY + 6);
        }

        // Cuerpo principal de la compuerta
        if (sprite && sprite.img) {
          ctx.drawImage(sprite.img, sx - 4, gateY - 4, w + 8, gateH + 8);
        } else {
          const wg = ctx.createLinearGradient(sx, gateY, sx + w, gateY);
          wg.addColorStop(0, "#1e293b");
          wg.addColorStop(0.5, "#475569");
          wg.addColorStop(1, "#0f172a");
          ctx.fillStyle = wg;
          ctx.strokeStyle = accent;
          ctx.lineWidth = 2;
          ctx.beginPath();
          if (safeRoundRect) safeRoundRect(ctx, sx, gateY, w, gateH, 4);
          else ctx.rect(sx, gateY, w, gateH);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = accent;
          ctx.globalAlpha = 0.72;
          ctx.fillRect(cx - 3, gateY + 14, 6, gateH - 28);
          ctx.globalAlpha = 1;
        }

        if (obs.hitFlash > 0) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.fillStyle = "#ffffff";
          ctx.globalAlpha = Math.min(0.65, obs.hitFlash * 0.08);
          ctx.fillRect(sx, gateY, w, gateH);
          ctx.restore();
        }

        // Barrera de escudo energético frontal cuando quedan capas
        if ((obs.shields || 0) > 0) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.strokeStyle = "#38bdf8";
          ctx.lineWidth = 2.6;
          ctx.globalAlpha = 0.68 + Math.sin(time * 8) * 0.22;
          ctx.beginPath();
          if (safeRoundRect) safeRoundRect(ctx, sx - 4, gateY - 2, w + 8, gateH + 4, 6);
          else ctx.rect(sx - 4, gateY - 2, w + 8, gateH + 4);
          ctx.stroke();
          ctx.restore();
        }

        // Barra de vida + pill táctico elevado (+10px)
        const barW = Math.max(64, w + 18);
        const barX = Math.round(cx - barW * 0.5);
        const barY = Math.max(38, gateY - 16);
        const hpRatio = Math.max(0, Math.min(1, (obs.hp || 0) / Math.max(1, obs.maxHp || 1)));

        ctx.fillStyle = "rgba(2, 8, 22, 0.88)";
        ctx.fillRect(barX - 1, barY - 1, barW + 2, 8);
        ctx.fillStyle = (obs.shields || 0) > 0 ? "#38bdf8" : "#fb923c";
        ctx.fillRect(barX, barY, Math.round(barW * hpRatio), 6);

        const armorPct = Math.round((obs.armor || 0) * 100);
        const pillTxt =
          (obs.shields || 0) > 0
            ? `ESC x${obs.shields} · DEF ${armorPct}%`
            : `DEF ${armorPct}%`;
        ctx.font = '800 9px "Rajdhani", sans-serif';
        const txtW = Math.ceil(ctx.measureText(pillTxt).width) + 12;
        const pillX = Math.round(cx - txtW * 0.5);
        const pillY = barY - 22;

        ctx.fillStyle = "rgba(4, 16, 36, 0.94)";
        ctx.strokeStyle = (obs.shields || 0) > 0 ? "#38bdf8" : "#facc15";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        if (safeRoundRect) safeRoundRect(ctx, pillX, pillY, txtW, 14, 7);
        else ctx.rect(pillX, pillY, txtW, 14);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#f8fafc";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(pillTxt, cx, pillY + 7.5);

        ctx.restore();
        continue;
      }

      // ---------- 7. BOLA DE DEMOLICIÓN ----------
      if (obs.type === "wrecking_ball") {
        const px = Math.round(obs.pivotX - cameraX);
        const py = Math.round(obs.pivotY || 14);
        const bx = Math.round(obs.x - cameraX);
        const by = Math.round(obs.y);
        const r = obs.radius || 28;
        const sprite = getObstacleSprite("wrecking_ball");

        ctx.save();
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(bx, by);
        ctx.stroke();

        ctx.fillStyle = "#475569";
        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.fill();

        if (sprite && sprite.img) {
          ctx.drawImage(sprite.img, bx - r - 4, by - r - 4, (r + 4) * 2, (r + 4) * 2);
        } else {
          const bg = ctx.createRadialGradient(bx - r * 0.3, by - r * 0.3, 4, bx, by, r);
          bg.addColorStop(0, "#64748b");
          bg.addColorStop(0.6, "#1e293b");
          bg.addColorStop(1, "#020617");
          ctx.fillStyle = bg;
          ctx.strokeStyle = obs.accent || "#fb923c";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(bx, by, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
        continue;
      }

      // ---------- 8. PINCHES DE PISO (ENCASTRADOS EN LA BASE DEL SUELO) ----------
      if (obs.type === "floor_spikes") {
        const w = obs.width || 96;
        const h = obs.height || 24;
        const accent = obs.accent || (isAstral ? "#e879f9" : "#f43f5e");
        const sprite = getObstacleSprite("floor_spikes");

        ctx.save();
        // Base encastrada en el piso
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(sx - 2, floorY - 1, w + 4, 8);
        ctx.fillStyle = "#475569";
        ctx.fillRect(sx - 2, floorY - 1, w + 4, 2.5);

        if (sprite && sprite.img) {
          ctx.drawImage(sprite.img, sx, floorY - h, w, h + 2);
        } else {
          const count = Math.max(4, Math.floor(w / 16));
          const step = w / count;
          for (let k = 0; k < count; k++) {
            const x1 = sx + k * step;
            const mid = x1 + step * 0.5;
            const x2 = x1 + step;
            ctx.fillStyle = "#cbd5e1";
            ctx.beginPath();
            ctx.moveTo(x1 + 1, floorY);
            ctx.lineTo(mid, floorY - h);
            ctx.lineTo(x2 - 1, floorY);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = accent;
            ctx.beginPath();
            ctx.moveTo(mid - 2.5, floorY - h * 0.55);
            ctx.lineTo(mid, floorY - h);
            ctx.lineTo(mid + 2.5, floorY - h * 0.55);
            ctx.closePath();
            ctx.fill();
          }
        }
        ctx.restore();
        continue;
      }

      // ---------- 9. POZO GRAVITACIONAL (MUNDO 2 ASTRAL) ----------
      if (obs.type === "gravity_well") {
        const cx = Math.round(obs.x - cameraX);
        const cy = Math.round(obs.y);
        const r = obs.radius || 96;
        const accent = obs.accent || "#a855f7";
        const sprite = getObstacleSprite("gravity_well");

        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, r);
        aura.addColorStop(0, "rgba(168, 85, 247, 0.52)");
        aura.addColorStop(0.5, "rgba(139, 92, 246, 0.18)");
        aura.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.6;
        for (let ring = 0; ring < 2; ring++) {
          const cyc = (time * 0.9 + ring * 0.5) % 1;
          const rr = r * (1 - cyc * 0.72);
          ctx.globalAlpha = cyc * 0.65;
          ctx.beginPath();
          ctx.arc(cx, cy, rr, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(time * 2.2);
        if (sprite && sprite.img) {
          ctx.drawImage(sprite.img, -28, -28, 56, 56);
        } else {
          ctx.fillStyle = "#090214";
          ctx.strokeStyle = "#e879f9";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  return {
    drawScrollingVerticalVfx,
    drawFloorRecessedSocket,
    drawObstaclesHD
  };
})();
