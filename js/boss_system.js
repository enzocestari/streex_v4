// js/boss_system.js — Módulo de Jefes Finales, Modo Furia, Peligros de Arena y Cofre del Tesoro v3.6 PRO
// Estándares Mobile Action-2D (0 Emojis en Callouts, Alta Lectura en 6", Safe roundRect):
// - Drop de Orbe del Laboratorio 20% EXCLUSIVO de Jefes Finales (drop_orb.png)
// - Carga de Ataque Definitivo ULTI ("Furia Abisal") al golpear Jefes y romper Barreras Protectoras
// - Jefes Multicapa con Escudo Cristalino, Fase 2 Furia con Plataformas, Teletransporte, Invocación y Cofre del Tesoro

window.BossSystem = (() => {
  "use strict";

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

  function firePower(rt, cfg) {
    if (window.EnemyAI && typeof window.EnemyAI.fireEnemyPower === "function") {
      window.EnemyAI.fireEnemyPower(rt, cfg);
    }
  }

  function summonBossMinions(rt, b, overrideCount = null) {
    if (!b || !b.phase2Summon) return;
    const activeMinions = rt.enemies.filter((e) => e.isBossMinion).length;
    const maxMinions = b.furyMode ? (rt.currentDungeon.isHard ? 5 : 4) : 2;
    if (activeMinions >= maxMinions) return;

    const count = Math.min(maxMinions - activeMinions, overrideCount || b.phase2Summon.count || 1);
    const kind = b.phase2Summon.kind || (b.universe === "astral" ? "astral_jelly" : "jelly");
    const isAstral = b.universe === "astral";

    for (let i = 0; i < count; i++) {
      const cfg = DUNGEON_DATA.createEnemyConfig(
        rt.currentDungeon,
        rt.currentDungeon.sectors || 10,
        kind,
        rt.currentDungeon.difficulty,
        false
      );
      cfg.hp = Math.max(28, Math.round(cfg.hp * 0.56));
      cfg.maxHp = cfg.hp;
      cfg.shields = 1;
      cfg.maxShields = 1;
      cfg.goldCount = 1;
      cfg.xpCount = 1;
      cfg.isBossMinion = true;

      const offset = (i === 0 ? -1 : 1) * (95 + Math.random() * 45);
      const sx = Math.max(
        rt.bossArenaMinX + 45,
        Math.min(rt.worldWidth - 75, b.x + b.width * 0.5 + offset)
      );
      const sy = cfg.flying ? Math.max(96, rt.floorY - 165 - i * 32) : rt.floorY - cfg.height;

      const minion = window.EnemyAI.buildEnemy(rt, cfg, sx, sy, true);
      minion.aggroRange = 1100;
      rt.enemies.push(minion);
      rt.vfx.addShockwaveRing(
        sx + minion.width * 0.5,
        sy + minion.height * 0.5,
        48,
        false,
        isAstral ? "#e879f9" : "#38bdf8"
      );
    }

    rt.vfx.addFloatingText(
      b.x + b.width * 0.5,
      b.y - 36,
      "REFUERZOS EN ARENA",
      isAstral ? "#e879f9" : "#facc15",
      1.15
    );
    rt.playSfx("telegraph", rt.getPanForX(b.x + b.width * 0.5));
  }

  function teleportBoss(rt, b) {
    if (!b) return;
    const oldX = b.x + b.width * 0.5;
    const oldY = b.y + b.height * 0.5;
    const col = b.furyMode ? "#facc15" : b.universe === "astral" ? "#e879f9" : "#38bdf8";

    rt.vfx.addShockwaveRing(oldX, oldY, 72, false, col);
    rt.vfx.spawnExplosion(oldX, oldY, col, 10);

    const arenaMid = (rt.bossArenaMinX + rt.worldWidth) * 0.5;
    const destRight = rt.player.centerX < arenaMid;
    const targetX = destRight
      ? rt.worldWidth - b.width - 55 - Math.random() * 75
      : rt.bossArenaMinX + 55 + Math.random() * 75;
    const targetY = b.isGround
      ? rt.floorY - b.height
      : Math.max(90, rt.floorY - 185 - Math.random() * 55);

    b.x = Math.max(rt.bossArenaMinX + 24, Math.min(rt.worldWidth - b.width - 24, targetX));
    b.y = targetY;
    b.vx = 0;
    b.vy = 0;

    const newX = b.x + b.width * 0.5;
    const newY = b.y + b.height * 0.5;
    rt.vfx.addShockwaveRing(newX, newY, 84, true, col);
    rt.vfx.spawnExplosion(newX, newY, col, 12);
    rt.playSfx("dash", destRight ? 1 : -1);
  }

  function spawnBoss(rt) {
    const b = rt.currentDungeon.boss;
    const isGroundBoss = b.archetype === "crab" || b.archetype === "astral_crab";
    rt.bossArenaMinX = Math.max(0, rt.worldWidth - rt.bossArenaWidth);
    const totalLayers = Math.max(1, Number(b.shieldLayers) || 2);
    const layerHp = Math.max(180, Number(b.shieldLayerHp) || Math.round((b.hp || 2200) * 0.18));

    rt.boss = {
      name: b.name,
      title: b.title || "GUARDIÁN ABISAL",
      archetype: b.archetype || "crab",
      furyRevive: b.furyRevive !== false,
      furyRevived: false,
      furyMode: false,
      furyAttackSpeedMult: b.furyAttackSpeedMult || 2.0,
      furyShieldLayers: b.furyShieldLayers || 1,
      potionDropChance:
        b.potionDropChance !== undefined
          ? b.potionDropChance
          : GAME_DATA.BOSS_POTION_DROP_CHANCE || 0.1,
      currentPhase: 1,
      canTeleport: Boolean(b.canTeleport),
      specialAttack: b.specialAttack || "meteor_rain",
      specialLabel: b.specialLabel || "ATAQUE ESPECIAL",
      phase2Attack: b.phase2Attack || b.specialAttack || "meteor_rain",
      phase2Label: b.phase2Label || b.specialLabel || "MODO FURIA",
      phase2Summon: b.phase2Summon || null,
      universe: rt.currentDungeon.universe,
      isGround: isGroundBoss,
      x: rt.worldWidth - 190,
      y: isGroundBoss ? rt.floorY - 112 : rt.floorY - 175,
      vx: 0,
      vy: 0,
      homeX: rt.worldWidth - 185,
      homeY: isGroundBoss ? rt.floorY - 112 : rt.floorY - 175,
      width: 112,
      height: 110,
      hp: b.hp,
      maxHp: b.hp,
      shieldLayers: totalLayers,
      maxShieldLayers: totalLayers,
      shieldLayerHp: layerHp,
      maxShieldLayerHp: layerHp,
      shieldHitFlash: 0,
      damage: b.damage,
      points: b.points,
      goldCoins: b.goldCoins,
      xpOrbs: b.xpOrbs,
      facing: -1,
      phase: 0,
      hitFlash: 0,
      state: "hover",
      stateTimer: rt.currentDungeon.isHard ? 112 : 145,
      reviveDuration: 78,
      shootTimer: rt.currentDungeon.isHard ? 72 : 95,
      attackCycle: 0,
      activeSpecialType: b.specialAttack || "meteor_rain",
      activeSpecialLabel: b.specialLabel || "ATAQUE ESPECIAL",
      specialSubTick: 0,
      slamStage: 0,
      slamTargetX: rt.worldWidth - 340,
      voltDropTick: 0,
      chargeDirX: -1
    };

    rt.bossTriggered = true;
    rt.enemies = rt.enemies.filter((e) => e.x >= rt.bossArenaMinX - 80);
    rt.vfx.triggerShake(13);
    rt.triggerScreenFlash(rt.currentDungeon.universe === "astral" ? "#e879f9" : "#f43f5e", 0.22);
    rt.vfx.addFloatingText(
      rt.boss.x + rt.boss.width * 0.5,
      rt.boss.y - 40,
      `JEFE · ${rt.boss.name}`,
      "#fb7185",
      1.28
    );
    rt.vfx.addFloatingText(
      rt.boss.x + rt.boss.width * 0.5,
      rt.boss.y - 16,
      `${totalLayers} BARRERAS PROTECTORAS`,
      "#67e8f9",
      1.0
    );
    rt.playSfx("bossRoar");
    rt.playSfx("setAmbience", "boss");
  }

  function triggerBossFuryRevive(rt, b) {
    const bcx = b.x + b.width * 0.5;
    const bcy = b.y + b.height * 0.5;

    b.furyRevived = true;
    b.furyMode = true;
    b.currentPhase = 2;
    b.hp = 1;
    b.shieldLayers = b.furyShieldLayers || 1;
    b.maxShieldLayers = b.shieldLayers;
    b.shieldLayerHp = b.maxShieldLayerHp;
    b.vx = 0;
    b.vy = 0;
    b.state = "reviving";
    b.reviveDuration = 78;
    b.stateTimer = b.reviveDuration;
    b.attackCycle = 0;
    b.slamStage = 0;
    b.damage = Math.round(b.damage * 1.18);

    rt.enemyProjectiles.length = 0;
    rt.bossHazards.length = 0;

    rt.hitStopFrames = 5;
    rt.vfx.triggerShake(18);
    rt.triggerScreenFlash("#facc15", 0.34);
    rt.vfx.addShockwaveRing(bcx, bcy, 185, true, "#facc15");
    rt.vfx.addGroundShockwave(bcx, rt.floorY, 185, "#facc15", 26);
    rt.vfx.spawnExplosion(bcx, bcy, "#fb923c", 28);
    rt.vfx.addFloatingText(bcx, b.y - 42, "MODO FURIA ACTIVADO", "#facc15", 1.4);
    rt.vfx.addFloatingText(bcx, b.y - 18, "ESCUDO ÍGNEO · ATAQUE x2", "#fb7185", 1.1);
    rt.playSfx("bossFuryRevive");
    rt.playSfx("setBossFuryMusic", true);

    rt.spawnBossFuryPlatforms();
  }

  function spawnBossChest(rt, cx, cy) {
    const d = rt.currentDungeon;
    const bonusGold = (d.rewards && d.rewards.firstClearBonusGold) || 260;
    const bonusXp = Math.round(20 * (d.rewards ? d.rewards.xpMultiplier : 1));
    const totalCoinsToSpit = Math.min(
      34,
      Math.max(14, Math.round((16 + d.id * 1.6) * (d.isHard ? 0.65 : 1)))
    );
    const coinVal = Math.max(1, Math.floor(bonusGold / totalCoinsToSpit));
    const remainderGold = Math.max(0, bonusGold - coinVal * totalCoinsToSpit);
    const totalXpToSpit = Math.min(20, Math.max(10, bonusXp));
    const xpVal = Math.max(1, Math.floor(bonusXp / totalXpToSpit));

    rt.bossChest = {
      x: Math.max(rt.bossArenaMinX + 70, Math.min(rt.worldWidth - 126, cx - 28)),
      y: cy - 22,
      vy: -6.8,
      width: 56,
      height: 44,
      opened: false,
      openAnim: 0,
      pulse: 0,
      bonusGold,
      bonusXp,
      coinsRemaining: totalCoinsToSpit,
      coinValue: coinVal,
      remainderGold,
      xpRemaining: totalXpToSpit,
      xpValue: xpVal,
      fountainTick: 0
    };
    rt.vfx.addFloatingText(cx, cy - 38, "COFRE DEL TESORO DESBLOQUEADO", "#facc15", 1.22);
  }

  function hitBoss(rt, rawDamage, isPower, opts = {}) {
    const boss = rt.boss;
    if (!boss || boss.hp <= 0 || boss.state === "reviving") return;

    const player = rt.player;
    const bcx = boss.x + boss.width * 0.5;
    const bcy = boss.y + boss.height * 0.5;
    const pan = rt.getPanForX(bcx);
    const ultCfg = (typeof GAME_DATA !== "undefined" && GAME_DATA.ULTIMATE_CONFIG) || {};

    const crit = opts.skipCrit ? { isCrit: false, multiplier: 1 } : player.rollCriticalHit(opts);
    const damage = Math.round(rawDamage * crit.multiplier);

    if ((boss.shieldLayers || 0) > 0) {
      const shieldBonus = (opts.shieldDamageMult || 1) * ((opts.shieldBreak || 1) > 1 ? 1.45 : 1);
      const shieldDmg = Math.max(1, Math.round(damage * shieldBonus));
      boss.shieldLayerHp = Math.max(0, (boss.shieldLayerHp || 0) - shieldDmg);
      boss.shieldHitFlash = 7;
      boss.hitFlash = 4;

      const shieldCol = boss.furyMode ? "#facc15" : boss.universe === "astral" ? "#e879f9" : "#38bdf8";

      if (boss.shieldLayerHp <= 0) {
        boss.shieldLayers--;
        rt.vfx.spawnShieldBreak(bcx, bcy, shieldCol, true);
        rt.triggerScreenFlash(shieldCol, 0.2);
        rt.playSfx("shieldBreak", pan, true);
        player.onEnemyShieldBroken();
        if (!opts.fromUlt && typeof player.addUltCharge === "function") {
          player.addUltCharge(ultCfg.chargeOnShieldBreak || 4);
        }

        if (boss.shieldLayers > 0) {
          boss.shieldLayerHp = boss.maxShieldLayerHp;
          rt.vfx.addFloatingText(
            bcx,
            boss.y - 24,
            `BARRERA ROTA (${boss.shieldLayers} REST.)`,
            "#67e8f9",
            1.16
          );
        } else {
          rt.vfx.addFloatingText(bcx, boss.y - 24, "BARRERA DEL JEFE DESTRUIDA", "#fde047", 1.26);
        }
      } else {
        if (!opts.fromUlt && typeof player.addUltCharge === "function") {
          player.addUltCharge((ultCfg.chargeOnBossHit || 1.5) * 0.75);
        }
        rt.vfx.spawnShieldHit(
          bcx + (Math.random() - 0.5) * 44,
          bcy + (Math.random() - 0.5) * 34,
          shieldCol,
          28
        );
        rt.vfx.addFloatingText(
          bcx + (Math.random() - 0.5) * 28,
          boss.y - 12,
          `ESC -${shieldDmg}`,
          "#67e8f9",
          0.95
        );
        rt.playSfx("shieldHit", pan, true);
      }
      return;
    }

    boss.hp = Math.max(0, boss.hp - damage);
    boss.hitFlash = 6;

    if (!opts.fromUlt && typeof player.addUltCharge === "function") {
      player.addUltCharge(ultCfg.chargeOnBossHit || 1.5);
    }

    if (crit.isCrit) {
      rt.vfx.spawnCritBurst(bcx, bcy, "#facc15");
      rt.vfx.addFloatingText(
        bcx + (Math.random() - 0.5) * 24,
        boss.y - 16,
        `CRIT ${damage}`,
        "#fde047",
        1.28
      );
      rt.playSfx("critHit", pan);
    } else {
      rt.vfx.addFloatingText(
        bcx + (Math.random() - 0.5) * 24,
        boss.y - 12,
        opts.fromUlt ? `ULTI ${damage}` : isPower ? `★ ${damage}` : `${damage}`,
        opts.fromUlt ? "#fef08a" : isPower ? "#facc15" : "#fda4af",
        opts.fromUlt ? 1.3 : isPower ? 1.18 : 1
      );
    }

    const healed = player.onPlayerAttackHit(boss.hp <= 0);
    if (healed > 0) {
      rt.vfx.addFloatingText(player.centerX, player.y - 14, `+${healed} HP`, "#4ade80", 0.9);
    }

    if (boss.hp <= 0) {
      if (boss.furyRevive && !boss.furyRevived) {
        triggerBossFuryRevive(rt, boss);
        return;
      }

      rt.runScore += boss.points || 2000;
      const mpBossGain = (GAME_DATA.MP_CONFIG && GAME_DATA.MP_CONFIG.mpOnBossKill) || 35;
      player.addMp(mpBossGain);

      rt.vfx.spawnDeathBurst(bcx, bcy, boss.universe === "astral" ? "#e879f9" : "#facc15", true);
      rt.vfx.spawnDeathBurst(bcx + 18, bcy - 12, "#fb7185", true);
      rt.vfx.addGroundShockwave(bcx, rt.floorY, 210, "#facc15", 28);
      rt.vfx.triggerShake(20);
      rt.triggerScreenFlash("#fef08a", 0.34);
      rt.hitStopFrames = 5;
      rt.playSfx("explosion", true, pan);
      rt.playSfx("setBossFuryMusic", false);
      rt.playSfx("setAmbience", rt.currentDungeon.universe === "astral" ? "astral" : "abyss");

      rt.enemyProjectiles.length = 0;
      rt.bossHazards.length = 0;
      rt.enemies = rt.enemies.filter((e) => !e.isBossMinion);

      // DROP EXCLUSIVO DE JEFES FINALES: 20% de probabilidad de soltar 1 Orbe del Laboratorio
      const orbDropChance =
        typeof GAME_DATA !== "undefined" && GAME_DATA.BOSS_ORB_DROP_CHANCE !== undefined
          ? GAME_DATA.BOSS_ORB_DROP_CHANCE
          : 0.2;
      if (Math.random() < orbDropChance) {
        rt.spawnOrbFragmentDrop(bcx, bcy, 1);
        rt.vfx.addFloatingText(bcx, bcy - 68, "DROP RARO · ORBE DEL LAB", "#67e8f9", 1.3);
      }

      // Drop raro de Poción HP/MP (10%)
      const dropChance = boss.potionDropChance !== undefined ? boss.potionDropChance : 0.1;
      if (Math.random() < dropChance) {
        rt.spawnPotionDrop(bcx, bcy, Math.random() < 0.5 ? "hp" : "mp");
      }

      const totalGold = boss.goldCoins || 140;
      const physCoins = Math.min(20, Math.max(8, Math.round(totalGold / 12)));
      const coinVal = Math.max(1, Math.floor(totalGold / physCoins));
      const remainderGold = Math.max(0, totalGold - physCoins * coinVal);

      rt.spawnLoot(bcx, bcy, physCoins, Math.min(18, boss.xpOrbs || 30), 5.6, coinVal);
      if (remainderGold > 0) {
        player.gold += remainderGold;
        rt.runGoldEarned += remainderGold;
      }

      spawnBossChest(rt, bcx, bcy);
      rt.boss = null;
      return;
    }

    if (!crit.isCrit) rt.playSfx("hit", isPower, pan);
  }

  // ==================== ATAQUES ESPECIALES DE JEFES ====================
  function selectBossSpecial(b) {
    const isFury = Boolean(b.furyMode);
    let rawKey = isFury ? b.phase2Attack || b.specialAttack : b.specialAttack;
    let label = isFury ? b.phase2Label || b.specialLabel : b.specialLabel;

    if (isFury && b.attackCycle % 3 === 2 && b.specialAttack !== b.phase2Attack) {
      rawKey = b.specialAttack;
      label = b.specialLabel;
    }

    if (rawKey === "omega_phase1") {
      const cycle = ["meteor_rain", "lightning_strikes"];
      rawKey = cycle[b.attackCycle % cycle.length];
    } else if (rawKey === "omega_abyss") {
      const cycle = ["abyssal_beam", "lightning_strikes"];
      rawKey = cycle[b.attackCycle % cycle.length];
    } else if (rawKey === "omega_combo") {
      const cycle = ["seismic_meteor", "lightning_strikes", "abyssal_beam", "spike_nova"];
      rawKey = cycle[b.attackCycle % cycle.length];
    }

    return { type: rawKey || "meteor_rain", label: label || "ATAQUE ESPECIAL" };
  }

  function spawnMeteorVolley(rt, b, count) {
    const isAstral = b.universe === "astral";
    const arenaLeft = rt.bossArenaMinX + 42;
    const arenaRight = rt.worldWidth - 48;
    const arenaSpan = Math.max(240, arenaRight - arenaLeft);

    for (let i = 0; i < count; i++) {
      const mx = arenaLeft + ((i + 0.25 + Math.random() * 0.5) / count) * arenaSpan;
      rt.bossHazards.push({
        kind: "meteor_warning",
        x: mx,
        y: 16,
        warnTimer: (b.furyMode ? 22 : 32) + i * (b.furyMode ? 7 : 10),
        damage: Math.max(5, Math.round(b.damage * 0.9)),
        color: b.furyMode ? "#facc15" : isAstral ? "#e879f9" : "#fb923c",
        astral: isAstral
      });
    }
  }

  function spawnSeismicShockwaves(rt, b, originX) {
    const isAstral = b.universe === "astral";
    const col = b.furyMode ? "#facc15" : isAstral ? "#e879f9" : "#22d3ee";
    const spd = b.furyMode ? 6.4 : 4.5;

    [-1, 1].forEach((dir) => {
      rt.bossHazards.push({
        kind: "shockwave_pulse",
        x: originX + dir * 24,
        y: rt.floorY - 18,
        vx: dir * spd,
        width: 28,
        height: 40,
        damage: Math.max(6, Math.round(b.damage * 0.95)),
        color: col,
        life: 155
      });
    });

    rt.vfx.addGroundShockwave(originX, rt.floorY, 155, col, 24);
    rt.vfx.spawnCrystalShards(originX, rt.floorY - 4, col, 12, 0);
    rt.vfx.addShockwaveRing(originX, rt.floorY - 6, 120, true, col);
    rt.vfx.spawnExplosion(originX, rt.floorY - 6, col, 16);
    rt.vfx.triggerShake(11);
    rt.playSfx("seismicSlam", rt.getPanForX(originX));
  }

  function startBossSpecial(rt, b, isFury) {
    const type = b.activeSpecialType;
    const bcx = b.x + b.width * 0.5;
    const bcy = b.y + b.height * 0.5;
    const pan = rt.getPanForX(bcx);
    const isAstral = b.universe === "astral";
    const arenaLeft = rt.bossArenaMinX + 42;
    const arenaRight = rt.worldWidth - 48;
    const arenaSpan = Math.max(240, arenaRight - arenaLeft);

    if (b.canTeleport && Math.random() < (isFury ? 0.8 : 0.45)) {
      teleportBoss(rt, b);
    }

    if (type === "seismic_slam" || type === "seismic_meteor") {
      b.slamStage = 1;
      b.slamTargetX = Math.max(
        arenaLeft + 20,
        Math.min(arenaRight - b.width - 20, rt.player.centerX - b.width * 0.5)
      );
      b.vy = isFury ? -14.2 : -12.6;
      b.stateTimer = isFury ? 70 : 95;
      rt.playSfx("jump", 2, pan);
    } else if (type === "volt_dash") {
      b.chargeDirX = rt.player.centerX < bcx ? -1 : 1;
      b.voltDropTick = isFury ? 6 : 9;
      b.stateTimer = isFury ? 38 : 48;
      rt.vfx.triggerShake(6);
      rt.playSfx("electricShock", pan);
    } else if (type === "meteor_rain") {
      rt.vfx.addSkyBeam(bcx, 0, bcy, isFury ? "#facc15" : isAstral ? "#e879f9" : "#38bdf8", 22);
      rt.vfx.triggerShake(8);
      rt.playSfx("blueFire", pan);
      spawnMeteorVolley(rt, b, isFury ? 9 : 6);
      if (isFury && b.phase2Summon) summonBossMinions(rt, b, 1);
      b.stateTimer = isFury ? 48 : 72;
    } else if (type === "spike_nova" || type === "summon_nova") {
      if (type === "summon_nova") summonBossMinions(rt, b);
      const count = isFury ? 14 : 10;
      const spd = isFury ? 4.8 : 3.4;
      for (let k = 0; k < count; k++) {
        const ang = (Math.PI * 2 * k) / count;
        firePower(rt, {
          vfxType: "bio_dart",
          x: bcx,
          y: bcy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          damage: b.damage,
          astral: isAstral,
          color: isFury ? "#fb923c" : isAstral ? "#c084fc" : "#facc15",
          radius: 6,
          drawSize: 32,
          life: 175,
          silent: k > 0
        });
      }
      rt.vfx.addShockwaveRing(bcx, bcy, 95, true, isFury ? "#fb923c" : isAstral ? "#c084fc" : "#facc15");
      b.specialSubTick = isFury ? 16 : 26;
      b.stateTimer = isFury ? 38 : 58;
    } else if (type === "lightning_strikes") {
      const count = isFury ? 5 : 3;
      for (let i = 0; i < count; i++) {
        const lx = arenaLeft + ((i + 0.5) / count) * arenaSpan + (Math.random() - 0.5) * 44;
        rt.bossHazards.push({
          kind: "lightning_column",
          x: Math.max(arenaLeft, Math.min(arenaRight, lx)),
          width: 34,
          warnTimer: isFury ? 34 : 52,
          activeTimer: 20,
          damage: Math.max(6, Math.round(b.damage * 1.15)),
          color: isFury ? "#facc15" : isAstral ? "#e879f9" : "#38bdf8"
        });
      }
      rt.playSfx("electricShock", pan);
      b.stateTimer = isFury ? 52 : 76;
    } else if (type === "plasma_spiral" || type === "summon_spiral") {
      if (type === "summon_spiral") summonBossMinions(rt, b);
      b.specialSubTick = 1;
      b.stateTimer = isFury ? 48 : 64;
    } else if (type === "abyssal_beam" || type === "fire_beam" || type === "astral_beam_summon") {
      if (type === "astral_beam_summon") summonBossMinions(rt, b, 1);
      const beamColor = isFury ? "#fb923c" : isAstral ? "#e879f9" : "#f43f5e";
      rt.bossHazards.push({
        kind: "floor_beam",
        x1: rt.bossArenaMinX,
        x2: rt.worldWidth,
        y: rt.floorY - 24,
        height: 30,
        warnTimer: isFury ? 36 : 52,
        activeTimer: 32,
        damage: Math.max(7, Math.round(b.damage * 1.2)),
        color: beamColor
      });
      rt.vfx.addFloatingText(rt.player.centerX, rt.player.y - 34, "SUBE A LAS PLATAFORMAS", "#facc15", 1.18);
      rt.playSfx("bossRoar");
      b.stateTimer = isFury ? 68 : 90;
    } else {
      b.stateTimer = 40;
    }
  }

  function tickBossSpecial(rt, b, isFury) {
    const type = b.activeSpecialType;
    const bcx = b.x + b.width * 0.5;
    const bcy = b.y + b.height * 0.5;
    const isAstral = b.universe === "astral";

    if (type === "seismic_slam" || type === "seismic_meteor") {
      if (b.slamStage === 1) {
        b.x += (b.slamTargetX - b.x) * (isFury ? 0.13 : 0.085);
        b.vy += isFury ? 0.75 : 0.55;
        b.y += b.vy;
        if (b.vy >= 0) {
          b.slamStage = 2;
          b.vy = isFury ? 16 : 13.5;
        }
      } else if (b.slamStage === 2) {
        b.y += b.vy;
        b.vy = Math.min(20, b.vy + 1.0);
        if (b.y + b.height >= rt.floorY) {
          b.y = rt.floorY - b.height;
          b.vy = 0;
          b.slamStage = 3;
          spawnSeismicShockwaves(rt, b, b.x + b.width * 0.5);
          if (type === "seismic_meteor" || isFury) {
            spawnMeteorVolley(rt, b, isFury ? 5 : 4);
          }
          b.stateTimer = isFury ? 16 : 26;
        }
      }
    } else if (type === "volt_dash") {
      const dashSpd = isFury ? 8.2 : 5.8;
      b.vx += (b.chargeDirX * dashSpd - b.vx) * 0.28;
      b.x += b.vx;
      b.voltDropTick--;
      if (b.voltDropTick <= 0) {
        b.voltDropTick = isFury ? 8 : 12;
        rt.bossHazards.push({
          kind: "lightning_column",
          x: Math.max(rt.bossArenaMinX + 40, Math.min(rt.worldWidth - 40, bcx)),
          width: 30,
          warnTimer: isFury ? 28 : 36,
          activeTimer: 18,
          damage: Math.max(6, Math.round(b.damage * 1.1)),
          color: isFury ? "#facc15" : "#38bdf8"
        });
      }
      if (b.x <= rt.bossArenaMinX + 24 || b.x >= rt.worldWidth - b.width - 24) {
        b.chargeDirX *= -1;
      }
    } else if ((type === "spike_nova" || type === "summon_nova") && b.specialSubTick > 0) {
      b.specialSubTick--;
      if (b.specialSubTick === 0) {
        const count = isFury ? 14 : 10;
        const spd = isFury ? 4.9 : 3.5;
        const halfStep = Math.PI / count;
        for (let k = 0; k < count; k++) {
          const ang = halfStep + (Math.PI * 2 * k) / count;
          firePower(rt, {
            vfxType: "bio_dart",
            x: bcx,
            y: bcy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            damage: b.damage,
            astral: isAstral,
            color: isFury ? "#facc15" : isAstral ? "#f0abfc" : "#fb923c",
            radius: 6,
            drawSize: 32,
            life: 175,
            silent: k > 0
          });
        }
        rt.vfx.addShockwaveRing(bcx, bcy, 110, true, isFury ? "#facc15" : isAstral ? "#f0abfc" : "#fb923c");
      }
    } else if (type === "plasma_spiral" || type === "summon_spiral") {
      b.specialSubTick--;
      if (b.specialSubTick <= 0) {
        b.specialSubTick = isFury ? 10 : 18;
        const waveIdx = Math.floor((64 - b.stateTimer) / (isFury ? 10 : 16));
        const baseAng =
          Math.atan2(rt.player.centerY - bcy, rt.player.centerX - bcx) + (waveIdx - 1) * 0.16;
        const fan = isFury ? [-0.46, -0.23, 0, 0.23, 0.46] : [-0.3, -0.1, 0.1, 0.3];
        const spd = isFury ? 4.9 : 3.5;
        const vfxKind = isAstral ? "dark_orb" : "electric_orb";
        fan.forEach((off, idx) => {
          firePower(rt, {
            vfxType: vfxKind,
            x: bcx,
            y: bcy,
            vx: Math.cos(baseAng + off) * spd,
            vy: Math.sin(baseAng + off) * spd,
            damage: b.damage,
            astral: isAstral,
            color: isFury ? "#facc15" : isAstral ? "#e879f9" : "#38bdf8",
            radius: 7.5,
            drawSize: 36,
            life: 200,
            silent: idx > 0
          });
        });
      }
    }
  }

  function updateBoss(rt) {
    const boss = rt.boss;
    if (!boss || (boss.hp <= 0 && boss.state !== "reviving")) return;

    const player = rt.player;
    const isHard = Boolean(rt.currentDungeon.isHard);
    const isFury = Boolean(boss.furyMode);
    const speedMult = (isFury ? boss.furyAttackSpeedMult || 2.0 : 1.0) * (isHard ? 1.15 : 1.0);

    boss.phase += isFury ? 0.068 : 0.032;
    if (boss.hitFlash > 0) boss.hitFlash--;

    const bcx = boss.x + boss.width * 0.5;
    const bcy = boss.y + boss.height * 0.5;
    boss.facing = player.centerX < bcx ? -1 : 1;

    if (boss.state === "reviving") {
      boss.stateTimer--;
      const progress = 1 - Math.max(0, boss.stateTimer) / Math.max(1, boss.reviveDuration || 78);
      boss.hp = Math.max(1, Math.round(boss.maxHp * progress));
      boss.vx *= 0.85;
      boss.vy *= 0.85;
      if (boss.stateTimer % 12 === 0) {
        rt.vfx.spawnExplosion(
          bcx + (Math.random() - 0.5) * 44,
          bcy + (Math.random() - 0.5) * 44,
          "#facc15",
          5
        );
      }
      if (boss.stateTimer <= 0) {
        boss.hp = boss.maxHp;
        boss.state = "hover";
        boss.stateTimer = 44;
        boss.shootTimer = 32;
        rt.vfx.triggerShake(14);
        rt.vfx.addShockwaveRing(bcx, bcy, 195, true, "#f43f5e");
        rt.playSfx("bossRoar");
        if (boss.phase2Summon) summonBossMinions(rt, boss);
      }
      return;
    }

    boss.stateTimer--;

    if (boss.state === "hover") {
      const targetX = boss.homeX + Math.sin(boss.phase * 0.85) * (isFury ? 92 : 64);
      const targetY = boss.isGround
        ? rt.floorY - boss.height
        : Math.max(84, boss.homeY + Math.sin(boss.phase * 1.25) * (isFury ? 38 : 28));

      boss.vx += ((targetX - boss.x) * (isFury ? 0.08 : 0.05) - boss.vx) * 0.14;
      boss.vy += ((targetY - boss.y) * (isFury ? 0.09 : 0.06) - boss.vy) * 0.14;
      boss.x += boss.vx;
      boss.y += boss.vy;

      boss.shootTimer--;
      if (boss.shootTimer <= 0) {
        boss.shootTimer = Math.max(36, Math.round(130 / speedMult));
        const baseAng = Math.atan2(player.centerY - bcy, player.centerX - bcx);
        const fan = isFury ? [-0.34, -0.17, 0, 0.17, 0.34] : [-0.14, 0.14];
        const spd = (isFury ? 4.9 : 3.5) * (isHard ? 1.12 : 1);
        const projKind =
          boss.archetype === "astral_eel"
            ? "blue_fire"
            : boss.archetype === "astral_jelly"
            ? "dark_orb"
            : boss.archetype === "eel"
            ? "electric_orb"
            : "bio_dart";

        fan.forEach((off, idx) => {
          firePower(rt, {
            vfxType: projKind,
            x: bcx,
            y: bcy,
            vx: Math.cos(baseAng + off) * spd,
            vy: Math.sin(baseAng + off) * spd,
            damage: boss.damage,
            astral: boss.universe === "astral",
            color: isFury ? "#facc15" : boss.universe === "astral" ? "#e879f9" : "#fb7185",
            radius: 7.5,
            drawSize: 38,
            life: 220,
            silent: idx > 0
          });
        });
      }

      if (boss.stateTimer <= 0) {
        boss.attackCycle++;
        const doSpecial = isFury ? boss.attackCycle % 3 !== 0 : boss.attackCycle % 2 === 1;
        if (doSpecial) {
          const chosen = selectBossSpecial(boss);
          boss.activeSpecialType = chosen.type;
          boss.activeSpecialLabel = chosen.label;
          boss.state = "special_telegraph";
          boss.stateTimer = Math.max(20, Math.round(46 / speedMult));
          rt.playSfx("telegraph", rt.getPanForX(bcx));
          rt.vfx.addFloatingText(bcx, boss.y - 24, chosen.label, "#facc15", 1.16);
        } else {
          boss.state = "telegraph";
          boss.stateTimer = Math.max(18, Math.round(42 / speedMult));
          boss.chargeDirX = player.centerX < bcx ? -1 : 1;
          rt.playSfx("telegraph", rt.getPanForX(bcx));
        }
      }
    } else if (boss.state === "telegraph") {
      boss.vx *= 0.85;
      boss.vy *= 0.85;
      boss.x -= boss.chargeDirX * 0.65;
      if (boss.stateTimer <= 0) {
        boss.state = "charge";
        boss.stateTimer = isFury ? 34 : 40;
        rt.vfx.triggerShake(5);
        rt.playSfx("dash", boss.chargeDirX);
      }
    } else if (boss.state === "charge") {
      const chargeSpd = isFury ? 7.4 : 4.6;
      boss.vx += (boss.chargeDirX * chargeSpd - boss.vx) * 0.24;
      boss.x += boss.vx;
      if (!boss.isGround) {
        const aimY = Math.max(84, Math.min(rt.floorY - boss.height - 14, player.centerY - boss.height * 0.5));
        boss.y += (aimY - boss.y) * (isFury ? 0.08 : 0.045);
      }
      if (
        boss.stateTimer <= 0 ||
        boss.x <= rt.bossArenaMinX + 24 ||
        boss.x >= rt.worldWidth - boss.width - 24
      ) {
        boss.state = "recover";
        boss.stateTimer = Math.max(24, Math.round(64 / speedMult));
      }
    } else if (boss.state === "special_telegraph") {
      boss.vx *= 0.85;
      boss.vy *= 0.85;
      if (boss.stateTimer <= 0) {
        boss.state = "special_active";
        startBossSpecial(rt, boss, isFury);
      }
    } else if (boss.state === "special_active") {
      tickBossSpecial(rt, boss, isFury);
      if (boss.stateTimer <= 0) {
        boss.state = "recover";
        boss.stateTimer = Math.max(24, Math.round(66 / speedMult));
      }
    } else if (boss.state === "recover") {
      boss.vx += ((boss.homeX - boss.x) * (isFury ? 0.075 : 0.045) - boss.vx) * 0.12;
      const targetY = boss.isGround ? rt.floorY - boss.height : boss.homeY;
      boss.vy += ((targetY - boss.y) * (isFury ? 0.08 : 0.05) - boss.vy) * 0.12;
      boss.x += boss.vx;
      boss.y += boss.vy;
      if (boss.stateTimer <= 0) {
        boss.state = "hover";
        boss.stateTimer = Math.max(54, Math.round(160 / speedMult));
      }
    }

    boss.x = Math.max(rt.bossArenaMinX + 20, Math.min(rt.worldWidth - boss.width - 20, boss.x));
    const isMidSlam =
      boss.state === "special_active" &&
      (boss.activeSpecialType === "seismic_slam" || boss.activeSpecialType === "seismic_meteor") &&
      boss.slamStage < 3;

    if (boss.isGround && !isMidSlam) {
      boss.y = rt.floorY - boss.height;
    } else {
      boss.y = Math.max(46, Math.min(rt.floorY - boss.height, boss.y));
    }

    if (
      Math.hypot(
        player.centerX - (boss.x + boss.width * 0.5),
        player.centerY - (boss.y + boss.height * 0.5)
      ) <
      boss.width * 0.4 + 16
    ) {
      rt.applyPlayerHit(boss.damage, boss);
    }
  }

  function updateBossHazards(rt) {
    const hazards = rt.bossHazards;
    const player = rt.player;

    for (let i = hazards.length - 1; i >= 0; i--) {
      const h = hazards[i];
      if (h.kind === "meteor_warning") {
        h.warnTimer--;
        if (h.warnTimer <= 0) {
          firePower(rt, {
            vfxType: "blue_fire",
            x: h.x,
            y: 14,
            vx: (Math.random() - 0.5) * 0.7,
            vy: 3.6,
            damage: h.damage,
            astral: h.astral,
            color: h.color,
            radius: 9,
            drawSize: 44,
            life: 220,
            silent: true
          });
          rt.vfx.spawnExplosion(h.x, 18, h.color, 4);
          hazards.splice(i, 1);
        }
      } else if (h.kind === "shockwave_pulse") {
        h.x += h.vx;
        h.life--;
        const playerBottom = player.y + player.height;
        if (
          Math.abs(player.centerX - h.x) < h.width * 0.5 + 14 &&
          playerBottom > rt.floorY - h.height + 6
        ) {
          rt.applyPlayerHit(h.damage, { x: h.x });
          if (rt.gameState !== "playing") return;
        }
        if (h.life <= 0 || h.x < rt.bossArenaMinX - 40 || h.x > rt.worldWidth + 40) {
          hazards.splice(i, 1);
        }
      } else if (h.kind === "lightning_column") {
        if (h.warnTimer > 0) {
          h.warnTimer--;
          if (h.warnTimer === 0) {
            rt.vfx.triggerShake(6);
            rt.playSfx("electricShock", rt.getPanForX(h.x));
          }
        } else {
          h.activeTimer--;
          if (Math.abs(player.centerX - h.x) < h.width * 0.5 + 14) {
            rt.applyPlayerHit(h.damage, { x: h.x });
            if (rt.gameState !== "playing") return;
          }
          if (h.activeTimer <= 0) hazards.splice(i, 1);
        }
      } else if (h.kind === "floor_beam") {
        if (h.warnTimer > 0) {
          h.warnTimer--;
          if (h.warnTimer === 0) {
            rt.vfx.triggerShake(9);
            rt.playSfx("explosion", true, 0);
          }
        } else {
          h.activeTimer--;
          const playerBottom = player.y + player.height;
          if (playerBottom > h.y - h.height * 0.5 + 4) {
            rt.applyPlayerHit(h.damage, { x: player.centerX + 20 });
            if (rt.gameState !== "playing") return;
          }
          if (h.activeTimer <= 0) hazards.splice(i, 1);
        }
      }
    }
  }

  function updateBossChest(rt) {
    const bossChest = rt.bossChest;
    if (!bossChest) return;
    bossChest.pulse += 0.09;

    if (bossChest.y + bossChest.height < rt.floorY) {
      bossChest.vy += 0.34;
      bossChest.y += bossChest.vy;
      if (bossChest.y + bossChest.height >= rt.floorY) {
        bossChest.y = rt.floorY - bossChest.height;
        bossChest.vy = Math.abs(bossChest.vy) > 2.2 ? -bossChest.vy * 0.36 : 0;
        if (Math.abs(bossChest.vy) <= 0.8) bossChest.vy = 0;
      }
    } else {
      bossChest.y = rt.floorY - bossChest.height;
      bossChest.vy = 0;
    }

    const cx = bossChest.x + bossChest.width * 0.5;
    const cy = bossChest.y + bossChest.height * 0.5;

    if (!bossChest.opened) {
      const dist = Math.hypot(rt.player.centerX - cx, rt.player.centerY - cy);
      if (dist < 52) {
        bossChest.opened = true;
        bossChest.openAnim = 0.25;
        bossChest.fountainTick = 0;

        if (bossChest.remainderGold > 0) {
          rt.player.gold += bossChest.remainderGold;
          rt.runGoldEarned += bossChest.remainderGold;
        }

        rt.vfx.addShockwaveRing(cx, cy, 135, true, "#facc15");
        rt.vfx.addGroundShockwave(cx, rt.floorY, 145, "#facc15", 24);
        rt.vfx.spawnExplosion(cx, cy - 8, "#facc15", 28);
        rt.vfx.addFloatingText(cx, cy - 32, "BOTÍN DEL TESORO", "#facc15", 1.28);
        rt.vfx.triggerShake(9);
        rt.triggerScreenFlash("#facc15", 0.25);
        rt.playSfx("chestOpen");
        rt.victoryDelayFrames = 95;
      }
    } else {
      bossChest.openAnim = Math.min(1, bossChest.openAnim + 0.09);

      if (bossChest.coinsRemaining > 0 || bossChest.xpRemaining > 0) {
        bossChest.fountainTick++;
        if (bossChest.fountainTick % 2 === 0) {
          if (bossChest.coinsRemaining > 0) {
            const batch = Math.min(2, bossChest.coinsRemaining);
            for (let k = 0; k < batch; k++) {
              const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.15;
              const spd = 4.2 + Math.random() * 4.4;
              rt.drops.push({
                type: "coin",
                value: bossChest.coinValue,
                x: cx + (Math.random() - 0.5) * 14,
                y: bossChest.y + 6,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 1.5,
                life: 1600,
                fromChest: true
              });
            }
            bossChest.coinsRemaining -= batch;
          }
          if (bossChest.xpRemaining > 0 && bossChest.fountainTick % 4 === 0) {
            const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.15;
            const spd = 4.0 + Math.random() * 3.8;
            rt.drops.push({
              type: "xp",
              value: bossChest.xpValue,
              x: cx + (Math.random() - 0.5) * 14,
              y: bossChest.y + 6,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 1.5,
              life: 1600,
              fromChest: true
            });
            bossChest.xpRemaining--;
          }
          if (bossChest.fountainTick % 6 === 0) {
            rt.vfx.spawnExplosion(cx, bossChest.y + 6, "#fef08a", 3);
          }
        }
      } else if (rt.victoryDelayFrames > 0) {
        rt.victoryDelayFrames--;
        if (rt.victoryDelayFrames === 0 && rt.gameState === "playing") {
          rt.endRun(true);
        }
      }
    }
  }

  // ==================== RENDERIZADO DE PELIGROS DE ARENA Y COFRE DEL TESORO ====================
  function drawBossHazards(ctx, rt) {
    const floorY = rt.floorY;
    const now = performance.now() * 0.01;
    for (const h of rt.bossHazards) {
      if (h.kind === "meteor_warning") {
        const blink = 0.55 + Math.sin(now * 2.5) * 0.4;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = blink * 0.32;
        ctx.fillStyle = h.color;
        ctx.fillRect(h.x - 11, 0, 22, floorY);
        ctx.globalAlpha = blink;
        ctx.beginPath();
        ctx.moveTo(h.x, 38);
        ctx.lineTo(h.x - 10, 16);
        ctx.lineTo(h.x + 10, 16);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (h.kind === "shockwave_pulse") {
        const dir = h.vx >= 0 ? 1 : -1;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const grad = ctx.createLinearGradient(h.x - dir * 30, floorY, h.x + dir * 12, floorY - h.height);
        grad.addColorStop(0, "rgba(0, 0, 0, 0)");
        grad.addColorStop(0.65, h.color);
        grad.addColorStop(1, "#ffffff");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(h.x - dir * 26, floorY);
        ctx.quadraticCurveTo(h.x + dir * 4, floorY - h.height * 1.18, h.x + dir * 14, floorY - h.height * 0.4);
        ctx.lineTo(h.x + dir * 16, floorY);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(h.x - dir * 4, floorY);
        ctx.quadraticCurveTo(h.x + dir * 8, floorY - h.height, h.x + dir * 14, floorY);
        ctx.stroke();
        ctx.restore();
      } else if (h.kind === "lightning_column") {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        if (h.warnTimer > 0) {
          const blink = 0.3 + Math.sin(now * 3.5) * 0.25;
          ctx.fillStyle = h.color;
          ctx.globalAlpha = blink;
          ctx.fillRect(h.x - h.width * 0.5, 0, h.width, floorY);
          ctx.strokeStyle = "#facc15";
          ctx.globalAlpha = 0.85;
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.moveTo(h.x, 0);
          ctx.lineTo(h.x, floorY);
          ctx.stroke();
        } else {
          ctx.fillStyle = h.color;
          ctx.globalAlpha = 0.55;
          ctx.fillRect(h.x - h.width * 0.55, 0, h.width * 1.1, floorY);
          ctx.strokeStyle = "#ffffff";
          ctx.globalAlpha = 0.96;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(h.x, 0);
          for (let y = 30; y < floorY; y += 34) {
            ctx.lineTo(h.x + (Math.random() - 0.5) * 20, y);
          }
          ctx.lineTo(h.x, floorY);
          ctx.stroke();
        }
        ctx.restore();
      } else if (h.kind === "floor_beam") {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        if (h.warnTimer > 0) {
          const blink = 0.35 + Math.sin(now * 4) * 0.3;
          ctx.fillStyle = h.color;
          ctx.globalAlpha = blink * 0.45;
          ctx.fillRect(h.x1, h.y - h.height * 0.5, h.x2 - h.x1, h.height);
          ctx.strokeStyle = "#facc15";
          ctx.globalAlpha = 0.9;
          ctx.lineWidth = 2;
          ctx.setLineDash([12, 8]);
          ctx.beginPath();
          ctx.moveTo(h.x1, h.y);
          ctx.lineTo(h.x2, h.y);
          ctx.stroke();
          ctx.setLineDash([]);

          // Chevrons ascendentes sobre el piso indicando saltar a plataformas
          ctx.strokeStyle = "#fef08a";
          ctx.lineWidth = 2;
          for (let cx = h.x1 + 48; cx < h.x2 - 36; cx += 90) {
            ctx.beginPath();
            ctx.moveTo(cx - 7, h.y + 4);
            ctx.lineTo(cx, h.y - 4);
            ctx.lineTo(cx + 7, h.y + 4);
            ctx.stroke();
          }
        } else {
          ctx.fillStyle = h.color;
          ctx.globalAlpha = 0.84;
          ctx.fillRect(h.x1, h.y - h.height * 0.5, h.x2 - h.x1, h.height);
          ctx.fillStyle = "#ffffff";
          ctx.globalAlpha = 0.96;
          ctx.fillRect(h.x1, h.y - h.height * 0.18, h.x2 - h.x1, h.height * 0.36);
        }
        ctx.restore();
      }
    }
  }

  function drawBossChest(ctx, rt) {
    const c = rt.bossChest;
    if (!c) return;
    const floorY = rt.floorY;
    const cx = c.x + c.width * 0.5;
    const cy = c.y + c.height * 0.5;
    const glowPulse = 0.6 + Math.sin(c.pulse) * 0.28;

    ctx.save();

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const auraR = c.opened ? 98 : 74;
    const aura = ctx.createRadialGradient(cx, cy, 6, cx, cy, auraR);
    aura.addColorStop(0, `rgba(254, 240, 138, ${glowPulse * 0.74})`);
    aura.addColorStop(0.55, `rgba(250, 204, 21, ${glowPulse * 0.32})`);
    aura.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
    ctx.fill();

    const beamH = c.opened ? 175 : 135;
    const beam = ctx.createLinearGradient(cx, c.y - beamH, cx, c.y + 12);
    beam.addColorStop(0, "rgba(250, 204, 21, 0)");
    beam.addColorStop(1, `rgba(250, 204, 21, ${glowPulse * (c.opened ? 0.58 : 0.36)})`);
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(cx - (c.opened ? 34 : 22), c.y - beamH);
    ctx.lineTo(cx + (c.opened ? 34 : 22), c.y - beamH);
    ctx.lineTo(cx + 22, c.y + 14);
    ctx.lineTo(cx - 22, c.y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = "rgba(2, 8, 20, 0.64)";
    ctx.beginPath();
    ctx.ellipse(cx, floorY, 34, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    const bodyGrad = ctx.createLinearGradient(c.x, c.y + 14, c.x, c.y + c.height);
    bodyGrad.addColorStop(0, "#334155");
    bodyGrad.addColorStop(1, "#0f172a");
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    safeRoundRect(ctx, c.x, c.y + 14, c.width, c.height - 14, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#eab308";
    ctx.fillRect(c.x + 8, c.y + 15, 5, c.height - 16);
    ctx.fillRect(c.x + c.width - 13, c.y + 15, 5, c.height - 16);

    if (c.opened) {
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(c.x + 4, c.y + 11, c.width - 8, 6);
    }

    const lidLift = c.opened ? 16 * c.openAnim : Math.sin(c.pulse * 1.4) * 1.6;
    const lidGrad = ctx.createLinearGradient(c.x, c.y - lidLift, c.x, c.y + 16 - lidLift);
    lidGrad.addColorStop(0, "#475569");
    lidGrad.addColorStop(1, "#1e293b");
    ctx.fillStyle = lidGrad;
    ctx.beginPath();
    safeRoundRect(ctx, c.x - 3, c.y - lidLift, c.width + 6, 16, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = c.opened ? "#4ade80" : "#22d3ee";
    ctx.strokeStyle = "#fef08a";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    safeRoundRect(ctx, cx - 7, c.y + 10 - lidLift * 0.35, 14, 12, 4);
    ctx.fill();
    ctx.stroke();

    if (!c.opened) {
      const bob = Math.sin(c.pulse * 1.5) * 4;
      ctx.font = '900 10.5px "Orbitron", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.strokeStyle = "rgba(2, 8, 20, 0.94)";
      ctx.lineWidth = 3.2;
      ctx.strokeText("ABRIR COFRE", cx, c.y - 16 + bob);
      ctx.fillStyle = "#fef08a";
      ctx.fillText("ABRIR COFRE", cx, c.y - 16 + bob);
    }

    ctx.restore();
  }

  return {
    summonBossMinions,
    teleportBoss,
    spawnBoss,
    triggerBossFuryRevive,
    spawnBossChest,
    hitBoss,
    updateBoss,
    updateBossHazards,
    updateBossChest,
    drawBossHazards,
    drawBossChest
  };
})();
