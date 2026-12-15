// js/ai_enemies.js — Módulo de IA Táctica de los 8 Arquetipos y Guardianes Élite v3.6.3 PRO
// Pulido Mobile 6":
// - Doble Pasada de Separación Física Anti-Apilamiento (Terrestres con radio real de pinzas y Voladores 2D)
// - Empuje Asimétrico Inteligente contra Borde Izquierdo, Fosas y Compuertas Blindadas (0 encimamiento al retroceder)
// - Flanqueo Escalonado bajo Plataformas cuando STREEX está arriba (evita amontonamiento vertical)
// - Control Estricto de Densidad en Pantalla y Anti-Saturación por Arquetipo

window.EnemyAI = (() => {
  "use strict";

  let enemySpawnSerial = 0;

  function predictTargetPosition(rt, srcX, srcY, projSpeed, useLead) {
    const player = rt.player;
    if (!useLead) return { x: player.centerX, y: player.centerY };
    const dist = Math.hypot(player.centerX - srcX, player.centerY - srcY);
    const leadFrames = Math.min(24, dist / Math.max(2.5, projSpeed));
    return {
      x: player.centerX + player.vx * leadFrames * 0.55,
      y: Math.max(76, Math.min(rt.floorY - 20, player.centerY + player.vy * leadFrames * 0.35))
    };
  }

  function fireEnemyPower(rt, cfg) {
    rt.enemyProjectiles.push({
      vfxType: cfg.vfxType,
      kind: cfg.vfxType,
      x: cfg.x,
      y: cfg.y,
      vx: cfg.vx,
      vy: cfg.vy,
      damage: cfg.damage,
      radius: cfg.radius || 9,
      drawSize: cfg.drawSize || 44,
      color: cfg.color,
      life: cfg.life || 200,
      homing: Boolean(cfg.homing),
      turnRate: cfg.turnRate || 0,
      maxSpeed: cfg.maxSpeed || Math.hypot(cfg.vx, cfg.vy),
      destructible: Boolean(cfg.destructible),
      hp: cfg.hp || 1,
      zigzag: Boolean(cfg.zigzag),
      zigPhase: Math.random() * Math.PI * 2,
      darkCurve: Boolean(cfg.darkCurve),
      groundCrawl: Boolean(cfg.groundCrawl),
      grow: cfg.groundCrawl ? 0.25 : 1,
      astral: Boolean(cfg.astral)
    });

    if (!cfg.silent) {
      rt.playSfx("enemyPower", cfg.vfxType, rt.getPanForX(cfg.x));
    }
  }

  function wouldStepIntoPit(rt, nextX, w) {
    const pits = rt.pits;
    if (!Array.isArray(pits) || !pits.length) return false;
    const cx = nextX + w * 0.5;
    return pits.some((pit) => cx > pit.x - 12 && cx < pit.x + pit.width + 12);
  }

  function hasWallBetween(rt, x1, x2) {
    const obsList = rt.obstacles;
    if (!Array.isArray(obsList) || !obsList.length) return false;
    const minX = Math.min(x1, x2);
    const maxX = Math.max(x1, x2);
    for (let i = 0; i < obsList.length; i++) {
      const obs = obsList[i];
      if (!obs || obs.destroyed || obs.type !== "destructible_wall") continue;
      const wx1 = obs.x;
      const wx2 = obs.x + (obs.width || 52);
      if (wx2 > minX && wx1 < maxX) return true;
    }
    return false;
  }

  function nudgeOutsideDestructibleWalls(rt, x, w) {
    const obsList = rt.obstacles;
    if (!Array.isArray(obsList) || !obsList.length) return x;
    let outX = x;
    const ew = w || 42;
    for (let i = 0; i < obsList.length; i++) {
      const obs = obsList[i];
      if (!obs || obs.destroyed || obs.type !== "destructible_wall") continue;
      const wx1 = obs.x - 14;
      const wx2 = obs.x + (obs.width || 52) + 14;
      if (outX + ew > wx1 && outX < wx2) {
        const wallMid = obs.x + (obs.width || 52) * 0.5;
        if (outX + ew * 0.5 < wallMid) {
          outX = Math.max(80, obs.x - ew - 16);
        } else {
          outX = Math.min((rt.bossGateX || rt.worldWidth) - ew - 80, obs.x + (obs.width || 52) + 16);
        }
      }
    }
    return outX;
  }

  // Colisión sólida de TODOS los enemigos (terrestres y voladores) contra Compuertas Blindadas intactas
  function resolveEnemyWallCollision(rt, e, prevX) {
    const obsList = rt.obstacles;
    if (!Array.isArray(obsList) || !obsList.length) return false;
    let blocked = false;
    const ew = e.width || 42;
    const eh = e.height || 34;
    const prevCenterX = prevX + ew * 0.5;

    for (let i = 0; i < obsList.length; i++) {
      const obs = obsList[i];
      if (!obs || obs.destroyed || obs.type !== "destructible_wall") continue;
      const wx1 = obs.x;
      const wx2 = obs.x + (obs.width || 52);
      const isFullHeight = obs.fullHeight !== false && (obs.y || 0) <= 4;
      const wy1 = isFullHeight ? -260 : obs.y;
      const wy2 = (obs.y || 0) + (obs.height || rt.floorY);

      if (e.x + ew > wx1 && e.x < wx2 && e.y + eh > wy1 && e.y < wy2) {
        const wallCenterX = wx1 + (obs.width || 52) * 0.5;
        if (prevCenterX <= wallCenterX) {
          e.x = wx1 - ew - 1;
        } else {
          e.x = wx2 + 1;
        }
        e.vx = 0;
        if (e.dashTimer > 0) e.dashTimer = 0;
        if (!e.alerted) e.patrolDir *= -1;
        blocked = true;
      }
    }
    return blocked;
  }

  function getWorldBoundsForEnemy(rt, e) {
    const minX = rt.bossTriggered ? Math.max(18, rt.bossArenaMinX + 10) : 18;
    const maxRight = rt.bossTriggered ? rt.worldWidth - 14 : Math.max(400, (rt.bossGateX || rt.worldWidth) - 20);
    const maxX = Math.max(minX, maxRight - (e.width || 42));
    return { minX, maxX };
  }

  function tryMoveEnemyX(rt, e, deltaX) {
    if (!deltaX) return false;
    const bounds = getWorldBoundsForEnemy(rt, e);
    const prevX = e.x;
    const candidateX = Math.max(bounds.minX, Math.min(bounds.maxX, e.x + deltaX));
    if (Math.abs(candidateX - prevX) < 0.05) return false;
    if (!e.flying && wouldStepIntoPit(rt, candidateX, e.width)) return false;

    e.x = candidateX;
    const hitWall = resolveEnemyWallCollision(rt, e, prevX);
    if (hitWall && Math.abs(e.x - prevX) < 0.05) return false;
    return Math.abs(e.x - prevX) >= 0.05;
  }

  function triggerBeetleSeismicSlam(rt, e) {
    const ecx = e.x + e.width * 0.5;
    const dir = rt.player.centerX >= ecx ? 1 : -1;
    const isHard = Boolean(rt.currentDungeon.isHard);
    const isElite = Boolean(e.isElite);
    const spd = (isHard ? 5.9 : 4.7) * (e.projectileSpeedMult || 1) * (isElite ? 1.08 : 1);

    e.facing = dir;
    e.vx = 0;

    rt.vfx.addGroundShockwave(ecx, rt.floorY, isHard || isElite ? 105 : 82, isElite ? "#facc15" : "#e879f9", 20);
    rt.vfx.spawnCrystalShards(ecx, rt.floorY - 4, isElite ? "#facc15" : "#e879f9", isHard || isElite ? 10 : 7, dir);
    rt.vfx.triggerShake(6);

    fireEnemyPower(rt, {
      vfxType: "crystal_wave",
      x: ecx + dir * 24,
      y: rt.floorY - 20,
      vx: dir * spd,
      vy: 0,
      damage: Math.max(7, Math.round(e.damage * 1.12)),
      radius: 15,
      drawSize: isHard || isElite ? 62 : 54,
      color: isElite ? "#facc15" : "#e879f9",
      life: isHard || isElite ? 135 : 110,
      groundCrawl: true,
      astral: true
    });

    if (isHard || isElite) {
      fireEnemyPower(rt, {
        vfxType: "crystal_wave",
        x: ecx - dir * 18,
        y: rt.floorY - 18,
        vx: -dir * (spd * 0.8),
        vy: 0,
        damage: Math.max(6, Math.round(e.damage * 0.9)),
        radius: 13,
        drawSize: 46,
        color: "#c084fc",
        life: 85,
        groundCrawl: true,
        astral: true,
        silent: true
      });
    }
  }

  function triggerPufferSpikeBurst(rt, e, spikeCount = 8) {
    const ecx = e.x + e.width * 0.5;
    const ecy = e.y + e.height * 0.5;
    const isAstral = e.universe === "astral";
    const isElite = Boolean(e.isElite);
    const totalSpikes = spikeCount + (isElite ? 2 : 0);
    const spd = (isAstral ? 3.8 : 3.25) * (e.projectileSpeedMult || 1);
    const offset = Math.random() * 0.4;

    for (let k = 0; k < totalSpikes; k++) {
      const ang = offset + (Math.PI * 2 * k) / totalSpikes;
      fireEnemyPower(rt, {
        vfxType: "bio_dart",
        x: ecx,
        y: ecy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        damage: Math.max(4, Math.round(e.damage * 0.88)),
        color: isElite ? "#facc15" : isAstral ? "#e879f9" : "#f472b6",
        radius: 5.5,
        drawSize: 28,
        life: 120,
        astral: isAstral,
        silent: k > 0
      });
    }

    rt.vfx.addShockwaveRing(ecx, ecy, 62, false, isElite ? "#facc15" : isAstral ? "#e879f9" : "#facc15");
    rt.vfx.spawnExplosion(ecx, ecy, isElite ? "#facc15" : isAstral ? "#c084fc" : "#facc15", 10);
    rt.vfx.triggerShake(4);
  }

  function buildEnemy(rt, cfg, x, y, isDispersed) {
    enemySpawnSerial++;
    const isHard = Boolean(rt.currentDungeon.isHard);
    const flying = Boolean(cfg.flying);
    const w = cfg.width || 42;
    const h = cfg.height || 34;
    const safeX = nudgeOutsideDestructibleWalls(rt, x, w);
    const maxShields = typeof cfg.maxShields === "number" ? cfg.maxShields : flying ? 1 : 2;
    const isMinion = Boolean(cfg.isBossMinion);
    const isElite = Boolean(cfg.isElite);

    // Variación natural de distancia/altura y ranura de flanqueo bajo plataformas (evita pilas verticales)
    const distJitter = flying
      ? Math.round((Math.random() - 0.5) * 85)
      : Math.round((Math.random() - 0.5) * 40);
    const hoverBiasY = flying ? Math.round((Math.random() - 0.5) * 58) : 0;
    const flankSlots = [-96, 96, -42, 42, -142, 142];
    const flankOffset = flankSlots[enemySpawnSerial % flankSlots.length];

    return {
      kind: cfg.kind,
      type: cfg.kind,
      universe: cfg.universe || "abyss",
      isElite,
      role: cfg.role || (flying ? "artillery" : "tank"),
      roleLabel: cfg.roleLabel || "",
      armor: typeof cfg.armor === "number" ? cfg.armor : 0,
      maxShields,
      shields: typeof cfg.shields === "number" ? cfg.shields : maxShields,
      shieldHitFlash: 0,
      aiStyle: cfg.aiStyle || "crab_lunge",
      flying,
      x: safeX,
      y: flying ? y : rt.floorY - h,
      vx: 0,
      vy: 0,
      baseY: Math.max(76, Math.min(rt.floorY - h - 38, y + hoverBiasY)),
      hoverBiasY,
      flankOffset,
      homeX: safeX,
      width: w,
      height: h,
      hp: cfg.hp,
      maxHp: cfg.maxHp,
      damage: cfg.damage,
      speed: cfg.speed || 1.1,
      projectileSpeedMult: cfg.projectileSpeedMult || 1,
      points: cfg.points || 65,
      goldCount: cfg.goldCount || 2,
      goldValue: cfg.goldValue || 1,
      xpCount: cfg.xpCount || 2,
      aggroRange: cfg.aggroRange || 760,
      preferredDist: Math.max(32, (cfg.preferredDist || 38) + distJitter),
      facing: -1,
      patrolDir: Math.random() < 0.5 ? 1 : -1,
      phase: Math.random() * Math.PI * 2,
      swimPhase: Math.random() * Math.PI * 2,
      walkPhase: Math.random() * Math.PI * 2,
      hitFlash: 0,
      alerted: isMinion,
      alertTimer: isMinion ? 36 : 0,
      alertMaxTimer: 46,
      shootTimer: isHard || isElite ? 52 + Math.random() * 44 : 88 + Math.random() * 60,
      abilityTimer: 0,
      seenPlayer: false,
      inflateTimer: 0,
      burstCooldown: 24,
      dashTimer: 0,
      dashCooldown: isHard || isElite ? 68 : 102,
      dashDirX: -1,
      dashDirY: 0,
      state: "idle",
      isDispersed: Boolean(isDispersed),
      isBossMinion: isMinion
    };
  }

  // ==================== IA MODULAR DE LOS 8 ARQUETIPOS ====================
  const AI_HANDLERS = {
    crab_lunge(rt, e, dx, dy, absDx, dist, isHard, isAggro, wallBlocked) {
      let targetVx = 0;
      const samePlane = Math.abs(dy) < 46;
      const playerOverhead = dy < -46;
      const boost = e.isElite ? 1.12 : 1;

      if (isAggro) {
        if (absDx > 8) e.facing = dx >= 0 ? 1 : -1;

        if (playerOverhead) {
          // STREEX en plataforma superior: flanqueo escalonado en el suelo sin amontonarse en el mismo X
          const desiredX = rt.player.centerX + (e.flankOffset || 0);
          const flankDx = desiredX - (e.x + e.width * 0.5);
          if (Math.abs(flankDx) > 18) {
            e.state = "walk";
            targetVx = Math.sign(flankDx) * e.speed * 0.85;
            e.facing = flankDx >= 0 ? 1 : -1;
          } else {
            e.state = "idle";
            targetVx = 0;
          }
          e.dashTimer = 0;
        } else if (e.dashTimer > 0) {
          e.dashTimer--;
          e.state = "lunge";
          targetVx = absDx < 22 && samePlane ? 0 : e.facing * e.speed * (isHard ? 2.5 : 2.15) * boost;
        } else {
          e.dashCooldown--;
          if (!wallBlocked && absDx < 175 && absDx > 56 && e.dashCooldown <= 0) {
            e.state = "charge";
            targetVx = -e.facing * 0.25;
            if (e.dashCooldown <= -18) {
              e.dashTimer = 18;
              e.dashCooldown = isHard || e.isElite ? 84 : 122;
            }
          } else if (absDx < 28 && samePlane) {
            e.state = "idle";
            targetVx = -e.facing * 0.55;
          } else {
            e.state = "walk";
            if (absDx > Math.max(34, e.preferredDist)) targetVx = e.facing * e.speed;
          }
        }
      } else {
        const offset = e.x - e.homeX;
        if (offset > 75) e.patrolDir = -1;
        if (offset < -75) e.patrolDir = 1;
        e.facing = e.patrolDir;
        targetVx = e.patrolDir * e.speed * 0.5;
        e.state = "idle";
      }

      e.vx += (targetVx - e.vx) * (e.state === "lunge" ? 0.24 : 0.14);
      const bounds = getWorldBoundsForEnemy(rt, e);
      const nextX = Math.max(bounds.minX, Math.min(bounds.maxX, e.x + e.vx));
      if (wouldStepIntoPit(rt, nextX, e.width)) {
        e.vx = 0;
        e.patrolDir *= -1;
      } else {
        e.x = nextX;
      }
      e.vy = 0;
      e.y = rt.floorY - e.height;
      if (Math.abs(e.vx) > 0.12) e.walkPhase += Math.abs(e.vx) * 0.19;
    },

    seismic_beetle(rt, e, dx, dy, absDx, dist, isHard, isAggro, wallBlocked) {
      let targetVx = 0;
      const samePlane = Math.abs(dy) < 48;
      const playerOverhead = dy < -48;

      if (isAggro) {
        if (absDx > 8) e.facing = dx >= 0 ? 1 : -1;

        if (!wallBlocked && !e.seenPlayer) {
          e.seenPlayer = true;
          e.abilityTimer = 16;
          e.state = "charge";
        } else if (e.abilityTimer > 0) {
          e.abilityTimer--;
          e.state = "charge";
          if (e.abilityTimer === 0) {
            if (!wallBlocked) triggerBeetleSeismicSlam(rt, e);
            e.shootTimer = isHard || e.isElite ? 92 : 138;
            e.state = "walk";
          }
        } else {
          e.shootTimer--;
          if (!wallBlocked && e.shootTimer <= 0 && absDx < 420) {
            e.abilityTimer = 18;
            e.state = "charge";
          } else if (playerOverhead) {
            const desiredX = rt.player.centerX + (e.flankOffset || 0);
            const flankDx = desiredX - (e.x + e.width * 0.5);
            if (Math.abs(flankDx) > 22) {
              e.state = "walk";
              targetVx = Math.sign(flankDx) * e.speed * 0.82;
            } else {
              e.state = "idle";
              targetVx = 0;
            }
          } else if (absDx < 30 && samePlane) {
            e.state = "idle";
            targetVx = -e.facing * 0.65;
          } else {
            e.state = "walk";
            if (absDx > e.preferredDist) targetVx = e.facing * e.speed;
          }
        }
      } else {
        const offset = e.x - e.homeX;
        if (offset > 80) e.patrolDir = -1;
        if (offset < -80) e.patrolDir = 1;
        e.facing = e.patrolDir;
        targetVx = e.patrolDir * e.speed * 0.48;
        e.state = "idle";
      }

      e.vx += (targetVx - e.vx) * 0.14;
      const bounds = getWorldBoundsForEnemy(rt, e);
      const nextX = Math.max(bounds.minX, Math.min(bounds.maxX, e.x + e.vx));
      if (wouldStepIntoPit(rt, nextX, e.width)) {
        e.vx = 0;
        e.patrolDir *= -1;
      } else {
        e.x = nextX;
      }
      e.vy = 0;
      e.y = rt.floorY - e.height;
      if (Math.abs(e.vx) > 0.12) e.walkPhase += Math.abs(e.vx) * 0.17;
    },

    hover_shooter(rt, e, dx, dy, absDx, dist, isHard, isAggro, wallBlocked) {
      const ecx = e.x + e.width * 0.5;
      const ecy = e.y + e.height * 0.5;
      let targetVx = 0;
      let targetVy = 0;

      if (isAggro) {
        e.facing = dx >= 0 ? 1 : -1;
        e.swimPhase += 0.068;
        const pulse = Math.pow(0.5 + 0.5 * Math.sin(e.swimPhase), 2.4);
        const thrust = 0.35 + pulse * 1.35;

        if (absDx > e.preferredDist + 28) targetVx = e.facing * e.speed * thrust;
        else if (!wallBlocked && absDx < e.preferredDist - 36) targetVx = -e.facing * e.speed * 0.65 * thrust;

        const desiredY = e.baseY - pulse * 12 + Math.sin(e.phase * 0.9) * 8;
        targetVy = (desiredY - e.y) * 0.06;

        e.shootTimer--;
        if (!wallBlocked && e.shootTimer <= 0) {
          const baseCd = Math.max(66, (isHard ? 96 : 134) - rt.currentDungeon.id * 4);
          e.shootTimer = Math.round(baseCd * (e.isElite ? 0.85 : 1)) + Math.random() * 34;
          const spd = 3.6 * (e.projectileSpeedMult || 1);
          const aim = predictTargetPosition(rt, ecx, ecy, spd, isHard || e.isElite);
          const baseAng = Math.atan2(aim.y - ecy, aim.x - ecx);
          const volley = isHard || e.isElite || rt.currentDungeon.id >= 4 ? [-0.14, 0.14] : [0];
          volley.forEach((off, idx) => {
            fireEnemyPower(rt, {
              vfxType: "bio_dart",
              x: ecx,
              y: ecy,
              vx: Math.cos(baseAng + off) * spd,
              vy: Math.sin(baseAng + off) * spd,
              damage: e.damage,
              color: e.isElite ? "#facc15" : "#f472b6",
              radius: 6,
              drawSize: 32,
              life: 185,
              silent: idx > 0
            });
          });
        }
      } else {
        const offset = e.x - e.homeX;
        if (offset > 80) e.patrolDir = -1;
        if (offset < -80) e.patrolDir = 1;
        e.facing = e.patrolDir;
        e.swimPhase += 0.05;
        targetVx = e.patrolDir * e.speed * 0.42;
        targetVy = (e.baseY + Math.sin(e.phase) * 9 - e.y) * 0.045;
      }

      return { targetVx, targetVy, lerpRate: 0.065 };
    },

    dark_eye(rt, e, dx, dy, absDx, dist, isHard, isAggro, wallBlocked) {
      const ecx = e.x + e.width * 0.5;
      const ecy = e.y + e.height * 0.5;
      let targetVx = 0;
      let targetVy = 0;

      if (isAggro) {
        e.facing = dx >= 0 ? 1 : -1;
        if (absDx > e.preferredDist + 32) targetVx = e.facing * e.speed;
        else if (!wallBlocked && absDx < e.preferredDist - 42) targetVx = -e.facing * e.speed * 0.72;

        const desiredY =
          Math.max(82, Math.min(rt.floorY - 108, rt.player.centerY - 38 + (e.hoverBiasY || 0) * 0.6)) +
          Math.sin(e.phase * 1.4) * 14;
        targetVy = (desiredY - e.y) * 0.05;

        e.shootTimer--;
        if (!wallBlocked && e.shootTimer <= 0) {
          const baseCd = Math.max(70, (isHard ? 92 : 126) - rt.currentDungeon.id * 3);
          e.shootTimer = Math.round(baseCd * (e.isElite ? 0.85 : 1)) + Math.random() * 28;
          const spd = (isHard ? 4.3 : 3.55) * (e.projectileSpeedMult || 1);
          const aim = predictTargetPosition(rt, ecx, ecy, spd, isHard || e.isElite);
          const ang = Math.atan2(aim.y - ecy, aim.x - ecx);
          rt.vfx.addImpactFlash(ecx, ecy, 24, "#a855f7", 7);

          fireEnemyPower(rt, {
            vfxType: "dark_orb",
            x: ecx,
            y: ecy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            damage: Math.round(e.damage * 1.22),
            color: "#a855f7",
            radius: 11.5,
            drawSize: isHard || e.isElite ? 52 : 46,
            life: 220,
            darkCurve: true,
            astral: true
          });
        }
      } else {
        const offset = e.x - e.homeX;
        if (offset > 85) e.patrolDir = -1;
        if (offset < -85) e.patrolDir = 1;
        e.facing = e.patrolDir;
        targetVx = e.patrolDir * e.speed * 0.45;
        targetVy = (e.baseY + Math.sin(e.phase) * 10 - e.y) * 0.045;
      }

      return { targetVx, targetVy, lerpRate: 0.07 };
    },

    puffer_guard(rt, e, dx, dy, absDx, dist, isHard, isAggro, wallBlocked) {
      let targetVx = 0;
      let targetVy = 0;

      if (isAggro) {
        e.facing = dx >= 0 ? 1 : -1;
        if (e.burstCooldown > 0) e.burstCooldown--;
        if (!wallBlocked && dist < (isHard || e.isElite ? 188 : 160) && e.burstCooldown <= 0) {
          e.inflateTimer += isHard || e.isElite ? 1.95 : 1.55;
          targetVx = (dx / dist) * e.speed * 0.48;
          targetVy = (dy / dist) * e.speed * 0.42;
          if (e.inflateTimer >= 54) {
            triggerPufferSpikeBurst(rt, e, isHard ? 10 : 8);
            e.inflateTimer = 0;
            e.burstCooldown = Math.max(72, (isHard || e.isElite ? 92 : 130) - rt.currentDungeon.id * 3);
          }
        } else {
          e.inflateTimer = Math.max(0, e.inflateTimer - 1.2);
          targetVx = (dx / dist) * e.speed * 0.92;
          targetVy = (dy / dist) * e.speed * 0.55 + Math.sin(e.phase) * 0.3;
        }
      } else {
        const offset = e.x - e.homeX;
        if (offset > 80) e.patrolDir = -1;
        if (offset < -80) e.patrolDir = 1;
        e.facing = e.patrolDir;
        targetVx = e.patrolDir * e.speed * 0.42;
        targetVy = (e.baseY + Math.sin(e.phase) * 9 - e.y) * 0.045;
      }

      return { targetVx, targetVy, lerpRate: 0.068 };
    },

    missile_mine(rt, e, dx, dy, absDx, dist, isHard, isAggro, wallBlocked) {
      const ecx = e.x + e.width * 0.5;
      const ecy = e.y + e.height * 0.5;
      let targetVx = 0;
      let targetVy = 0;

      if (isAggro) {
        e.facing = dx >= 0 ? 1 : -1;
        if (absDx > e.preferredDist + 24) targetVx = e.facing * e.speed * 0.85;
        else if (!wallBlocked && absDx < e.preferredDist - 35) targetVx = -e.facing * e.speed * 0.6;
        targetVy = (e.baseY + Math.sin(e.phase * 1.4) * 14 - e.y) * 0.05;

        e.shootTimer--;
        if (!wallBlocked && e.shootTimer <= 24) {
          e.inflateTimer = Math.min(52, e.inflateTimer + 2.2);
        } else {
          e.inflateTimer = Math.max(0, e.inflateTimer - 1.5);
        }

        if (!wallBlocked && e.shootTimer <= 0) {
          e.shootTimer = isHard || e.isElite ? 92 : 136;
          e.inflateTimer = 0;
          const spd = (isHard ? 4.35 : 3.55) * (e.projectileSpeedMult || 1);
          const count = isHard || e.isElite ? 2 : 1;

          for (let m = 0; m < count; m++) {
            const launchAng = Math.atan2(dy, dx) + (count === 2 ? (m === 0 ? -0.45 : 0.45) : -0.22);
            fireEnemyPower(rt, {
              vfxType: "missile",
              x: ecx + e.facing * 12,
              y: ecy - 6,
              vx: Math.cos(launchAng) * (spd * 0.72),
              vy: Math.sin(launchAng) * (spd * 0.72) - 0.8,
              damage: Math.round(e.damage * 1.28),
              color: "#fb923c",
              radius: 10,
              drawSize: 48,
              life: isHard ? 240 : 195,
              homing: true,
              turnRate: isHard || e.isElite ? 0.068 : 0.052,
              maxSpeed: spd,
              destructible: true,
              hp: Math.max(12, Math.round(e.maxHp * 0.14)),
              astral: true,
              silent: m > 0
            });
          }
          rt.vfx.addShockwaveRing(ecx, ecy, 54, false, "#fb923c");
        }
      } else {
        const offset = e.x - e.homeX;
        if (offset > 80) e.patrolDir = -1;
        if (offset < -80) e.patrolDir = 1;
        e.facing = e.patrolDir;
        targetVx = e.patrolDir * e.speed * 0.45;
        targetVy = (e.baseY + Math.sin(e.phase) * 9 - e.y) * 0.045;
      }

      return { targetVx, targetVy, lerpRate: 0.065 };
    },

    electric_eel(rt, e, dx, dy, absDx, dist, isHard, isAggro, wallBlocked) {
      const ecx = e.x + e.width * 0.5;
      const ecy = e.y + e.height * 0.5;
      let targetVx = 0;
      let targetVy = 0;
      let lerpRate = 0.085;

      if (isAggro) {
        e.facing = dx >= 0 ? 1 : -1;

        e.shootTimer--;
        if (!wallBlocked && e.shootTimer <= 0 && dist < 390 && e.dashTimer <= 0) {
          e.shootTimer = isHard || e.isElite ? 70 : 108;
          const spd = (isHard ? 4.8 : 4.0) * (e.projectileSpeedMult || 1);
          const ang = Math.atan2(dy, dx);
          fireEnemyPower(rt, {
            vfxType: "electric_orb",
            x: ecx + e.facing * 16,
            y: ecy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            damage: Math.round(e.damage * 1.05),
            color: "#22d3ee",
            radius: 9,
            drawSize: 42,
            life: 175,
            zigzag: true
          });
          rt.vfx.addLightningArc(ecx, ecy, ecx + Math.cos(ang) * 32, ecy + Math.sin(ang) * 32, 2.5, "#22d3ee");
        }

        if (e.dashTimer > 0) {
          e.dashTimer--;
          e.state = "lunge";
          targetVx = e.dashDirX * e.speed * (isHard ? 2.75 : 2.45);
          targetVy = e.dashDirY * e.speed * 1.7;
          lerpRate = 0.28;
          if (e.dashTimer % 4 === 0) {
            rt.vfx.emitPowerTrail("electric_orb", ecx, ecy, e.vx, e.vy, "#22d3ee");
          }
        } else {
          e.dashCooldown--;
          if (!wallBlocked && dist < 280 && e.dashCooldown <= 0) {
            e.state = "charge";
            targetVx = -e.facing * 0.4;
            targetVy = 0;
            if (e.dashCooldown <= -18) {
              e.dashDirX = dx / dist;
              e.dashDirY = dy / dist;
              e.dashTimer = 22;
              e.dashCooldown = isHard || e.isElite ? 70 : 105;
              rt.playSfx("electricShock", rt.getPanForX(ecx));
            }
          } else {
            e.state = "swim";
            targetVx = (dx / dist) * e.speed * 1.12;
            targetVy = (dy / dist) * e.speed * 0.72 + Math.sin(e.phase * 2.2) * 0.65;
          }
        }
      } else {
        const offset = e.x - e.homeX;
        if (offset > 90) e.patrolDir = -1;
        if (offset < -90) e.patrolDir = 1;
        e.facing = e.patrolDir;
        targetVx = e.patrolDir * e.speed * 0.55;
        targetVy = (e.baseY + Math.sin(e.phase * 1.4) * 10 - e.y) * 0.05;
        e.state = "idle";
      }

      return { targetVx, targetVy, lerpRate };
    },

    blue_fire_dragon(rt, e, dx, dy, absDx, dist, isHard, isAggro, wallBlocked) {
      const ecx = e.x + e.width * 0.5;
      const ecy = e.y + e.height * 0.5;
      let targetVx = 0;
      let targetVy = 0;
      let lerpRate = 0.085;

      if (isAggro) {
        e.facing = dx >= 0 ? 1 : -1;

        e.shootTimer--;
        if (!wallBlocked && e.shootTimer <= 0 && dist < 440 && e.dashTimer <= 0) {
          e.shootTimer = isHard || e.isElite ? 74 : 112;
          const spd = (isHard ? 5.1 : 4.2) * (e.projectileSpeedMult || 1);
          const aim = predictTargetPosition(rt, ecx, ecy, spd, isHard || e.isElite);
          const baseAng = Math.atan2(aim.y - ecy, aim.x - ecx);
          const fan = isHard || e.isElite ? [-0.18, 0, 0.18] : [0];

          fan.forEach((off, idx) => {
            fireEnemyPower(rt, {
              vfxType: "blue_fire",
              x: ecx + e.facing * 20,
              y: ecy - 2,
              vx: Math.cos(baseAng + off) * spd,
              vy: Math.sin(baseAng + off) * spd,
              damage: Math.round(e.damage * 1.18),
              color: "#38bdf8",
              radius: 10,
              drawSize: isHard || e.isElite ? 56 : 50,
              life: 195,
              astral: true,
              silent: idx > 0
            });
          });
          rt.vfx.addImpactFlash(ecx + e.facing * 20, ecy, 22, "#38bdf8", 7);
        }

        if (e.dashTimer > 0) {
          e.dashTimer--;
          e.state = "lunge";
          targetVx = e.dashDirX * e.speed * (isHard ? 2.6 : 2.3);
          targetVy = e.dashDirY * e.speed * 1.65;
          lerpRate = 0.25;
          if (e.dashTimer % 3 === 0) {
            rt.vfx.emitPowerTrail("blue_fire", ecx, ecy, e.vx, e.vy, "#38bdf8");
          }
        } else {
          e.dashCooldown--;
          if (!wallBlocked && dist < 260 && e.dashCooldown <= 0) {
            e.state = "charge";
            targetVx = -e.facing * 0.45;
            targetVy = -0.35;
            if (e.dashCooldown <= -20) {
              e.dashDirX = dx / dist;
              e.dashDirY = dy / dist;
              e.dashTimer = 22;
              e.dashCooldown = isHard || e.isElite ? 80 : 118;
            }
          } else {
            e.state = "swim";
            if (absDx > e.preferredDist + 30) targetVx = e.facing * e.speed * 1.05;
            else if (!wallBlocked && absDx < e.preferredDist - 25) targetVx = -e.facing * e.speed * 0.6;
            const desiredY =
              Math.max(78, Math.min(rt.floorY - 96, rt.player.centerY - 46 + (e.hoverBiasY || 0) * 0.5)) +
              Math.sin(e.phase * 1.8) * 16;
            targetVy = (desiredY - e.y) * 0.065;
          }
        }
      } else {
        const offset = e.x - e.homeX;
        if (offset > 95) e.patrolDir = -1;
        if (offset < -95) e.patrolDir = 1;
        e.facing = e.patrolDir;
        targetVx = e.patrolDir * e.speed * 0.55;
        targetVy = (e.baseY + Math.sin(e.phase * 1.5) * 12 - e.y) * 0.05;
        e.state = "idle";
      }

      return { targetVx, targetVy, lerpRate };
    }
  };

  // ==================== SEPARACIÓN FÍSICA DOBLE PASADA ANTI-APILAMIENTO ====================
  function resolveEnemySeparation(rt, enemies) {
    const minY = 66;
    const count = enemies.length;
    if (count < 2) return;

    // 2 pasadas por tick resuelven cadenas de 3+ enemigos contra bordes, fosas o debajo de plataformas
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < count; i++) {
        const a = enemies[i];
        if (!a) continue;

        for (let j = i + 1; j < count; j++) {
          const b = enemies[j];
          if (!b || Boolean(a.flying) !== Boolean(b.flying)) continue;

          const acx = a.x + a.width * 0.5;
          const bcx = b.x + b.width * 0.5;
          const dx = bcx - acx;

          if (!a.flying) {
            // Radio real incluyendo pinzas/sprite para que jamás se encimen dos cangrejos
            const minGap = (a.width + b.width) * 0.84;
            const absDx = Math.abs(dx);
            if (absDx >= minGap) continue;

            const overlap = minGap - absDx;
            const dir = absDx > 0.5 ? Math.sign(dx) : i % 2 === 0 ? 1 : -1;
            const totalPush = Math.min(10, overlap * 0.55 + 1.0);
            const halfPush = totalPush * 0.5;

            const movedA = tryMoveEnemyX(rt, a, -dir * halfPush);
            const movedB = tryMoveEnemyX(rt, b, dir * halfPush);

            // Empuje asimétrico: si uno tocó el borde izquierdo, una fosa o una compuerta, el otro absorbe el resto
            if (!movedA && movedB) {
              tryMoveEnemyX(rt, b, dir * halfPush);
            } else if (movedA && !movedB) {
              tryMoveEnemyX(rt, a, -dir * halfPush);
            }
          } else {
            // Voladores: repulsión radial 2D (X + Y) con respaldo asimétrico contra muros/bordes
            const acy = a.y + a.height * 0.5;
            const bcy = b.y + b.height * 0.5;
            const dy = bcy - acy;
            const minDist = (a.width + b.width) * 0.82;
            const dist = Math.hypot(dx, dy);
            if (dist >= minDist) continue;

            const nx = dist > 0.5 ? dx / dist : i % 2 === 0 ? 1 : -1;
            const ny = dist > 0.5 ? dy / dist : j % 2 === 0 ? -0.6 : 0.6;
            const overlap = minDist - dist;
            const totalPush = Math.min(7.5, overlap * 0.45 + 0.7);
            const halfX = nx * totalPush * 0.5;
            const halfY = ny * totalPush * 0.5;

            const movedA = tryMoveEnemyX(rt, a, -halfX);
            const movedB = tryMoveEnemyX(rt, b, halfX);
            if (!movedA && movedB) tryMoveEnemyX(rt, b, halfX);
            else if (movedA && !movedB) tryMoveEnemyX(rt, a, -halfX);

            a.y = Math.max(minY, Math.min(rt.floorY - a.height - 18, a.y - halfY));
            b.y = Math.max(minY, Math.min(rt.floorY - b.height - 18, b.y + halfY));
          }
        }
      }
    }
  }

  // ==================== SPAWN DINÁMICO CONTROLADO POR DENSIDAD EN PANTALLA ====================
  function spawnDynamicEnemy(rt) {
    if (rt.bossTriggered) return;

    const isHard = Boolean(rt.currentDungeon.isHard);
    const camLeft = rt.cameraX - 40;
    const camRight = rt.cameraX + rt.viewW + 40;
    const progress = Math.max(0, Math.min(1, rt.player.x / Math.max(1, rt.bossGateX)));
    const totalSectors = rt.currentDungeon.sectors || 10;
    const playerSector = Math.max(1, Math.ceil(progress * totalSectors));

    // Límite estricto de enemigos simultáneos visibles para evitar saturación en Sector 1
    const maxVisibleCap = isHard ? 6 : playerSector <= 3 ? 4 : 5;
    const maxNearbyCap = Math.min(rt.currentDungeon.maxActiveEnemies || 6, isHard ? 7 : 5);

    let onScreenCount = 0;
    let nearbyCount = 0;
    const kindOnScreen = {};

    for (let i = 0; i < rt.enemies.length; i++) {
      const e = rt.enemies[i];
      if (!e || e.hp <= 0) continue;
      if (Math.abs(e.x - rt.player.x) < rt.viewW * 1.1) {
        nearbyCount++;
      }
      if (e.x + e.width > camLeft && e.x < camRight) {
        onScreenCount++;
        const k = e.kind || e.type;
        kindOnScreen[k] = (kindOnScreen[k] || 0) + 1;
      }
    }

    if (onScreenCount >= maxVisibleCap || nearbyCount >= maxNearbyCap) return;

    const side = Math.random() < 0.82 ? 1 : -1;
    let sx = rt.player.x + side * (rt.viewW * 0.58 + 70 + Math.random() * 170);
    sx = Math.max(140, Math.min(rt.bossGateX - 160, sx));

    const ratio = Math.max(0, Math.min(1, sx / Math.max(1, rt.bossGateX)));
    const sector = Math.max(1, Math.ceil(ratio * totalSectors));
    let cfg = DUNGEON_DATA.createEnemyConfig(rt.currentDungeon, sector, null, rt.currentDungeon.difficulty, false);

    // Anti-saturación de un mismo tipo (evita 6 medusas o 5 cangrejos iguales a la vez)
    if ((kindOnScreen[cfg.kind] || 0) >= 2) {
      const altCfg = DUNGEON_DATA.createEnemyConfig(
        rt.currentDungeon,
        sector,
        null,
        rt.currentDungeon.difficulty,
        false
      );
      if ((kindOnScreen[altCfg.kind] || 0) < (kindOnScreen[cfg.kind] || 0)) {
        cfg = altCfg;
      } else if ((kindOnScreen[cfg.kind] || 0) >= 3) {
        return;
      }
    }

    if (!cfg.flying && wouldStepIntoPit(rt, sx, cfg.width)) {
      const hitPit = rt.pits.find(
        (pit) => sx + cfg.width * 0.5 > pit.x - 16 && sx + cfg.width * 0.5 < pit.x + pit.width + 16
      );
      if (hitPit) sx = Math.min(rt.bossGateX - 160, hitPit.x + hitPit.width + 48);
    }

    sx = nudgeOutsideDestructibleWalls(rt, sx, cfg.width);

    // No generar encima de otro enemigo ya presente en esa posición
    const tooCrowded = rt.enemies.some(
      (e) => Boolean(e.flying) === Boolean(cfg.flying) && Math.abs(e.x - sx) < 96
    );
    if (tooCrowded) return;

    const sy = cfg.flying
      ? Math.max(82, rt.floorY - 125 - Math.random() * 110)
      : rt.floorY - cfg.height;

    rt.enemies.push(buildEnemy(rt, cfg, sx, sy, false));
  }

  function updateEnemies(rt) {
    const enemies = rt.enemies;
    const player = rt.player;
    const isHard = Boolean(rt.currentDungeon.isHard);
    const camLeft = rt.cameraX - 18;
    const camRight = rt.cameraX + rt.viewW + 18;

    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      const ecx = e.x + e.width * 0.5;
      const ecy = e.y + e.height * 0.5;
      const dx = player.centerX - ecx;
      const dy = player.centerY - ecy;
      const absDx = Math.abs(dx);

      if (!e.isDispersed && !e.isBossMinion && absDx > rt.viewW * 1.45) {
        enemies.splice(i, 1);
        continue;
      }
      if (e.isDispersed && !e.isBossMinion && absDx > rt.viewW * 1.6) {
        continue;
      }

      // Detección inmediata al aparecer en pantalla -> dispara signo ? amarillo y persigue a STREEX
      const inViewport = e.x + e.width > camLeft && e.x < camRight;
      if (!e.alerted && inViewport) {
        e.alerted = true;
        e.alertTimer = 46;
        e.alertMaxTimer = 46;
        if (absDx > 4) e.facing = dx >= 0 ? 1 : -1;
      }
      if (e.alertTimer > 0) e.alertTimer--;

      e.phase += 0.032;
      if (e.hitFlash > 0) e.hitFlash--;
      const dist = Math.hypot(dx, dy) || 1;
      const isAggro = Boolean(e.alerted) || absDx <= e.aggroRange;
      const wallBlocked = hasWallBetween(rt, ecx, player.centerX);

      const prevX = e.x;
      const aiFn = AI_HANDLERS[e.aiStyle] || AI_HANDLERS.crab_lunge;
      const res = aiFn(rt, e, dx, dy, absDx, dist, isHard, isAggro, wallBlocked);

      if (e.flying && res) {
        const lerpRate = res.lerpRate || 0.07;
        e.vx += (res.targetVx - e.vx) * lerpRate;
        e.vy += (res.targetVy - e.vy) * lerpRate;
        const bounds = getWorldBoundsForEnemy(rt, e);
        e.x = Math.max(bounds.minX, Math.min(bounds.maxX, e.x + e.vx));
        e.y += e.vy;

        const minY = 66;
        const maxY = rt.floorY - e.height - 16;
        if (e.y < minY) {
          e.y = minY;
          e.vy *= -0.3;
        }
        if (e.y > maxY) {
          e.y = maxY;
          e.vy *= -0.3;
        }
      }

      // Bloqueo físico absoluto contra Compuertas Blindadas (0 traspaso de monstruos)
      resolveEnemyWallCollision(rt, e, prevX);
    }

    // Separación física doble pasada entre todos los enemigos activos (terrestres y voladores)
    resolveEnemySeparation(rt, enemies);

    // Comprobación de contacto cuerpo a cuerpo con STREEX tras separar posiciones
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (!e) continue;
      const hitDist = Math.hypot(
        player.centerX - (e.x + e.width * 0.5),
        player.centerY - (e.y + e.height * 0.5)
      );
      if (hitDist < 22 + Math.min(e.width, e.height) * 0.42) {
        rt.applyPlayerHit(e.damage, e);
        if (rt.gameState !== "playing") return;
      }
    }
  }

  return {
    predictTargetPosition,
    fireEnemyPower,
    triggerBeetleSeismicSlam,
    triggerPufferSpikeBurst,
    buildEnemy,
    wouldStepIntoPit,
    hasWallBetween,
    nudgeOutsideDestructibleWalls,
    resolveEnemyWallCollision,
    spawnDynamicEnemy,
    updateEnemies
  };
})();
