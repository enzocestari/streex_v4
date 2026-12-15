// js/data.js — Datos Maestros RPG + Biblioteca Vectorial SVG de STREEX v3.7 PRO
// Curva RPG lenta de Experiencia (~5-6x más exigente para progresión de largo plazo),
// Laboratorio con Tiempos Reales de Construcción (10m / 10m / 15m / 30m / 45m / 60m / 90m / 120m / 180m / 240m),
// Estaciones sin construir en Nv.0, Orbes 20% Exclusivos de Jefes, ULTI "Furia Abisal", DASH 6s y Armas Hitos Nv.1-20

window.GAME_DATA = (() => {
  "use strict";

  // ==================== ICONOGRAFÍA VECTORIAL SVG (CERO EMOJIS EN UI) ====================
  const SVG_PATHS = {
    heart: '<path d="M12 20.5s-7.5-4.7-9.2-9.1C1.7 8.4 3.5 5 6.9 5c2 0 3.5 1.1 5.1 2.9C13.6 6.1 15.1 5 17.1 5c3.4 0 5.2 3.4 4.1 6.4-1.7 4.4-9.2 9.1-9.2 9.1z"/>',
    strength: '<path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z"/>',
    shield: '<path d="M12 2.5l7.5 3v6.2c0 4.6-3.1 8.6-7.5 9.8-4.4-1.2-7.5-5.2-7.5-9.8V5.5L12 2.5z"/>',
    agility: '<path d="M4 17l6-10h4l-3 5h6l-8 10 2-5H4z"/>',
    fireRate: '<path d="M12 2c2.8 3.2 5 6.1 5 9.5a5 5 0 0 1-10 0c0-1.9.8-3.6 2-5.1 0 1.6.7 2.5 1.7 2.9-.5-2.5.1-5.1 1.3-7.3z"/>',
    terminal: '<rect x="3" y="4" width="18" height="12" rx="1.8"/><path d="M8 20h8M12 16v4M7 9l2.5 2L7 13M11.5 13H16"/>',
    reactor: '<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M2 12h4M18 12h4M4.9 19.1l2.8-2.8M16.3 7.7l2.8-2.8"/>',
    vampiric: '<path d="M12 2.5c3.8 5.2 6.5 8.3 6.5 11.7a6.5 6.5 0 1 1-13 0c0-3.4 2.7-6.5 6.5-11.7z"/><path d="M9.5 14.5h5M12 12v5"/>',
    drone: '<polygon points="12,4 20,10 17,18 7,18 4,10"/><circle cx="12" cy="11.5" r="2.5"/><path d="M9 18l-1.5 3M15 18l1.5 3"/>',
    target: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    pulse: '<path d="M2 12h4l2.5-6 3.5 12 2.5-6H22"/>',
    burst: '<path d="M12 2l2.4 6.2L21 9.5l-5 4.2 1.6 6.8L12 17l-5.6 3.5L8 13.7 3 9.5l6.6-1.3L12 2z"/>',
    bomb: '<circle cx="11" cy="14" r="6.5"/><path d="M15.2 9.2l2.3-2.3M16.5 4.5l3 3M19 3l1 2"/>',
    bolt: '<path d="M14.5 2L5 13.2h6.2L9.5 22 19 10.8h-6.2L14.5 2z"/>',
    pierce: '<path d="M3 12h15M13 6l6 6-6 6M7 8v8"/>',
    crown: '<path d="M3 17l2-9 4.5 4L12 6l2.5 6L19 8l2 9H3z"/><path d="M4 20h16"/>',
    lock: '<rect x="5" y="11" width="14" height="9.5" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>',
    check: '<path d="M4.5 12.5l5 5 10-11"/>',
    gold: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/>',
    orb: '<polygon points="12,2.5 20.5,12 12,21.5 3.5,12"/><circle cx="12" cy="12" r="2.8"/>',
    potionHp: '<path d="M9 3h6M10 3v4.2L6.2 14a4.5 4.5 0 0 0 3.9 6.7h3.8a4.5 4.5 0 0 0 3.9-6.7L14 7.2V3"/><path d="M9.5 14.5h5M12 12v5"/>',
    potionMp: '<path d="M9 3h6M10 3v4.2L6.2 14a4.5 4.5 0 0 0 3.9 6.7h3.8a4.5 4.5 0 0 0 3.9-6.7L14 7.2V3"/><polygon points="12,11 14.2,14.8 12,18 9.8,14.8"/>',
    weapon: '<path d="M3 10h13l3-2h2v5h-3l-2 2H9l-1.5 4H4.5L6 14H3v-4z"/>',
    lab: '<path d="M9 3h6M10 3v5.5L5.2 17a3 3 0 0 0 2.6 4.5h8.4a3 3 0 0 0 2.6-4.5L14 8.5V3"/><path d="M7.5 15.5h9"/>',
    play: '<polygon points="6,4 20,12 6,20"/>',
    skull: '<path d="M12 3a7 7 0 0 0-7 7c0 2.6 1.4 4.8 3.5 6v2.5h7V16c2.1-1.2 3.5-3.4 3.5-6a7 7 0 0 0-7-7z"/><circle cx="9.5" cy="10.5" r="1.3"/><circle cx="14.5" cy="10.5" r="1.3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    spark: '<path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2z"/>'
  };

  function renderIcon(key, className = "ui-svg") {
    const body = SVG_PATHS[key] || SVG_PATHS.spark;
    return `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  // ==================== CURVA DE EXPERIENCIA LENTA (PROGRESIÓN RPG REAL) ====================
  // Aproximadamente 5x-6x más exigente que v3.6 para que subir de nivel se gane a lo largo de varias sesiones
  function getXpRequiredForLevel(level = 1) {
    const lvl = Math.max(1, Math.floor(Number(level) || 1));
    return Math.round(115 * Math.pow(1.42, lvl - 1) + (lvl - 1) * 35);
  }

  // ==================== HABILIDADES DEL PERSONAJE ====================
  const SKILLS_LIST = [
    { key: "vitality", name: "Vitalidad", iconKey: "heart", desc: "+20 HP máximo y +8 MP máximo por nivel." },
    { key: "strength", name: "Potencia", iconKey: "strength", desc: "+5 daño base aplicado a todo el arsenal." },
    { key: "defense", name: "Blindaje", iconKey: "shield", desc: "+2 armadura fija que mitiga daño entrante." },
    { key: "agility", name: "Movilidad", iconKey: "agility", desc: "Aumenta velocidad, salto y reduce recarga del Dash." },
    { key: "fireRate", name: "Cadencia", iconKey: "fireRate", desc: "Acelera el ritmo de disparo y la regeneración de MP." }
  ];

  // ==================== POCIONES ACUMULABLES (MÁX x25) ====================
  const MAX_POTION_STACK = 25;
  const POTIONS = {
    hp: {
      id: "hp",
      name: "Suero Vital (HP)",
      shortName: "HP",
      iconKey: "potionHp",
      dropImg: "assets/img/drop_potion_hp.png",
      btnImg: "assets/img/btn_potion_hp.png",
      color: "#4ade80",
      price: 500,
      restoreRatio: 0.65,
      minRestore: 90,
      maxStack: MAX_POTION_STACK,
      desc: "Restaura 65% del HP máximo al instante. Capacidad de carga: 25 unidades."
    },
    mp: {
      id: "mp",
      name: "Celda de Maná (MP)",
      shortName: "MP",
      iconKey: "potionMp",
      dropImg: "assets/img/drop_potion_mp.png",
      btnImg: "assets/img/btn_potion_mp.png",
      color: "#818cf8",
      price: 500,
      restoreRatio: 1.0,
      minRestore: 100,
      maxStack: MAX_POTION_STACK,
      desc: "Recarga el 100% de la reserva de MP al instante. Capacidad de carga: 25 unidades."
    }
  };

  // Constantes de combate, botín y DASH base de 6 segundos
  const POTION_COST = POTIONS.hp.price;
  const POTION_HEAL = POTIONS.hp.minRestore;
  const BOSS_POTION_DROP_CHANCE = 0.1;
  const ORB_FRAGMENT_DROP_CHANCE = 0; // Enemigos comunes no sueltan orbes
  const BOSS_ORB_DROP_CHANCE = 0.2;   // 20% exclusivo al derrotar Jefes Finales
  const ORB_ICON_SRC = "assets/img/drop_orb.png";
  const REVIVE_HP_RATIO = 0.1;
  const DASH_BASE_COOLDOWN_FRAMES = 360; // 6.0 segundos base a 60 FPS

  const MP_CONFIG = {
    baseMaxMp: 100,
    mpPerVitality: 8,
    passiveRegenPerSec: 3.4,
    regenBonusPerFireRate: 0.45,
    mpOnKill: 7,
    mpOnBossKill: 35,
    defaultChargedCost: 22
  };

  // ==================== ATAQUE DEFINITIVO: ULTI "FURIA ABISAL" ====================
  const ULTIMATE_CONFIG = {
    name: "FURIA ABISAL",
    shortName: "ULTI",
    maxCharge: 100,
    durationFrames: 300, // 5.0 segundos de Sobrecarga
    chargeOnKill: 8,
    chargeOnShieldBreak: 4,
    chargeOnBossHit: 1.5,
    chargeOnWallBreak: 10,
    initialBeamDamageMult: 4.6,
    initialBeamWidth: 78,
    initialBeamShieldBreak: 3,
    overdriveFireRateMult: 0.62,
    overdriveDamageMult: 1.25,
    overdriveSpeedMult: 1.18
  };

  // ==================== LABORATORIO INTERACTIVO: 5 ESTACIONES PERMANENTES + TIEMPOS DE CONSTRUCCIÓN ====================
  // Requisito: Nivel 6+. Costo: Nv.1 = 1 Orbe ... Nv.10 = 10 Orbes.
  // Tiempos de construcción reales (hora reloj) por nivel objetivo (1..10):
  const LAB_UNLOCK_LEVEL = 6;
  const MAX_LAB_LEVEL = 10;
  const LAB_BUILD_MINUTES_BY_TARGET_LVL = [
    10,  // Nv.0 -> Nv.1 (Construcción inicial de la estación): 10 min
    10,  // Nv.1 -> Nv.2: 10 min
    15,  // Nv.2 -> Nv.3: 15 min
    30,  // Nv.3 -> Nv.4: 30 min
    45,  // Nv.4 -> Nv.5: 45 min
    60,  // Nv.5 -> Nv.6: 1 h
    90,  // Nv.6 -> Nv.7: 1 h 30 m
    120, // Nv.7 -> Nv.8: 2 h
    180, // Nv.8 -> Nv.9: 3 h
    240  // Nv.9 -> Nv.10: 4 h
  ];

  function getLabBuildDurationMs(currentLevel = 0) {
    const lvl = Math.max(0, Math.floor(Number(currentLevel) || 0));
    if (lvl >= MAX_LAB_LEVEL) return 0;
    const mins = LAB_BUILD_MINUTES_BY_TARGET_LVL[lvl] || 30;
    return mins * 60 * 1000;
  }

  function formatDurationClock(ms) {
    const totalSec = Math.max(0, Math.ceil((Number(ms) || 0) / 1000));
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (hrs > 0) {
      return `${hrs}h ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
    }
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function formatBuildMinutesLabel(currentLevel = 0) {
    const lvl = Math.max(0, Math.floor(Number(currentLevel) || 0));
    if (lvl >= MAX_LAB_LEVEL) return "MAX";
    const mins = LAB_BUILD_MINUTES_BY_TARGET_LVL[lvl] || 30;
    if (mins >= 60) {
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      return m > 0 ? `${h}h ${m}m` : `${h}h`;
    }
    return `${mins} min`;
  }

  const LAB_STATIONS = [
    {
      id: "terminal",
      name: "TERMINAL TÁCTICA",
      shortName: "COMPUTADORA",
      iconKey: "terminal",
      color: "#38bdf8",
      glowColor: "rgba(56, 189, 248, 0.55)",
      role: "PRECISIÓN · CRÍTICOS · RECOLECCIÓN",
      desc: "Calibra la telemetría de combate para elevar probabilidad de crítico, daño crítico y radio magnético de botín.",
      hotspot: { left: 11.5, top: 67, width: 21, height: 34 },
      labelPos: { left: 11.5, top: 43 },
      formatBonus(lvl) {
        const l = Math.max(0, Math.min(MAX_LAB_LEVEL, lvl || 0));
        if (l <= 0) return "Estación sin construir";
        const critPct = Number((l * 2.8).toFixed(1));
        const critMult = Number((1.65 + l * 0.06).toFixed(2));
        const magnet = l * 18;
        return `+${critPct}% Crítico (×${critMult}) · +${magnet}px Imán`;
      }
    },
    {
      id: "reactor",
      name: "REACTOR DE RAYOS",
      shortName: "REACTOR",
      iconKey: "reactor",
      color: "#facc15",
      glowColor: "rgba(250, 204, 21, 0.55)",
      role: "CADENCIA · VELOCIDAD · DASH",
      desc: "Sobrealimenta el sistema motriz y el disparador para ganar cadencia, velocidad y acortar el enfriamiento del Dash.",
      hotspot: { left: 29.5, top: 58, width: 14, height: 42 },
      labelPos: { left: 29.5, top: 31 },
      formatBonus(lvl) {
        const l = Math.max(0, Math.min(MAX_LAB_LEVEL, lvl || 0));
        if (l <= 0) return "Estación sin construir";
        const ratePct = l * 3;
        const spdPct = Number((l * 2.5).toFixed(1));
        const dashRed = l * 5;
        return `+${ratePct}% Cadencia · +${spdPct}% Vel · -${dashRed}% CD Dash`;
      }
    },
    {
      id: "shield",
      name: "GENERADOR DE ESCUDO",
      shortName: "ESCUDO",
      iconKey: "shield",
      color: "#60a5fa",
      glowColor: "rgba(96, 165, 250, 0.6)",
      role: "BARRERA AUTOMÁTICA · BLINDAJE",
      desc: "Proyecta un campo deflector que bloquea golpes automáticamente y suma defensa. Al Nivel 6 proyecta 2 capas activas.",
      hotspot: { left: 50, top: 64, width: 22, height: 35 },
      labelPos: { left: 50, top: 38 },
      formatBonus(lvl) {
        const l = Math.max(0, Math.min(MAX_LAB_LEVEL, lvl || 0));
        if (l <= 0) return "Estación sin construir";
        const layers = l >= 6 ? 2 : 1;
        const cdSec = Number(Math.max(8, 19 - l * 1.1).toFixed(1));
        return `${layers} ${layers > 1 ? "Capas" : "Capa"} Escudo (${cdSec}s) · +${l} DEF`;
      }
    },
    {
      id: "vampiric",
      name: "CÁMARA BIO-VAMPÍRICA",
      shortName: "BIO-LAB",
      iconKey: "vampiric",
      color: "#4ade80",
      glowColor: "rgba(74, 222, 128, 0.55)",
      role: "DRENAJE VITAL · EFICIENCIA MP",
      desc: "Extrae energía celular al impactar y abatir objetivos, acelera la regeneración de MP y reduce el costo de tiros cargados.",
      hotspot: { left: 70.5, top: 56, width: 14, height: 44 },
      labelPos: { left: 70.5, top: 29 },
      formatBonus(lvl) {
        const l = Math.max(0, Math.min(MAX_LAB_LEVEL, lvl || 0));
        if (l <= 0) return "Estación sin construir";
        const hitHeal = 1 + Math.floor(l * 0.5);
        const mpRegen = l * 9;
        const mpSave = l * 3;
        return `+${hitHeal} HP drenaje · +${mpRegen}% Regen MP · -${mpSave}% Costo MP`;
      }
    },
    {
      id: "drone",
      name: "BAHÍA DE DRON",
      shortName: "DRON",
      iconKey: "drone",
      color: "#22d3ee",
      glowColor: "rgba(34, 211, 238, 0.58)",
      role: "SOPORTE TÁCTICO AUTÓNOMO",
      desc: "Despliega un dron escolta que fija automáticamente al enemigo más cercano, desgasta escudos y escala en daño y cadencia.",
      hotspot: { left: 88, top: 66, width: 20, height: 35 },
      labelPos: { left: 88, top: 41 },
      formatBonus(lvl) {
        const l = Math.max(0, Math.min(MAX_LAB_LEVEL, lvl || 0));
        if (l <= 0) return "Estación sin construir";
        const dmgPct = Math.round(22 + (l - 1) * 4.5);
        const cdSec = Number((Math.max(22, 54 - (l - 1) * 3.4) / 60).toFixed(2));
        return `Dron Activo · ${dmgPct}% Daño · Disparo c/${cdSec}s`;
      }
    }
  ];

  function getLabStationById(stationId) {
    return LAB_STATIONS.find((s) => s.id === stationId) || null;
  }

  function getLabUpgradeCost(currentLevel = 0) {
    const lvl = Math.max(0, Math.floor(Number(currentLevel) || 0));
    if (lvl >= MAX_LAB_LEVEL) return null;
    return lvl + 1;
  }

  function computeLabEffects(labLevels = {}) {
    const lv = (k) => Math.max(0, Math.min(MAX_LAB_LEVEL, Math.floor(Number(labLevels[k]) || 0)));
    const term = lv("terminal");
    const reac = lv("reactor");
    const shld = lv("shield");
    const vamp = lv("vampiric");
    const dron = lv("drone");

    return {
      terminalLevel: term,
      reactorLevel: reac,
      shieldLevel: shld,
      vampiricLevel: vamp,
      droneLevel: dron,

      critChance: term * 0.028,
      critMultiplier: 1.65 + term * 0.06,
      magnetBonus: term * 18,

      fireRateMult: Math.max(0.68, 1 - reac * 0.03),
      speedMult: 1 + reac * 0.025,
      dashCdMult: Math.max(0.45, 1 - reac * 0.05),

      shieldLayers: shld <= 0 ? 0 : shld >= 6 ? 2 : 1,
      shieldCooldownFrames: shld <= 0 ? 0 : Math.max(480, Math.round((19 - shld * 1.1) * 60)),
      bonusDefense: shld,

      vampHealEveryHits: vamp <= 0 ? 0 : Math.max(3, 6 - Math.floor(vamp / 3)),
      vampHitHeal: vamp <= 0 ? 0 : 1 + Math.floor(vamp * 0.5),
      vampKillHealBonus: vamp <= 0 ? 0 : Math.ceil(vamp * 0.5),
      mpRegenMult: 1 + vamp * 0.09,
      mpCostMult: Math.max(0.65, 1 - vamp * 0.03),

      droneEnabled: dron >= 1,
      droneDamageRatio: dron <= 0 ? 0 : Number((0.22 + (dron - 1) * 0.045).toFixed(3)),
      droneFireIntervalFrames: dron <= 0 ? 60 : Math.max(22, Math.round(54 - (dron - 1) * 3.4)),
      droneRange: dron <= 0 ? 0 : 440 + dron * 16
    };
  }

  // ==================== CATÁLOGO DE ARMAS CON HITOS NV. 1 · 5 · 10 · 15 · 20 ====================
  const WEAPONS = {
    base_blaster: {
      id: "base_blaster",
      name: "Blaster MK-I",
      weaponCategory: "Rifle de Pulso",
      damageType: "Plasma Cinético",
      damageTagColor: "#38bdf8",
      type: "single",
      color: "#22d3ee",
      bodyColor: "#334155",
      baseDamage: 18,
      damagePerLevel: 6.5,
      fireRate: 335,
      fireRatePerLevel: 8.5,
      speed: 11.2,
      speedPerLevel: 0.16,
      mpCost: 18,
      price: 0,
      upgradeBaseCost: 85,
      imageSrc: "assets/img/ArmaBase.png",
      desc: "Rifle táctico de alta precisión y respuesta inmediata. Equilibrado frente a escudos y objetivos ágiles.",
      milestones: [
        { level: 1, iconKey: "pulse", name: "Pulso Estabilizado", desc: "Disparo lineal preciso con 3er tiro cargado (18 MP)." },
        { level: 5, iconKey: "bolt", name: "Recámara Gemela", desc: "28% de probabilidad de emitir un segundo pulso paralelo (55% daño)." },
        { level: 10, iconKey: "shield", name: "Disruptor de Escudos", desc: "El tiro cargado destruye 2 capas de escudo en un solo impacto." },
        { level: 15, iconKey: "target", name: "Sobrecarga Perforante", desc: "+15% crítico con esta arma y tiro cargado perforante." },
        { level: 20, iconKey: "crown", name: "Tridente Hiperplasma", desc: "Todos los disparos son dobles; el tiro cargado dispara un tridente perforante." }
      ]
    },
    ArmaEscopeta: {
      id: "ArmaEscopeta",
      name: "Escopeta Coral",
      weaponCategory: "Cañón de Dispersión",
      damageType: "Impacto Balístico",
      damageTagColor: "#4ade80",
      type: "shotgun",
      color: "#4ade80",
      bodyColor: "#14532d",
      baseDamage: 15,
      damagePerLevel: 5.2,
      fireRate: 530,
      fireRatePerLevel: 10.5,
      speed: 10.2,
      speedPerLevel: 0.14,
      pellets: 4,
      spread: 0.34,
      mpCost: 22,
      price: 2000,
      upgradeBaseCost: 195,
      imageSrc: "assets/img/ArmaEscopeta.png",
      desc: "Alto impacto a corta distancia. Cada perdigón desgasta escudos enemigos por separado.",
      milestones: [
        { level: 1, iconKey: "pulse", name: "Ráfaga Coralina", desc: "Descarga de 4 perdigones en abanico para combate cercano." },
        { level: 5, iconKey: "burst", name: "Cañón Ensanchado", desc: "+1 perdigón permanente (5 base) y +18% de alcance efectivo." },
        { level: 10, iconKey: "shield", name: "Postas Rompeescudos", desc: "El tiro cargado concentra el cono y rompe 2 escudos por impacto." },
        { level: 15, iconKey: "fireRate", name: "Impacto a Quemarropa", desc: "+30% de daño adicional contra blancos a menos de 165px." },
        { level: 20, iconKey: "crown", name: "Muro de Plomo", desc: "7 perdigones base (9 en cargado) con perforación total." }
      ]
    },
    ArmaBombas: {
      id: "ArmaBombas",
      name: "Lanzabombas",
      weaponCategory: "Mortero Pesado",
      damageType: "Explosivo de Área",
      damageTagColor: "#fb923c",
      type: "bomb",
      color: "#fb923c",
      bodyColor: "#7c2d12",
      baseDamage: 52,
      damagePerLevel: 15,
      fireRate: 640,
      fireRatePerLevel: 11.5,
      speed: 8.2,
      speedPerLevel: 0.12,
      blastRadius: 82,
      mpCost: 26,
      price: 4000,
      upgradeBaseCost: 340,
      imageSrc: "assets/img/ArmaBombas.png",
      desc: "Artillería parabólica de alto calibre diseñada para demoler compuertas y grupos blindados.",
      milestones: [
        { level: 1, iconKey: "bomb", name: "Carga de Profundidad", desc: "Proyectil parabólico con detonación expansiva al impacto." },
        { level: 5, iconKey: "burst", name: "Núcleo Presurizado", desc: "+22% radio de explosión y +12% daño en el perímetro." },
        { level: 10, iconKey: "shield", name: "Onda Demoleescudos", desc: "Cada detonación destruye hasta 2 capas de escudo en el área." },
        { level: 15, iconKey: "spark", name: "Racimo Táctico", desc: "El tiro cargado libera 2 submuniciones al detonar." },
        { level: 20, iconKey: "crown", name: "Cataclismo Abisal", desc: "2 submuniciones por tiro normal y 4 racimos en tiro cargado." }
      ]
    },
    ArmaRayos: {
      id: "ArmaRayos",
      name: "Cañón Tesla",
      weaponCategory: "Rifle de Arco Voltaico",
      damageType: "Alta Tensión",
      damageTagColor: "#e879f9",
      type: "lightning",
      color: "#e879f9",
      bodyColor: "#4c1d95",
      baseDamage: 34,
      damagePerLevel: 11.5,
      fireRate: 415,
      fireRatePerLevel: 9.5,
      speed: 13.0,
      speedPerLevel: 0.2,
      mpCost: 28,
      price: 8000,
      upgradeBaseCost: 500,
      imageSrc: "assets/img/ArmaRayos.png",
      desc: "Proyector de descarga eléctrica ultra veloz. Al Nivel 20 habilita arcos encadenados entre objetivos.",
      milestones: [
        { level: 1, iconKey: "bolt", name: "Haz Focalizado", desc: "Descarga eléctrica veloz de objetivo único." },
        { level: 5, iconKey: "agility", name: "Condensador Rápido", desc: "+14% cadencia de fuego y +18% velocidad del haz." },
        { level: 10, iconKey: "shield", name: "Sobretensión Perforante", desc: "+28% daño contra escudos y ruptura doble en tiro cargado." },
        { level: 15, iconKey: "pierce", name: "Doble Haz Eficiente", desc: "-5 MP de costo de carga y 2 haces paralelos en tiro cargado." },
        { level: 20, iconKey: "crown", name: "Tormenta en Cadena", desc: "Los arcos saltan a blancos cercanos (2 saltos normal / 5 cargado)." }
      ]
    }
  };

  // Orbes roguelike retirados (reemplazados por el Laboratorio permanente)
  const ORBS = {};
  let uidCounter = 1;

  function resolveTemplate(templateId) {
    if (WEAPONS[templateId]) return WEAPONS[templateId];
    if (templateId === "shotgun") return WEAPONS.ArmaEscopeta;
    if (templateId === "bomb") return WEAPONS.ArmaBombas;
    if (templateId === "lightning") return WEAPONS.ArmaRayos;
    return WEAPONS.base_blaster;
  }

  function createWeaponInstance(templateId, level = 1) {
    const tpl = resolveTemplate(templateId);
    return {
      uid: `wpn_${Date.now()}_${uidCounter++}`,
      templateId: tpl.id,
      name: tpl.name,
      weaponCategory: tpl.weaponCategory,
      damageType: tpl.damageType,
      type: tpl.type,
      color: tpl.color,
      bodyColor: tpl.bodyColor,
      baseDamage: tpl.baseDamage,
      damagePerLevel: tpl.damagePerLevel,
      fireRate: tpl.fireRate,
      speed: tpl.speed,
      mpCost: tpl.mpCost || MP_CONFIG.defaultChargedCost,
      pellets: tpl.pellets || 1,
      spread: tpl.spread || 0,
      blastRadius: tpl.blastRadius || 60,
      level: Math.max(1, level),
      shotCounter: 0,
      imageSrc: tpl.imageSrc
    };
  }

  function getWeaponPerks(wpn) {
    const tpl = resolveTemplate(wpn ? wpn.templateId || wpn.id : "base_blaster");
    const lvl = Math.max(1, (wpn && wpn.level) || 1);
    const id = tpl.id;

    const perks = {
      level: lvl,
      chainEnabled: false,
      chainNormal: 0,
      chainPower: 0,
      doubleShotChance: 0,
      alwaysDouble: false,
      powerTrident: false,
      powerDoubleBolt: false,
      shieldBreakNormal: 1,
      shieldBreakPower: 1,
      shieldDamageMult: 1,
      pierceNormal: false,
      piercePower: false,
      critChanceBonus: 0,
      extraPellets: 0,
      pelletRangeMult: 1,
      closeRangeBonus: 0,
      blastRadiusMult: 1,
      clusterNormal: 0,
      clusterPower: 0,
      fireRateMult: 1,
      speedMult: 1,
      mpCostFlatReduction: 0
    };

    if (id === "base_blaster") {
      if (lvl >= 5) perks.doubleShotChance = 0.28;
      if (lvl >= 10) perks.shieldBreakPower = 2;
      if (lvl >= 15) {
        perks.critChanceBonus = 0.15;
        perks.piercePower = true;
      }
      if (lvl >= 20) {
        perks.alwaysDouble = true;
        perks.doubleShotChance = 1;
        perks.powerTrident = true;
      }
    } else if (id === "ArmaEscopeta") {
      if (lvl >= 5) {
        perks.extraPellets = 1;
        perks.pelletRangeMult = 1.18;
      }
      if (lvl >= 10) perks.shieldBreakPower = 2;
      if (lvl >= 15) perks.closeRangeBonus = 0.3;
      if (lvl >= 20) {
        perks.extraPellets = 3;
        perks.pierceNormal = true;
        perks.piercePower = true;
      }
    } else if (id === "ArmaBombas") {
      if (lvl >= 5) perks.blastRadiusMult = 1.22;
      if (lvl >= 10) {
        perks.shieldBreakNormal = 2;
        perks.shieldBreakPower = 2;
      }
      if (lvl >= 15) perks.clusterPower = 2;
      if (lvl >= 20) {
        perks.clusterNormal = 2;
        perks.clusterPower = 4;
      }
    } else if (id === "ArmaRayos") {
      if (lvl >= 5) {
        perks.fireRateMult = 0.86;
        perks.speedMult = 1.18;
      }
      if (lvl >= 10) {
        perks.shieldDamageMult = 1.28;
        perks.shieldBreakPower = 2;
      }
      if (lvl >= 15) {
        perks.mpCostFlatReduction = 5;
        perks.powerDoubleBolt = true;
      }
      if (lvl >= 20) {
        perks.chainEnabled = true;
        perks.chainNormal = 2;
        perks.chainPower = 5;
      }
    }

    return perks;
  }

  function getWeaponDamage(wpn) {
    if (!wpn) return 18;
    const tpl = resolveTemplate(wpn.templateId || wpn.id);
    const lvl = Math.max(1, wpn.level || 1);
    return Math.round((tpl.baseDamage || 18) + (lvl - 1) * (tpl.damagePerLevel || 6.5));
  }

  function getWeaponFireRate(wpn) {
    if (!wpn) return 335;
    const tpl = resolveTemplate(wpn.templateId || wpn.id);
    const lvl = Math.max(1, wpn.level || 1);
    const perks = getWeaponPerks(wpn);
    const step = tpl.fireRatePerLevel || 9;
    const raw = (tpl.fireRate || 335) - (lvl - 1) * step;
    return Math.max(110, Math.round(raw * (perks.fireRateMult || 1)));
  }

  function getWeaponProjectileSpeed(wpn) {
    const tpl = resolveTemplate(wpn ? wpn.templateId || wpn.id : "base_blaster");
    const lvl = Math.max(1, (wpn && wpn.level) || 1);
    const perks = getWeaponPerks(wpn);
    const base = (tpl.speed || 10.5) + (lvl - 1) * (tpl.speedPerLevel || 0.14);
    return Number((base * (perks.speedMult || 1)).toFixed(2));
  }

  function getWeaponMpCost(wpn) {
    const tpl = resolveTemplate(wpn ? wpn.templateId || wpn.id : "base_blaster");
    const perks = getWeaponPerks(wpn);
    return Math.max(10, (tpl.mpCost || MP_CONFIG.defaultChargedCost) - (perks.mpCostFlatReduction || 0));
  }

  function getWeaponUpgradeCost(wpn) {
    const tpl = resolveTemplate(wpn ? wpn.templateId || wpn.id : "base_blaster");
    const lvl = Math.max(1, (wpn && wpn.level) || 1);
    return Math.round((tpl.upgradeBaseCost || 85) * Math.pow(1.24, lvl - 1));
  }

  function getWeaponDetailedStats(wpnOrId, playerSkills = null) {
    const isStr = typeof wpnOrId === "string";
    const tpl = resolveTemplate(isStr ? wpnOrId : wpnOrId.templateId || wpnOrId.id);
    const lvl = isStr ? 1 : Math.max(1, wpnOrId.level || 1);
    const sample = isStr ? { templateId: tpl.id, level: 1 } : wpnOrId;
    const strBonus = playerSkills ? (playerSkills.strength || 0) * 5 : 0;
    const frBonus = playerSkills ? (playerSkills.fireRate || 0) * 18 : 0;

    const baseDmg = getWeaponDamage(sample);
    const totalDmg = baseDmg + strBonus;
    const effectiveRate = Math.max(95, getWeaponFireRate(sample) - frBonus);
    const shotsPerSec = Number((1000 / Math.max(60, effectiveRate)).toFixed(2));
    const speed = getWeaponProjectileSpeed(sample);
    const mpCost = getWeaponMpCost(sample);
    const perks = getWeaponPerks(sample);

    const milestones = (tpl.milestones || []).map((m) => ({
      ...m,
      unlocked: lvl >= m.level
    }));

    return {
      template: tpl,
      level: lvl,
      baseDamage: baseDmg,
      totalDamage: totalDmg,
      fireRateMs: effectiveRate,
      shotsPerSec,
      projectileSpeed: speed,
      mpCost,
      perks,
      milestones,
      upgradeCost: getWeaponUpgradeCost(sample)
    };
  }

  function getOrbById(orbId) {
    return (orbId && ORBS[orbId]) || null;
  }

  return {
    SVG_PATHS,
    renderIcon,
    getXpRequiredForLevel,
    SKILLS_LIST,
    POTIONS,
    POTION_COST,
    POTION_HEAL,
    MAX_POTION_STACK,
    BOSS_POTION_DROP_CHANCE,
    ORB_FRAGMENT_DROP_CHANCE,
    BOSS_ORB_DROP_CHANCE,
    ORB_ICON_SRC,
    REVIVE_HP_RATIO,
    DASH_BASE_COOLDOWN_FRAMES,
    MP_CONFIG,
    ULTIMATE_CONFIG,
    LAB_UNLOCK_LEVEL,
    MAX_LAB_LEVEL,
    LAB_BUILD_MINUTES_BY_TARGET_LVL,
    getLabBuildDurationMs,
    formatDurationClock,
    formatBuildMinutesLabel,
    LAB_STATIONS,
    getLabStationById,
    getLabUpgradeCost,
    computeLabEffects,
    WEAPONS,
    ORBS,
    resolveTemplate,
    createWeaponInstance,
    getWeaponPerks,
    getWeaponDamage,
    getWeaponFireRate,
    getWeaponProjectileSpeed,
    getWeaponMpCost,
    getWeaponUpgradeCost,
    getWeaponDetailedStats,
    getOrbById
  };
})();

window.STORAGE_MANAGER = (() => {
  "use strict";

  const SAVES_KEY = "streex_abyss_saves_v2";
  const RANK_KEY = "streex_abyss_ranking_v2";

  function getSaves() {
    try {
      const raw = localStorage.getItem(SAVES_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [null, null, null];
      return [parsed[0] || null, parsed[1] || null, parsed[2] || null];
    } catch (_) {
      return [null, null, null];
    }
  }

  function saveSlot(slotIndex, data) {
    const saves = getSaves();
    saves[slotIndex] = {
      ...data,
      savedAt: new Date().toLocaleDateString("es-AR", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit"
      })
    };
    try {
      localStorage.setItem(SAVES_KEY, JSON.stringify(saves));
    } catch (_) {}
  }

  function getRanking() {
    try {
      const raw = localStorage.getItem(RANK_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (_) {
      return [];
    }
  }

  function addScore(name, score, progressText) {
    const cleanName = (name || "STREEX").trim().toUpperCase().slice(0, 12) || "STREEX";
    const list = getRanking();
    list.push({
      name: cleanName,
      score: Math.max(0, Math.round(Number(score) || 0)),
      progress: typeof progressText === "string" ? progressText : `Mazmorra ${progressText || 1}`
    });
    list.sort((a, b) => b.score - a.score);
    const top8 = list.slice(0, 8);
    try {
      localStorage.setItem(RANK_KEY, JSON.stringify(top8));
    } catch (_) {}
    return top8;
  }

  return { getSaves, saveSlot, getRanking, addScore };
})();
