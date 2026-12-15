// js/player_rig.js — Motor de Rig Esquelético 2D a 60 FPS para STREEX v3.6 PRO
// Fix Backlog Integrado: Rotación Suavizada de Hombrera Delantera a 90° Arriba + Pivote Encajado (-2px) sin Quiebre,
// Estándares Mobile Action-2D: Tuck Atlético en Doble Salto, Pulso de Sobrecarga ULTI ("Furia Abisal") en Rig (0 shadowBlur),
// Recorte y Horneado Automático 4x2 de assets/img/streex_rig_parts.png (0 fugas GPU),
// Cabeza Encajada en Trapecios, Torso Musculoso en V y 2 Brazos (Gatillo + Soporte) Soldados al Arma en 360°

window.PlayerRig = (() => {
  "use strict";

  const PART_CELLS = [
    { key: "head", col: 0, row: 0 },
    { key: "torso", col: 1, row: 0 },
    { key: "pelvis", col: 2, row: 0 },
    { key: "arm_front", col: 3, row: 0 },
    { key: "arm_back", col: 0, row: 1 },
    { key: "thigh_front", col: 1, row: 1 },
    { key: "thigh_back", col: 2, row: 1 },
    { key: "lower_leg", col: 3, row: 1 }
  ];

  const rigState = {
    started: false,
    loadedCount: 0,
    ready: false,
    parts: {}
  };

  function isImgValid(entry) {
    return Boolean(
      entry &&
        entry.img &&
        entry.img.complete &&
        (entry.img.naturalWidth || entry.img.width) > 0
    );
  }

  // Limpia fondo (transparente, blanco o negro), recorta cada pieza al píxel y hornea a Image (0 canvas retenidos)
  function bakeRigCell(srcImg, sx, sy, sw, sh, maxDim, darkenFactor, onDone) {
    const scale = Math.max(sw, sh) > maxDim ? maxDim / Math.max(sw, sh) : 1;
    const w = Math.max(1, Math.round(sw * scale));
    const h = Math.max(1, Math.round(sh * scale));

    const temp = document.createElement("canvas");
    temp.width = w;
    temp.height = h;
    const tctx = temp.getContext("2d", { willReadFrequently: true });
    tctx.imageSmoothingEnabled = true;
    tctx.imageSmoothingQuality = "high";
    tctx.drawImage(srcImg, sx, sy, sw, sh, 0, 0, w, h);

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
        else if (data[p] > 208 && data[p + 1] > 208 && data[p + 2] > 208) whiteCorners++;
        else if (data[p] < 28 && data[p + 1] < 28 && data[p + 2] < 34) darkCorners++;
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
            return r > 200 && g > 200 && b > 200 && sat < 38;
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
              if (lum > 188 && sat < 44) {
                const adj =
                  data[(i - 1) * 4 + 3] === 0 ||
                  data[(i + 1) * 4 + 3] === 0 ||
                  data[(i - w) * 4 + 3] === 0 ||
                  data[(i + w) * 4 + 3] === 0;
                if (adj) {
                  data[p + 3] = Math.round(data[p + 3] * Math.max(0, (238 - lum) / 52));
                }
              }
            }
          }
        }
      }

      // Oscurecido sutil para profundidad 2.5D en extremidades traseras
      if (darkenFactor < 0.99) {
        for (let i = 0; i < total; i++) {
          const p = i * 4;
          if (data[p + 3] === 0) continue;
          data[p] = Math.round(data[p] * darkenFactor);
          data[p + 1] = Math.round(data[p + 1] * darkenFactor);
          data[p + 2] = Math.round(data[p + 2] * Math.min(1, darkenFactor + 0.04));
        }
      }

      tctx.putImageData(imgData, 0, 0);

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
      baked.onload = () => onDone({ img: baked, w: outW, h: outH, aspect: outW / Math.max(1, outH) });
      baked.onerror = () => onDone(null);
      baked.src = outCanvas.toDataURL("image/png");
    } catch (_) {
      onDone(null);
    }

    temp.width = 1;
    temp.height = 1;
    if (outCanvas !== temp) {
      outCanvas.width = 1;
      outCanvas.height = 1;
    }
  }

  function preload() {
    if (rigState.started) return;
    rigState.started = true;

    const urls = [
      "assets/img/streex_rig_parts.png",
      "assets/img/streex_rig_parts.jpg",
      "assets/img/streex_rig_parts.jpeg",
      "streex_rig_parts.png",
      "streex_rig_parts.jpg"
    ];
    let idx = 0;

    function tryNext() {
      if (idx >= urls.length) return;
      const img = new Image();
      img.onload = () => {
        const nw = img.naturalWidth || img.width;
        const nh = img.naturalHeight || img.height;
        if (nw < 200 || nh < 100) {
          idx++;
          tryNext();
          return;
        }

        const cellW = Math.floor(nw / 4);
        const cellH = Math.floor(nh / 2);
        const totalExpected = PART_CELLS.length + 1;

        const markDone = (key, baked) => {
          if (baked) rigState.parts[key] = baked;
          rigState.loadedCount++;
          if (rigState.loadedCount >= totalExpected) {
            rigState.ready =
              isImgValid(rigState.parts.head) &&
              isImgValid(rigState.parts.torso) &&
              isImgValid(rigState.parts.pelvis) &&
              isImgValid(rigState.parts.arm_front) &&
              isImgValid(rigState.parts.lower_leg);
          }
        };

        PART_CELLS.forEach((cell) => {
          bakeRigCell(
            img,
            cell.col * cellW,
            cell.row * cellH,
            cellW,
            cellH,
            240,
            1.0,
            (baked) => markDone(cell.key, baked)
          );
        });

        bakeRigCell(
          img,
          3 * cellW,
          1 * cellH,
          cellW,
          cellH,
          240,
          0.76,
          (baked) => markDone("lower_leg_back", baked)
        );
      };
      img.onerror = () => {
        idx++;
        tryNext();
      };
      img.src = urls[idx];
    }

    tryNext();
  }

  function isReady() {
    return rigState.ready;
  }

  function drawPiece(ctx, entry, x, y, drawH, pivotXNorm, pivotYNorm, angle = 0, scaleX = 1, scaleY = 1) {
    if (!isImgValid(entry)) return;
    const drawW = drawH * entry.aspect;
    ctx.save();
    ctx.translate(x, y);
    if (angle !== 0) ctx.rotate(angle);
    if (scaleX !== 1 || scaleY !== 1) ctx.scale(scaleX, scaleY);
    ctx.drawImage(entry.img, -drawW * pivotXNorm, -drawH * pivotYNorm, drawW, drawH);
    ctx.restore();
  }

  // ==================== CINEMÁTICA ESQUELÉTICA 2D A 60 FPS (HOMBRO 90° SUAVIZADO + DOBLE SALTO) ====================
  function computePose(player) {
    const t = player.idleAnimTime || 0;
    const speedRatio = Math.max(0, Math.min(1, player.moveSpeedRatio || 0));
    const isMoving = Boolean(player.onGround && Math.abs(player.vx || 0) > 0.16);
    const isAir = !player.onGround;
    const isDashing = (player.dashTimer || 0) > 0;
    const isDoubleJump = (player.doubleJumpAnimTimer || 0) > 0;
    const isCrouching = Boolean(player.isCrouching && player.onGround && !isDashing);
    const isBackpedal = Boolean(player.isBackpedaling);

    const aimAngle = typeof player.getEffectiveAimAngle === "function" ? player.getEffectiveAimAngle() : 0;
    const recoil = Math.min(9, player.weaponRecoil || 0);
    const recoilAng = player.recoilAngle || 0;

    let frontThigh = 0.22;
    let frontKnee = -0.14;
    let backThigh = -0.2;
    let backKnee = 0.16;
    let pelvisX = 0;
    let pelvisY = -27.5;
    let pelvisTilt = 0;
    let torsoAngle = 0;

    const breath = Math.sin(t * 2.1);

    if (isDashing) {
      pelvisY = -26.5;
      pelvisTilt = 0.24;
      torsoAngle = 0.28;
      frontThigh = -0.78;
      frontKnee = 0.62;
      backThigh = 0.92;
      backKnee = 0.48;
    } else if (isAir) {
      const vy = player.vy || 0;
      if (isDoubleJump) {
        // Impulso compacto atlético durante el doble salto
        const djRatio = (player.doubleJumpAnimTimer || 0) / 14;
        pelvisY = -29.5 - Math.sin(djRatio * Math.PI) * 2.2;
        pelvisTilt = -0.16 * djRatio;
        torsoAngle = 0.16 * djRatio;
        frontThigh = -1.04;
        frontKnee = 1.24;
        backThigh = -0.32;
        backKnee = 0.95;
      } else if (vy < 0) {
        pelvisY = -29;
        pelvisTilt = -0.08;
        torsoAngle = 0.06;
        frontThigh = -0.88;
        frontKnee = 1.05;
        backThigh = 0.42;
        backKnee = 0.48;
      } else {
        pelvisY = -28;
        pelvisTilt = 0.06;
        torsoAngle = 0.08;
        frontThigh = -0.34;
        frontKnee = 0.36;
        backThigh = 0.34;
        backKnee = 0.28;
      }
    } else if (isCrouching) {
      pelvisY = -21.5;
      pelvisTilt = 0.14;
      torsoAngle = 0.2;
      frontThigh = -0.68;
      frontKnee = 0.95;
      backThigh = 0.56;
      backKnee = 0.72;
    } else if (isMoving) {
      const cycle = (player.runAnimTime || 0) * (Math.PI * 0.5);
      const stride = 0.24 + speedRatio * 0.56;
      const bounce = Math.abs(Math.sin(cycle)) * (1.2 + speedRatio * 2.8);

      const sF = Math.sin(cycle);
      const cF = Math.cos(cycle);
      const sB = Math.sin(cycle + Math.PI);
      const cB = Math.cos(cycle + Math.PI);

      frontThigh = -sF * stride + 0.04;
      frontKnee = Math.max(0.06, (cF + 0.45) * (0.38 + speedRatio * 0.62));

      backThigh = -sB * stride + 0.04;
      backKnee = Math.max(0.06, (cB + 0.45) * (0.38 + speedRatio * 0.62));

      pelvisY = -27.5 - bounce;
      pelvisTilt = Math.sin(cycle * 2) * 0.04 + (isBackpedal ? -0.06 : 0.08) * speedRatio;
      torsoAngle = (isBackpedal ? -0.1 : 0.15) * speedRatio + Math.sin(cycle * 2) * 0.025;
    } else {
      pelvisY = -27.5 + breath * 0.75;
      pelvisTilt = breath * 0.015;
      torsoAngle = breath * 0.022;
      frontThigh = 0.22 + breath * 0.012;
      frontKnee = -0.12;
      backThigh = -0.22 - breath * 0.012;
      backKnee = 0.14;
    }

    const aimTorsoFollow = Math.max(-0.28, Math.min(0.24, aimAngle * 0.28));
    const finalTorsoAngle = torsoAngle + aimTorsoFollow - recoilAng * 0.45;
    const headAngle = Math.max(-0.52, Math.min(0.42, aimAngle * 0.46)) + breath * 0.02;

    const waistX = pelvisX;
    const waistY = pelvisY - 1.5;
    const cosT = Math.cos(finalTorsoAngle);
    const sinT = Math.sin(finalTorsoAngle);

    const toTorsoWorld = (lx, ly) => ({
      x: waistX + lx * cosT - ly * sinT,
      y: waistY + lx * sinT + ly * cosT
    });

    // Fix Backlog v3.6: amortiguación suave de rotación en hombrera delantera al apuntar 90° arriba
    // y pivote acercado ~2px hacia el torso para mantener una silueta sólida sin quiebre
    const rawArmAngle = aimAngle - recoilAng;
    let visualArmAngle = rawArmAngle;
    let upTuck = 0;
    if (rawArmAngle < -0.68) {
      const excess = -0.68 - rawArmAngle;
      visualArmAngle = -0.68 - excess * 0.64;
      upTuck = Math.min(1, excess / 0.9);
    }

    const neck = toTorsoWorld(2.2, -21.2);
    const frontShoulder = toTorsoWorld(-6.0 + upTuck * 1.4, -18.8 + upTuck * 0.6);
    const backShoulder = toTorsoWorld(9.4, -18.2);

    // Brazo delantero (hombrera cian grande + bíceps trabado) soldado 1:1 al gatillo del arma
    const frontArmH = 27.0;
    const frontArmScaleX = 1.14;
    const frontArmEntry = rigState.parts.arm_front;
    const frontArmW = (frontArmEntry ? frontArmH * frontArmEntry.aspect : 27) * frontArmScaleX;
    const fPivotX = 0.4;
    const fPivotY = 0.22;
    const fHandX = 0.86;
    const fHandY = 0.72;
    const fOffX = (fHandX - fPivotX) * frontArmW;
    const fOffY = (fHandY - fPivotY) * frontArmH;

    const cosV = Math.cos(visualArmAngle);
    const sinV = Math.sin(visualArmAngle);
    const cosAim = Math.cos(aimAngle);
    const sinAim = Math.sin(aimAngle);

    const handX = frontShoulder.x + (fOffX * cosV - fOffY * sinV) - cosAim * (recoil * 0.72);
    const handY = frontShoulder.y + (fOffX * sinV + fOffY * cosV) - sinAim * (recoil * 0.72);

    // Mano izquierda de soporte alineada al guardamanos del arma en el ángulo real de disparo (360°)
    const foreX = handX + cosAim * 13.5;
    const foreY = handY + sinAim * 13.5;

    const backArmH = 25.5;
    const backArmEntry = rigState.parts.arm_back;
    const backArmW = backArmEntry ? backArmH * backArmEntry.aspect : 25.5;
    const bPivotX = 0.24;
    const bPivotY = 0.18;
    const bPalmX = 0.82;
    const bPalmY = 0.74;
    const bOffX = (bPalmX - bPivotX) * backArmW;
    const bOffY = (bPalmY - bPivotY) * backArmH;
    const bNaturalAng = Math.atan2(bOffY, bOffX);
    const bNaturalLen = Math.hypot(bOffX, bOffY) || 18;

    const bDx = foreX - backShoulder.x;
    const bDy = foreY - backShoulder.y;
    const bDist = Math.hypot(bDx, bDy) || bNaturalLen;
    const backArmAngle = Math.atan2(bDy, bDx) - bNaturalAng;
    const backArmScale = Math.max(0.88, Math.min(1.24, bDist / bNaturalLen));

    return {
      pelvisX,
      pelvisY,
      pelvisTilt,
      waistX,
      waistY,
      torsoAngle: finalTorsoAngle,
      neck,
      headAngle,
      frontShoulder,
      backShoulder,
      frontArmH,
      frontArmScaleX,
      backArmH,
      armAngle: visualArmAngle,
      backArmAngle,
      backArmScale,
      handX,
      handY,
      aimAngle,
      recoil,
      frontThigh,
      frontKnee,
      backThigh,
      backKnee
    };
  }

  function getWeaponMount(player, wpn) {
    const pose = computePose(player);
    const type = wpn ? wpn.type : "single";
    const lenBonus = type === "lightning" ? 5 : type === "shotgun" ? 4 : type === "bomb" ? 2 : 0;
    return {
      x: pose.handX,
      y: pose.handY - 1.5,
      angle: pose.aimAngle,
      drawW: 41 + lenBonus,
      muzzleLocalX: 34 + lenBonus,
      muzzleLocalY: -1
    };
  }

  function drawLegChain(ctx, hipX, hipY, thighEntry, shinEntry, thighAng, kneeAng, isFront) {
    const thighLen = 12.0;
    const thighDrawH = 18.5;
    const shinDrawH = 20.5;

    drawPiece(
      ctx,
      thighEntry,
      hipX,
      hipY,
      thighDrawH,
      isFront ? 0.56 : 0.44,
      0.16,
      thighAng,
      1.16,
      1.0
    );

    const kneeX = hipX - Math.sin(thighAng) * thighLen;
    const kneeY = hipY + Math.cos(thighAng) * thighLen;
    const shinTotalAng = thighAng + kneeAng;

    drawPiece(
      ctx,
      shinEntry,
      kneeX,
      kneeY,
      shinDrawH,
      0.52,
      0.18,
      shinTotalAng,
      1.1,
      1.0
    );
  }

  // ==================== RENDER PRINCIPAL EN 8 CAPAS DE PROFUNDIDAD 2.5D ====================
  function draw(ctx, player, drawWeaponFn) {
    if (!rigState.ready) return false;

    const p = rigState.parts;
    const pose = computePose(player);
    const backHipX = pose.pelvisX + 5.2;
    const backHipY = pose.pelvisY + 3.4;
    const frontHipX = pose.pelvisX - 5.2;
    const frontHipY = pose.pelvisY + 3.4;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    // Capa 1: Pierna trasera (sombreada 2.5D)
    drawLegChain(
      ctx,
      backHipX,
      backHipY,
      p.thigh_back || p.thigh_front,
      p.lower_leg_back || p.lower_leg,
      pose.backThigh,
      pose.backKnee,
      false
    );

    // Capa 2: Brazo izquierdo de soporte (sosteniendo el guardamanos del arma)
    drawPiece(
      ctx,
      p.arm_back,
      pose.backShoulder.x,
      pose.backShoulder.y,
      pose.backArmH,
      0.24,
      0.18,
      pose.backArmAngle,
      pose.backArmScale,
      1.06
    );

    // Capa 3: Pelvis / cinturón táctico ancho y pantalón cargo amarillo
    drawPiece(ctx, p.pelvis, pose.pelvisX, pose.pelvisY, 21.0, 0.5, 0.34, pose.pelvisTilt, 1.18, 1.0);

    // Capa 4: Pierna delantera robusta
    drawLegChain(
      ctx,
      frontHipX,
      frontHipY,
      p.thigh_front,
      p.lower_leg,
      pose.frontThigh,
      pose.frontKnee,
      true
    );

    // Capa 5: Torso musculoso ancho en V con pecho y arnés táctico cian
    drawPiece(ctx, p.torso, pose.waistX, pose.waistY, 30.5, 0.5, 0.88, pose.torsoAngle, 1.28, 1.06);

    // Capa 6: Cabeza grande de tiburón encajada profundamente en los trapecios
    drawPiece(ctx, p.head, pose.neck.x, pose.neck.y, 28.5, 0.36, 0.76, pose.headAngle, 1.06, 1.04);

    // Capa 7: Arma equipada 360° (entre mano izquierda y brazo derecho)
    if (typeof drawWeaponFn === "function") {
      drawWeaponFn({
        x: pose.handX,
        y: pose.handY - 1.5,
        angle: pose.aimAngle,
        recoilAlreadyApplied: true
      });
    }

    // Capa 8: Brazo derecho delantero musculoso (hombrera cian grande + mano en gatillo)
    const recoilShiftX = -Math.cos(pose.aimAngle) * (pose.recoil * 0.5);
    const recoilShiftY = -Math.sin(pose.aimAngle) * (pose.recoil * 0.5);
    drawPiece(
      ctx,
      p.arm_front,
      pose.frontShoulder.x + recoilShiftX,
      pose.frontShoulder.y + recoilShiftY,
      pose.frontArmH,
      0.4,
      0.22,
      pose.armAngle,
      pose.frontArmScaleX,
      1.04
    );

    // Destello de impacto o pulso energético durante Sobrecarga ULTI ("Furia Abisal")
    const isHit = (player.hitFlashTimer || 0) > 0;
    const isUlt = (player.ultActiveTimer || 0) > 0;
    if (isHit || isUlt) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = isHit
        ? Math.min(0.65, (player.hitFlashTimer / 10) * 0.65)
        : 0.16 + Math.sin((player.idleAnimTime || 0) * 9) * 0.08;
      drawPiece(ctx, p.torso, pose.waistX, pose.waistY, 30.5, 0.5, 0.88, pose.torsoAngle, 1.28, 1.06);
      drawPiece(ctx, p.head, pose.neck.x, pose.neck.y, 28.5, 0.36, 0.76, pose.headAngle, 1.06, 1.04);
      ctx.restore();
    }

    ctx.restore();
    return true;
  }

  // Silueta luminosa rápida para las estelas de DASH
  function drawDashGhost(ctx, color, alpha) {
    if (!rigState.ready) return false;
    const p = rigState.parts;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = alpha * 0.72;
    drawPiece(ctx, p.pelvis, 0, -26.5, 21.0, 0.5, 0.34, 0.24, 1.18, 1.0);
    drawPiece(ctx, p.torso, 0, -28.0, 30.5, 0.5, 0.88, 0.28, 1.28, 1.06);
    drawPiece(ctx, p.head, 8, -48.5, 28.5, 0.36, 0.76, 0.1, 1.06, 1.04);
    drawPiece(ctx, p.arm_front, -4.5, -46.2, 27.0, 0.4, 0.22, -0.12, 1.14, 1.04);
    ctx.restore();
    return true;
  }

  preload();

  return {
    preload,
    isReady,
    computePose,
    getWeaponMount,
    draw,
    drawDashGhost
  };
})();
