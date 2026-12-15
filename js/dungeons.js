// js/dungeons.js — Catálogo de 10 Mazmorras y Director de Ritmo Procedural v3.7 PRO
// Escalado fuerte de HP desde M3 en adelante (M1 intacto para inicio ágil),
// Guardianes Élite con +38% más vida (2.55× HP base) y 2-3 barreras,
// Compuertas Blindadas suavizadas para armas de bajo daño (escalado adaptativo en game.js),
// Curva de Ritmo en 3 Actos, Garantía de Aterrizaje Seguro y Balance Completo M1-M10

const DIFFICULTY_MODES = {
  normal: {
    id: "normal",
    label: "NORMAL",
    badge: "NORMAL",
    lengthMult: 1.0,
    sectorBonus: 0,
    enemyHpMult: 1.0,
    enemyDmgMult: 1.0,
    enemySpeedMult: 1.0,
    projSpeedMult: 1.0,
    maxEnemiesMult: 1.0,
    spawnCooldownMult: 1.0,
    dispersedCountMult: 1.0,
    bossHpMult: 1.0,
    bossDmgMult: 1.0,
    bossShieldBonus: 0,
    obstacleSpeedMult: 1.0,
    obstacleDensityMult: 1.0,
    obstacleDmgMult: 1.0,
    pitWidthMult: 1.0,
    goldDropMult: 1.0,
    chestGoldMult: 1.0,
    scoreMult: 1.0,
    xpMult: 1.0
  },
  hard: {
    id: "hard",
    label: "DIFÍCIL",
    badge: "HARDCORE",
    lengthMult: 1.38,
    sectorBonus: 4,
    enemyHpMult: 1.45,
    enemyDmgMult: 1.24,
    enemySpeedMult: 1.14,
    projSpeedMult: 1.2,
    maxEnemiesMult: 1.45,
    spawnCooldownMult: 0.72,
    dispersedCountMult: 1.5,
    bossHpMult: 1.48,
    bossDmgMult: 1.22,
    bossShieldBonus: 1,
    obstacleSpeedMult: 1.24,
    obstacleDensityMult: 1.24,
    obstacleDmgMult: 1.22,
    pitWidthMult: 1.16,
    goldDropMult: 0.5,
    chestGoldMult: 0.55,
    scoreMult: 1.7,
    xpMult: 1.25
  }
};

// Catálogo descriptivo sin emojis (usa iconKey de GAME_DATA.renderIcon)
const OBSTACLE_ARCHETYPES = {
  hammer: {
    id: "hammer",
    name: "Martillo Titán",
    iconKey: "strength",
    lethalPit: false,
    desc: "Pistón hidráulico superior que impacta el piso con onda sísmica."
  },
  saw_disc: {
    id: "saw_disc",
    name: "Disco Giratorio",
    iconKey: "reactor",
    lethalPit: false,
    desc: "Sierra frontal de plasma con recorrido vertical o barrido por riel."
  },
  abyss_pit: {
    id: "abyss_pit",
    name: "Fosa Abisal",
    iconKey: "skull",
    lethalPit: true,
    desc: "Abismo sin fondo con bloques propulsados en patrones correlativos de parkour."
  },
  geyser: {
    id: "geyser",
    name: "Géiser Presurizado",
    iconKey: "pulse",
    lethalPit: false,
    desc: "Respiradero encastrado que telegrafía con burbujas antes de disparar de piso a techo."
  },
  fire_burner: {
    id: "fire_burner",
    name: "Columna Térmica",
    iconKey: "fireRate",
    lethalPit: false,
    desc: "Quemador industrial encastrado con llama piloto y erupción de piso a techo."
  },
  laser_gate: {
    id: "laser_gate",
    name: "Barrera Láser",
    iconKey: "bolt",
    lethalPit: false,
    desc: "Emisor soldado al techo que alterna carga previa y haz continuo hasta el piso."
  },
  destructible_wall: {
    id: "destructible_wall",
    name: "Compuerta Blindada",
    iconKey: "shield",
    lethalPit: false,
    desc: "Muro de contención sellado con blindaje adaptativo y escudos: frena a STREEX y enemigos."
  },
  gravity_well: {
    id: "gravity_well",
    name: "Pozo Gravitacional",
    iconKey: "target",
    lethalPit: false,
    desc: "Singularidad astral que atrae proyectiles y altera la trayectoria de salto."
  }
};

const DUNGEONS_DATA = [
  // ==================== TANDA 1 · OCÉANO ABISAL (M1 - M5) ====================
  {
    id: 1,
    tanda: 1,
    slug: "fosa_coralina",
    code: "SEC-01",
    threatRank: "C",
    estimatedMinutes: "2-3 MIN",
    name: "Fosa Coralina",
    subtitle: "Aguas poco profundas · Nv. 1-4",
    universe: "abyss",
    universeLabel: "OCÉANO ABISAL",
    recommendedLevel: 1,
    unlockDungeonId: 1,
    sectors: 10,
    totalWaves: 10,
    worldLength: 12000,
    maxActiveEnemies: 7,
    spawnCooldownFrames: 118,
    enemyPool: ["crab", "jelly"],
    obstacles: {
      themeLabel: "Martillos · Fuego · Láseres · Géiseres · Compuertas · Fosas",
      pool: [
        { type: "hammer", weight: 20 },
        { type: "abyss_pit", weight: 20 },
        { type: "fire_burner", weight: 14 },
        { type: "laser_gate", weight: 18 },
        { type: "geyser", weight: 12 },
        { type: "destructible_wall", weight: 16 }
      ],
      combos: ["hammer_pair", "abyss_bridge", "wall_geyser", "wall_fire_trap", "wall_laser_trap"],
      spacingMin: 660,
      spacingMax: 900,
      speedMult: 0.92,
      damageBase: 10,
      pitMinW: 360,
      pitMaxW: 500,
      movingBlockChance: 0.2,
      overheadHazardInPitChance: 0.26
    },
    boss: {
      name: "REY TENAZA NEÓN",
      title: "Soberano de la Fosa",
      archetype: "crab",
      furyRevive: true,
      furyAttackSpeedMult: 2.0,
      potionDropChance: 0.1,
      canTeleport: false,
      specialAttack: "seismic_slam",
      specialLabel: "SALTO SÍSMICO",
      phase2Attack: "meteor_rain",
      phase2Label: "LLUVIA ABISAL",
      phase2Summon: null,
      hp: 2200,
      shieldLayers: 2,
      shieldLayerHpRatio: 0.18,
      furyShieldLayers: 1,
      damage: 7,
      points: 2000,
      goldCoins: 140,
      xpOrbs: 34
    },
    theme: {
      universe: "abyss",
      skyTop: "#041b33",
      skyMid: "#07284a",
      skyBot: "#020c1b",
      rayColor: "rgba(34, 211, 238, 0.13)",
      floorGlow: "rgba(34, 211, 238, 0.28)",
      floorLine: "#22d3ee",
      accent: "#22d3ee"
    },
    rewards: { goldMultiplier: 1.0, xpMultiplier: 1.0, firstClearBonusGold: 260 }
  },
  {
    id: 2,
    tanda: 1,
    slug: "arrecife_neon",
    code: "SEC-02",
    threatRank: "C+",
    estimatedMinutes: "3 MIN",
    name: "Arrecife Neón",
    subtitle: "Corrientes bioluminiscentes · Nv. 4-7",
    universe: "abyss",
    universeLabel: "OCÉANO ABISAL",
    recommendedLevel: 4,
    unlockDungeonId: 2,
    sectors: 10,
    totalWaves: 10,
    worldLength: 13200,
    maxActiveEnemies: 8,
    spawnCooldownFrames: 110,
    enemyPool: ["crab", "jelly", "puffer"],
    obstacles: {
      themeLabel: "Discos Giratorios · Láseres · Fuego · Martillos · Fosas",
      pool: [
        { type: "saw_disc", weight: 22 },
        { type: "hammer", weight: 18 },
        { type: "abyss_pit", weight: 21 },
        { type: "laser_gate", weight: 15 },
        { type: "fire_burner", weight: 10 },
        { type: "geyser", weight: 6 },
        { type: "destructible_wall", weight: 8 }
      ],
      combos: ["saw_corridor", "abyss_saw_bridge", "hammer_pair", "wall_fire_trap", "wall_laser_trap"],
      spacingMin: 630,
      spacingMax: 850,
      speedMult: 1.0,
      damageBase: 12,
      pitMinW: 400,
      pitMaxW: 550,
      movingBlockChance: 0.3,
      overheadHazardInPitChance: 0.36
    },
    boss: {
      name: "GUARDIÁN ESPINADO",
      title: "Terror del Arrecife",
      archetype: "puffer",
      furyRevive: true,
      furyAttackSpeedMult: 2.0,
      potionDropChance: 0.1,
      canTeleport: false,
      specialAttack: "spike_nova",
      specialLabel: "NOVA DE ESPINAS",
      phase2Attack: "summon_nova",
      phase2Label: "ENJAMBRE ESPINADO",
      phase2Summon: { kind: "puffer", count: 2 },
      hp: 3600,
      shieldLayers: 2,
      shieldLayerHpRatio: 0.18,
      furyShieldLayers: 1,
      damage: 9,
      points: 2900,
      goldCoins: 210,
      xpOrbs: 42
    },
    theme: {
      universe: "abyss",
      skyTop: "#05263b",
      skyMid: "#083552",
      skyBot: "#020e1c",
      rayColor: "rgba(45, 212, 191, 0.13)",
      floorGlow: "rgba(45, 212, 191, 0.26)",
      floorLine: "#2dd4bf",
      accent: "#2dd4bf"
    },
    rewards: { goldMultiplier: 1.35, xpMultiplier: 1.25, firstClearBonusGold: 420 }
  },
  {
    id: 3,
    tanda: 1,
    slug: "fosa_voltaica",
    code: "SEC-03",
    threatRank: "B",
    estimatedMinutes: "3-4 MIN",
    name: "Fosa Voltaica",
    subtitle: "Corrientes de alta tensión · Nv. 7-10",
    universe: "abyss",
    universeLabel: "OCÉANO ABISAL",
    recommendedLevel: 7,
    unlockDungeonId: 3,
    sectors: 11,
    totalWaves: 11,
    worldLength: 14400,
    maxActiveEnemies: 9,
    spawnCooldownFrames: 102,
    enemyPool: ["jelly", "puffer", "eel"],
    obstacles: {
      themeLabel: "Barreras Láser · Discos · Compuertas · Fosas",
      pool: [
        { type: "laser_gate", weight: 26 },
        { type: "saw_disc", weight: 22 },
        { type: "hammer", weight: 18 },
        { type: "abyss_pit", weight: 22 },
        { type: "destructible_wall", weight: 12 }
      ],
      combos: ["wall_laser_trap", "saw_corridor", "abyss_saw_bridge", "hammer_pair"],
      spacingMin: 600,
      spacingMax: 810,
      speedMult: 1.08,
      damageBase: 14,
      pitMinW: 430,
      pitMaxW: 590,
      movingBlockChance: 0.38,
      overheadHazardInPitChance: 0.42
    },
    boss: {
      name: "LEVIATÁN VOLTAICO",
      title: "Señor de la Tormenta",
      archetype: "eel",
      furyRevive: true,
      furyAttackSpeedMult: 2.0,
      potionDropChance: 0.1,
      canTeleport: false,
      specialAttack: "lightning_strikes",
      specialLabel: "TORMENTA VOLTAICA",
      phase2Attack: "volt_dash",
      phase2Label: "CARGA RELÁMPAGO",
      phase2Summon: null,
      hp: 5400,
      shieldLayers: 2,
      shieldLayerHpRatio: 0.19,
      furyShieldLayers: 1,
      damage: 12,
      points: 4200,
      goldCoins: 300,
      xpOrbs: 54
    },
    theme: {
      universe: "abyss",
      skyTop: "#071638",
      skyMid: "#0b2254",
      skyBot: "#030714",
      rayColor: "rgba(56, 189, 248, 0.14)",
      floorGlow: "rgba(56, 189, 248, 0.30)",
      floorLine: "#38bdf8",
      accent: "#38bdf8"
    },
    rewards: { goldMultiplier: 1.75, xpMultiplier: 1.55, firstClearBonusGold: 620 }
  },
  {
    id: 4,
    tanda: 1,
    slug: "canon_abismal",
    code: "SEC-04",
    threatRank: "B+",
    estimatedMinutes: "4 MIN",
    name: "Cañón Abismal",
    subtitle: "Presión extrema en grietas · Nv. 10-14",
    universe: "abyss",
    universeLabel: "OCÉANO ABISAL",
    recommendedLevel: 10,
    unlockDungeonId: 4,
    sectors: 12,
    totalWaves: 12,
    worldLength: 15600,
    maxActiveEnemies: 9,
    spawnCooldownFrames: 94,
    enemyPool: ["crab", "puffer", "eel", "jelly"],
    obstacles: {
      themeLabel: "Fosas Amplias · Martillos Triples · Fuego · Láseres",
      pool: [
        { type: "abyss_pit", weight: 26 },
        { type: "hammer", weight: 20 },
        { type: "saw_disc", weight: 16 },
        { type: "fire_burner", weight: 12 },
        { type: "geyser", weight: 8 },
        { type: "laser_gate", weight: 10 },
        { type: "destructible_wall", weight: 8 }
      ],
      combos: ["triple_hammer_run", "abyss_saw_bridge", "hammer_saw_gauntlet", "wall_laser_trap", "wall_fire_trap"],
      spacingMin: 560,
      spacingMax: 770,
      speedMult: 1.14,
      damageBase: 17,
      pitMinW: 460,
      pitMaxW: 640,
      movingBlockChance: 0.45,
      overheadHazardInPitChance: 0.48
    },
    boss: {
      name: "MEDUSA ABISMAL PRIME",
      title: "Emperatriz Bioluminiscente",
      archetype: "jelly",
      furyRevive: true,
      furyAttackSpeedMult: 2.0,
      potionDropChance: 0.1,
      canTeleport: false,
      specialAttack: "plasma_spiral",
      specialLabel: "ESPIRAL BIOLUMINISCENTE",
      phase2Attack: "summon_spiral",
      phase2Label: "LLAMADO ABISAL",
      phase2Summon: { kind: "jelly", count: 2 },
      hp: 7600,
      shieldLayers: 2,
      shieldLayerHpRatio: 0.19,
      furyShieldLayers: 1,
      damage: 15,
      points: 5800,
      goldCoins: 420,
      xpOrbs: 66
    },
    theme: {
      universe: "abyss",
      skyTop: "#091330",
      skyMid: "#131c47",
      skyBot: "#030612",
      rayColor: "rgba(99, 102, 241, 0.14)",
      floorGlow: "rgba(129, 140, 248, 0.28)",
      floorLine: "#818cf8",
      accent: "#818cf8"
    },
    rewards: { goldMultiplier: 2.2, xpMultiplier: 1.9, firstClearBonusGold: 880 }
  },
  {
    id: 5,
    tanda: 1,
    slug: "nucleo_abisal",
    code: "SEC-05",
    threatRank: "A",
    estimatedMinutes: "4-5 MIN",
    name: "Núcleo Abisal",
    subtitle: "Jefe final del Océano · Nv. 14-18",
    universe: "abyss",
    universeLabel: "OCÉANO ABISAL",
    recommendedLevel: 14,
    unlockDungeonId: 5,
    sectors: 12,
    totalWaves: 12,
    worldLength: 16800,
    maxActiveEnemies: 10,
    spawnCooldownFrames: 88,
    enemyPool: ["crab", "jelly", "puffer", "eel"],
    obstacles: {
      themeLabel: "Guantelete Total · Fuego · Láseres · Martillos · Fosas",
      pool: [
        { type: "hammer", weight: 18 },
        { type: "saw_disc", weight: 18 },
        { type: "abyss_pit", weight: 22 },
        { type: "laser_gate", weight: 14 },
        { type: "fire_burner", weight: 10 },
        { type: "geyser", weight: 8 },
        { type: "destructible_wall", weight: 10 }
      ],
      combos: ["triple_hammer_run", "hammer_saw_gauntlet", "abyss_saw_bridge", "wall_laser_trap", "wall_fire_trap"],
      spacingMin: 530,
      spacingMax: 740,
      speedMult: 1.2,
      damageBase: 20,
      pitMinW: 490,
      pitMaxW: 680,
      movingBlockChance: 0.52,
      overheadHazardInPitChance: 0.54
    },
    boss: {
      name: "OMEGA LEVIATÁN",
      title: "Devorador del Abismo",
      archetype: "eel",
      furyRevive: true,
      furyAttackSpeedMult: 2.0,
      potionDropChance: 0.1,
      canTeleport: false,
      specialAttack: "abyssal_beam",
      specialLabel: "RAYO RASANTE ABISAL",
      phase2Attack: "omega_abyss",
      phase2Label: "FURIA DEL ABISMO",
      phase2Summon: { kind: "eel", count: 1 },
      hp: 10800,
      shieldLayers: 2,
      shieldLayerHpRatio: 0.2,
      furyShieldLayers: 1,
      damage: 19,
      points: 8000,
      goldCoins: 560,
      xpOrbs: 82
    },
    theme: {
      universe: "abyss",
      skyTop: "#1a0b2e",
      skyMid: "#290e3f",
      skyBot: "#06020d",
      rayColor: "rgba(244, 63, 94, 0.13)",
      floorGlow: "rgba(244, 63, 94, 0.30)",
      floorLine: "#fb7185",
      accent: "#fb7185"
    },
    rewards: { goldMultiplier: 2.75, xpMultiplier: 2.3, firstClearBonusGold: 1250 }
  },

  // ==================== TANDA 2 · DIMENSIÓN ASTRAL (M6 - M10) ====================
  {
    id: 6,
    tanda: 2,
    slug: "umbral_astral",
    code: "AST-06",
    threatRank: "A+",
    estimatedMinutes: "4-5 MIN",
    name: "Umbral Astral",
    subtitle: "Portal al vacío cósmico · Nv. 18-22",
    universe: "astral",
    universeLabel: "DIMENSIÓN ASTRAL",
    recommendedLevel: 18,
    unlockDungeonId: 6,
    sectors: 13,
    totalWaves: 13,
    worldLength: 18000,
    maxActiveEnemies: 10,
    spawnCooldownFrames: 84,
    enemyPool: ["astral_crab", "astral_jelly", "astral_puffer"],
    obstacles: {
      themeLabel: "Fosas Cósmicas · Pozos Gravitacionales · Compuertas",
      pool: [
        { type: "abyss_pit", weight: 26 },
        { type: "gravity_well", weight: 18 },
        { type: "saw_disc", weight: 18 },
        { type: "fire_burner", weight: 10 },
        { type: "hammer", weight: 14 },
        { type: "destructible_wall", weight: 14 }
      ],
      combos: ["astral_pit_gauntlet", "saw_corridor", "wall_laser_trap", "wall_fire_trap", "hammer_pair"],
      spacingMin: 520,
      spacingMax: 730,
      speedMult: 1.24,
      damageBase: 24,
      pitMinW: 510,
      pitMaxW: 710,
      movingBlockChance: 0.56,
      overheadHazardInPitChance: 0.58
    },
    boss: {
      name: "CENTINELA DEL VACÍO",
      title: "Gólem Acorazado Dimensional",
      archetype: "astral_crab",
      furyRevive: true,
      furyAttackSpeedMult: 2.0,
      potionDropChance: 0.1,
      canTeleport: false,
      specialAttack: "seismic_slam",
      specialLabel: "IMPACTO DEL VACÍO",
      phase2Attack: "meteor_rain",
      phase2Label: "LLUVIA DE METEOROS",
      phase2Summon: { kind: "astral_crab", count: 1 },
      hp: 15200,
      shieldLayers: 2,
      shieldLayerHpRatio: 0.2,
      furyShieldLayers: 1,
      damage: 23,
      points: 10600,
      goldCoins: 760,
      xpOrbs: 98
    },
    theme: {
      universe: "astral",
      skyTop: "#120424",
      skyMid: "#22093f",
      skyBot: "#090214",
      nebulaA: "rgba(168, 85, 247, 0.25)",
      nebulaB: "rgba(56, 189, 248, 0.18)",
      rayColor: "rgba(192, 132, 252, 0.15)",
      floorGlow: "rgba(192, 132, 252, 0.32)",
      floorLine: "#c084fc",
      accent: "#c084fc"
    },
    rewards: { goldMultiplier: 3.4, xpMultiplier: 2.8, firstClearBonusGold: 1650 }
  },
  {
    id: 7,
    tanda: 2,
    slug: "nebulosa_fracturada",
    code: "AST-07",
    threatRank: "S",
    estimatedMinutes: "5 MIN",
    name: "Nebulosa Fracturada",
    subtitle: "Tormentas de plasma estelar · Nv. 22-26",
    universe: "astral",
    universeLabel: "DIMENSIÓN ASTRAL",
    recommendedLevel: 22,
    unlockDungeonId: 7,
    sectors: 13,
    totalWaves: 13,
    worldLength: 19200,
    maxActiveEnemies: 11,
    spawnCooldownFrames: 80,
    enemyPool: ["astral_crab", "astral_jelly", "astral_eel"],
    obstacles: {
      themeLabel: "Discos Dobles · Láseres · Fosas Gravitacionales",
      pool: [
        { type: "saw_disc", weight: 24 },
        { type: "laser_gate", weight: 22 },
        { type: "abyss_pit", weight: 24 },
        { type: "gravity_well", weight: 16 },
        { type: "hammer", weight: 14 }
      ],
      combos: ["saw_corridor", "astral_pit_gauntlet", "hammer_saw_gauntlet", "wall_laser_trap"],
      spacingMin: 500,
      spacingMax: 700,
      speedMult: 1.28,
      damageBase: 28,
      pitMinW: 530,
      pitMaxW: 740,
      movingBlockChance: 0.62,
      overheadHazardInPitChance: 0.62
    },
    boss: {
      name: "ORÁCULO DEL VACÍO PRIME",
      title: "Ojo Soberano de la Nebulosa",
      archetype: "astral_jelly",
      furyRevive: true,
      furyAttackSpeedMult: 2.0,
      potionDropChance: 0.1,
      canTeleport: true,
      specialAttack: "plasma_spiral",
      specialLabel: "TORMENTA ESTELAR",
      phase2Attack: "summon_spiral",
      phase2Label: "CORO ESPECTRAL",
      phase2Summon: { kind: "astral_jelly", count: 2 },
      hp: 20400,
      shieldLayers: 2,
      shieldLayerHpRatio: 0.2,
      furyShieldLayers: 1,
      damage: 27,
      points: 13800,
      goldCoins: 980,
      xpOrbs: 118
    },
    theme: {
      universe: "astral",
      skyTop: "#1b052b",
      skyMid: "#340a4f",
      skyBot: "#0a0214",
      nebulaA: "rgba(232, 121, 249, 0.26)",
      nebulaB: "rgba(34, 211, 238, 0.18)",
      rayColor: "rgba(232, 121, 249, 0.16)",
      floorGlow: "rgba(232, 121, 249, 0.34)",
      floorLine: "#e879f9",
      accent: "#e879f9"
    },
    rewards: { goldMultiplier: 4.1, xpMultiplier: 3.3, firstClearBonusGold: 2200 }
  },
  {
    id: 8,
    tanda: 2,
    slug: "monolitos_eter",
    code: "AST-08",
    threatRank: "S",
    estimatedMinutes: "5 MIN",
    name: "Monolitos del Éter",
    subtitle: "Ruinas flotantes gravitacionales · Nv. 26-30",
    universe: "astral",
    universeLabel: "DIMENSIÓN ASTRAL",
    recommendedLevel: 26,
    unlockDungeonId: 8,
    sectors: 14,
    totalWaves: 14,
    worldLength: 20400,
    maxActiveEnemies: 11,
    spawnCooldownFrames: 76,
    enemyPool: ["astral_crab", "astral_puffer", "astral_eel"],
    obstacles: {
      themeLabel: "Martillos · Fuego · Compuertas · Fosas Móviles",
      pool: [
        { type: "hammer", weight: 22 },
        { type: "abyss_pit", weight: 24 },
        { type: "fire_burner", weight: 12 },
        { type: "destructible_wall", weight: 16 },
        { type: "saw_disc", weight: 14 },
        { type: "gravity_well", weight: 12 }
      ],
      combos: ["triple_hammer_run", "astral_pit_gauntlet", "hammer_saw_gauntlet", "wall_laser_trap", "wall_fire_trap"],
      spacingMin: 485,
      spacingMax: 680,
      speedMult: 1.33,
      damageBase: 33,
      pitMinW: 550,
      pitMaxW: 770,
      movingBlockChance: 0.66,
      overheadHazardInPitChance: 0.66
    },
    boss: {
      name: "COLOSO DE OBSIDIANA",
      title: "Núcleo Estelar Gravitacional",
      archetype: "astral_puffer",
      furyRevive: true,
      furyAttackSpeedMult: 2.0,
      potionDropChance: 0.1,
      canTeleport: false,
      specialAttack: "spike_nova",
      specialLabel: "NOVA GRAVITACIONAL",
      phase2Attack: "seismic_meteor",
      phase2Label: "CATACLISMO DE OBSIDIANA",
      phase2Summon: { kind: "astral_puffer", count: 2 },
      hp: 26800,
      shieldLayers: 2,
      shieldLayerHpRatio: 0.21,
      furyShieldLayers: 1,
      damage: 32,
      points: 17800,
      goldCoins: 1260,
      xpOrbs: 142
    },
    theme: {
      universe: "astral",
      skyTop: "#0c0726",
      skyMid: "#1b114d",
      skyBot: "#050312",
      nebulaA: "rgba(99, 102, 241, 0.26)",
      nebulaB: "rgba(192, 132, 252, 0.22)",
      rayColor: "rgba(129, 140, 248, 0.16)",
      floorGlow: "rgba(129, 140, 248, 0.34)",
      floorLine: "#a78bfa",
      accent: "#a78bfa"
    },
    rewards: { goldMultiplier: 4.9, xpMultiplier: 3.9, firstClearBonusGold: 2900 }
  },
  {
    id: 9,
    tanda: 2,
    slug: "grieta_cuantica",
    code: "AST-09",
    threatRank: "S+",
    estimatedMinutes: "5-6 MIN",
    name: "Grieta Cuántica",
    subtitle: "Singularidad inestable · Nv. 30-35",
    universe: "astral",
    universeLabel: "DIMENSIÓN ASTRAL",
    recommendedLevel: 30,
    unlockDungeonId: 9,
    sectors: 14,
    totalWaves: 14,
    worldLength: 21600,
    maxActiveEnemies: 12,
    spawnCooldownFrames: 72,
    enemyPool: ["astral_crab", "astral_jelly", "astral_puffer", "astral_eel"],
    obstacles: {
      themeLabel: "Láseres Cuánticos · Discos + Martillos · Fosas",
      pool: [
        { type: "laser_gate", weight: 22 },
        { type: "saw_disc", weight: 20 },
        { type: "abyss_pit", weight: 24 },
        { type: "hammer", weight: 20 },
        { type: "gravity_well", weight: 14 }
      ],
      combos: ["hammer_saw_gauntlet", "astral_pit_gauntlet", "triple_hammer_run", "wall_laser_trap"],
      spacingMin: 470,
      spacingMax: 660,
      speedMult: 1.38,
      damageBase: 38,
      pitMinW: 565,
      pitMaxW: 795,
      movingBlockChance: 0.72,
      overheadHazardInPitChance: 0.7
    },
    boss: {
      name: "SIERPE CÓSMICA PRIME",
      title: "Dragón del Horizonte Cuántico",
      archetype: "astral_eel",
      furyRevive: true,
      furyAttackSpeedMult: 2.0,
      potionDropChance: 0.1,
      canTeleport: true,
      specialAttack: "lightning_strikes",
      specialLabel: "RAYOS CUÁNTICOS",
      phase2Attack: "astral_beam_summon",
      phase2Label: "SINGULARIDAD ASTRAL",
      phase2Summon: { kind: "astral_eel", count: 2 },
      hp: 34200,
      shieldLayers: 2,
      shieldLayerHpRatio: 0.21,
      furyShieldLayers: 1,
      damage: 37,
      points: 23200,
      goldCoins: 1650,
      xpOrbs: 172
    },
    theme: {
      universe: "astral",
      skyTop: "#1f0524",
      skyMid: "#3b0a3d",
      skyBot: "#09010d",
      nebulaA: "rgba(244, 63, 94, 0.24)",
      nebulaB: "rgba(168, 85, 247, 0.24)",
      rayColor: "rgba(244, 114, 182, 0.16)",
      floorGlow: "rgba(244, 114, 182, 0.34)",
      floorLine: "#f472b6",
      accent: "#f472b6"
    },
    rewards: { goldMultiplier: 5.8, xpMultiplier: 4.5, firstClearBonusGold: 3800 }
  },
  {
    id: 10,
    tanda: 2,
    slug: "trono_vacio",
    code: "AST-10",
    threatRank: "SS",
    estimatedMinutes: "6 MIN",
    name: "Trono del Vacío",
    subtitle: "Desafío supremo multiverso · Nv. 35+",
    universe: "astral",
    universeLabel: "DIMENSIÓN ASTRAL",
    recommendedLevel: 35,
    unlockDungeonId: 10,
    sectors: 15,
    totalWaves: 15,
    worldLength: 22800,
    maxActiveEnemies: 13,
    spawnCooldownFrames: 68,
    enemyPool: ["astral_crab", "astral_jelly", "astral_puffer", "astral_eel"],
    obstacles: {
      themeLabel: "Guantelete Supremo · Todos los Peligros Activos",
      pool: [
        { type: "hammer", weight: 16 },
        { type: "saw_disc", weight: 16 },
        { type: "abyss_pit", weight: 22 },
        { type: "laser_gate", weight: 14 },
        { type: "fire_burner", weight: 10 },
        { type: "gravity_well", weight: 10 },
        { type: "destructible_wall", weight: 12 }
      ],
      combos: [
        "triple_hammer_run",
        "hammer_saw_gauntlet",
        "astral_pit_gauntlet",
        "wall_laser_trap",
        "wall_fire_trap",
        "saw_corridor"
      ],
      spacingMin: 460,
      spacingMax: 640,
      speedMult: 1.44,
      damageBase: 44,
      pitMinW: 585,
      pitMaxW: 825,
      movingBlockChance: 0.76,
      overheadHazardInPitChance: 0.76
    },
    boss: {
      name: "EMPERADOR ASTRAL OMEGA",
      title: "Soberano del Multiverso",
      archetype: "astral_crab",
      furyRevive: true,
      furyAttackSpeedMult: 2.0,
      potionDropChance: 0.1,
      canTeleport: true,
      specialAttack: "omega_phase1",
      specialLabel: "DECRETO CÓSMICO",
      phase2Attack: "omega_combo",
      phase2Label: "JUICIO MULTIVERSAL",
      phase2Summon: { kind: "astral_crab", count: 2 },
      hp: 43500,
      shieldLayers: 2,
      shieldLayerHpRatio: 0.22,
      furyShieldLayers: 2,
      damage: 43,
      points: 34000,
      goldCoins: 2400,
      xpOrbs: 225
    },
    theme: {
      universe: "astral",
      skyTop: "#14031f",
      skyMid: "#2c0742",
      skyBot: "#05010a",
      nebulaA: "rgba(250, 204, 21, 0.20)",
      nebulaB: "rgba(217, 70, 239, 0.28)",
      rayColor: "rgba(250, 204, 21, 0.15)",
      floorGlow: "rgba(250, 204, 21, 0.32)",
      floorLine: "#facc15",
      accent: "#facc15"
    },
    rewards: { goldMultiplier: 7.0, xpMultiplier: 5.4, firstClearBonusGold: 5200 }
  }
];

function getDungeonById(dungeonId) {
  if (typeof dungeonId === "number") {
    return DUNGEONS_DATA.find((d) => d.id === dungeonId) || DUNGEONS_DATA[0];
  }
  const asNum = Number(dungeonId);
  if (!Number.isNaN(asNum) && asNum > 0) {
    return DUNGEONS_DATA.find((d) => d.id === asNum) || DUNGEONS_DATA[0];
  }
  return DUNGEONS_DATA.find((d) => d.slug === dungeonId) || DUNGEONS_DATA[0];
}

function isDungeonUnlocked(dungeonId, maxDungeonUnlocked = 1) {
  const dungeon = getDungeonById(dungeonId);
  return (Number(maxDungeonUnlocked) || 1) >= dungeon.unlockDungeonId;
}

function isHardModeUnlocked(dungeonId, progress) {
  const d = getDungeonById(dungeonId);
  const world = d.tanda || (d.id >= 6 ? 2 : 1);
  if (!progress) return false;
  if (world === 1) {
    return Boolean(progress.world1Cleared || (Number(progress.maxDungeonUnlocked) || 1) >= 6);
  }
  return Boolean(progress.world2Cleared);
}

function getDifficultySpec(difficulty) {
  return difficulty === "hard" ? DIFFICULTY_MODES.hard : DIFFICULTY_MODES.normal;
}

function createRng(seed) {
  let a = (seed >>> 0) || ((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted(pool, rng) {
  const total = pool.reduce((acc, item) => acc + (item.weight || 1), 0);
  let r = rng() * total;
  for (const item of pool) {
    r -= item.weight || 1;
    if (r <= 0) return item.type;
  }
  return (pool[0] && pool[0].type) || "hammer";
}

const DUNGEON_DATA = {
  DUNGEONS: DUNGEONS_DATA,
  DIFFICULTY_MODES,
  OBSTACLE_ARCHETYPES,

  getAll() {
    return DUNGEONS_DATA;
  },

  getDungeon(id) {
    return getDungeonById(id);
  },

  getDifficultySpec,
  isHardModeUnlocked,

  getScaledDungeon(dungeonId, difficulty = "normal") {
    const base = getDungeonById(dungeonId);
    const diff = getDifficultySpec(difficulty);
    const isHard = diff.id === "hard";
    const obsBase = base.obstacles || {};

    // Jefes más resistentes desde M3 en adelante para acompañar armas mejoradas
    const bossTierBoost = base.id >= 3 ? 1 + (base.id - 2) * 0.18 : 1.0;
    const scaledBossHp = Math.round((base.boss.hp || 2200) * diff.bossHpMult * bossTierBoost);
    const baseLayers = base.boss.shieldLayers || 2;
    const totalLayers = baseLayers + (isHard && base.id >= 6 ? diff.bossShieldBonus : 0);
    const shieldLayerHp = Math.max(180, Math.round(scaledBossHp * (base.boss.shieldLayerHpRatio || 0.18)));

    return {
      ...base,
      difficulty: diff.id,
      difficultyLabel: diff.label,
      isHard,
      sectors: (base.sectors || 10) + diff.sectorBonus,
      totalWaves: (base.totalWaves || 10) + diff.sectorBonus,
      worldLength: Math.round((base.worldLength || 12000) * diff.lengthMult),
      maxActiveEnemies: Math.round((base.maxActiveEnemies || 7) * diff.maxEnemiesMult),
      spawnCooldownFrames: Math.max(38, Math.round((base.spawnCooldownFrames || 100) * diff.spawnCooldownMult)),
      obstacles: {
        ...obsBase,
        spacingMin: Math.max(410, Math.round((obsBase.spacingMin || 600) / diff.obstacleDensityMult)),
        spacingMax: Math.max(560, Math.round((obsBase.spacingMax || 820) / diff.obstacleDensityMult)),
        pitMinW: Math.round((obsBase.pitMinW || 380) * (diff.pitWidthMult || 1.0)),
        pitMaxW: Math.round((obsBase.pitMaxW || 540) * (diff.pitWidthMult || 1.0)),
        speedMult: Number(((obsBase.speedMult || 1) * diff.obstacleSpeedMult).toFixed(2)),
        damageBase: Math.round((obsBase.damageBase || 12) * diff.obstacleDmgMult),
        movingBlockChance: Math.min(0.9, (obsBase.movingBlockChance || 0.25) + (isHard ? 0.18 : 0)),
        overheadHazardInPitChance: Math.min(0.88, (obsBase.overheadHazardInPitChance || 0.25) + (isHard ? 0.18 : 0))
      },
      boss: {
        ...base.boss,
        hp: scaledBossHp,
        shieldLayers: totalLayers,
        shieldLayerHp,
        furyShieldLayers: base.boss.furyShieldLayers || 1,
        damage: Math.round((base.boss.damage || 8) * diff.bossDmgMult),
        points: Math.round((base.boss.points || 2000) * diff.scoreMult),
        goldCoins: Math.max(25, Math.round((base.boss.goldCoins || 140) * diff.goldDropMult)),
        xpOrbs: Math.round((base.boss.xpOrbs || 34) * diff.xpMult)
      },
      rewards: {
        ...base.rewards,
        goldMultiplier: Number(((base.rewards.goldMultiplier || 1) * diff.goldDropMult).toFixed(2)),
        xpMultiplier: Number(((base.rewards.xpMultiplier || 1) * diff.xpMult).toFixed(2)),
        firstClearBonusGold: Math.max(
          45,
          Math.round((base.rewards.firstClearBonusGold || 260) * diff.chestGoldMult)
        )
      }
    };
  },

  // ==================== DIRECTOR PROCEDURAL EN 3 ACTOS + GARANTÍA DE ATERRIZAJE MÓVIL ====================
  generateObstacleCourse(dungeon, bossGateX, floorY, seed = null) {
    const d = dungeon || DUNGEONS_DATA[0];
    const obsCfg = d.obstacles || {
      pool: [
        { type: "hammer", weight: 30 },
        { type: "saw_disc", weight: 30 },
        { type: "abyss_pit", weight: 40 }
      ],
      combos: ["hammer_pair", "abyss_bridge"],
      spacingMin: 600,
      spacingMax: 840,
      speedMult: 1.0,
      damageBase: 12,
      pitMinW: 380,
      pitMaxW: 540,
      movingBlockChance: 0.28,
      overheadHazardInPitChance: 0.3
    };

    const rng = createRng(seed);
    const isAstral = d.universe === "astral";
    const speedMult = obsCfg.speedMult || 1.0;
    const dmgBase = obsCfg.damageBase || 12;
    const accent = (d.theme && d.theme.floorLine) || (isAstral ? "#c084fc" : "#22d3ee");

    const obstacles = [];
    const pits = [];
    const bridgePlatforms = [];
    const noPlatformZones = [];

    let obsUid = 1;
    const safeStart = d.id === 1 && !d.isHard ? 960 : 760;
    const safeEnd = Math.max(safeStart + 520, bossGateX - 420);
    const courseSpan = Math.max(1, safeEnd - safeStart);

    const makeHammer = (x, phaseOffset = 0, width = 62) => {
      const cycle = Math.max(105, Math.round(168 / speedMult));
      return {
        id: `obs_${obsUid++}`,
        type: "hammer",
        universe: d.universe,
        x,
        width,
        headHeight: 54,
        restY: 26,
        impactY: floorY - 54,
        y: 26,
        cycleFrames: cycle,
        phase: Math.round(phaseOffset * cycle),
        state: "idle",
        impactJustTriggered: false,
        damage: Math.round(dmgBase * 1.45),
        accent: isAstral ? "#e879f9" : "#fb923c"
      };
    };

    const makeSawDisc = (x, mode = "vertical_drop", phaseOffset = 0, radius = 26) => {
      const minY = Math.max(62, floorY - 220);
      const maxY = floorY - radius - 8;
      return {
        id: `obs_${obsUid++}`,
        type: "saw_disc",
        universe: d.universe,
        mode,
        x,
        baseX: x,
        y: minY,
        minY,
        maxY,
        sweepRange: mode === "rail_sweep" ? 120 : 0,
        radius,
        angle: rng() * Math.PI * 2,
        spinSpeed: (0.18 + rng() * 0.06) * speedMult,
        oscSpeed: (0.036 + rng() * 0.012) * speedMult,
        phase: phaseOffset * Math.PI * 2,
        damage: Math.round(dmgBase * 1.18),
        accent: isAstral ? "#f472b6" : "#22d3ee"
      };
    };

    const makeGeyser = (x, phaseOffset = 0) => {
      const cycle = Math.max(120, Math.round(188 / speedMult));
      return {
        id: `obs_${obsUid++}`,
        type: "geyser",
        universe: d.universe,
        fullHeight: true,
        x,
        width: 44,
        maxHeight: floorY + 24,
        currentHeight: 0,
        cycleFrames: cycle,
        phase: Math.round(phaseOffset * cycle),
        state: "idle",
        damage: Math.round(dmgBase * 1.05),
        accent: isAstral ? "#e879f9" : "#38bdf8"
      };
    };

    const makeFireBurner = (x, phaseOffset = 0) => {
      const cycle = Math.max(115, Math.round(178 / speedMult));
      return {
        id: `obs_${obsUid++}`,
        type: "fire_burner",
        universe: d.universe,
        fullHeight: true,
        x,
        width: 46,
        maxHeight: floorY + 24,
        currentHeight: 0,
        cycleFrames: cycle,
        phase: Math.round(phaseOffset * cycle),
        state: "idle",
        damage: Math.round(dmgBase * 1.2),
        accent: "#f97316"
      };
    };

    const makeLaserGate = (x, phaseOffset = 0) => {
      const cycle = Math.max(115, Math.round(182 / speedMult));
      return {
        id: `obs_${obsUid++}`,
        type: "laser_gate",
        universe: d.universe,
        fullHeight: true,
        x,
        width: 24,
        topY: 16,
        bottomY: floorY,
        cycleFrames: cycle,
        phase: Math.round(phaseOffset * cycle),
        state: "idle",
        damage: Math.round(dmgBase * 1.28),
        accent: isAstral ? "#e879f9" : "#f43f5e"
      };
    };

    // COMPUERTA BLINDADA EQUILIBRADA (game.js ajusta además su HP según el daño del arma equipada)
    const makeDestructibleWall = (x) => {
      const tierMult = d.id >= 3 ? 1 + (d.id - 2) * 0.42 : 1.0;
      const wallHp = Math.round((210 + d.id * 155) * tierMult * (d.isHard ? 1.35 : 1.0));
      const gateHeight = Math.max(132, Math.min(182, Math.round(floorY * 0.44)));
      const wallShields = d.isHard ? 2 : d.id <= 1 ? 1 : 2;
      const wallArmor = d.isHard ? 0.38 : d.id <= 2 ? 0.22 : 0.34;
      return {
        id: `obs_${obsUid++}`,
        type: "destructible_wall",
        universe: d.universe,
        fullHeight: true,
        x,
        y: 0,
        width: 52,
        height: floorY,
        gateY: floorY - gateHeight,
        gateHeight,
        hp: wallHp,
        maxHp: wallHp,
        armor: wallArmor,
        shields: wallShields,
        maxShields: wallShields,
        hitFlash: 0,
        destroyed: false,
        mpReward: 32,
        goldReward: Math.max(14, Math.round((16 + d.id * 6) * (d.isHard ? 0.6 : 1))),
        accent
      };
    };

    const makeGravityWell = (x, customY = null) => {
      return {
        id: `obs_${obsUid++}`,
        type: "gravity_well",
        universe: d.universe,
        x,
        y: customY !== null ? customY : floorY - 110,
        radius: 96,
        phase: rng() * Math.PI * 2,
        pullStrength: 0.16 * speedMult,
        accent: "#a855f7"
      };
    };

    const buildAbyssPit = (startX, forcedHazard = false) => {
      const minW = Math.max(350, obsCfg.pitMinW || 380);
      const maxW = Math.max(minW + 90, obsCfg.pitMaxW || 540);
      const pitW = Math.round(minW + rng() * (maxW - minW));

      const pit = {
        id: `pit_${obsUid++}`,
        x: startX,
        width: pitW,
        universe: d.universe,
        accent
      };
      pits.push(pit);
      noPlatformZones.push({ x1: startX - 110, x2: startX + pitW + 110 });

      const blockW = 48;
      const edgeLead = 114;
      const innerSpan = Math.max(120, pitW - edgeLead * 2);
      const targetSpacing = 158 + rng() * 18;
      const count = Math.max(2, Math.min(5, Math.round(innerSpan / targetSpacing) + 1));
      const actualSpacing = count > 1 ? innerSpan / (count - 1) : 0;

      const patterns = ["stair_arc", "wave_step", "sync_elevators", "high_bridge"];
      const pattern =
        rng() < (obsCfg.movingBlockChance || 0.3)
          ? "sync_elevators"
          : patterns[Math.floor(rng() * patterns.length)];

      const blockCenters = [];

      for (let i = 0; i < count; i++) {
        const centerX =
          count === 1
            ? startX + pitW * 0.5
            : startX + edgeLead + i * actualSpacing;
        const bx = Math.round(centerX - blockW * 0.5);
        const norm = count > 1 ? i / (count - 1) : 0.5;
        const archFrac = Math.sin(norm * Math.PI);

        let heightOff = 44;
        let moveAxis = null;
        let moveAmp = 0;
        let movePhase = i * Math.PI;

        if (pattern === "stair_arc") {
          heightOff = Math.round(36 + archFrac * 92);
          if (i > 0 && i < count - 1 && rng() < (obsCfg.movingBlockChance || 0.25) * 0.65) {
            moveAxis = "y";
            moveAmp = 24;
          }
        } else if (pattern === "wave_step") {
          heightOff = i % 2 === 0 ? 40 : 102;
          if (rng() < (obsCfg.movingBlockChance || 0.25) * 0.5) {
            moveAxis = "y";
            moveAmp = 22;
          }
        } else if (pattern === "sync_elevators") {
          const useHorizontal = count <= 3 && actualSpacing >= 164 && rng() < 0.45;
          if (useHorizontal) {
            heightOff = Math.round(48 + archFrac * 42);
            moveAxis = "x";
            moveAmp = Math.min(34, Math.round((actualSpacing - blockW) * 0.28));
            movePhase = i * Math.PI;
          } else {
            heightOff = 72;
            moveAxis = "y";
            moveAmp = 34;
            movePhase = i * Math.PI;
          }
        } else {
          heightOff = Math.round(58 + archFrac * 52);
          if (i === Math.floor(count / 2) && rng() < (obsCfg.movingBlockChance || 0.3)) {
            moveAxis = "y";
            moveAmp = 26;
          }
        }

        const by = Math.max(108, Math.min(floorY - 34, floorY - heightOff));
        blockCenters.push({ x: centerX, y: by });

        bridgePlatforms.push({
          x: bx,
          baseX: bx,
          y: by,
          baseY: by,
          width: blockW,
          height: 16,
          oneWay: true,
          style: "pit_block",
          isPitBlock: true,
          parkourPattern: pattern,
          moveAxis,
          moveAmp,
          moveSpeed: (0.03 + rng() * 0.012) * speedMult,
          movePhase
        });
      }

      const shouldAddHazard = forcedHazard || rng() < (obsCfg.overheadHazardInPitChance || 0.35);
      if (shouldAddHazard && blockCenters.length >= 2) {
        const gapCount = blockCenters.length - 1;
        const primaryGapIdx = Math.floor(gapCount / 2);
        const gapIndices = [primaryGapIdx];
        if (pitW >= 580 && gapCount >= 3) {
          const secondIdx = primaryGapIdx === 0 ? gapCount - 1 : 0;
          if (secondIdx !== primaryGapIdx) gapIndices.push(secondIdx);
        }

        gapIndices.forEach((gIdx, order) => {
          const leftB = blockCenters[gIdx];
          const rightB = blockCenters[gIdx + 1];
          const gapMidX = Math.round((leftB.x + rightB.x) * 0.5);
          const avgBlockY = Math.round((leftB.y + rightB.y) * 0.5);

          if (rng() < (d.id >= 3 ? 0.46 : 0.4)) {
            const laser = makeLaserGate(gapMidX - 12, order * 0.5);
            laser.bottomY = floorY + 26;
            obstacles.push(laser);
          } else {
            const saw = makeSawDisc(gapMidX, "vertical_drop", order * 0.5 + 0.15, 24);
            saw.minY = Math.max(58, avgBlockY - 135);
            saw.maxY = Math.min(floorY - 38, avgBlockY + 24);
            obstacles.push(saw);
          }
        });
      }

      return pitW;
    };

    let cursorX = safeStart + Math.round(rng() * 140);
    let stepIndex = 0;
    let lastChosenType = null;

    while (cursorX < safeEnd) {
      const actRatio = Math.max(0, Math.min(1, (cursorX - safeStart) / courseSpan));
      const baseComboChance = d.isHard ? 0.54 : 0.42;
      const actComboChance =
        actRatio < 0.22
          ? baseComboChance * 0.45
          : actRatio > 0.72
          ? Math.min(0.75, baseComboChance * 1.25)
          : baseComboChance;
      const pacingGapMult = actRatio < 0.22 ? 1.12 : actRatio > 0.72 ? 0.92 : 1.0;

      const useCombo =
        stepIndex > 0 &&
        rng() < actComboChance &&
        Array.isArray(obsCfg.combos) &&
        obsCfg.combos.length > 0;
      let consumedWidth = 120;

      if (useCombo) {
        let combo = obsCfg.combos[Math.floor(rng() * obsCfg.combos.length)];
        if (d.id === 1 && !d.isHard && stepIndex === 1 && combo === "wall_laser_trap") {
          combo = "hammer_pair";
        }
        lastChosenType = combo;

        if (combo === "hammer_pair" && cursorX + 280 < safeEnd) {
          obstacles.push(makeHammer(cursorX, 0.0, 62));
          obstacles.push(makeHammer(cursorX + 146, 0.5, 62));
          noPlatformZones.push({ x1: cursorX - 40, x2: cursorX + 250 });
          consumedWidth = 250;
        } else if (combo === "triple_hammer_run" && cursorX + 430 < safeEnd) {
          obstacles.push(makeHammer(cursorX, 0.0, 58));
          obstacles.push(makeHammer(cursorX + 138, 0.33, 58));
          obstacles.push(makeHammer(cursorX + 276, 0.66, 58));
          noPlatformZones.push({ x1: cursorX - 40, x2: cursorX + 375 });
          consumedWidth = 375;
        } else if (combo === "saw_corridor" && cursorX + 340 < safeEnd) {
          obstacles.push(makeSawDisc(cursorX, "vertical_drop", 0.0, 26));
          obstacles.push(makeSawDisc(cursorX + 145, "vertical_drop", 0.5, 26));
          obstacles.push(makeSawDisc(cursorX + 285, "rail_sweep", 0.25, 24));
          noPlatformZones.push({ x1: cursorX - 35, x2: cursorX + 350 });
          consumedWidth = 350;
        } else if (combo === "hammer_saw_gauntlet" && cursorX + 360 < safeEnd) {
          obstacles.push(makeHammer(cursorX, 0.0, 62));
          obstacles.push(makeSawDisc(cursorX + 150, "vertical_drop", 0.45, 26));
          obstacles.push(makeHammer(cursorX + 275, 0.5, 62));
          noPlatformZones.push({ x1: cursorX - 36, x2: cursorX + 365 });
          consumedWidth = 365;
        } else if (combo === "wall_geyser" && cursorX + 260 < safeEnd) {
          obstacles.push(makeGeyser(cursorX, 0.0));
          obstacles.push(makeDestructibleWall(cursorX + 145));
          noPlatformZones.push({ x1: cursorX - 50, x2: cursorX + 245 });
          consumedWidth = 240;
        } else if (combo === "wall_fire_trap" && cursorX + 290 < safeEnd) {
          obstacles.push(makeFireBurner(cursorX, 0.0));
          obstacles.push(makeDestructibleWall(cursorX + 140));
          obstacles.push(makeFireBurner(cursorX + 265, 0.5));
          noPlatformZones.push({ x1: cursorX - 45, x2: cursorX + 335 });
          consumedWidth = 330;
        } else if (combo === "wall_laser_trap" && cursorX + 310 < safeEnd) {
          obstacles.push(makeLaserGate(cursorX, 0.0));
          obstacles.push(makeDestructibleWall(cursorX + 135));
          obstacles.push(makeLaserGate(cursorX + 265, 0.5));
          noPlatformZones.push({ x1: cursorX - 45, x2: cursorX + 320 });
          consumedWidth = 315;
        } else if (
          (combo === "abyss_bridge" || combo === "abyss_saw_bridge" || combo === "astral_pit_gauntlet") &&
          cursorX + (obsCfg.pitMaxW || 620) + 140 < safeEnd
        ) {
          const pitW = buildAbyssPit(cursorX, combo !== "abyss_bridge");
          if (combo === "astral_pit_gauntlet" && isAstral) {
            obstacles.push(makeGravityWell(cursorX + Math.round(pitW * 0.5), floorY - 145));
          }
          consumedWidth = pitW + 120;
        } else {
          obstacles.push(makeHammer(cursorX, rng(), 62));
          noPlatformZones.push({ x1: cursorX - 36, x2: cursorX + 100 });
          consumedWidth = 120;
        }
      } else {
        let chosen = pickWeighted(obsCfg.pool || [{ type: "hammer", weight: 1 }], rng);
        if (chosen === lastChosenType && (obsCfg.pool || []).length > 1) {
          chosen = pickWeighted(obsCfg.pool, rng);
        }
        if (d.id === 1 && !d.isHard && stepIndex === 0 && (chosen === "laser_gate" || chosen === "destructible_wall")) {
          chosen = rng() < 0.55 ? "hammer" : "geyser";
        }
        lastChosenType = chosen;

        if (chosen === "abyss_pit" && cursorX + (obsCfg.pitMaxW || 560) + 140 < safeEnd) {
          consumedWidth = buildAbyssPit(cursorX, false) + 115;
        } else if (chosen === "saw_disc") {
          const mode = rng() < 0.35 ? "rail_sweep" : "vertical_drop";
          obstacles.push(makeSawDisc(cursorX, mode, rng(), 26));
          noPlatformZones.push({ x1: cursorX - 45, x2: cursorX + (mode === "rail_sweep" ? 165 : 70) });
          consumedWidth = mode === "rail_sweep" ? 210 : 120;
        } else if (chosen === "fire_burner") {
          obstacles.push(makeFireBurner(cursorX, rng()));
          noPlatformZones.push({ x1: cursorX - 44, x2: cursorX + 94 });
          consumedWidth = 125;
        } else if (chosen === "geyser") {
          obstacles.push(makeGeyser(cursorX, rng()));
          noPlatformZones.push({ x1: cursorX - 44, x2: cursorX + 94 });
          consumedWidth = 125;
        } else if (chosen === "laser_gate") {
          obstacles.push(makeLaserGate(cursorX, rng()));
          noPlatformZones.push({ x1: cursorX - 44, x2: cursorX + 78 });
          consumedWidth = 120;
        } else if (chosen === "destructible_wall") {
          obstacles.push(makeDestructibleWall(cursorX));
          noPlatformZones.push({ x1: cursorX - 65, x2: cursorX + 115 });
          consumedWidth = 135;
        } else if (chosen === "gravity_well") {
          obstacles.push(makeGravityWell(cursorX));
          consumedWidth = 185;
        } else {
          obstacles.push(makeHammer(cursorX, rng(), 62));
          noPlatformZones.push({ x1: cursorX - 36, x2: cursorX + 100 });
          consumedWidth = 120;
        }
      }

      const rawGap =
        (obsCfg.spacingMin || 560) +
        rng() * Math.max(90, (obsCfg.spacingMax || 780) - (obsCfg.spacingMin || 560));
      const gap = Math.max(380, Math.round(rawGap * pacingGapMult));
      cursorX += consumedWidth + gap;
      stepIndex++;
    }

    return { obstacles, pits, bridgePlatforms, noPlatformZones };
  },

  // ==================== BALANCE TÁCTICO DE ENEMIGOS + ESCALADO FUERTE M3+ Y ÉLITE TANKY ====================
  createEnemyConfig(dungeon, sector = 1, forcedType = null, difficulty = null, isElite = false) {
    const d = dungeon || DUNGEONS_DATA[0];
    const diff = getDifficultySpec(difficulty || d.difficulty || "normal");
    const pool = d.enemyPool || ["crab", "jelly"];
    const kind = forcedType || pool[Math.floor(Math.random() * pool.length)];

    // M1 mantiene exactamente su vida base; M2 sube levemente; M3+ escala con fuerza para armas avanzadas
    const dungeonTierHpBoost =
      d.id <= 1 ? 1.0 : d.id === 2 ? 1.18 : 1.65 * Math.pow(1.26, d.id - 3);
    const eliteHpMult = isElite ? 2.55 : 1.0;

    const hpMult =
      Math.pow(1.4, d.id - 1) *
      dungeonTierHpBoost *
      (1 + (sector - 1) * 0.055) *
      diff.enemyHpMult *
      eliteHpMult;
    const dmgMult =
      Math.pow(1.2, d.id - 1) *
      (1 + (sector - 1) * 0.028) *
      diff.enemyDmgMult *
      (isElite ? 1.24 : 1);
    const ptsMult =
      Math.pow(1.32, d.id - 1) *
      (1 + (sector - 1) * 0.04) *
      diff.scoreMult *
      (isElite ? 2.6 : 1);

    const specs = {
      crab: {
        flying: false,
        role: "tank",
        roleLabel: "TANQUE",
        armor: 0.3,
        width: 44,
        height: 36,
        speed: 1.05,
        hp: 68,
        damage: 4.6,
        points: 65,
        preferredDist: 34,
        aiStyle: "crab_lunge"
      },
      jelly: {
        flying: true,
        role: "artillery",
        roleLabel: "ARTILLERÍA",
        armor: 0.08,
        width: 36,
        height: 42,
        speed: 0.98,
        hp: 46,
        damage: 5.2,
        points: 72,
        preferredDist: 178,
        aiStyle: "hover_shooter"
      },
      puffer: {
        flying: true,
        role: "controller",
        roleLabel: "CONTROL",
        armor: 0.16,
        width: 40,
        height: 40,
        speed: 0.88,
        hp: 70,
        damage: 5.8,
        points: 92,
        preferredDist: 100,
        aiStyle: "puffer_guard"
      },
      eel: {
        flying: true,
        role: "assassin",
        roleLabel: "ASESINO",
        armor: 0.0,
        width: 48,
        height: 30,
        speed: 1.72,
        hp: 44,
        damage: 8.6,
        points: 105,
        preferredDist: 54,
        aiStyle: "electric_eel"
      },
      astral_crab: {
        flying: false,
        role: "tank",
        roleLabel: "TANQUE ASTRAL",
        armor: 0.36,
        width: 50,
        height: 42,
        speed: 1.2,
        hp: 108,
        damage: 6.8,
        points: 112,
        preferredDist: 112,
        aiStyle: "seismic_beetle"
      },
      astral_jelly: {
        flying: true,
        role: "artillery",
        roleLabel: "ORÁCULO",
        armor: 0.1,
        width: 44,
        height: 46,
        speed: 1.12,
        hp: 74,
        damage: 7.4,
        points: 120,
        preferredDist: 198,
        aiStyle: "dark_eye"
      },
      astral_puffer: {
        flying: true,
        role: "controller",
        roleLabel: "MINA TÁCTICA",
        armor: 0.2,
        width: 44,
        height: 44,
        speed: 1.0,
        hp: 102,
        damage: 8.0,
        points: 135,
        preferredDist: 162,
        aiStyle: "missile_mine"
      },
      astral_eel: {
        flying: true,
        role: "assassin",
        roleLabel: "ASESINO CÓSMICO",
        armor: 0.0,
        width: 54,
        height: 38,
        speed: 1.82,
        hp: 62,
        damage: 11.4,
        points: 148,
        preferredDist: 92,
        aiStyle: "blue_fire_dragon"
      }
    };

    const s = specs[kind] || specs.crab;
    const baseGoldMult = (d.rewards && d.rewards.goldMultiplier) || 1;
    const xpMult = (d.rewards && d.rewards.xpMultiplier) || 1;
    const effectiveGoldMult = (d.difficulty ? baseGoldMult : baseGoldMult * diff.goldDropMult) * (isElite ? 2.3 : 1);
    const totalGoldDrop = Math.max(2, Math.round((4 + d.id * 2.4) * effectiveGoldMult));
    const goldCount = Math.max(
      1,
      Math.min(
        isElite ? 9 : diff.id === "hard" ? 4 : 7,
        Math.round((2 + Math.floor(d.id / 2) + (isElite ? 2 : 0)) * (diff.id === "hard" ? 0.7 : 1))
      )
    );
    const goldValue = Math.max(1, Math.round(totalGoldDrop / goldCount));

    // Arranque ágil en M1 Normal (Sectores 1-2): los tanques iniciales arrancan con 1 escudo y blindaje moderado
    const isM1IntroTank = d.id === 1 && diff.id === "normal" && !isElite && sector <= 2 && !s.flying;
    const maxShields = (isM1IntroTank ? 1 : s.flying ? 1 : 2) + (isElite ? 1 : 0);
    const effectiveArmor = isElite
      ? Math.min(0.42, s.armor + 0.08)
      : isM1IntroTank
      ? Math.min(s.armor, 0.18)
      : s.armor;
    const effectiveHp = Math.round(s.hp * hpMult * (isM1IntroTank ? 0.84 : 1));

    return {
      kind,
      type: kind,
      universe: d.universe || "abyss",
      difficulty: diff.id,
      flying: s.flying,
      isElite: Boolean(isElite),
      role: s.role,
      roleLabel: isElite ? `ÉLITE · ${s.roleLabel}` : s.roleLabel,
      armor: effectiveArmor,
      maxShields,
      shields: maxShields,
      aiStyle: s.aiStyle,
      enemyLevel: d.id * 3 + Math.floor(sector / 2) - 2 + (isElite ? 2 : 0),
      width: isElite ? Math.round(s.width * 1.18) : s.width,
      height: isElite ? Math.round(s.height * 1.18) : s.height,
      speed: (s.speed + (d.id - 1) * 0.05 + (sector - 1) * 0.008) * diff.enemySpeedMult * (isElite ? 1.08 : 1),
      projectileSpeedMult: (1 + (d.id - 1) * 0.06) * diff.projSpeedMult,
      hp: effectiveHp,
      maxHp: effectiveHp,
      damage: Math.max(4, Math.round(s.damage * dmgMult)),
      points: Math.round(s.points * ptsMult),
      goldCount,
      goldValue,
      xpCount: Math.min(10, Math.max(2, Math.round((1.6 + d.id * 0.5) * Math.sqrt(xpMult) * (isElite ? 1.7 : 1)))),
      aggroRange: 760 + d.id * 22 + (diff.id === "hard" ? 90 : 0),
      preferredDist: s.preferredDist
    };
  },

  // Encuentros tácticos con ritmo en oleadas + 2 guardianes ÉLITE distribuidos en Acto 2 y Acto 3
  getDispersedSpawns(dungeon, bossTriggerX, floorY, difficulty = null, pits = []) {
    const d = dungeon || DUNGEONS_DATA[0];
    const diff = getDifficultySpec(difficulty || d.difficulty || "normal");
    const baseCount = Math.min(38, 20 + d.id * 2);
    const count = Math.min(60, Math.round(baseCount * diff.dispersedCountMult));
    const spawns = [];

    const eliteIdx1 = Math.max(4, Math.floor(count * 0.48));
    const eliteIdx2 = Math.max(eliteIdx1 + 3, Math.floor(count * 0.84));

    const isInsidePit = (px) => {
      if (!Array.isArray(pits) || !pits.length) return false;
      return pits.some((pit) => px >= pit.x - 32 && px <= pit.x + pit.width + 32);
    };

    for (let i = 0; i < count; i++) {
      const baseRatio = (i + 1) / (count + 1);
      const pocketJitter = ((i % 3) - 1) * 0.009;
      const ratio = Math.max(0.04, Math.min(0.95, baseRatio + pocketJitter));
      let x = Math.max(480, ratio * (bossTriggerX - 240));
      const sector = Math.max(1, Math.ceil(ratio * (d.sectors || 10)));
      const isElite = i === eliteIdx1 || i === eliteIdx2;
      const cfg = this.createEnemyConfig(d, sector, null, diff.id, isElite);

      if (!cfg.flying && isInsidePit(x)) {
        const hitPit = pits.find((pit) => x >= pit.x - 32 && x <= pit.x + pit.width + 32);
        if (hitPit) {
          x = Math.min(bossTriggerX - 200, hitPit.x + hitPit.width + 52);
        }
      }

      const y = cfg.flying
        ? Math.max(82, floorY - 125 - (i % 3) * 38)
        : floorY - cfg.height;
      spawns.push({ ...cfg, x, y });
    }
    return spawns;
  }
};

if (typeof window !== "undefined") {
  window.DIFFICULTY_MODES = DIFFICULTY_MODES;
  window.OBSTACLE_ARCHETYPES = OBSTACLE_ARCHETYPES;
  window.DUNGEONS_DATA = DUNGEONS_DATA;
  window.DUNGEON_DATA = DUNGEON_DATA;
  window.getDungeonById = getDungeonById;
  window.isDungeonUnlocked = isDungeonUnlocked;
  window.isHardModeUnlocked = isHardModeUnlocked;
}
