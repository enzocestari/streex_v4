// js/combat.js — Módulo de Combate, Mega Rayo Abisal (ULTI), Recompensas Élite y Drops HD v3.6 PRO
// Estándares Mobile Action-2D (0 Emojis, 0 shadowBlur, Colisión Continua Anti-Túnel):
// - Ejecución del Ataque Definitivo ULTI ("Furia Abisal" — Mega Rayo Perforante + Sobrecarga)
// - Recompensas Dedicadas para Guardianes Élite (spawnEliteBurst + Poción Garantizada + Carga ULTI Extra)
// - 0% Drop de Orbe en Enemigos Comunes (20% Exclusivo en Jefes Finales)
// - Render HD en el Piso de drop_orb.png, drop_potion_hp.png y drop_potion_mp.png con Auras Animadas
// - Escudo Absorbente del Laboratorio (1->2 Capas), Géiser/Fuego Piso a Techo y Colisión Continua por Segmento

window.CombatSystem = (() => {
  "use strict";

  // ==================== GEOMETRÍA CONTINUA ANTI-TÚNEL ====================
  function closestPointOnSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    let t = 0;
    if (lenSq > 0.0001) {
      t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    }
    const cx = x1 + dx * t;
    const cy = y1 + dy * t;
    return { x: cx, y: cy, t, dist: Math.hypot(px - cx, py - cy) };
  }

  function segmentIntersectsRect(x1, y1, x2, y2, rx1, ry1, rx2, ry2, pad = 0) {
    const minX = rx1 - pad;
    const maxX = rx2 + pad;
    const minY = ry1 - pad;
    const maxY = ry2 + pad;

    const dx = x2 - x1;
    const dy = y2 - y1;
    let t0 = 0;
    let t1 = 1;

    const checks = [
      [-dx, x1 - minX],
      [dx, maxX - x1],
      [-dy, y1 - minY],
      [dy, maxY - y1]
    ];

    for (let i = 0; i < 4; i++) {
      const p = checks[i][0];
      const q = checks[i][1];
      if (Math.abs(p) < 1e-8) {
        if (q < 0) return { hit: false, t: 1, x: x2, y: y2 };
      } else {
        const r = q / p;
        if (p < 0) {
          if (r > t1) return { hit: false, t: 1, x: x2, y: y2 };
          if (r > t0) t0 = r;
        } else {
          if (r < t0) return { hit: false, t: 1, x: x2, y: y2 };
          if (r < t1) t1 = r;
        }
      }
    }

    if (t0 <= t1) {
      return { hit: true, t: t0, x: x1 + dx * t0, y: y1 + dy * t0 };
    }
    return { hit: false, t: 1, x: x2, y: y2 };
  }

  // ==================== EJECUCIÓN DEL ATAQUE DEFINITIVO: MEGA RAYO ABISAL (ULTI) ====================
  function executeUltimateBeam(rt, beamData) {
    if (!beamData) return;
    const player = rt.player;
    const x1 = beamData.originX;
    const y1 = beamData.originY;
    const ang = beamData.angle || 0;
    const beamLen = Math.max(1250, (rt.viewW || 960) + 320);
    const x2 = x1 + Math.cos(ang) * beamLen;
    const y2 = y1 + Math.sin(ang) * beamLen;
    const halfW = (beamData.width || 78) * 0.5;
    const dmg = beamData.damage || Math.round(player.totalDamage * 4.6);
    const shieldBreak = beamData.shieldBreak || 3;

    if (rt.vfx && typeof rt.vfx.spawnUltimateBeam === "function") {
      rt.vfx.spawnUltimateBeam(x1, y1, x2, y2, beamData.width || 78, "#facc15", "#22d3ee");
    } else if (rt.vfx && typeof rt.vfx.addShockwaveRing === "function") {
      rt.vfx.addShockwaveRing(x1, y1, 145, true, "#facc15");
    }

    rt.vfx.addShockwaveRing(player.centerX, player.centerY, 130, true, "#facc15");
    rt.vfx.addGroundShockwave(player.centerX, rt.floorY, 175, "#facc15", 24);
    rt.vfx.triggerShake(16);
    rt.triggerScreenFlash("#facc15", 0.32);
    rt.hitStopFrames = Math.max(rt.hitStopFrames || 0, 4);
    rt.vfx.addFloatingText(player.centerX, player.y - 38, "FURIA ABISAL", "#fde047", 1.4);
    rt.playSfx("bossFuryRevive");
    rt.playSfx("explosion", true, rt.getPanForX(x1));

    // 1. Desintegra todos los proyectiles enemigos en la trayectoria del Mega Rayo
    for (let m = rt.enemyProjectiles.length - 1; m >= 0; m--) {
      const eb = rt.enemyProjectiles[m];
      const hit = closestPointOnSegment(eb.x, eb.y, x1, y1, x2, y2);
      if (hit.dist <= halfW + (eb.radius || 10) + 12) {
        rt.vfx.spawnHitSparks(eb.x, eb.y, "#fde047", -Math.cos(ang), -Math.sin(ang), true);
        rt.enemyProjectiles.splice(m, 1);
      }
    }

    // 2. Atraviesa y arrasa a TODOS los enemigos en el haz
    for (let j = rt.enemies.length - 1; j >= 0; j--) {
      const e = rt.enemies[j];
      if (!e || e.hp <= 0) continue;
      const ecx = e.x + e.width * 0.5;
      const ecy = e.y + e.height * 0.5;
      const hit = closestPointOnSegment(ecx, ecy, x1, y1, x2, y2);
      if (hit.dist <= halfW + Math.max(e.width, e.height) * 0.52) {
        if ((e.shields || 0) > 0) {
          damageEnemy(rt, e, dmg, "#fde047", true, { shieldBreak, fromUlt: true });
        }
        if (e.hp > 0) {
          const killed = damageEnemy(rt, e, dmg, "#fde047", true, { shieldBreak, fromUlt: true });
          rt.vfx.spawnHitSparks(ecx, ecy, "#facc15", Math.cos(ang), Math.sin(ang), true);
          rt.vfx.addShockwaveRing(ecx, ecy, 62, true, "#facc15");
          if (killed) {
            rt.enemies.splice(j, 1);
          }
        }
      }
    }

    // 3. Golpea Compuertas Blindadas en el recorrido
    for (const obs of rt.obstacles) {
      if (!obs || obs.destroyed || obs.type !== "destructible_wall") continue;
      const wy1 = obs.fullHeight !== false && (obs.y || 0) <= 4 ? -60 : obs.y;
      const hitW = segmentIntersectsRect(
        x1,
        y1,
        x2,
        y2,
        obs.x,
        wy1,
        obs.x + obs.width,
        obs.y + obs.height,
        halfW * 0.65
      );
      if (hitW.hit) {
        const pseudoProj = {
          x: hitW.x,
          y: hitW.y,
          vx: Math.cos(ang) * 14,
          vy: Math.sin(ang) * 14,
          damage: dmg,
          shieldBreak,
          isPower: true,
          fromUlt: true
        };
        if ((obs.shields || 0) > 0) {
          damageDestructibleWall(rt, obs, pseudoProj);
        }
        if (!obs.destroyed) {
          damageDestructibleWall(rt, obs, pseudoProj);
        }
      }
    }

    // 4. Impacta masivamente al Jefe Final si está en línea
    const boss = rt.boss;
    if (boss && boss.hp > 0 && boss.state !== "reviving" && window.BossSystem) {
      const bcx = boss.x + boss.width * 0.5;
      const bcy = boss.y + boss.height * 0.5;
      const bossHit = closestPointOnSegment(bcx, bcy, x1, y1, x2, y2);
      if (bossHit.dist <= halfW + boss.width * 0.54) {
        window.BossSystem.hitBoss(rt, dmg, true, {
          shieldBreak,
          shieldDamageMult: 1.65,
          fromUlt: true
        });
        rt.vfx.spawnHitSparks(bcx, bcy, "#facc15", Math.cos(ang), Math.sin(ang), true);
        rt.vfx.addShockwaveRing(bcx, bcy, 96, true, "#facc15");
      }
    }
  }

  // ==================== DAÑO AL JUGADOR ====================
  function applyPlayerHit(rt, rawDamage, source) {
    const player = rt.player;
    const dealt = player.takeDamage(rawDamage, source);
    if (player.lastDamageBlockedByShield || player.lastDamageBlockedByOrb) {
      rt.vfx.spawnShieldBreak(player.centerX, player.centerY, "#60a5fa", false);
      const rem = player.labShieldLayers || 0;
      const msg = rem > 0 ? `ESCUDO BLOQUEÓ (${rem} REST.)` : "ESCUDO BLOQUEÓ";
      rt.vfx.addFloatingText(player.centerX, player.y - 20, msg, "#93c5fd", 1.15);
      rt.playSfx("shieldBreak", rt.getPanForX(player.centerX), false);
      return;
    }
    if (dealt > 0) {
      rt.playSfx("playerHit");
      rt.vfx.triggerShake(7);
      rt.triggerScreenFlash("#f43f5e", 0.18);
      rt.vfx.addFloatingText(player.centerX, player.y - 12, `-${dealt}`, "#fb7185", 1.1);
      rt.updateStageEffects();
      if (player.hp <= 0) {
        rt.endRun(false);
      }
    }
  }

  // ==================== GENERACIÓN DE BOTÍN (ORBES / POCIONES / ORO / XP) ====================
  function spawnLoot(rt, cx, cy, goldCount, xpCount, burstForce = 4.0, goldValue = 1, xpValue = 1) {
    const safeGoldVal = Math.max(1, Math.round(goldValue || 1));
    const safeXpVal = Math.max(1, Math.round(xpValue || 1));
    for (let i = 0; i < goldCount; i++) {
      const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.4;
      const spd = 1.5 + Math.random() * burstForce;
      rt.drops.push({
        type: "coin",
        value: safeGoldVal,
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.4,
        life: 1600
      });
    }
    for (let i = 0; i < xpCount; i++) {
      const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.4;
      const spd = 1.5 + Math.random() * burstForce;
      rt.drops.push({
        type: "xp",
        value: safeXpVal,
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.4,
        life: 1600
      });
    }
  }

  function spawnOrbFragmentDrop(rt, cx, cy, count = 1) {
    for (let i = 0; i < count; i++) {
      rt.drops.push({
        type: "orb_fragment",
        value: 1,
        x: cx + (Math.random() - 0.5) * 14,
        y: cy - 8,
        vx: (Math.random() - 0.5) * 3.4,
        vy: -5.8 - Math.random() * 1.2,
        life: 2800
      });
    }
    rt.vfx.addShockwaveRing(cx, cy, 74, true, "#38bdf8");
  }

  function spawnPotionDrop(rt, cx, cy, potionType) {
    const isMp = potionType === "mp";
    rt.drops.push({
      type: isMp ? "potion_mp" : "potion_hp",
      value: 1,
      x: cx,
      y: cy - 8,
      vx: (Math.random() - 0.5) * 3.2,
      vy: -5.8,
      life: 2400
    });
    rt.vfx.addFloatingText(
      cx,
      cy - 48,
      isMp ? "DROP · POCIÓN MP" : "DROP · POCIÓN HP",
      isMp ? "#a5b4fc" : "#4ade80",
      1.22
    );
    rt.vfx.addShockwaveRing(cx, cy, 78, true, isMp ? "#818cf8" : "#4ade80");
  }

  function collectRemainingVictoryDrops(rt) {
    const drops = rt.drops;
    const player = rt.player;
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      if (d.type === "coin") {
        player.gold += d.value || 1;
        rt.runGoldEarned += d.value || 1;
      } else if (d.type === "xp") {
        const xv = d.value || 1;
        rt.runXpEarned += xv;
        player.addXp(xv);
      } else if (d.type === "orb_fragment") {
        player.addOrbFragments(d.value || 1);
        rt.runFragsEarned += d.value || 1;
      } else if (d.type === "potion_hp" || d.type === "potion_mp") {
        player.addPotion(d.type === "potion_mp" ? "mp" : "hp", 1);
      }
      drops.splice(i, 1);
    }
  }

  // ==================== FÍSICA DE PLATAFORMAS MÓVILES Y 9 OBSTÁCULOS AMBIENTALES ====================
  function updateObstaclesStep(rt) {
    const player = rt.player;
    const floorY = rt.floorY;

    for (const p of rt.platforms) {
      if (typeof p.spawnAnim === "number" && p.spawnAnim < 1) {
        p.spawnAnim = Math.min(1, p.spawnAnim + 0.065);
      }
      if (p.isPitBlock && p.moveAxis) {
        const prevX = p.x;
        p.movePhase = (p.movePhase || 0) + (p.moveSpeed || 0.035);
        const offset = Math.sin(p.movePhase) * (p.moveAmp || 26);
        if (p.moveAxis === "x") {
          p.x = (p.baseX || p.x) + offset;
          p.dx = p.x - prevX;
        } else if (p.moveAxis === "y") {
          p.y = Math.max(92, Math.min(floorY - 26, (p.baseY || p.y) + offset));
          p.dx = 0;
        }
      } else {
        p.dx = 0;
      }
    }

    const px1 = player.x + 6;
    const px2 = player.x + player.width - 6;
    const py1 = player.y + 6;
    const py2 = player.y + player.height;
    const pcx = player.centerX;
    const pcy = player.centerY;

    for (const obs of rt.obstacles) {
      if (!obs || obs.destroyed) continue;
      if (obs.hitFlash > 0) obs.hitFlash--;

      const distToCam = Math.abs((obs.pivotX || obs.x) - (rt.cameraX + rt.viewW * 0.5));
      if (distToCam > rt.viewW * 1.15) continue;

      const type = obs.type;

      // 1. MARTILLO TITÁN HIDRÁULICO
      if (type === "hammer") {
        obs.phase = (obs.phase + 1) % obs.cycleFrames;
        const r = obs.phase / obs.cycleFrames;
        const prevState = obs.state;

        if (r < 0.4) {
          obs.state = "idle";
          obs.y = obs.restY;
        } else if (r < 0.56) {
          obs.state = "warn";
          obs.y = obs.restY + Math.sin(rt.simTick * 1.8) * 3;
        } else if (r < 0.65) {
          obs.state = "drop";
          const t = (r - 0.56) / 0.09;
          obs.y = obs.restY + (obs.impactY - obs.restY) * (t * t);
        } else if (r < 0.8) {
          obs.state = "hold";
          obs.y = obs.impactY;
          if (prevState === "drop") {
            const cx = obs.x + obs.width * 0.5;
            rt.vfx.addGroundShockwave(cx, floorY, 102, obs.accent || "#fb923c", 22);
            rt.vfx.spawnDebrisBurst(cx, floorY, "#94a3b8", 12);
            if (distToCam < rt.viewW * 0.65) {
              rt.vfx.triggerShake(7, 6);
              rt.playSfx("hammerSlam", rt.getPanForX(cx));
            }
          }
        } else {
          obs.state = "rise";
          const t = (r - 0.8) / 0.2;
          obs.y = obs.impactY - (obs.impactY - obs.restY) * t;
        }

        const hx1 = obs.x + 4;
        const hx2 = obs.x + obs.width - 4;
        const hy1 = obs.y + 4;
        const hy2 = obs.y + obs.headHeight;
        if (px2 > hx1 && px1 < hx2 && py2 > hy1 && py1 < hy2) {
          applyPlayerHit(rt, obs.damage, { x: obs.x + obs.width * 0.5 });
          if (rt.gameState !== "playing") return;
        }
      }

      // 2. DISCO GIRATORIO FRONTAL
      else if (type === "saw_disc") {
        obs.angle = (obs.angle || 0) + (obs.spinSpeed || 0.2);
        obs.phase = (obs.phase || 0) + (obs.oscSpeed || 0.04);

        if (obs.mode === "rail_sweep") {
          obs.x = (obs.baseX || obs.x) + Math.sin(obs.phase) * (obs.sweepRange || 115);
          obs.y = obs.maxY - 6 + Math.cos(obs.phase * 2) * 14;
        } else {
          const t = 0.5 - 0.5 * Math.cos(obs.phase);
          obs.y = obs.minY + (obs.maxY - obs.minY) * t;
        }

        if (floorY - (obs.y + obs.radius) < 18 && rt.simTick % 6 === 0 && distToCam < rt.viewW * 0.6) {
          rt.vfx.spawnHitSparks(obs.x, floorY - 3, obs.accent || "#22d3ee", -Math.cos(obs.phase), -1, false);
        }

        if (Math.hypot(pcx - obs.x, pcy - obs.y) < (obs.radius || 26) + 14) {
          applyPlayerHit(rt, obs.damage, { x: obs.x });
          if (rt.gameState !== "playing") return;
        }
      }

      // 3. BOLA DE DEMOLICIÓN ENCADENADA
      else if (type === "wrecking_ball") {
        obs.phase = (obs.phase || 0) + (obs.oscSpeed || 0.036);
        obs.theta = Math.sin(obs.phase) * (obs.maxAngle || 0.76);
        obs.x = obs.pivotX + Math.sin(obs.theta) * obs.chainLength;
        obs.y = obs.pivotY + Math.cos(obs.theta) * obs.chainLength;

        if (Math.hypot(pcx - obs.x, pcy - obs.y) < (obs.radius || 28) + 14) {
          applyPlayerHit(rt, obs.damage, { x: obs.x });
          if (rt.gameState !== "playing") return;
        }
      }

      // 4. GÉISER DE PRESIÓN / 5. COLUMNA DE FUEGO (AMBOS DE PISO A TECHO ANTI-SALTO)
      else if (type === "geyser" || type === "fire_burner") {
        obs.phase = (obs.phase + 1) % obs.cycleFrames;
        const r = obs.phase / obs.cycleFrames;
        const prevState = obs.state;
        const isFullHeight = type === "fire_burner" || type === "geyser" || obs.fullHeight !== false;

        if (r < 0.48) {
          obs.state = "idle";
          obs.currentHeight = Math.max(0, (obs.currentHeight || 0) - 22);
        } else if (r < 0.66) {
          obs.state = "warn";
          obs.currentHeight = 0;
        } else {
          obs.state = "erupt";
          const eruptRatio = (r - 0.66) / 0.34;
          if (isFullHeight) {
            const ramp =
              eruptRatio < 0.14
                ? eruptRatio / 0.14
                : eruptRatio > 0.86
                ? (1 - eruptRatio) / 0.14
                : 1;
            const targetMax = Math.max(obs.maxHeight || floorY + 24, floorY + 24);
            obs.currentHeight = Math.round(targetMax * Math.max(0, Math.min(1, ramp)));
          } else {
            const t = Math.sin(eruptRatio * Math.PI);
            obs.currentHeight = Math.round(obs.maxHeight * Math.min(1, t * 1.25));
          }
          if (prevState !== "erupt" && distToCam < rt.viewW * 0.65) {
            rt.playSfx("hazardPulse", type, rt.getPanForX(obs.x + obs.width * 0.5));
          }
        }

        if (obs.state === "erupt" && obs.currentHeight > 18) {
          const jx1 = obs.x + 4;
          const jx2 = obs.x + obs.width - 4;
          const jy1 = isFullHeight && obs.currentHeight >= floorY ? -140 : floorY - obs.currentHeight;
          if (px2 > jx1 && px1 < jx2 && py2 > jy1 && py1 < floorY) {
            if (type === "geyser") player.vy = Math.min(player.vy, -8.8);
            applyPlayerHit(rt, obs.damage, { x: obs.x + obs.width * 0.5 });
            if (rt.gameState !== "playing") return;
          }
        }
      }

      // 6. BARRERA LÁSER DUAL DE TECHO A PISO
      else if (type === "laser_gate") {
        obs.phase = (obs.phase + 1) % obs.cycleFrames;
        const r = obs.phase / obs.cycleFrames;
        const prevState = obs.state;

        if (r < 0.45) obs.state = "idle";
        else if (r < 0.66) obs.state = "warn";
        else {
          obs.state = "active";
          if (prevState !== "active" && distToCam < rt.viewW * 0.65) {
            rt.playSfx("hazardPulse", "laser_gate", rt.getPanForX(obs.x));
          }
        }

        if (obs.state === "active") {
          const cx = obs.x + (obs.width || 24) * 0.5;
          const topHitY = obs.fullHeight !== false ? -140 : obs.topY || 16;
          if (Math.abs(pcx - cx) < 18 && py2 > topHitY && py1 < (obs.bottomY || floorY)) {
            applyPlayerHit(rt, obs.damage, { x: cx });
            if (rt.gameState !== "playing") return;
          }
        }
      }

      // 7. PINCHES DE SUELO
      else if (type === "floor_spikes") {
        const sx1 = obs.x + 5;
        const sx2 = obs.x + (obs.width || 96) - 5;
        const sy1 = floorY - (obs.height || 24) + 5;
        if (px2 > sx1 && px1 < sx2 && py2 > sy1 && py1 < floorY) {
          applyPlayerHit(rt, obs.damage, { x: obs.x + obs.width * 0.5 });
          if (rt.gameState !== "playing") return;
        }
      }

      // 8. COMPUERTA BLINDADA DE PISO A TECHO
      else if (type === "destructible_wall") {
        const wx1 = obs.x;
        const wx2 = obs.x + obs.width;
        const isFullHeight = obs.fullHeight !== false && (obs.y || 0) <= 4;
        const wy1 = isFullHeight ? -260 : obs.y;
        const wy2 = obs.y + obs.height;
        if (player.x + player.width > wx1 && player.x < wx2 && py2 > wy1 && py1 < wy2) {
          if (pcx < wx1 + obs.width * 0.5) {
            player.x = wx1 - player.width;
          } else {
            player.x = wx2;
          }
          player.vx = 0;
        }
      }

      // 9. POZO GRAVITACIONAL ASTRAL
      else if (type === "gravity_well") {
        const dx = obs.x - pcx;
        const dy = obs.y - pcy;
        const dist = Math.hypot(dx, dy);
        if (dist < (obs.radius || 96) && dist > 10 && player.dashTimer <= 0) {
          const pull = (1 - dist / obs.radius) * (obs.pullStrength || 0.16);
          player.vx += (dx / dist) * pull * 1.4;
          player.vy += (dy / dist) * pull * 0.9;
        }
      }
    }
  }

  // ==================== DAÑO A COMPUERTAS BLINDADAS (DEFENSA REAL + ESCUDOS + CARGA ULTI) ====================
  function damageDestructibleWall(rt, wall, p) {
    if (!wall || wall.destroyed) return;
    const floorY = rt.floorY;
    const cx = wall.x + wall.width * 0.5;
    const gateTop = typeof wall.gateY === "number" ? wall.gateY : Math.max(46, floorY - 150);
    const gateH = wall.gateHeight || Math.max(120, floorY - gateTop);
    const coreY = gateTop + gateH * 0.5;
    const hitY = typeof p.y === "number" ? Math.max(24, Math.min(floorY - 16, p.y)) : coreY;
    const pan = rt.getPanForX(cx);
    const ultCfg = (typeof GAME_DATA !== "undefined" && GAME_DATA.ULTIMATE_CONFIG) || {};
    wall.hitFlash = 6;

    if ((wall.shields || 0) > 0) {
      const breakCount = Math.min(wall.shields, p.shieldBreak || 1);
      wall.shields -= breakCount;
      rt.vfx.spawnShieldBreak(cx, hitY, "#38bdf8", false);
      rt.vfx.addFloatingText(
        cx,
        gateTop - 28,
        wall.shields > 0 ? `ESCUDO (${wall.shields})` : "ESCUDO ROTO",
        "#67e8f9",
        1.08
      );
      rt.playSfx("shieldBreak", pan, false);
      rt.player.onEnemyShieldBroken();
      if (!p.fromUlt && typeof rt.player.addUltCharge === "function") {
        rt.player.addUltCharge(ultCfg.chargeOnShieldBreak || 4);
      }
      return;
    }

    const wallArmor = Math.max(0, Math.min(0.65, Number(wall.armor) || 0));
    const effectiveArmor = p.isPower ? wallArmor * 0.7 : wallArmor;
    const dealt = Math.max(1, Math.round((p.damage || 16) * (1 - effectiveArmor)));

    wall.hp -= dealt;
    rt.vfx.spawnHitSparks(p.x, hitY, "#fb923c", -(p.vx || 1), -(p.vy || 0), p.isPower);
    rt.vfx.addFloatingText(
      cx,
      Math.min(gateTop - 22, hitY - 10),
      p.fromUlt ? `ULTI ${dealt}` : p.isPower ? `★ ${dealt}` : `${dealt}`,
      p.isPower ? "#facc15" : "#fde68a",
      p.isPower ? 1.05 : 0.92
    );

    if (wall.hp <= 0) {
      wall.destroyed = true;
      rt.runScore += 240;
      rt.player.addMp(wall.mpReward || 32);
      if (!p.fromUlt && typeof rt.player.addUltCharge === "function") {
        rt.player.addUltCharge(ultCfg.chargeOnWallBreak || 10);
      }
      rt.vfx.spawnDebrisBurst(cx, coreY, wall.accent || "#38bdf8", 18);
      rt.vfx.addShockwaveRing(cx, coreY, 92, true, wall.accent || "#38bdf8");
      if (wall.fullHeight !== false && gateTop > 40) {
        rt.vfx.addShockwaveRing(cx, gateTop * 0.5, 68, false, "#38bdf8");
        rt.vfx.spawnHitSparks(cx, gateTop * 0.5, "#67e8f9", 0, -1, true);
      }
      rt.vfx.addFloatingText(cx, gateTop - 26, "COMPUERTA DESTRUIDA", "#facc15", 1.18);
      rt.vfx.triggerShake(9);
      rt.playSfx("wallBreak", pan);
      spawnLoot(rt, cx, coreY, 5, 3, 4.4, Math.max(2, Math.round((wall.goldReward || 18) / 5)));
    } else {
      rt.playSfx("wallHit", pan);
    }
  }

  // ==================== DAÑO A ENEMIGOS, GUARDIANES ÉLITE, BOMBAS Y RAYOS ====================
  function getEnemyBioColor(enemy) {
    if (enemy.isElite) return "#facc15";
    if (enemy.universe === "astral") return "#c084fc";
    const k = enemy.kind || enemy.type;
    if (k === "jelly" || k === "jellyfish") return "#e879f9";
    if (k === "puffer") return "#facc15";
    return "#22d3ee";
  }

  function damageEnemy(rt, enemy, rawAmount, color = "#fef08a", isPower = false, opts = {}) {
    const player = rt.player;
    const ecx = enemy.x + enemy.width * 0.5;
    const ecy = enemy.y + enemy.height * 0.5;
    const pan = rt.getPanForX(ecx);
    const ultCfg = (typeof GAME_DATA !== "undefined" && GAME_DATA.ULTIMATE_CONFIG) || {};

    if (!enemy.alerted) {
      enemy.alerted = true;
      enemy.alertTimer = 40;
      enemy.alertMaxTimer = 46;
    }

    if ((enemy.shields || 0) > 0) {
      const breakAmt = Math.min(enemy.shields, opts.shieldBreak || 1);
      enemy.shields = Math.max(0, enemy.shields - breakAmt);
      enemy.shieldHitFlash = 8;
      enemy.hitFlash = 5;

      const shieldCol = enemy.isElite
        ? "#fde047"
        : enemy.universe === "astral"
        ? "#e879f9"
        : "#38bdf8";
      rt.vfx.spawnShieldBreak(ecx, ecy, shieldCol, false);
      rt.playSfx("shieldBreak", pan, false);

      const mpBack = player.onEnemyShieldBroken();
      if (mpBack > 0) {
        rt.vfx.addFloatingText(player.centerX, player.y - 16, `+${mpBack} MP`, "#c084fc", 0.92);
      }
      if (!opts.fromUlt && typeof player.addUltCharge === "function") {
        player.addUltCharge(ultCfg.chargeOnShieldBreak || 4);
      }

      const txt = enemy.shields === 0 ? "ESCUDO ROTO" : `ESCUDO (${enemy.shields})`;
      rt.vfx.addFloatingText(ecx, enemy.y - 14, txt, "#67e8f9", 1.05);
      return false;
    }

    const crit = opts.skipCrit ? { isCrit: false, multiplier: 1 } : player.rollCriticalHit(opts);
    let amount = Math.round(rawAmount * crit.multiplier);

    if (enemy.armor > 0 && !crit.isCrit) {
      const effectiveArmor = isPower ? enemy.armor * 0.5 : enemy.armor;
      amount = Math.max(1, Math.round(amount * (1 - Math.min(0.45, effectiveArmor))));
    }

    enemy.hp -= amount;
    enemy.hitFlash = 6;

    if (crit.isCrit) {
      rt.vfx.spawnCritBurst(ecx, ecy, "#facc15");
      rt.vfx.addFloatingText(ecx, enemy.y - 14, `CRIT ${amount}`, "#fde047", 1.24);
      rt.playSfx("critHit", pan);
    } else {
      rt.vfx.addFloatingText(
        ecx,
        enemy.y - 10,
        opts.fromUlt ? `ULTI ${amount}` : isPower ? `★ ${amount}` : `${amount}`,
        opts.fromUlt ? "#fef08a" : isPower ? "#facc15" : color,
        opts.fromUlt ? 1.26 : isPower ? 1.18 : 1
      );
    }

    const killed = enemy.hp <= 0;
    const orbHealed = player.onPlayerAttackHit(killed);
    const baseKillHeal =
      killed && typeof player.onEnemyKilledBaseHeal === "function"
        ? player.onEnemyKilledBaseHeal(enemy.isElite ? 4 : 1)
        : 0;
    const totalHealed = (orbHealed || 0) + (baseKillHeal || 0);
    if (totalHealed > 0) {
      rt.vfx.addFloatingText(
        player.centerX,
        player.y - 14,
        `+${totalHealed} HP`,
        "#4ade80",
        totalHealed > 1 ? 0.94 : 0.84
      );
    }

    if (killed) {
      rt.runScore += enemy.points || 65;

      const mpGain = ((GAME_DATA.MP_CONFIG && GAME_DATA.MP_CONFIG.mpOnKill) || 7) * (enemy.isElite ? 2 : 1);
      player.addMp(mpGain);

      if (!opts.fromUlt && typeof player.addUltCharge === "function") {
        const baseCharge = ultCfg.chargeOnKill || 8;
        player.addUltCharge(enemy.isElite ? Math.round(baseCharge * 1.6) : baseCharge);
      }

      if (enemy.aiStyle === "puffer_guard" && enemy.inflateTimer > 20 && window.EnemyAI) {
        window.EnemyAI.triggerPufferSpikeBurst(rt, enemy, 6);
      }

      if (enemy.isElite) {
        if (typeof rt.vfx.spawnEliteBurst === "function") {
          rt.vfx.spawnEliteBurst(ecx, ecy);
        } else {
          rt.vfx.spawnDeathBurst(ecx, ecy, "#facc15", true);
        }
        rt.vfx.addFloatingText(ecx, enemy.y - 26, "ÉLITE ABATIDO", "#fde047", 1.26);
        rt.vfx.triggerShake(9);
        rt.hitStopFrames = Math.max(rt.hitStopFrames || 0, 4);
        rt.playSfx("explosion", true, pan);

        // Recompensa de sustain garantizada de los 2 Guardianes Élite por mazmorra
        const preferredPot = player.hp < player.maxHp * 0.72 ? "hp" : "mp";
        spawnPotionDrop(rt, ecx, ecy, preferredPot);
      } else {
        const bioCol = getEnemyBioColor(enemy);
        rt.vfx.spawnDeathBurst(ecx, ecy, bioCol, false);
        rt.vfx.triggerShake(isPower || crit.isCrit ? 6 : 4);
        if (isPower || crit.isCrit) rt.hitStopFrames = Math.max(rt.hitStopFrames, 2);
        rt.playSfx("explosion", false, pan);
      }

      spawnLoot(rt, ecx, ecy, enemy.goldCount, enemy.xpCount, enemy.isElite ? 4.8 : 4.0, enemy.goldValue || 1);

      // Enemigos comunes NO dropean orbes (ORB_FRAGMENT_DROP_CHANCE = 0 en v3.6; solo jefes al 20%)
      const fragChance =
        typeof GAME_DATA !== "undefined" && GAME_DATA.ORB_FRAGMENT_DROP_CHANCE !== undefined
          ? GAME_DATA.ORB_FRAGMENT_DROP_CHANCE
          : 0;
      if (fragChance > 0 && Math.random() < fragChance) {
        spawnOrbFragmentDrop(rt, ecx, ecy, 1);
      }

      return true;
    }

    if (!crit.isCrit) rt.playSfx("hit", isPower, pan);
    return false;
  }

  function explodeBomb(rt, p) {
    const r = p.blastRadius || 82;
    const pan = rt.getPanForX(p.x);
    rt.vfx.addShockwaveRing(p.x, p.y, r, p.isPower);
    if (rt.floorY - p.y < 140) {
      rt.vfx.addGroundShockwave(p.x, rt.floorY, r * 0.95, p.color || "#fb923c", 22);
    }
    rt.vfx.spawnExplosion(p.x, p.y, p.color || "#fb923c", p.isPower ? 22 : 14);
    rt.vfx.triggerShake(p.isPower ? 10 : 6);
    rt.playSfx("explosion", Boolean(p.isPower), pan);

    if ((p.clusterCount || 0) > 0) {
      const n = p.clusterCount;
      for (let c = 0; c < n; c++) {
        const frac = n === 1 ? 0 : (c / (n - 1)) * 2 - 1;
        rt.projectiles.push({
          kind: "bomb",
          isPower: false,
          isCluster: true,
          x: p.x,
          y: p.y - 6,
          vx: frac * 4.2 + (Math.random() - 0.5) * 1.2,
          vy: -(4.2 + Math.random() * 2.2),
          gravity: 0.34,
          radius: 6,
          blastRadius: Math.round(r * 0.62),
          damage: Math.max(10, Math.round(p.damage * 0.48)),
          shieldBreak: 1,
          clusterCount: 0,
          fuse: 42,
          fromPlayer: true,
          color: "#facc15"
        });
      }
    }

    for (let j = rt.enemies.length - 1; j >= 0; j--) {
      const e = rt.enemies[j];
      const dist = Math.hypot(e.x + e.width * 0.5 - p.x, e.y + e.height * 0.5 - p.y);
      if (dist <= r + Math.max(e.width, e.height) * 0.4) {
        if (damageEnemy(rt, e, p.damage, "#fb923c", p.isPower, { shieldBreak: p.shieldBreak || 1 })) {
          rt.enemies.splice(j, 1);
        }
      }
    }

    for (const obs of rt.obstacles) {
      if (!obs || obs.destroyed || obs.type !== "destructible_wall") continue;
      const wx = obs.x + obs.width * 0.5;
      const clampedY = Math.max(obs.y, Math.min(obs.y + obs.height, p.y));
      if (Math.hypot(wx - p.x, clampedY - p.y) <= r + obs.width * 0.5 + 10) {
        damageDestructibleWall(rt, obs, p);
      }
    }

    for (let m = rt.enemyProjectiles.length - 1; m >= 0; m--) {
      const eb = rt.enemyProjectiles[m];
      if (!eb.destructible) continue;
      if (Math.hypot(eb.x - p.x, eb.y - p.y) <= r + 14) {
        rt.vfx.spawnExplosion(eb.x, eb.y, "#fb923c", 9);
        rt.runScore += 45;
        rt.enemyProjectiles.splice(m, 1);
      }
    }

    const boss = rt.boss;
    if (boss && boss.hp > 0 && boss.state !== "reviving" && window.BossSystem) {
      const dist = Math.hypot(boss.x + boss.width * 0.5 - p.x, boss.y + boss.height * 0.5 - p.y);
      if (dist <= r + boss.width * 0.5) {
        window.BossSystem.hitBoss(rt, p.damage, p.isPower, { shieldBreak: p.shieldBreak || 1 });
      }
    }
  }

  function chainLightning(rt, originX, originY, hitTarget, damage, jumpsLeft, thickness) {
    if (jumpsLeft <= 0) return;
    let best = null;
    let bestDist = 250;

    for (const e of rt.enemies) {
      if (e === hitTarget || e.hp <= 0) continue;
      const d = Math.hypot(e.x + e.width * 0.5 - originX, e.y + e.height * 0.5 - originY);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }

    if (best) {
      const tx = best.x + best.width * 0.5;
      const ty = best.y + best.height * 0.5;
      rt.vfx.addLightningArc(originX, originY, tx, ty, thickness || 3);
      const chainDmg = Math.max(4, Math.round(damage * 0.72));
      const killed = damageEnemy(rt, best, chainDmg, "#e879f9", false, { shieldBreak: 1 });
      if (killed) {
        const idx = rt.enemies.indexOf(best);
        if (idx !== -1) rt.enemies.splice(idx, 1);
      }
      chainLightning(rt, tx, ty, best, chainDmg, jumpsLeft - 1, Math.max(2, (thickness || 3) - 1));
    }
  }

  // ==================== PROYECTILES DEL JUGADOR (SEGMENTO CONTINUO SIN PUNTO CIEGO) ====================
  function updatePlayerProjectiles(rt) {
    const projectiles = rt.projectiles;
    const enemies = rt.enemies;
    const enemyProjectiles = rt.enemyProjectiles;
    const obstacles = rt.obstacles;
    const player = rt.player;
    const trailMod = rt.trailMod || 2;

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];

      let segX1;
      let segY1;
      if (p.justSpawned) {
        segX1 = typeof p.prevX === "number" ? p.prevX : p.x;
        segY1 = typeof p.prevY === "number" ? p.prevY : p.y;
        p.justSpawned = false;
      } else {
        segX1 = p.x;
        segY1 = p.y;
      }

      p.x += p.vx;
      p.y += p.vy;
      if (p.gravity) p.vy += p.gravity;
      p.prevX = segX1;
      p.prevY = segY1;

      if ((rt.simTick + i) % trailMod === 0 && typeof rt.vfx.emitPlayerProjectileTrail === "function") {
        rt.vfx.emitPlayerProjectileTrail(p);
      }

      if (typeof p.life === "number") {
        p.life--;
        if (p.life <= 0) {
          projectiles.splice(i, 1);
          continue;
        }
      }
      if (typeof p.fuse === "number") {
        p.fuse--;
        if (p.fuse <= 0 || p.y >= rt.floorY - 4) {
          explodeBomb(rt, p);
          projectiles.splice(i, 1);
          continue;
        }
      }

      if (
        p.x < rt.cameraX - 150 ||
        p.x > rt.cameraX + rt.viewW + 180 ||
        p.y < -100 ||
        p.y > rt.viewH + 100
      ) {
        projectiles.splice(i, 1);
        continue;
      }

      const projR = p.radius || 6;
      let removeProj = false;

      // 1. Compuertas Blindadas
      for (const obs of obstacles) {
        if (!obs || obs.destroyed || obs.type !== "destructible_wall") continue;
        const wy1 = obs.fullHeight !== false && (obs.y || 0) <= 4 ? -60 : obs.y;
        const hitWall = segmentIntersectsRect(
          segX1,
          segY1,
          p.x,
          p.y,
          obs.x,
          wy1,
          obs.x + obs.width,
          obs.y + obs.height,
          projR
        );
        if (hitWall.hit) {
          p.x = hitWall.x;
          p.y = hitWall.y;
          removeProj = true;
          if (p.kind === "bomb") explodeBomb(rt, p);
          else damageDestructibleWall(rt, obs, p);
          break;
        }
      }

      // 2. Misiles enemigos destructibles
      if (!removeProj) {
        for (let m = enemyProjectiles.length - 1; m >= 0; m--) {
          const eb = enemyProjectiles[m];
          if (!eb.destructible) continue;
          const hitM = closestPointOnSegment(eb.x, eb.y, segX1, segY1, p.x, p.y);
          if (hitM.dist <= projR + (eb.radius || 10) + 4) {
            p.x = hitM.x;
            p.y = hitM.y;
            removeProj = true;
            if (p.kind === "bomb") {
              explodeBomb(rt, p);
            } else {
              eb.hp -= p.damage;
              rt.vfx.spawnHitSparks(eb.x, eb.y, "#fef08a", -p.vx, -p.vy, true);
              if (eb.hp <= 0) {
                rt.vfx.spawnExplosion(eb.x, eb.y, "#fb923c", 11);
                rt.vfx.addFloatingText(eb.x, eb.y - 12, "INTERCEPTADO", "#fde047", 1.0);
                rt.playSfx("explosion", false, rt.getPanForX(eb.x));
                rt.runScore += 45;
                enemyProjectiles.splice(m, 1);
              } else {
                rt.playSfx("hit", false, rt.getPanForX(eb.x));
              }
            }
            break;
          }
        }
      }

      // 3. Enemigos comunes y Guardianes Élite
      if (!removeProj) {
        const hitCandidates = [];
        for (let j = 0; j < enemies.length; j++) {
          const e = enemies[j];
          if (!e || e.hp <= 0) continue;
          if (p.hitSet && p.hitSet.has(e)) continue;
          const ecx = e.x + e.width * 0.5;
          const ecy = e.y + e.height * 0.5;
          const hitR = projR + Math.max(e.width, e.height) * 0.48;
          const res = closestPointOnSegment(ecx, ecy, segX1, segY1, p.x, p.y);
          if (res.dist <= hitR) {
            hitCandidates.push({ enemy: e, t: res.t, hitX: res.x, hitY: res.y });
          }
        }

        if (hitCandidates.length > 1) {
          hitCandidates.sort((a, b) => a.t - b.t);
        }

        for (const cand of hitCandidates) {
          const e = cand.enemy;
          const idx = enemies.indexOf(e);
          if (idx === -1 || e.hp <= 0) continue;

          const ecx = e.x + e.width * 0.5;
          const ecy = e.y + e.height * 0.5;

          if (p.kind === "bomb") {
            p.x = cand.hitX;
            p.y = cand.hitY;
            explodeBomb(rt, p);
            removeProj = true;
            break;
          } else {
            let finalDmg = p.damage;
            if (p.closeRangeBonus > 0) {
              const dPlayer = Math.hypot(player.centerX - ecx, player.centerY - ecy);
              if (dPlayer <= (p.closeRangeDist || 165)) {
                finalDmg = Math.round(finalDmg * (1 + p.closeRangeBonus));
              }
            }

            const killed = damageEnemy(rt, e, finalDmg, p.color, p.isPower, {
              shieldBreak: p.shieldBreak || 1,
              critChanceBonus: p.critChanceBonus || 0,
              skipCrit: Boolean(p.isDroneShot)
            });
            rt.vfx.spawnHitSparks(cand.hitX, cand.hitY, p.color || "#22d3ee", -p.vx, -p.vy, p.isPower);
            if (killed) {
              const delIdx = enemies.indexOf(e);
              if (delIdx !== -1) enemies.splice(delIdx, 1);
            }
            if (p.kind === "lightning" && p.chainLeft > 0) {
              chainLightning(rt, ecx, ecy, e, finalDmg, p.chainLeft, p.thickness);
            }

            if ((p.pierceLeft || 0) > 0) {
              p.pierceLeft--;
              if (!p.hitSet) p.hitSet = new Set();
              p.hitSet.add(e);
            } else {
              removeProj = true;
              break;
            }
          }
        }
      }

      // 4. Jefe Final
      const boss = rt.boss;
      if (!removeProj && boss && boss.hp > 0 && boss.state !== "reviving" && window.BossSystem) {
        const bcx = boss.x + boss.width * 0.5;
        const bcy = boss.y + boss.height * 0.5;
        const bossHit = closestPointOnSegment(bcx, bcy, segX1, segY1, p.x, p.y);
        if (bossHit.dist <= projR + boss.width * 0.46) {
          p.x = bossHit.x;
          p.y = bossHit.y;
          removeProj = true;
          if (p.kind === "bomb") {
            explodeBomb(rt, p);
          } else {
            window.BossSystem.hitBoss(rt, p.damage, p.isPower, {
              shieldBreak: p.shieldBreak || 1,
              shieldDamageMult: p.shieldDamageMult || 1,
              critChanceBonus: p.critChanceBonus || 0,
              skipCrit: Boolean(p.isDroneShot)
            });
            rt.vfx.spawnHitSparks(bossHit.x, bossHit.y, p.color || "#22d3ee", -p.vx, -p.vy, p.isPower);
          }
        }
      }

      if (removeProj) projectiles.splice(i, 1);
    }
  }

  // ==================== PROYECTILES ENEMIGOS (BLOQUEADOS POR COMPUERTAS BLINDADAS) ====================
  function updateEnemyProjectiles(rt) {
    const enemyProjectiles = rt.enemyProjectiles;
    const player = rt.player;
    const floorY = rt.floorY;
    const trailMod = rt.trailMod || 2;

    for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
      const eb = enemyProjectiles[i];
      const prevX = eb.x;
      const prevY = eb.y;

      if (eb.homing) {
        const desiredAng = Math.atan2(player.centerY - eb.y, player.centerX - eb.x);
        const curAng = Math.atan2(eb.vy, eb.vx);
        let diff = desiredAng - curAng;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const turn = Math.max(-(eb.turnRate || 0.055), Math.min(eb.turnRate || 0.055, diff));
        const nextAng = curAng + turn;
        const curSpd = Math.min(eb.maxSpeed || 4.2, Math.hypot(eb.vx, eb.vy) + 0.055);
        eb.vx = Math.cos(nextAng) * curSpd;
        eb.vy = Math.sin(nextAng) * curSpd;
      } else if (eb.darkCurve) {
        const dyToPlayer = player.centerY - eb.y;
        eb.vy += Math.max(-0.075, Math.min(0.075, dyToPlayer * 0.0014));
      } else if (eb.zigzag) {
        eb.zigPhase = (eb.zigPhase || 0) + 0.34;
        const perp = Math.atan2(eb.vy, eb.vx) + Math.PI * 0.5;
        const wobble = Math.sin(eb.zigPhase) * 1.45;
        eb.x += Math.cos(perp) * wobble;
        eb.y += Math.sin(perp) * wobble;
      } else if (eb.groundCrawl) {
        eb.grow = Math.min(1, (eb.grow || 0.25) + 0.14);
        eb.y = floorY - 22;
      }

      eb.x += eb.vx;
      eb.y += eb.vy;
      if (eb.gravity) eb.vy += eb.gravity;
      eb.life--;

      if (eb.vfxType && (rt.simTick + i) % trailMod === 0) {
        rt.vfx.emitPowerTrail(eb.vfxType, eb.x, eb.y, eb.vx, eb.vy, eb.color);
      }

      let blockedByWall = false;
      for (let wIdx = 0; wIdx < rt.obstacles.length; wIdx++) {
        const obs = rt.obstacles[wIdx];
        if (!obs || obs.destroyed || obs.type !== "destructible_wall") continue;
        const wy1 = obs.fullHeight !== false && (obs.y || 0) <= 4 ? -60 : obs.y;
        const hitW = segmentIntersectsRect(
          prevX,
          prevY,
          eb.x,
          eb.y,
          obs.x,
          wy1,
          obs.x + (obs.width || 52),
          (obs.y || 0) + (obs.height || floorY),
          eb.radius || 7
        );
        if (hitW.hit) {
          rt.vfx.spawnHitSparks(hitW.x, hitW.y, eb.color || "#fb7185", -eb.vx, -eb.vy, false);
          blockedByWall = true;
          break;
        }
      }
      if (blockedByWall) {
        enemyProjectiles.splice(i, 1);
        continue;
      }

      const outOfBounds =
        eb.life <= 0 ||
        (!eb.groundCrawl && (eb.y > floorY + 10 || eb.y < -45)) ||
        eb.x < rt.cameraX - 240 ||
        eb.x > rt.cameraX + rt.viewW + 240;

      if (outOfBounds) {
        if (eb.vfxType === "missile" || eb.vfxType === "blue_fire" || eb.y >= floorY) {
          rt.vfx.spawnExplosion(
            eb.x,
            Math.min(floorY - 4, eb.y),
            eb.color || "#fb923c",
            eb.vfxType === "missile" ? 10 : 6
          );
          if (eb.vfxType === "missile") rt.playSfx("explosion", false, rt.getPanForX(eb.x));
        }
        enemyProjectiles.splice(i, 1);
        continue;
      }

      const hitR = (eb.radius || 7) + 15;
      const collided = eb.groundCrawl
        ? Math.abs(eb.x - player.centerX) < hitR && player.y + player.height > floorY - 36
        : Math.hypot(eb.x - player.centerX, eb.y - player.centerY) < hitR;

      if (collided) {
        rt.vfx.spawnExplosion(eb.x, eb.y, eb.color || "#fb7185", eb.vfxType === "missile" ? 14 : 8);
        enemyProjectiles.splice(i, 1);
        applyPlayerHit(rt, eb.damage, eb);
        if (rt.gameState !== "playing") return;
      }
    }
  }

  // ==================== FÍSICA Y RECOLECCIÓN DE DROPS ====================
  function updateDrops(rt) {
    const drops = rt.drops;
    const player = rt.player;
    const floorY = rt.floorY;
    const chestOpenCelebration = Boolean(rt.bossChest && rt.bossChest.opened);
    const magnetRange =
      (chestOpenCelebration ? 420 : 165) + (player.getMagnetBonus ? player.getMagnetBonus() : 0);
    const magnetPull = chestOpenCelebration ? 0.2 : 0.16;

    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.life--;
      if (d.life <= 0) {
        drops.splice(i, 1);
        continue;
      }
      d.vy += 0.26;
      d.x += d.vx;
      d.y += d.vy;
      if (d.y >= floorY - 6) {
        d.y = floorY - 6;
        d.vy *= -0.42;
        d.vx *= 0.8;
      }
      if (rt.bossTriggered) {
        if (d.x < rt.bossArenaMinX + 16) {
          d.x = rt.bossArenaMinX + 16;
          d.vx = Math.abs(d.vx) * 0.6;
        }
        if (d.x > rt.worldWidth - 16) {
          d.x = rt.worldWidth - 16;
          d.vx = -Math.abs(d.vx) * 0.6;
        }
      }

      const dist = Math.hypot(player.centerX - d.x, player.centerY - d.y);
      const canMagnet = !d.fromChest || d.vy > -1.5;
      if (canMagnet && dist < magnetRange) {
        d.x += (player.centerX - d.x) * magnetPull;
        d.y += (player.centerY - d.y) * magnetPull;
      }

      if (dist < 28) {
        const pan = rt.getPanForX(d.x);
        if (d.type === "coin") {
          player.gold += d.value;
          rt.runGoldEarned += d.value;
          rt.playSfx("coin", pan);
        } else if (d.type === "xp") {
          rt.runXpEarned += d.value;
          const leveled = player.addXp(d.value);
          if (leveled) {
            rt.vfx.triggerNeonLevelUp(player.centerX, player.centerY, player.level);
            rt.triggerScreenFlash("#22d3ee", 0.24);
            rt.vfx.addFloatingText(player.centerX, player.y - 26, `NIVEL ${player.level}`, "#facc15", 1.25);
            rt.playSfx("levelUp");
            rt.updateStageEffects();
          } else {
            rt.playSfx("xp", pan);
          }
        } else if (d.type === "orb_fragment") {
          const gain = d.value || 1;
          player.addOrbFragments(gain);
          rt.runFragsEarned += gain;
          rt.playSfx("orbFragment", pan);
          rt.vfx.addFloatingText(player.centerX, player.y - 28, `+${gain} ORBE DEL LAB`, "#67e8f9", 1.28);
          rt.vfx.addShockwaveRing(player.centerX, player.centerY, 64, true, "#38bdf8");
          rt.saveProfile();
        } else if (d.type === "potion_hp" || d.type === "potion_mp") {
          const pType = d.type === "potion_mp" ? "mp" : "hp";
          const added = player.addPotion(pType, 1);
          rt.playSfx("chestOpen");
          rt.vfx.addFloatingText(
            player.centerX,
            player.y - 24,
            added > 0
              ? pType === "mp"
                ? "+1 POCIÓN MP"
                : "+1 POCIÓN HP"
              : "INVENTARIO LLENO (25)",
            pType === "mp" ? "#a5b4fc" : "#4ade80",
            1.2
          );
          rt.saveProfile();
        }
        drops.splice(i, 1);
      }
    }
  }

  // ==================== RENDER HD DE DROPS (drop_orb.png, drop_potion_hp.png, drop_potion_mp.png) ====================
  function drawDrops(ctx, rt) {
    const nowSec = performance.now() * 0.004;
    const getDropImg =
      typeof window !== "undefined" &&
      window.SHARK_ASSET_CACHE &&
      typeof window.SHARK_ASSET_CACHE.getDropSprite === "function"
        ? window.SHARK_ASSET_CACHE.getDropSprite
        : () => null;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    for (const d of rt.drops) {
      if (d.x < rt.cameraX - 36 || d.x > rt.cameraX + rt.viewW + 36) continue;

      if (d.type === "coin") {
        const isBigCoin = (d.value || 1) >= 10;
        ctx.fillStyle = "rgba(250, 204, 21, 0.32)";
        ctx.beginPath();
        ctx.arc(d.x, d.y, isBigCoin ? 10.5 : 8.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#facc15";
        ctx.beginPath();
        ctx.arc(d.x, d.y, isBigCoin ? 5.6 : 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fef9c3";
        ctx.beginPath();
        ctx.arc(d.x - 1.2, d.y - 1.2, 1.7, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.type === "orb_fragment") {
        const bob = Math.sin(nowSec * 1.9 + d.x * 0.05) * 4.2;
        const orbImg = getDropImg("orb");
        const cy = d.y - 14 + bob;

        ctx.save();
        ctx.translate(d.x, cy);

        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const g = ctx.createRadialGradient(0, 0, 3, 0, 0, 28);
        g.addColorStop(0, "rgba(254, 240, 138, 0.85)");
        g.addColorStop(0.45, "rgba(56, 189, 248, 0.58)");
        g.addColorStop(1, "rgba(34, 211, 238, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#67e8f9";
        ctx.globalAlpha = 0.52 + Math.sin(nowSec * 3.1) * 0.25;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(0, 14 - bob * 0.4, 16, 4.2, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        if (orbImg) {
          const sz = 32;
          ctx.rotate(Math.sin(nowSec * 1.1 + d.x) * 0.14);
          ctx.drawImage(orbImg, -sz * 0.5, -sz * 0.5, sz, sz);
        } else {
          ctx.rotate(Math.sin(nowSec + d.x) * 0.38);
          ctx.fillStyle = "#67e8f9";
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(0, -11);
          ctx.lineTo(8, 0);
          ctx.lineTo(0, 11);
          ctx.lineTo(-8, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      } else if (d.type === "potion_hp" || d.type === "potion_mp") {
        const isMp = d.type === "potion_mp";
        const bob = Math.sin(nowSec * 2.0 + d.x * 0.04) * 3.5;
        const col = isMp ? "#818cf8" : "#4ade80";
        const glowCol = isMp ? "rgba(129, 140, 248, 0.58)" : "rgba(74, 222, 128, 0.58)";
        const potImg = getDropImg(isMp ? "potion_mp" : "potion_hp");
        const cy = d.y - 12 + bob;

        ctx.save();
        ctx.translate(d.x, cy);

        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 24);
        g.addColorStop(0, "rgba(255, 255, 255, 0.72)");
        g.addColorStop(0.45, glowCol);
        g.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (potImg) {
          const aspect =
            (potImg.naturalWidth || potImg.width) / Math.max(1, potImg.naturalHeight || potImg.height);
          const drawH = 30;
          const drawW = Math.max(16, Math.round(drawH * aspect));
          ctx.rotate(Math.sin(nowSec * 1.4 + d.x) * 0.08);
          ctx.drawImage(potImg, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
        } else {
          ctx.fillStyle = "#e2e8f0";
          ctx.fillRect(-3, -10, 6, 4);
          ctx.fillStyle = col;
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, 7.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(-2.5, -2.5, 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else {
        ctx.fillStyle = "rgba(56, 189, 248, 0.32)";
        ctx.beginPath();
        ctx.arc(d.x, d.y, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath();
        ctx.arc(d.x, d.y, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#e0f2fe";
        ctx.beginPath();
        ctx.arc(d.x - 1, d.y - 1, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawProjectileFallback(ctx, p, color, isPower) {
    const r = p.radius || 6;
    const vx = p.vx || 0;
    const vy = p.vy || 0;
    const speed = Math.hypot(vx, vy);

    if (speed > 1.2) {
      const trailMult = p.kind === "lightning" ? 3.2 : p.kind === "bomb" ? 1.8 : isPower ? 3.0 : 2.3;
      const tailX = p.x - vx * trailMult;
      const tailY = p.y - vy * trailMult;

      ctx.globalAlpha = isPower ? 0.42 : 0.28;
      ctx.strokeStyle = color;
      ctx.lineWidth = r * (isPower ? 1.65 : 1.35);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();

      ctx.globalAlpha = isPower ? 0.72 : 0.48;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = Math.max(1.4, r * 0.55);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - vx * (trailMult * 0.55), p.y - vy * (trailMult * 0.55));
      ctx.stroke();
    }

    ctx.globalAlpha = isPower ? 0.36 : 0.24;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * (isPower ? 2.25 : 1.85), 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.48, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    closestPointOnSegment,
    segmentIntersectsRect,
    executeUltimateBeam,
    applyPlayerHit,
    spawnLoot,
    spawnOrbFragmentDrop,
    spawnPotionDrop,
    collectRemainingVictoryDrops,
    updateObstaclesStep,
    damageDestructibleWall,
    damageEnemy,
    explodeBomb,
    chainLightning,
    updatePlayerProjectiles,
    updateEnemyProjectiles,
    updateDrops,
    drawDrops,
    drawProjectileFallback
  };
})();
