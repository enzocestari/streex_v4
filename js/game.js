// js/game.js — Orquestador Principal 60 Hz Mobile AAA de STREEX v3.8.1 PRO
// Plataformas Multinivel Aéreas (3 alturas: Baja / Media / Alta con escaleras y puentes elevados alcanzables con doble salto),
// Muro Adaptativo Blando para Armas de Bajo Daño, Sincronización en Vivo de Construcciones del Laboratorio (Hora Reloj),
// Botón de Cura 100% Gratis cada 30 Minutos (Hora Reloj Persistente en HUB), Curva Lenta de XP,
// Gobernanza Adaptativa 60 FPS, Cámara Trauma², Auto-Pausa en Segundo Plano, ULTI "Furia Abisal" y Pociones x25

(() => {
  "use strict";

  const PROFILE_KEY = "streex_abyss_profile_v1";
  const FREE_HEAL_STORAGE_KEY = "streex_free_heal_next_at_v1";
  const FREE_HEAL_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutos hora reloj
  const FIXED_STEP = 1 / 60;
  const BASE_DUNGEON_ZOOM = 0.78;
  const DUNGEON_FLOOR_MARGIN_WORLD = 56;

  if (typeof CanvasRenderingContext2D !== "undefined" && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      const rad = Math.min(typeof r === "number" ? r : Array.isArray(r) ? r[0] || 0 : 0, w * 0.5, h * 0.5);
      this.moveTo(x + rad, y);
      this.arcTo(x + w, y, x + w, y + h, rad);
      this.arcTo(x + w, y + h, x, y + h, rad);
      this.arcTo(x, y + h, x, y, rad);
      this.arcTo(x, y, x + w, y, rad);
      this.closePath();
      return this;
    };
  }

  const $ = (id) => document.getElementById(id);
  const setText = (el, val) => {
    if (el) el.textContent = String(val);
  };
  const setHtml = (el, val) => {
    if (el) el.innerHTML = val;
  };
  const svgIco = (key, cls = "ui-svg") =>
    typeof GAME_DATA !== "undefined" && typeof GAME_DATA.renderIcon === "function"
      ? GAME_DATA.renderIcon(key, cls)
      : "";
  const svgAudioIco = (muted) =>
    muted
      ? '<svg class="ui-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>'
      : '<svg class="ui-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';

  const checkDungeonUnlocked = (id, maxU) =>
    typeof isDungeonUnlocked === "function" ? isDungeonUnlocked(id, maxU) : id <= Math.max(1, maxU || 1);

  const appStage = $("appStage");
  const canvas = $("gameCanvas");
  const ctx = canvas.getContext("2d", { alpha: false }) || canvas.getContext("2d");

  const dom = {
    loadingScreen: $("loadingScreen"),
    loadingFill: $("loadingFill"),
    loadingMeta: $("loadingMeta"),
    loadingPct: $("loadingPct"),

    hud: $("hud"),
    hudDiffBadge: $("hudDiffBadge"),
    bossHud: $("bossHud"),
    hubScreen: $("hubScreen"),
    touchControls: $("touchControls"),
    floatingJoyBase: $("floatingJoyBase"),
    floatingJoyKnob: $("floatingJoyKnob"),
    shootBtn: $("shootBtn"),
    shootStickKnob: $("shootStickKnob"),

    hubPlayerName: $("hubPlayerName"),
    hubLvlNum: $("hubLvlNum"),
    hubXpFill: $("hubXpFill"),
    hubCurrentHp: $("hubCurrentHp"),
    hubCurrentMp: $("hubCurrentMp"),
    hubUseHpPotBtn: $("hubUseHpPotBtn"),
    hubHpPotCount: $("hubHpPotCount"),
    hubUseMpPotBtn: $("hubUseMpPotBtn"),
    hubMpPotCount: $("hubMpPotCount"),
    hubFreeHealBtn: $("hubFreeHealBtn"),
    hubFreeHealLabel: $("hubFreeHealLabel"),
    hubGoldNum: $("hubGoldNum"),
    hubFragNum: $("hubFragNum"),
    hubEquippedWpn: $("hubEquippedWpn"),
    hubEquippedOrb: $("hubEquippedOrb"),
    hubHardcoreStatus: $("hubHardcoreStatus"),
    hubStatHp: $("hubStatHp"),
    hubStatDmg: $("hubStatDmg"),
    hubStatDef: $("hubStatDef"),
    hubStatSpd: $("hubStatSpd"),
    hubStatScore: $("hubStatScore"),
    hubSpBadge: $("hubSpBadge"),
    hubSoundBtn: $("hubSoundBtn"),
    hudAudioBtn: $("hudAudioBtn"),
    hubFsBtn: $("hubFsBtn"),
    hubQuickPlayBtn: $("hubQuickPlayBtn"),
    fsToggleBtn: $("fsToggleBtn"),

    // Hotspot Computadora Gigante del HUB -> Entrada al Laboratorio + Toast
    hubLabHotspot: $("hubLabHotspot"),
    hubLabTag: $("hubLabTag"),
    hubLabUpBadge: $("hubLabUpBadge"),
    hubToast: $("hubToast"),
    labOverlay: $("labOverlay"),

    modalCharacter: $("modal-character"),
    charNameInput: $("charNameInput"),
    charSaveNameBtn: $("charSaveNameBtn"),
    charAskResetBtn: $("charAskResetBtn"),
    resetConfirmRow: $("resetConfirmRow"),
    charConfirmResetBtn: $("charConfirmResetBtn"),
    charCancelResetBtn: $("charCancelResetBtn"),

    modalAudio: $("modal-audio"),
    musicVolSlider: $("musicVolSlider"),
    musicVolVal: $("musicVolVal"),
    sfxVolSlider: $("sfxVolSlider"),
    sfxVolVal: $("sfxVolVal"),
    vibrationToggleBtn: $("vibrationToggleBtn"),
    muteAllToggleBtn: $("muteAllToggleBtn"),

    modalDungeons: $("modal-dungeons"),
    diffBtnNormal: $("diffBtnNormal"),
    diffBtnHard: $("diffBtnHard"),
    diffHardLockTag: $("diffHardLockTag"),
    diffModifiersRow: $("diffModifiersRow"),
    modalPrevDungeon: $("modalPrevDungeon"),
    modalNextDungeon: $("modalNextDungeon"),
    floatingDungeonCard: $("floatingDungeonCard"),
    dngModalBadge: $("dngModalBadge"),
    dngModalDiffPill: $("dngModalDiffPill"),
    dngModalTitle: $("dngModalTitle"),
    dngModalSub: $("dngModalSub"),
    dngIntelBoss: $("dngIntelBoss"),
    dngIntelLength: $("dngIntelLength"),
    dngIntelGold: $("dngIntelGold"),
    dngIntelThreat: $("dngIntelThreat"),
    dngModalPills: $("dngModalPills"),
    dngModalEnterBtn: $("dngModalEnterBtn"),
    dngDotsBar: $("dngDotsBar"),

    gameOverScreen: $("gameOverScreen"),
    endTag: $("endTag"),
    endDiffBadge: $("endDiffBadge"),
    endTitle: $("endTitle"),
    finalWave: $("finalWave"),
    finalLevel: $("finalLevel"),
    finalScore: $("finalScore"),
    runGoldSummary: $("runGoldSummary"),
    runXpSummary: $("runXpSummary"),
    runFragSummary: $("runFragSummary"),
    runUnlockSummary: $("runUnlockSummary"),
    endOrbLostBadge: $("endOrbLostBadge"),
    retryDungeonBtn: $("retryDungeonBtn"),
    returnHubBtn: $("returnHubBtn")
  };

  // ==================== GOBERNADOR ADAPTATIVO DE RENDIMIENTO MÓVIL (60 HZ) ====================
  const perfGovernor = {
    emaFrameMs: 16.6,
    qualityTier: 2,
    frameCounter: 0,
    update(dtMs) {
      this.emaFrameMs = this.emaFrameMs * 0.92 + Math.min(50, dtMs) * 0.08;
      this.frameCounter++;
      if (this.frameCounter % 90 !== 0) return;
      const prevTier = this.qualityTier;
      if (this.emaFrameMs > 23.5 && this.qualityTier > 0) this.qualityTier--;
      else if (this.emaFrameMs < 17.8 && this.qualityTier < 2) this.qualityTier++;
      if (this.qualityTier !== prevTier) {
        this.applyTier(this.qualityTier);
      }
    },
    applyTier(tier) {
      if (typeof vfx !== "undefined" && vfx && typeof vfx.setQualityTier === "function") {
        vfx.setQualityTier(tier);
      }
      if (typeof AbyssWorld !== "undefined" && typeof AbyssWorld.setQualityTier === "function") {
        AbyssWorld.setQualityTier(tier);
      }
      if (typeof resizeCanvas === "function") {
        resizeCanvas();
      }
    },
    trailModulo() {
      return this.qualityTier === 2 ? 2 : this.qualityTier === 1 ? 3 : 5;
    }
  };

  // ==================== ESTADO COMPARTIDO (RUNTIME PARA TODOS LOS MÓDULOS) ====================
  let prevStateBeforeModal = "hub";
  let prevStateBeforeAudio = "hub";
  let screenW = 800;
  let screenH = 450;
  let hubFloorY = 386;
  let dpr = 1;
  let camLookAhead = 0;
  let camZoom = BASE_DUNGEON_ZOOM;
  let camTargetZoom = BASE_DUNGEON_ZOOM;
  let cachedVignette = null;
  let screenFlashAlpha = 0;
  let screenFlashColor = "#ffffff";
  let toastTimeout = null;

  let selectedDungeonId = 1;
  let selectedDifficulty = "normal";
  let playerName = "STREEX";
  let bestScore = 0;
  let totalPlaySeconds = 0;
  let freeHealNextAt = 0;
  let freeHealLastRenderKey = "";

  let bubbles = [];
  let spawnTimer = 0;
  let swapWasHeld = false;
  let ultWasHeld = false;
  let lastFrameTime = 0;
  let accumulator = 0;
  let secondAccumulator = 0;
  let loopErrorReported = false;
  let baseAuraTiers = null;

  const rt = {
    gameState: "hub",
    viewW: Math.round(800 / BASE_DUNGEON_ZOOM),
    viewH: Math.round(450 / BASE_DUNGEON_ZOOM),
    floorY: Math.max(290, Math.round(450 / BASE_DUNGEON_ZOOM) - DUNGEON_FLOOR_MARGIN_WORLD),
    cameraX: 0,
    currentDungeon: DUNGEON_DATA.getScaledDungeon(1, "normal"),
    worldWidth: 12000,
    bossArenaWidth: 960,
    bossGateX: 11040,
    bossArenaMinX: 0,
    bossTriggered: false,
    runScore: 0,
    runGoldEarned: 0,
    runXpEarned: 0,
    runFragsEarned: 0,
    platforms: [],
    obstacles: [],
    pits: [],
    enemies: [],
    projectiles: [],
    enemyProjectiles: [],
    bossHazards: [],
    drops: [],
    boss: null,
    bossChest: null,
    victoryDelayFrames: 0,
    hitStopFrames: 0,
    simTick: 0,
    trailMod: 2,
    player: null,
    vfx: null
  };

  window.currentDungeonId = 1;

  // ==================== HELPERS DE AUDIO, FLASH Y TOAST ====================
  function triggerScreenFlash(color = "#ffffff", alpha = 0.22) {
    screenFlashColor = color;
    screenFlashAlpha = Math.max(screenFlashAlpha, Math.min(0.42, alpha));
  }

  function showHubToast(msg, isError = false) {
    if (!dom.hubToast) return;
    dom.hubToast.textContent = msg;
    dom.hubToast.classList.toggle("toast-error", Boolean(isError));
    dom.hubToast.classList.remove("hidden");
    dom.hubToast.classList.add("show");
    if (toastTimeout) clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      if (dom.hubToast) {
        dom.hubToast.classList.remove("show");
        dom.hubToast.classList.add("hidden");
      }
    }, 2600);
  }

  function playSfx(method, ...args) {
    if (typeof SFX !== "undefined" && typeof SFX[method] === "function") {
      SFX[method](...args);
    }
  }

  function getPanForX(worldX) {
    if (typeof worldX !== "number" || rt.viewW <= 0) return 0;
    const screenCenter = rt.cameraX + rt.viewW * 0.5;
    const norm = (worldX - screenCenter) / Math.max(180, rt.viewW * 0.5);
    return Math.max(-0.85, Math.min(0.85, norm));
  }

  function syncSoundButtonIcon() {
    if (typeof SFX === "undefined") return;
    const st =
      typeof SFX.getSettings === "function"
        ? SFX.getSettings()
        : { muted: SFX.isMuted(), musicVol: 0.55, sfxVol: 0.85 };
    const isSilent = st.muted || (st.musicVol <= 0.001 && st.sfxVol <= 0.001);
    const iconSvg = svgAudioIco(isSilent);

    [dom.hubSoundBtn, dom.hudAudioBtn].forEach((btn) => {
      if (!btn) return;
      const ico = btn.querySelector(".ico");
      if (ico) ico.innerHTML = iconSvg;
    });
  }

  function syncAudioModalUI() {
    if (typeof SFX === "undefined" || typeof SFX.getSettings !== "function") return;
    const st = SFX.getSettings();
    const musicPct = Math.round(st.musicVol * 100);
    const sfxPct = Math.round(st.sfxVol * 100);

    if (dom.musicVolSlider) {
      dom.musicVolSlider.value = String(musicPct);
      dom.musicVolSlider.style.setProperty("--fill", `${musicPct}%`);
    }
    setText(dom.musicVolVal, st.muted ? "OFF" : `${musicPct}%`);

    if (dom.sfxVolSlider) {
      dom.sfxVolSlider.value = String(sfxPct);
      dom.sfxVolSlider.style.setProperty("--fill", `${sfxPct}%`);
    }
    setText(dom.sfxVolVal, st.muted ? "OFF" : `${sfxPct}%`);

    if (dom.vibrationToggleBtn) {
      dom.vibrationToggleBtn.textContent = st.vibration ? "ACTIVADA" : "DESACTIVADA";
      dom.vibrationToggleBtn.classList.toggle("btn-cyan", st.vibration);
      dom.vibrationToggleBtn.classList.toggle("btn-off", !st.vibration);
    }

    if (dom.muteAllToggleBtn) {
      dom.muteAllToggleBtn.innerHTML = st.muted
        ? `${svgAudioIco(false)} <span>ACTIVAR</span>`
        : `${svgAudioIco(true)} <span>SILENCIAR</span>`;
      dom.muteAllToggleBtn.classList.toggle("btn-danger-soft", st.muted);
    }

    syncSoundButtonIcon();
  }

  // ==================== INSTANCIAS PRINCIPALES ====================
  const vfx = new VFXManager();
  const ui = new GameUI((isPaused) => {
    playSfx("uiClick");
    if (isPaused) {
      if (rt.gameState === "playing" || rt.gameState === "hub") {
        prevStateBeforeModal = rt.gameState;
      }
      if (rt.gameState === "playing") rt.gameState = "paused";
    } else {
      rt.gameState = prevStateBeforeModal === "playing" ? "playing" : "hub";
      refreshHubUI();
    }
  });
  window.ui = ui;

  const player = new Player(140, 260);
  ui.bind(player);
  rt.player = player;
  rt.vfx = vfx;

  const controls = new InputController({
    appStage,
    canvas,
    joyBase: dom.floatingJoyBase,
    joyKnob: dom.floatingJoyKnob,
    shootBtn: dom.shootBtn,
    shootKnob: dom.shootStickKnob,
    getGameState: () => rt.gameState,
    onResize: resizeCanvas
  });

  // ==================== PERSONALIZACIÓN DE COLORES Y AURAS ====================
  function hexToRgbaPrefix(hex) {
    const clean = String(hex || "#22d3ee").replace("#", "");
    const num = parseInt(
      clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean,
      16
    );
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b},`;
  }

  function getSafeVisualConfig() {
    if (!player.visualConfig || typeof player.visualConfig !== "object") {
      player.visualConfig = { paletteId: "cyan", aurasEnabled: true, selectedAuraTier: null };
    }
    return player.visualConfig;
  }

  function syncAuraPaletteColors() {
    if (typeof AURA_SYSTEM === "undefined" || !Array.isArray(AURA_SYSTEM.TIERS)) return;
    if (!baseAuraTiers) {
      baseAuraTiers = AURA_SYSTEM.TIERS.map((t) => ({
        primary: t.primary,
        secondary: t.secondary,
        floorRgba: t.floorRgba
      }));
    }
    const cfg = getSafeVisualConfig();
    const pal =
      typeof STREEX_COLOR_PALETTES !== "undefined"
        ? STREEX_COLOR_PALETTES.find((c) => c.id === cfg.paletteId)
        : null;

    AURA_SYSTEM.TIERS.forEach((tier, idx) => {
      if (!pal || pal.id === "cyan") {
        tier.primary = baseAuraTiers[idx].primary;
        tier.secondary = baseAuraTiers[idx].secondary;
        tier.floorRgba = baseAuraTiers[idx].floorRgba;
      } else {
        tier.primary = pal.primary;
        tier.secondary = pal.secondary;
        tier.floorRgba = hexToRgbaPrefix(pal.primary);
      }
    });
  }

  function installVisualPersonalizationBridge() {
    if (typeof AURA_SYSTEM === "undefined" || AURA_SYSTEM.__streexPatched) return;
    AURA_SYSTEM.__streexPatched = true;

    const origDrawBack = AURA_SYSTEM.drawBack.bind(AURA_SYSTEM);
    const origDrawFront = AURA_SYSTEM.drawFront.bind(AURA_SYSTEM);

    const resolveEffectiveTierLevel = (rawLevel) => {
      const auras = typeof ui.getUnlockedAuras === "function" ? ui.getUnlockedAuras(player) : [];
      const highestUnlocked = auras.reduce((best, a) => (a.unlocked ? a.tier : best), 1);
      const cfg = getSafeVisualConfig();
      const targetTier = cfg.selectedAuraTier
        ? Math.min(cfg.selectedAuraTier, highestUnlocked)
        : highestUnlocked;
      const tierObj = AURA_SYSTEM.TIERS.find((t) => t.tier === targetTier);
      return tierObj ? tierObj.minLevel : rawLevel;
    };

    AURA_SYSTEM.drawBack = (c, cx, baseY, height, level, time, opts) => {
      if (getSafeVisualConfig().aurasEnabled === false) return;
      origDrawBack(c, cx, baseY, height, resolveEffectiveTierLevel(level), time, opts);
    };

    AURA_SYSTEM.drawFront = (c, cx, baseY, height, level, time, opts) => {
      if (getSafeVisualConfig().aurasEnabled === false) return;
      origDrawFront(c, cx, baseY, height, resolveEffectiveTierLevel(level), time, opts);
    };
  }

  installVisualPersonalizationBridge();

  // ==================== CURA 100% GRATIS CADA 30 MINUTOS (HORA RELOJ PERSISTENTE) ====================
  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }

  function loadFreeHealTimestamp(savedProfile = null) {
    let ts = 0;
    try {
      const fromKey = Number(localStorage.getItem(FREE_HEAL_STORAGE_KEY) || 0);
      const fromProfile = savedProfile ? Number(savedProfile.freeHealNextAt || 0) : 0;
      ts = Math.max(Number.isFinite(fromKey) ? fromKey : 0, Number.isFinite(fromProfile) ? fromProfile : 0);
    } catch (_) {
      ts = 0;
    }
    const maxReasonable = Date.now() + FREE_HEAL_COOLDOWN_MS + 60000;
    if (!Number.isFinite(ts) || ts < 0 || ts > maxReasonable) {
      ts = 0;
    }
    freeHealNextAt = ts;
  }

  function saveFreeHealTimestamp() {
    try {
      localStorage.setItem(FREE_HEAL_STORAGE_KEY, String(freeHealNextAt || 0));
    } catch (_) {}
  }

  function getFreeHealRemainingMs() {
    return Math.max(0, (freeHealNextAt || 0) - Date.now());
  }

  function updateHubFreeHealUI(force = false) {
    if (!dom.hubFreeHealBtn || !dom.hubFreeHealLabel) return;
    const remMs = getFreeHealRemainingMs();
    const remSec = Math.ceil(remMs / 1000);
    const needsHeal = Math.ceil(player.hp) < player.maxHp;
    const mode = remSec > 0 ? "cd" : needsHeal ? "needs" : "full";
    const renderKey = `${mode}:${remSec}`;

    if (!force && renderKey === freeHealLastRenderKey) return;
    freeHealLastRenderKey = renderKey;

    if (remSec > 0) {
      dom.hubFreeHealBtn.disabled = true;
      dom.hubFreeHealBtn.classList.remove("ready", "needs-heal", "full-hp");
      dom.hubFreeHealBtn.classList.add("on-cooldown");
      dom.hubFreeHealLabel.textContent = formatTime(remSec);
    } else {
      dom.hubFreeHealBtn.disabled = false;
      dom.hubFreeHealBtn.classList.remove("on-cooldown");
      dom.hubFreeHealBtn.classList.add("ready");
      dom.hubFreeHealBtn.classList.toggle("needs-heal", needsHeal);
      dom.hubFreeHealBtn.classList.toggle("full-hp", !needsHeal);
      dom.hubFreeHealLabel.textContent = "CURA 100%";
    }
  }

  window.claimHubFreeHeal = () => {
    playSfx("init");
    const remMs = getFreeHealRemainingMs();
    if (remMs > 0) {
      playSfx("uiError");
      showHubToast(`CURA GRATIS DISPONIBLE EN ${formatTime(Math.ceil(remMs / 1000))}`, true);
      updateHubFreeHealUI(true);
      return false;
    }

    if (Math.ceil(player.hp) >= player.maxHp) {
      playSfx("uiClick");
      showHubToast("TU VIDA YA ESTÁ AL 100% · RECARGA CONSERVADA", false);
      updateHubFreeHealUI(true);
      return false;
    }

    player.hp = player.maxHp;
    player.potionFlashTimer = 28;
    freeHealNextAt = Date.now() + FREE_HEAL_COOLDOWN_MS;
    saveFreeHealTimestamp();
    saveProfile();

    playSfx("potionUse", "hp");
    triggerScreenFlash("#4ade80", 0.16);
    showHubToast("VIDA RESTAURADA AL 100% · PRÓXIMA EN 30:00", false);
    refreshHubUI();
    updateHubFreeHealUI(true);
    return true;
  };

  // ==================== GUARDADO PERSISTENTE Y REINICIO TOTAL ====================
  window.getStreexPlayerName = () => playerName;
  window.getStreexPlaytimeText = () => formatTime(totalPlaySeconds);

  function saveProfile() {
    const state = player.exportState(
      playerName,
      { id: rt.currentDungeon.id, name: rt.currentDungeon.name, sector: 1 },
      Math.max(bestScore, rt.runScore)
    );
    state.bestScore = Math.max(bestScore, rt.runScore);
    state.totalPlaySeconds = Math.floor(totalPlaySeconds);
    state.freeHealNextAt = freeHealNextAt || 0;
    state.visualConfig = { ...getSafeVisualConfig() };
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function loadProfile() {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (!raw) {
        loadFreeHealTimestamp(null);
        return;
      }
      const saved = JSON.parse(raw);
      if (!saved) {
        loadFreeHealTimestamp(null);
        return;
      }
      playerName = (saved.playerName || "STREEX").toUpperCase();
      bestScore = Number(saved.bestScore || saved.score) || 0;
      totalPlaySeconds = Number(saved.totalPlaySeconds) || 0;
      loadFreeHealTimestamp(saved);
      player.importState(saved, rt.floorY);
      if (saved.visualConfig && typeof saved.visualConfig === "object") {
        player.visualConfig = {
          paletteId: saved.visualConfig.paletteId || "cyan",
          aurasEnabled: saved.visualConfig.aurasEnabled !== false,
          selectedAuraTier: saved.visualConfig.selectedAuraTier || null
        };
      }
      getSafeVisualConfig();
      syncAuraPaletteColors();
      selectedDungeonId = Math.min(
        DUNGEON_DATA.DUNGEONS.length,
        Math.max(1, Number(saved.maxDungeonUnlocked) || 1)
      );
      rt.currentDungeon = DUNGEON_DATA.getScaledDungeon(selectedDungeonId, "normal");
      window.currentDungeonId = rt.currentDungeon.id;
    } catch (_) {
      loadFreeHealTimestamp(null);
    }
  }

  function resetEntireGameProgress() {
    try {
      localStorage.removeItem(PROFILE_KEY);
      localStorage.removeItem(FREE_HEAL_STORAGE_KEY);
      localStorage.removeItem("streex_abyss_saves_v2");
      localStorage.removeItem("streex_abyss_ranking_v2");
    } catch (_) {}

    playerName = "STREEX";
    bestScore = 0;
    totalPlaySeconds = 0;
    freeHealNextAt = 0;
    freeHealLastRenderKey = "";
    rt.runScore = 0;
    rt.runGoldEarned = 0;
    rt.runXpEarned = 0;
    rt.runFragsEarned = 0;
    selectedDungeonId = 1;
    selectedDifficulty = "normal";
    rt.currentDungeon = DUNGEON_DATA.getScaledDungeon(1, "normal");
    window.currentDungeonId = 1;

    player.level = 1;
    player.xp = 0;
    player.xpToNext =
      typeof GAME_DATA !== "undefined" && typeof GAME_DATA.getXpRequiredForLevel === "function"
        ? GAME_DATA.getXpRequiredForLevel(1)
        : 115;
    player.gold = 15;
    player.orbFragments = 0;
    player.equippedOrbId = null;
    player.labLevels = { terminal: 0, reactor: 0, shield: 0, vampiric: 0, drone: 0 };
    player.labBuilds = {};
    player.orbHitCounter = 0;
    player.ultCharge = 0;
    player.ultActiveTimer = 0;
    player.ultBeamTimer = 0;
    player.skillPoints = 1;
    player.maxDungeonUnlocked = 1;
    player.world1Cleared = false;
    player.world2Cleared = false;
    player.hardcoreClears = {};
    player.skills = { vitality: 0, defense: 0, strength: 0, agility: 0, fireRate: 0 };
    player.potions = { hp: 0, mp: 0 };
    player.visualConfig = { paletteId: "cyan", aurasEnabled: true, selectedAuraTier: null };

    const freshBlaster = GAME_DATA.createWeaponInstance("base_blaster", 1);
    SHARK_ASSET_CACHE.ensureWeaponLoaded(freshBlaster);
    player.inventory = [freshBlaster];
    player.equippedWeapon = freshBlaster;
    player.recalcStats(true);
    player.resetLabShields();
    getSafeVisualConfig();
    syncAuraPaletteColors();

    saveProfile();
    ui.closeModal(false);
    if (dom.labOverlay) dom.labOverlay.classList.add("hidden");
    playSfx("levelUp");
    goToHub();
  }

  function generateBubbles() {
    bubbles = Array.from({ length: 24 }, () => ({
      x: Math.random() * Math.max(800, screenW),
      y: Math.random() * Math.max(400, screenH),
      r: 1.5 + Math.random() * 3.2,
      vy: -(0.22 + Math.random() * 0.45),
      drift: Math.random() * Math.PI * 2
    }));
  }

  function spawnBubble(x, y, vx = 0, vy = -1) {
    if (bubbles.length > 52) bubbles.shift();
    bubbles.push({
      x,
      y,
      r: 1.8 + Math.random() * 2.8,
      vx,
      vy,
      drift: Math.random() * Math.PI * 2
    });
  }

  // ==================== PANTALLA Y REESCALADO HD ====================
  function rebuildVignette() {
    const cx = screenW * 0.5;
    const cy = screenH * 0.48;
    const innerR = Math.min(screenW, screenH) * 0.36;
    const outerR = Math.hypot(screenW * 0.55, screenH * 0.58);
    const g = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
    g.addColorStop(0, "rgba(0, 0, 0, 0)");
    g.addColorStop(0.7, "rgba(2, 8, 22, 0.14)");
    g.addColorStop(1, "rgba(1, 6, 16, 0.52)");
    cachedVignette = g;
  }

  function resizeCanvas() {
    const stage = controls.applyForcedLandscapeLayout();
    screenW = stage.width;
    screenH = stage.height;
    hubFloorY = Math.max(220, screenH - 64);

    rt.viewW = Math.round(screenW / BASE_DUNGEON_ZOOM);
    rt.viewH = Math.round(screenH / BASE_DUNGEON_ZOOM);
    rt.floorY = Math.max(290, rt.viewH - DUNGEON_FLOOR_MARGIN_WORLD);

    const maxDpr = perfGovernor.qualityTier === 0 ? 1.25 : perfGovernor.qualityTier === 1 ? 1.65 : 2;
    dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    canvas.width = Math.round(screenW * dpr);
    canvas.height = Math.round(screenH * dpr);
    rebuildVignette();

    if (rt.gameState === "hub") {
      player.x = screenW * 0.5 - player.width * 0.5;
      player.y = hubFloorY - player.height;
    } else if (player.y + player.height > rt.floorY && !player.isOverAbyssPit(rt.pits)) {
      player.y = rt.floorY - player.height;
    }
    if (!bubbles.length) generateBubbles();
  }

  // ==================== GENERACIÓN DE OBSTÁCULOS Y PLATAFORMAS MULTINIVEL AÉREAS ====================
  function enrichObstacleCourse(course, dungeon, gateX, groundY) {
    const d = dungeon || rt.currentDungeon;
    const obsCfg = d.obstacles || {};
    const speedMult = obsCfg.speedMult || 1.0;
    const dmgBase = obsCfg.damageBase || 12;
    const isAstral = d.universe === "astral";
    let uid = 500;

    const isBlockedZone = (x, pad = 125) => {
      if (x < 680 || x > gateX - 300) return true;
      for (const z of course.noPlatformZones || []) {
        if (x >= z.x1 - pad && x <= z.x2 + pad) return true;
      }
      for (const pit of course.pits || []) {
        if (x >= pit.x - pad && x <= pit.x + pit.width + pad) return true;
      }
      for (const o of course.obstacles || []) {
        if (Math.abs((o.pivotX || o.x) - x) < pad + 40) return true;
      }
      return false;
    };

    const step = d.isHard ? 620 : 780;
    for (let x = 920; x < gateX - 340; x += step) {
      const candidateX = Math.round(x + (Math.random() - 0.5) * 180);
      if (isBlockedZone(candidateX, 125)) continue;

      const roll = Math.random();
      if (roll < 0.36) {
        const chainLen = Math.max(150, Math.min(285, groundY - 102));
        course.obstacles.push({
          id: `obs_ext_${uid++}`,
          type: "wrecking_ball",
          universe: d.universe,
          pivotX: candidateX,
          pivotY: 14,
          x: candidateX,
          y: 14 + chainLen,
          chainLength: chainLen,
          radius: 28,
          maxAngle: 0.72 + Math.random() * 0.16,
          theta: 0,
          phase: Math.random() * Math.PI * 2,
          oscSpeed: (0.032 + Math.random() * 0.01) * speedMult,
          damage: Math.round(dmgBase * 1.38),
          accent: "#fb923c"
        });
        course.noPlatformZones.push({ x1: candidateX - 105, x2: candidateX + 105 });
      } else if (roll < 0.68) {
        const w = d.isHard ? 116 : 96;
        course.obstacles.push({
          id: `obs_ext_${uid++}`,
          type: "floor_spikes",
          universe: d.universe,
          x: candidateX,
          width: w,
          height: 24,
          damage: Math.round(dmgBase * 0.95),
          accent: isAstral ? "#e879f9" : "#f43f5e"
        });
      } else {
        const cycle = Math.max(115, Math.round(178 / speedMult));
        course.obstacles.push({
          id: `obs_ext_${uid++}`,
          type: "fire_burner",
          universe: d.universe,
          fullHeight: true,
          x: candidateX,
          width: 46,
          maxHeight: groundY + 24,
          currentHeight: 0,
          cycleFrames: cycle,
          phase: Math.floor(Math.random() * cycle),
          state: "idle",
          damage: Math.round(dmgBase * 1.2),
          accent: "#f97316"
        });
        course.noPlatformZones.push({ x1: candidateX - 40, x2: candidateX + 90 });
      }
    }
    return course;
  }

  function generatePlatforms(totalW, floorY, arenaW, noPlatformZones = [], bridgePlatforms = []) {
    const plats = [];
    const safeEnd = Math.max(800, totalW - arenaW - 140);
    // Techo visual seguro (evita que STREEX quede tapado por el HUD superior)
    const minSkyY = Math.max(118, Math.round(floorY * 0.27));
    const yLow = Math.max(minSkyY + 130, floorY - 82);
    const yMid = Math.max(minSkyY + 68, floorY - 156);
    const yHigh = Math.max(minSkyY + 14, floorY - 232);
    const ySky = Math.max(minSkyY, floorY - 266);

    const overlapsNoZone = (x1, x2) => {
      for (const z of noPlatformZones) {
        if (x2 > z.x1 && x1 < z.x2) return true;
      }
      return false;
    };

    const tryPushPlatform = (px, py, pw) => {
      const rx = Math.round(px);
      const rw = Math.round(pw);
      if (rx < 220 || rx + rw > safeEnd) return false;
      if (overlapsNoZone(rx - 14, rx + rw + 14)) return false;
      plats.push({
        x: rx,
        y: Math.round(Math.max(minSkyY, Math.min(floorY - 64, py))),
        width: rw,
        height: 14,
        oneWay: true,
        style: "platform"
      });
      return true;
    };

    let x = 270;
    let idx = 0;
    while (x < safeEnd - 180) {
      const pattern = idx % 5;

      if (pattern === 0) {
        // Escalera ascendente de 3 pisos: Baja -> Media -> Alta
        tryPushPlatform(x, yLow, 122);
        tryPushPlatform(x + 150, yMid, 124);
        tryPushPlatform(x + 305, yHigh, 134);
        x += 530 + ((idx * 37) % 65);
      } else if (pattern === 1) {
        // Doble piso vertical con mirador elevado para elegir ruta baja o aérea
        tryPushPlatform(x, yLow + 4, 136);
        tryPushPlatform(x + 90, yHigh + 12, 128);
        tryPushPlatform(x + 265, ySky, 122);
        x += 485 + ((idx * 43) % 60);
      } else if (pattern === 2) {
        // Puente aéreo de 2 plataformas altas con acceso por escalón medio
        tryPushPlatform(x, yMid + 10, 118);
        tryPushPlatform(x + 152, yHigh, 138);
        tryPushPlatform(x + 332, yHigh - 12, 128);
        x += 555 + ((idx * 29) % 70);
      } else if (pattern === 3) {
        // Plataforma táctica intermedia + balcón alto en contrapaso
        tryPushPlatform(x, yMid + 22, 132);
        tryPushPlatform(x + 158, ySky + 8, 126);
        x += 385 + ((idx * 47) % 65);
      } else {
        // Arco completo: Media -> Cima -> Bajada media
        tryPushPlatform(x, yMid + 8, 116);
        tryPushPlatform(x + 148, ySky + 4, 136);
        tryPushPlatform(x + 318, yMid + 14, 118);
        x += 530 + ((idx * 53) % 60);
      }

      idx++;
    }

    if (Array.isArray(bridgePlatforms)) {
      bridgePlatforms.forEach((bp) => plats.push({ ...bp }));
    }

    // Arena del Jefe: 2 plataformas base + 1 plataforma aérea central alta para maniobras verticales
    const arenaLeft = Math.max(0, totalW - arenaW);
    const lowY = Math.max(122, floorY - 88);
    const arenaHighY = Math.max(minSkyY + 12, floorY - 186);
    plats.push({
      x: arenaLeft + Math.round(arenaW * 0.14),
      y: lowY,
      width: 124,
      height: 14,
      oneWay: true,
      style: "platform",
      isArenaBase: true
    });
    plats.push({
      x: totalW - Math.round(arenaW * 0.14) - 124,
      y: lowY,
      width: 124,
      height: 14,
      oneWay: true,
      style: "platform",
      isArenaBase: true
    });
    plats.push({
      x: arenaLeft + Math.round(arenaW * 0.5) - 66,
      y: arenaHighY,
      width: 132,
      height: 14,
      oneWay: true,
      style: "platform",
      isArenaBase: true
    });

    return plats;
  }

  function spawnBossFuryPlatforms() {
    rt.platforms = rt.platforms.filter((p) => !p.isArenaBase && !p.isFuryPlatform);

    const leftEdge = Math.max(rt.bossArenaMinX, Math.round(rt.cameraX));
    const rightEdge = Math.min(rt.worldWidth, leftEdge + rt.viewW);
    const span = Math.max(540, rightEdge - leftEdge);
    const lowY = Math.max(118, rt.floorY - 88);
    const highY = Math.max(114, rt.floorY - 192);

    const furyPlats = [
      { x: leftEdge + Math.round(span * 0.05), y: lowY, width: 118, height: 14, oneWay: true, style: "platform", isFuryPlatform: true, spawnAnim: 0.05 },
      { x: leftEdge + Math.round(span * 0.19), y: highY, width: 116, height: 14, oneWay: true, style: "platform", isFuryPlatform: true, spawnAnim: 0.05 },
      { x: rightEdge - Math.round(span * 0.05) - 118, y: lowY, width: 118, height: 14, oneWay: true, style: "platform", isFuryPlatform: true, spawnAnim: 0.05 },
      { x: rightEdge - Math.round(span * 0.19) - 116, y: highY, width: 116, height: 14, oneWay: true, style: "platform", isFuryPlatform: true, spawnAnim: 0.05 }
    ];

    furyPlats.forEach((fp) => {
      rt.platforms.push(fp);
      vfx.addShockwaveRing(fp.x + fp.width * 0.5, fp.y + 7, 56, false, "#facc15");
      vfx.spawnExplosion(fp.x + fp.width * 0.5, fp.y + 7, "#facc15", 8);
    });
  }

  function updateStageEffects() {
    if (!appStage) return;
    const isCritical =
      rt.gameState === "playing" && player.hp > 0 && player.hp / Math.max(1, player.maxHp) <= 0.25;
    appStage.classList.toggle("low-hp", isCritical);
    appStage.classList.toggle(
      "hardcore-active",
      rt.gameState === "playing" && Boolean(rt.currentDungeon.isHard)
    );
    appStage.classList.toggle("ult-overdrive", rt.gameState === "playing" && player.isUltActive());
  }

  // Enlaza los métodos utilitarios al runtime compartido
  rt.playSfx = playSfx;
  rt.getPanForX = getPanForX;
  rt.triggerScreenFlash = triggerScreenFlash;
  rt.updateStageEffects = updateStageEffects;
  rt.saveProfile = saveProfile;
  rt.spawnBossFuryPlatforms = spawnBossFuryPlatforms;
  rt.endRun = (victory) => endRun(victory);
  rt.applyPlayerHit = (dmg, src) => window.CombatSystem.applyPlayerHit(rt, dmg, src);
  rt.spawnLoot = (...args) => window.CombatSystem.spawnLoot(rt, ...args);
  rt.spawnOrbFragmentDrop = (...args) => window.CombatSystem.spawnOrbFragmentDrop(rt, ...args);
  rt.spawnPotionDrop = (...args) => window.CombatSystem.spawnPotionDrop(rt, ...args);

  // ==================== NOTIFICACIÓN DE OBRAS TERMINADAS DEL LABORATORIO ====================
  function handleLabBuildCompletions(completedList) {
    if (!Array.isArray(completedList) || !completedList.length) return;
    playSfx("levelUp");
    const last = completedList[completedList.length - 1];
    const st = typeof GAME_DATA !== "undefined" && GAME_DATA.getLabStationById(last.stationId);
    const stName = st ? st.shortName : last.stationId.toUpperCase();
    const verb = last.level <= 1 ? "CONSTRUIDA" : `MEJORADA A NV.${last.level}`;

    if (rt.gameState === "playing") {
      vfx.addFloatingText(player.centerX, player.y - 34, `LAB: ${stName} ${verb}`, "#4ade80", 1.15);
    } else {
      triggerScreenFlash("#22d3ee", 0.14);
      showHubToast(`LABORATORIO: ${stName} ${verb}`, false);
    }
    refreshHubUI();
    saveProfile();
  }

  // ==================== INTERFAZ BASE (HUB), HOTSPOT LABORATORIO Y SELECTOR DE MAZMORRAS ====================
  function refreshHubUI() {
    if (typeof player.processCompletedLabBuilds === "function") {
      player.processCompletedLabBuilds(Date.now());
    }

    setText(dom.hubPlayerName, playerName);
    setText(dom.hubLvlNum, player.level);
    const xpPct = Math.max(0, Math.min(100, (player.xp / Math.max(1, player.xpToNext)) * 100));
    if (dom.hubXpFill) dom.hubXpFill.style.width = `${xpPct}%`;
    setText(dom.hubGoldNum, player.gold);
    setText(dom.hubFragNum, player.orbFragments || 0);

    if (dom.hubCurrentHp) {
      dom.hubCurrentHp.textContent = `${Math.ceil(player.hp)}/${player.maxHp}`;
      const hpWrap = dom.hubCurrentHp.parentElement;
      if (hpWrap) hpWrap.classList.toggle("low", player.hp / Math.max(1, player.maxHp) <= 0.35);
    }
    setText(dom.hubCurrentMp, `${Math.floor(player.mp || 0)}/${player.maxMp || 100}`);

    const hpQty = (player.potions && player.potions.hp) || 0;
    const mpQty = (player.potions && player.potions.mp) || 0;
    setText(dom.hubHpPotCount, `x${hpQty}`);
    setText(dom.hubMpPotCount, `x${mpQty}`);
    if (dom.hubUseHpPotBtn) {
      dom.hubUseHpPotBtn.disabled = !player.canUsePotion("hp");
      dom.hubUseHpPotBtn.classList.toggle(
        "low-alert",
        hpQty > 0 && player.hp / Math.max(1, player.maxHp) <= 0.4
      );
    }
    if (dom.hubUseMpPotBtn) {
      dom.hubUseMpPotBtn.disabled = !player.canUsePotion("mp");
      dom.hubUseMpPotBtn.classList.toggle(
        "low-alert",
        mpQty > 0 && (player.mp || 0) / Math.max(1, player.maxMp || 100) <= 0.3
      );
    }

    updateHubFreeHealUI(true);

    if (player.equippedWeapon && dom.hubEquippedWpn) {
      dom.hubEquippedWpn.textContent = `${player.equippedWeapon.name} +${player.equippedWeapon.level}`;
      dom.hubEquippedWpn.style.color = player.equippedWeapon.color || "#22d3ee";
    }

    const stations = (typeof GAME_DATA !== "undefined" && GAME_DATA.LAB_STATIONS) || [];
    const maxLabLvl = (typeof GAME_DATA !== "undefined" && GAME_DATA.MAX_LAB_LEVEL) || 10;
    const labTotal = stations.reduce((acc, s) => acc + player.getLabStationLevel(s.id), 0);
    const labUnlocked = player.canOpenLab();
    const anyLabUpgrade = labUnlocked && stations.some((s) => player.canUpgradeLabStation(s.id));
    const anyLabBuilding =
      labUnlocked && typeof player.hasAnyLabBuilding === "function" && player.hasAnyLabBuilding();

    if (dom.hubEquippedOrb) {
      if (labUnlocked) {
        dom.hubEquippedOrb.innerHTML = `${svgIco("lab", "ui-svg hub-mini-svg")} <span>LAB ${labTotal}/${stations.length * maxLabLvl}</span>`;
        dom.hubEquippedOrb.classList.add("has-orb");
        dom.hubEquippedOrb.style.color = anyLabBuilding ? "#fb923c" : anyLabUpgrade ? "#facc15" : "#67e8f9";
      } else {
        dom.hubEquippedOrb.innerHTML = `${svgIco("lock", "ui-svg hub-mini-svg")} <span>LAB NV.6+</span>`;
        dom.hubEquippedOrb.classList.remove("has-orb");
        dom.hubEquippedOrb.style.color = "";
      }
    }

    if (dom.hubLabHotspot) {
      dom.hubLabHotspot.classList.toggle("lab-locked", !labUnlocked);
      dom.hubLabHotspot.classList.toggle("lab-ready", anyLabUpgrade && !anyLabBuilding);
      dom.hubLabHotspot.classList.toggle("lab-building", anyLabBuilding);
    }
    if (dom.hubLabTag) {
      dom.hubLabTag.innerHTML = labUnlocked
        ? `${svgIco("terminal", "ui-svg hub-mini-svg")} <span>LABORATORIO</span>`
        : `${svgIco("lock", "ui-svg hub-mini-svg")} <span>LAB · NV. 6+</span>`;
    }
    if (dom.hubLabUpBadge) {
      if (anyLabBuilding) {
        dom.hubLabUpBadge.textContent = "EN OBRA";
        dom.hubLabUpBadge.classList.remove("hidden");
        dom.hubLabUpBadge.classList.add("is-building-badge");
      } else if (anyLabUpgrade) {
        dom.hubLabUpBadge.textContent = "MEJORA DISPONIBLE";
        dom.hubLabUpBadge.classList.remove("hidden", "is-building-badge");
      } else {
        dom.hubLabUpBadge.classList.add("hidden");
        dom.hubLabUpBadge.classList.remove("is-building-badge");
      }
    }

    if (dom.hubHardcoreStatus) {
      const prog = player.getWorldProgress();
      if (prog.world2Cleared) {
        dom.hubHardcoreStatus.innerHTML = `${svgIco("fireRate", "ui-svg hub-mini-svg")} <span>HC M1-M10</span>`;
        dom.hubHardcoreStatus.classList.add("unlocked");
      } else if (prog.world1Cleared) {
        dom.hubHardcoreStatus.innerHTML = `${svgIco("fireRate", "ui-svg hub-mini-svg")} <span>HC M1-M5</span>`;
        dom.hubHardcoreStatus.classList.add("unlocked");
      } else {
        dom.hubHardcoreStatus.textContent = "NORMAL";
        dom.hubHardcoreStatus.classList.remove("unlocked");
      }
    }

    setText(dom.hubStatHp, player.maxHp);
    setText(dom.hubStatDmg, player.totalDamage);
    setText(dom.hubStatDef, player.defense);
    setText(dom.hubStatSpd, player.speed.toFixed(1));
    setText(dom.hubStatScore, Math.max(bestScore, rt.runScore));

    if (dom.hubSpBadge) {
      if (player.skillPoints > 0) {
        dom.hubSpBadge.textContent = `+${player.skillPoints}`;
        dom.hubSpBadge.classList.remove("hidden");
      } else {
        dom.hubSpBadge.classList.add("hidden");
      }
    }

    syncSoundButtonIcon();
  }

  function renderDungeonCarousel() {
    const all = DUNGEON_DATA.DUNGEONS;
    const prog = player.getWorldProgress();
    selectedDungeonId = Math.max(1, Math.min(all.length, selectedDungeonId));

    const unlocked = checkDungeonUnlocked(selectedDungeonId, prog.maxDungeonUnlocked);
    const hardUnlocked = DUNGEON_DATA.isHardModeUnlocked(selectedDungeonId, prog);
    if (selectedDifficulty === "hard" && !hardUnlocked) selectedDifficulty = "normal";

    const isHard = selectedDifficulty === "hard" && hardUnlocked;
    const d = DUNGEON_DATA.getScaledDungeon(selectedDungeonId, isHard ? "hard" : "normal");
    const isAstral = d.universe === "astral";
    const worldNum = d.tanda || (d.id >= 6 ? 2 : 1);

    if (dom.modalPrevDungeon) dom.modalPrevDungeon.disabled = d.id <= 1;
    if (dom.modalNextDungeon) dom.modalNextDungeon.disabled = d.id >= all.length;

    if (dom.diffBtnNormal) dom.diffBtnNormal.classList.toggle("active", !isHard);
    if (dom.diffBtnHard) {
      dom.diffBtnHard.classList.toggle("active", isHard);
      dom.diffBtnHard.classList.toggle("locked-diff", !hardUnlocked);
    }
    if (dom.diffHardLockTag) {
      if (hardUnlocked) {
        dom.diffHardLockTag.innerHTML = `${svgIco("check", "ui-svg mini-svg")} LISTO`;
        dom.diffHardLockTag.className = "diff-lock-tag unlocked";
      } else {
        dom.diffHardLockTag.innerHTML = `${svgIco("lock", "ui-svg mini-svg")} ${worldNum === 1 ? "PASA M5" : "PASA M10"}`;
        dom.diffHardLockTag.className = "diff-lock-tag";
      }
    }

    if (dom.diffModifiersRow) {
      setHtml(
        dom.diffModifiersRow,
        isHard
          ? `<span class="mod-chip hard-chip">${svgIco("target", "ui-svg mini-svg")} +38% PROCEDURAL</span><span class="mod-chip hard-chip">${svgIco("shield", "ui-svg mini-svg")} +1 ESCUDO JEFE</span><span class="mod-chip hard-chip">${svgIco("skull", "ui-svg mini-svg")} +48% HP JEFE</span><span class="mod-chip hard-chip">${svgIco("gold", "ui-svg mini-svg")} -50% ORO</span><span class="mod-chip hard-chip">${svgIco("crown", "ui-svg mini-svg")} PTS x1.7</span>`
          : `<span class="mod-chip">${svgIco("target", "ui-svg mini-svg")} 3 ACTOS · 2 ÉLITE</span><span class="mod-chip">${svgIco("orb", "ui-svg mini-svg")} 20% ORBE EN JEFE</span><span class="mod-chip">${svgIco("bolt", "ui-svg mini-svg")} ULTI FURIA ABISAL</span><span class="mod-chip">${svgIco("gold", "ui-svg mini-svg")} ORO x1.0</span>`
      );
    }

    if (dom.floatingDungeonCard) {
      dom.floatingDungeonCard.className = "floating-dungeon-card";
      if (!unlocked) dom.floatingDungeonCard.classList.add("locked");
      else if (isHard) dom.floatingDungeonCard.classList.add("hard-card");
      else if (isAstral) dom.floatingDungeonCard.classList.add("astral-card");
    }

    if (dom.dngModalBadge) {
      dom.dngModalBadge.innerHTML = unlocked
        ? `${d.universeLabel} · ${d.id} / ${all.length}`
        : `${svgIco("lock", "ui-svg mini-svg")} BLOQUEADA · COMPLETA M${d.id - 1}`;
    }

    if (dom.dngModalDiffPill) {
      dom.dngModalDiffPill.innerHTML = isHard
        ? `${svgIco("fireRate", "ui-svg mini-svg")} HARDCORE`
        : "NORMAL";
      dom.dngModalDiffPill.className = isHard ? "dng-diff-pill hard" : "dng-diff-pill";
    }

    const hcCrown = prog.hardcoreClears && prog.hardcoreClears[d.id] ? " [HC]" : "";
    setText(dom.dngModalTitle, `M${d.id} · ${d.name.toUpperCase()}${hcCrown}`);
    setText(dom.dngModalSub, (d.obstacles && d.obstacles.themeLabel) || d.subtitle);

    setText(dom.dngIntelBoss, d.boss.name);
    setText(dom.dngIntelLength, `${d.sectors} SECTORES`);
    setText(dom.dngIntelGold, `x${d.rewards.goldMultiplier.toFixed(1)}`);
    setText(dom.dngIntelThreat, isHard ? `EXTREMO · ${d.maxActiveEnemies}x` : `NV. ${d.recommendedLevel}+`);

    const pillCls = isHard ? "dng-pill pill-hard" : isAstral ? "dng-pill pill-astral" : "dng-pill";
    setHtml(
      dom.dngModalPills,
      `<span class="${pillCls}">${svgIco("shield", "ui-svg mini-svg")} ${d.boss.shieldLayers || 2} BARRERAS JEFE</span><span class="${pillCls}">${svgIco("fireRate", "ui-svg mini-svg")} FURIA REVIVE x2</span><span class="${pillCls}">${svgIco("skull", "ui-svg mini-svg")} ${d.boss.hp} HP</span>`
    );

    if (dom.dngModalEnterBtn) {
      dom.dngModalEnterBtn.disabled = !unlocked;
      dom.dngModalEnterBtn.classList.toggle("hard-enter", unlocked && isHard);
      dom.dngModalEnterBtn.innerHTML = !unlocked
        ? `${svgIco("lock", "ui-svg mini-svg")} DERROTA AL JEFE DE M${d.id - 1}`
        : isHard
        ? `${svgIco("fireRate", "ui-svg mini-svg")} DESPLEGAR M${d.id} · DIFÍCIL`
        : `${svgIco("play", "ui-svg mini-svg")} ENTRAR A M${d.id} · NORMAL`;
    }

    if (dom.dngDotsBar) {
      setHtml(
        dom.dngDotsBar,
        all
          .map((item) => {
            const u = checkDungeonUnlocked(item.id, prog.maxDungeonUnlocked);
            const active = item.id === selectedDungeonId;
            const astral = item.universe === "astral";
            const hcDone = Boolean(prog.hardcoreClears && prog.hardcoreClears[item.id]);
            const cls = [
              "dng-dot",
              u ? "unlocked" : "",
              astral ? "astral" : "",
              active ? "active" : "",
              active && isHard ? "hard-active" : ""
            ]
              .filter(Boolean)
              .join(" ");
            return `<button class="${cls}" type="button" onclick="window.selectDungeonFromDot && window.selectDungeonFromDot(${item.id})" title="M${item.id}: ${item.name}">${hcDone ? svgIco("crown", "ui-svg dot-svg") : item.id}</button>`;
          })
          .join("")
      );
    }
  }

  // ==================== INICIO Y FIN DE INMERSIÓN ====================
  function startDungeon(dungeonId = 1, difficulty = null) {
    playSfx("init");
    controls.enterFullScreen();

    const reqDiff = difficulty || selectedDifficulty || "normal";
    const hardAllowed =
      reqDiff === "hard" && DUNGEON_DATA.isHardModeUnlocked(dungeonId, player.getWorldProgress());
    const activeDiff = hardAllowed ? "hard" : "normal";
    selectedDifficulty = activeDiff;

    rt.currentDungeon = DUNGEON_DATA.getScaledDungeon(dungeonId, activeDiff);
    selectedDungeonId = rt.currentDungeon.id;
    window.currentDungeonId = rt.currentDungeon.id;

    camZoom = BASE_DUNGEON_ZOOM;
    camTargetZoom = BASE_DUNGEON_ZOOM;
    rt.viewW = Math.round(screenW / BASE_DUNGEON_ZOOM);
    rt.viewH = Math.round(screenH / BASE_DUNGEON_ZOOM);
    rt.floorY = Math.max(290, rt.viewH - DUNGEON_FLOOR_MARGIN_WORLD);

    rt.worldWidth = rt.currentDungeon.worldLength || 12000;
    rt.bossArenaWidth = Math.max(840, Math.min(1160, Math.round(rt.viewW)));
    rt.bossGateX = rt.worldWidth - rt.bossArenaWidth + 45;
    rt.bossArenaMinX = 0;
    rt.bossTriggered = false;
    rt.boss = null;
    rt.bossChest = null;
    rt.victoryDelayFrames = 0;
    rt.hitStopFrames = 0;
    rt.simTick = 0;
    camLookAhead = 75;

    if (typeof AbyssWorld !== "undefined" && typeof AbyssWorld.clearWorldFX === "function") {
      AbyssWorld.clearWorldFX();
    }

    if (typeof player.processCompletedLabBuilds === "function") {
      player.processCompletedLabBuilds(Date.now());
    }

    player.recalcStats(false);
    if (player.hp <= 0) player.reviveAfterDefeat();
    player.resetLabShields();

    const rawCourse = DUNGEON_DATA.generateObstacleCourse(rt.currentDungeon, rt.bossGateX, rt.floorY);
    const course = enrichObstacleCourse(rawCourse, rt.currentDungeon, rt.bossGateX, rt.floorY);
    rt.obstacles = course.obstacles || [];

    // Muro adaptativo: si tenés arma de daño bajo, la compuerta se vuelve más blanda para no trabarte
    const pDmg = Math.max(14, player.totalDamage || 18);
    const isLowDmgWeapon = pDmg <= 45;
    const targetHits = rt.currentDungeon.isHard ? 16 : rt.currentDungeon.id <= 2 ? 9 : 12;
    const scaledWallHp = Math.round(pDmg * targetHits);

    for (const obs of rt.obstacles) {
      if (obs && obs.type === "destructible_wall") {
        const nextHp = isLowDmgWeapon
          ? Math.max(120, Math.min(obs.maxHp || scaledWallHp, scaledWallHp))
          : Math.max(obs.maxHp || scaledWallHp, scaledWallHp);
        obs.hp = nextHp;
        obs.maxHp = nextHp;
        if (isLowDmgWeapon && !rt.currentDungeon.isHard) {
          obs.armor = Math.min(obs.armor || 0.22, 0.14);
          obs.shields = Math.min(obs.shields || 1, 1);
          obs.maxShields = obs.shields;
        }
      }
    }

    rt.pits = course.pits || [];
    rt.platforms = generatePlatforms(
      rt.worldWidth,
      rt.floorY,
      rt.bossArenaWidth,
      course.noPlatformZones || [],
      course.bridgePlatforms || []
    );

    rt.enemies = [];
    rt.projectiles = [];
    rt.enemyProjectiles = [];
    rt.bossHazards = [];
    rt.drops = [];
    vfx.clear();

    rt.runScore = 0;
    rt.runGoldEarned = 0;
    rt.runXpEarned = 0;
    rt.runFragsEarned = 0;
    spawnTimer = rt.currentDungeon.isHard ? 55 : 85;

    player.x = 120;
    player.y = rt.floorY - player.height;
    player.standingSurfaceY = rt.floorY;
    player.vx = 0;
    player.vy = 0;
    player.facing = 1;
    player.aimAngle = 0;
    player.smoothAimAngle = 0;
    player.aimWorldAngle = 0;
    player.torsoPitch = 0;
    player.runLean = 0;
    player.isAimingManual = false;
    player.isBackpedaling = false;
    player.invulnTimer = 45;
    player.dashCooldown = 0;
    player.dashTimer = 0;
    player.ultCharge = 0;
    player.ultActiveTimer = 0;
    player.ultBeamTimer = 0;
    player.fellInAbyss = false;
    player.drone.x = player.x - 16;
    player.drone.y = player.y - 24;
    if (typeof player.clearMotionFX === "function") player.clearMotionFX();

    rt.cameraX = 0;

    const dispersed = DUNGEON_DATA.getDispersedSpawns(
      rt.currentDungeon,
      rt.bossGateX,
      rt.floorY,
      activeDiff,
      rt.pits
    );
    dispersed.forEach((sp) => {
      rt.enemies.push(window.EnemyAI.buildEnemy(rt, sp, sp.x, sp.y, true));
    });

    if (dom.hudDiffBadge) {
      dom.hudDiffBadge.textContent = rt.currentDungeon.isHard ? "DIFÍCIL" : "NORMAL";
      dom.hudDiffBadge.classList.toggle("hard", Boolean(rt.currentDungeon.isHard));
    }

    if (dom.labOverlay) dom.labOverlay.classList.add("hidden");
    if (dom.modalAudio) dom.modalAudio.classList.add("hidden");
    if (dom.modalDungeons) dom.modalDungeons.classList.add("hidden");
    if (dom.hubScreen) dom.hubScreen.classList.add("hidden");
    if (dom.gameOverScreen) dom.gameOverScreen.classList.add("hidden");
    if (dom.hud) dom.hud.classList.remove("hidden");
    if (dom.touchControls) dom.touchControls.classList.remove("hidden");
    controls.resetJoystick();
    syncSoundButtonIcon();

    rt.gameState = "playing";
    updateStageEffects();
    ui.closeModal(false);
    playSfx("setBossFuryMusic", false);
    playSfx("setAmbience", rt.currentDungeon.universe === "astral" ? "astral" : "abyss");
    vfx.addFloatingText(
      player.centerX,
      player.y - 26,
      rt.currentDungeon.isHard
        ? `M${rt.currentDungeon.id} · ${rt.currentDungeon.name.toUpperCase()} [HARDCORE]`
        : `M${rt.currentDungeon.id} · ${rt.currentDungeon.name.toUpperCase()}`,
      rt.currentDungeon.isHard ? "#facc15" : "#22d3ee",
      1.2
    );
    saveProfile();
  }

  function endRun(victory) {
    if (rt.gameState === "gameover") return;
    rt.gameState = "gameover";
    controls.resetJoystick();
    updateStageEffects();

    if (victory) {
      window.CombatSystem.collectRemainingVictoryDrops(rt);
      const nextId = Math.min(DUNGEON_DATA.DUNGEONS.length, rt.currentDungeon.id + 1);
      const wasLocked = nextId > (player.maxDungeonUnlocked || 1);
      player.unlockDungeon(nextId);
      const newlyUnlockedHard = player.markDungeonCleared(
        rt.currentDungeon.id,
        rt.currentDungeon.difficulty || "normal"
      );

      if (rt.runScore > bestScore) bestScore = rt.runScore;
      STORAGE_MANAGER.addScore(playerName, rt.runScore, `M${rt.currentDungeon.id} ${rt.currentDungeon.name}`);
      playSfx("levelUp");

      setText(dom.endTag, "MAZMORRA COMPLETADA");
      if (dom.endTitle) {
        dom.endTitle.textContent = "VICTORIA";
        dom.endTitle.className = "game-logo end-victory";
      }
      if (dom.runUnlockSummary) {
        if (newlyUnlockedHard === 1) dom.runUnlockSummary.textContent = "HARDCORE M1-M5 DESBLOQUEADO";
        else if (newlyUnlockedHard === 2) dom.runUnlockSummary.textContent = "HARDCORE M6-M10 DESBLOQUEADO";
        else if (wasLocked) dom.runUnlockSummary.textContent = `SECTOR M${nextId} DESBLOQUEADO`;
        else dom.runUnlockSummary.textContent = "PROGRESO SINCRONIZADO";
      }
    } else {
      if (rt.runScore > bestScore) bestScore = rt.runScore;
      player.reviveAfterDefeat();
      playSfx("gameOver");

      setText(dom.endTag, player.fellInAbyss ? "CAÍDA AL ABISMO" : "FIN DE INMERSIÓN");
      if (dom.endTitle) {
        dom.endTitle.textContent = "DERROTA";
        dom.endTitle.className = "game-logo end-defeat";
      }
      setText(dom.runUnlockSummary, "BOTÍN Y ORBES CONSERVADOS");
    }

    if (dom.endDiffBadge) {
      dom.endDiffBadge.textContent = rt.currentDungeon.isHard ? "DIFÍCIL" : "NORMAL";
      dom.endDiffBadge.classList.toggle("hard", Boolean(rt.currentDungeon.isHard));
    }
    setText(dom.finalWave, `M${rt.currentDungeon.id} · ${rt.currentDungeon.name.toUpperCase()}`);
    setText(dom.finalLevel, player.level);
    setText(dom.finalScore, rt.runScore);
    setText(dom.runGoldSummary, rt.runGoldEarned);
    setText(dom.runXpSummary, rt.runXpEarned);
    setText(dom.runFragSummary, rt.runFragsEarned);
    if (dom.endOrbLostBadge) dom.endOrbLostBadge.classList.add("hidden");

    if (dom.hud) dom.hud.classList.add("hidden");
    if (dom.bossHud) dom.bossHud.classList.add("hidden");
    if (dom.touchControls) dom.touchControls.classList.add("hidden");
    if (dom.gameOverScreen) dom.gameOverScreen.classList.remove("hidden");

    playSfx("setBossFuryMusic", false);
    saveProfile();
  }

  function goToHub() {
    rt.gameState = "hub";
    updateStageEffects();
    controls.resetJoystick();
    ui.closeModal(false);
    if (dom.labOverlay) dom.labOverlay.classList.add("hidden");
    if (dom.modalAudio) dom.modalAudio.classList.add("hidden");
    if (dom.modalDungeons) dom.modalDungeons.classList.add("hidden");
    if (dom.gameOverScreen) dom.gameOverScreen.classList.add("hidden");
    if (dom.hud) dom.hud.classList.add("hidden");
    if (dom.bossHud) dom.bossHud.classList.add("hidden");
    if (dom.touchControls) dom.touchControls.classList.add("hidden");
    if (dom.hubScreen) dom.hubScreen.classList.remove("hidden");

    rt.enemies = [];
    rt.obstacles = [];
    rt.pits = [];
    rt.projectiles = [];
    rt.enemyProjectiles = [];
    rt.bossHazards = [];
    rt.drops = [];
    rt.boss = null;
    rt.bossChest = null;
    rt.victoryDelayFrames = 0;
    rt.hitStopFrames = 0;
    rt.cameraX = 0;
    camLookAhead = 0;
    camZoom = BASE_DUNGEON_ZOOM;
    camTargetZoom = BASE_DUNGEON_ZOOM;
    if (typeof AbyssWorld !== "undefined" && typeof AbyssWorld.clearWorldFX === "function") {
      AbyssWorld.clearWorldFX();
    }

    player.x = screenW * 0.5 - player.width * 0.5;
    player.y = hubFloorY - player.height;
    player.vx = 0;
    player.vy = 0;
    player.facing = 1;
    player.aimAngle = 0;
    player.smoothAimAngle = 0;
    player.aimWorldAngle = 0;
    player.torsoPitch = 0;
    player.runLean = 0;
    player.isAimingManual = false;
    player.isBackpedaling = false;
    player.dashCooldown = 0;
    player.dashTimer = 0;
    player.ultActiveTimer = 0;
    player.ultBeamTimer = 0;
    player.fellInAbyss = false;
    if (typeof player.clearMotionFX === "function") player.clearMotionFX();

    player.recalcStats(false);
    if (player.hp <= 0) player.reviveAfterDefeat();
    player.resetLabShields();

    playSfx("setBossFuryMusic", false);
    playSfx("setAmbience", "hub");
    saveProfile();
    refreshHubUI();
  }

  // ==================== ACTIVACIÓN DEL ATAQUE DEFINITIVO (ULTI "FURIA ABISAL") ====================
  function triggerUltimateAttack() {
    if (rt.gameState !== "playing") return false;
    if (!player.isUltReady()) {
      playSfx("uiError");
      return false;
    }
    const beamData = player.activateUltimate();
    if (!beamData) return false;
    window.CombatSystem.executeUltimateBeam(rt, beamData);
    ui.updateUltButton(player);
    updateStageEffects();
    return true;
  }

  // ==================== BUCLE DE SIMULACIÓN 60 HZ ====================
  function updatePlayingStep() {
    rt.simTick++;
    rt.trailMod = perfGovernor.trailModulo();
    totalPlaySeconds += FIXED_STEP;
    const inp = controls.getInput();

    if (inp.swap && !swapWasHeld) player.cycleWeapon();
    swapWasHeld = inp.swap;

    if (inp.ult && !ultWasHeld) {
      triggerUltimateAttack();
    }
    ultWasHeld = Boolean(inp.ult);

    window.CombatSystem.updateObstaclesStep(rt);
    if (rt.gameState !== "playing") return;

    player.update(inp, rt.platforms, rt.bossArenaMinX, rt.worldWidth, rt.floorY, spawnBubble, rt.pits);
    if (player.fellInAbyss || player.hp <= 0) {
      endRun(false);
      return;
    }

    if (inp.shoot) {
      player.shoot(rt.projectiles, getPanForX(player.centerX) * 0.45 + player.facing * 0.14, vfx);
    }

    player.updateDrone(rt.enemies, rt.boss, rt.obstacles, rt.projectiles, getPanForX, vfx);

    if (!rt.bossTriggered && player.x >= rt.bossGateX - 100) {
      window.BossSystem.spawnBoss(rt);
    }

    // Cámara 0.78× con Look-Ahead Twin-Stick
    const minCam = rt.bossTriggered ? Math.max(0, rt.bossArenaMinX) : 0;
    const maxCam = Math.max(minCam, rt.worldWidth - rt.viewW);
    const aimXBias = player.isAimingManual
      ? Math.cos(player.aimWorldAngle) * Math.min(148, rt.viewW * 0.145)
      : player.facing * Math.min(125, rt.viewW * 0.12);
    const desiredLookAhead = rt.bossTriggered ? 0 : aimXBias + player.vx * 10;
    camLookAhead += (desiredLookAhead - camLookAhead) * 0.085;

    const idealCamX = rt.bossTriggered
      ? rt.bossArenaMinX + (rt.bossArenaWidth - rt.viewW) * 0.5
      : player.centerX - rt.viewW * 0.42 + camLookAhead;
    const targetCam = Math.max(minCam, Math.min(maxCam, idealCamX));
    rt.cameraX += (targetCam - rt.cameraX) * (rt.bossTriggered ? 0.1 : 0.14);

    camTargetZoom =
      (rt.boss && rt.boss.state === "reviving") || player.ultBeamTimer > 0
        ? BASE_DUNGEON_ZOOM * 1.035
        : player.dashTimer > 0
        ? BASE_DUNGEON_ZOOM * 1.015
        : BASE_DUNGEON_ZOOM;
    camZoom += (camTargetZoom - camZoom) * 0.1;

    spawnTimer--;
    if (spawnTimer <= 0) {
      spawnTimer = rt.currentDungeon.spawnCooldownFrames || 105;
      window.EnemyAI.spawnDynamicEnemy(rt);
    }

    window.CombatSystem.updatePlayerProjectiles(rt);
    if (rt.gameState !== "playing") return;

    window.EnemyAI.updateEnemies(rt);
    if (rt.gameState !== "playing") return;

    window.BossSystem.updateBoss(rt);
    if (rt.gameState !== "playing") return;

    window.BossSystem.updateBossHazards(rt);
    if (rt.gameState !== "playing") return;

    window.BossSystem.updateBossChest(rt);
    if (rt.gameState !== "playing") return;

    window.CombatSystem.updateEnemyProjectiles(rt);
    if (rt.gameState !== "playing") return;

    window.CombatSystem.updateDrops(rt);
    if (rt.gameState !== "playing") return;

    const progress = Math.max(0, Math.min(1, player.x / Math.max(1, rt.bossGateX)));
    const totalSectors = rt.currentDungeon.sectors || 10;
    const sec = Math.min(totalSectors, Math.max(1, Math.ceil(progress * totalSectors)));
    const label = rt.bossChest
      ? `M${rt.currentDungeon.id} · COFRE`
      : rt.bossTriggered
      ? `M${rt.currentDungeon.id} · JEFE`
      : `M${rt.currentDungeon.id} · S${sec}/${totalSectors}`;
    ui.updateHud(label, rt.runScore, progress, rt.boss);
    updateStageEffects();
  }

  function stepSimulation() {
    if (screenFlashAlpha > 0) {
      screenFlashAlpha = Math.max(0, screenFlashAlpha - 0.025);
    }

    // Relojes en vivo del Laboratorio (1x/seg internamente, funciona tanto en HUB como en mazmorra)
    if (typeof ui.updateLabTimers === "function") {
      const finishedBuilds = ui.updateLabTimers(Date.now());
      if (finishedBuilds && finishedBuilds.length > 0) {
        handleLabBuildCompletions(finishedBuilds);
      }
    }

    const activeViewW = rt.gameState === "hub" ? screenW : rt.viewW;
    const activeFloorY = rt.gameState === "hub" ? hubFloorY : rt.floorY;

    for (const b of bubbles) {
      b.drift += 0.03;
      b.y += b.vy;
      b.x += (b.vx || 0) + Math.sin(b.drift) * 0.25;
      if (b.vx) b.vx *= 0.94;
      if (b.y < -10) {
        b.y = activeFloorY + 20;
        b.x =
          rt.gameState === "playing"
            ? rt.cameraX + Math.random() * activeViewW
            : Math.random() * activeViewW;
      }
    }

    if (rt.gameState === "hub") {
      player.idleAnimTime += 0.055;
      if (player.potionFlashTimer > 0) player.potionFlashTimer--;
      if (player.upgradeBurstTimer > 0) player.upgradeBurstTimer--;
      updateHubFreeHealUI(false);
    }

    if (rt.gameState === "playing" && rt.hitStopFrames > 0) {
      rt.hitStopFrames--;
      vfx.update(true);
      return;
    }

    if (rt.gameState === "playing") {
      updatePlayingStep();
      secondAccumulator += FIXED_STEP;
      if (secondAccumulator >= 5) {
        secondAccumulator = 0;
        saveProfile();
      }
    }

    vfx.update(rt.gameState === "playing");
  }

  // ==================== RENDERIZADO FULL HD 2.5D ====================
  function renderFrame() {
    const theme = rt.currentDungeon.theme;

    if (rt.gameState === "hub") {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      AbyssWorld.render(ctx, 0, screenW, screenH, hubFloorY, [], bubbles, theme, screenW * 8, true, [], []);
      ctx.save();
      player.drawHubShowcase(ctx, screenW * 0.5, hubFloorY, screenH, vfx);
      ctx.restore();
      if (cachedVignette) {
        ctx.fillStyle = cachedVignette;
        ctx.fillRect(0, 0, screenW, screenH);
      }
      if (screenFlashAlpha > 0.005) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = screenFlashAlpha;
        ctx.fillStyle = screenFlashColor;
        ctx.fillRect(0, 0, screenW, screenH);
        ctx.restore();
      }
      return;
    }

    const scale = dpr * camZoom;
    const floorScreenTarget = screenH - Math.round(DUNGEON_FLOOR_MARGIN_WORLD * BASE_DUNGEON_ZOOM);
    const offsetY = Math.min(0, floorScreenTarget - rt.floorY * camZoom);
    const renderW = Math.ceil(screenW / camZoom) + 4;
    const renderH = Math.ceil((screenH - offsetY) / camZoom) + 4;

    ctx.setTransform(scale, 0, 0, scale, 0, Math.round(offsetY * dpr));

    AbyssWorld.render(
      ctx,
      rt.cameraX,
      renderW,
      renderH,
      rt.floorY,
      rt.platforms,
      bubbles,
      theme,
      rt.bossGateX,
      false,
      rt.obstacles,
      rt.pits
    );

    ctx.save();

    // Cámara Trauma² + Retroceso Direccional (vfx.getShakeOffset)
    if (rt.gameState === "playing") {
      if (typeof vfx.getShakeOffset === "function") {
        const shk = vfx.getShakeOffset();
        if (shk.x !== 0 || shk.y !== 0) {
          ctx.translate(shk.x, shk.y);
        }
      } else if (vfx.shakeTimer > 0) {
        const mag =
          vfx.shakeIntensity > 0
            ? Math.min(11, vfx.shakeIntensity * (vfx.shakeTimer / 10))
            : Math.min(9, vfx.shakeTimer * 0.75);
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }
    }

    ctx.translate(-Math.round(rt.cameraX), 0);

    window.BossSystem.drawBossHazards(ctx, rt);
    window.BossSystem.drawBossChest(ctx, rt);
    window.CombatSystem.drawDrops(ctx, rt);

    for (const e of rt.enemies) {
      if (e.x + e.width < rt.cameraX - 80 || e.x > rt.cameraX + renderW + 80) continue;
      EnemyRenderer.drawEnemy(ctx, e, 0);
    }

    if (rt.boss && (rt.boss.hp > 0 || rt.boss.state === "reviving")) {
      EnemyRenderer.drawBoss(ctx, rt.boss, 0);
    }

    const overAbyss = player.isOverAbyssPit(rt.pits);
    player.draw(ctx, rt.floorY, vfx, overAbyss);

    for (const p of rt.projectiles) {
      if (p.x < rt.cameraX - 100 || p.x > rt.cameraX + renderW + 100) continue;
      if (typeof vfx.drawPlayerProjectile === "function") {
        vfx.drawPlayerProjectile(ctx, p);
      } else {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        window.CombatSystem.drawProjectileFallback(ctx, p, p.color || "#22d3ee", p.isPower);
        ctx.restore();
      }
    }

    for (const eb of rt.enemyProjectiles) {
      if (eb.x < rt.cameraX - 100 || eb.x > rt.cameraX + renderW + 100) continue;
      const rendered = eb.vfxType && vfx.drawEnemyPower(ctx, eb, rt.floorY);
      if (!rendered) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const col = eb.color || (eb.astral ? "#e879f9" : "#fb7185");
        window.CombatSystem.drawProjectileFallback(ctx, eb, col, eb.kind === "meteor");
        ctx.restore();
      }
    }

    vfx.drawCombatVFX(ctx);
    vfx.drawLevelUpEffects(ctx);
    vfx.drawFloatingTexts(ctx);

    ctx.restore();

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (cachedVignette) {
      ctx.fillStyle = cachedVignette;
      ctx.fillRect(0, 0, screenW, screenH);
    }
    if (screenFlashAlpha > 0.005) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = screenFlashAlpha;
      ctx.fillStyle = screenFlashColor;
      ctx.fillRect(0, 0, screenW, screenH);
      ctx.restore();
    }
  }

  function gameLoop(now) {
    requestAnimationFrame(gameLoop);
    try {
      if (!lastFrameTime) lastFrameTime = now;
      const dtMs = Math.max(0, now - lastFrameTime);
      const rawDt = Math.min(0.06, dtMs / 1000);
      lastFrameTime = now;

      if (rt.gameState === "playing") perfGovernor.update(dtMs);

      accumulator += rawDt;
      let steps = 0;
      while (accumulator >= FIXED_STEP && steps < 4) {
        stepSimulation();
        accumulator -= FIXED_STEP;
        steps++;
      }

      renderFrame();
    } catch (err) {
      if (!loopErrorReported) {
        loopErrorReported = true;
        const msg = err && err.message ? err.message : String(err);
        if (typeof window.__showFatalError === "function") {
          window.__showFatalError("[LOOP] " + msg);
        }
      }
    }
  }

  // ==================== PUENTES GLOBALES: LABORATORIO INTERACTIVO, ULTI, TIENDA Y MODALES ====================
  window.openLabRoom = () => {
    playSfx("init");
    if (!player.canOpenLab()) {
      playSfx("uiError");
      if (dom.hubLabHotspot) {
        dom.hubLabHotspot.classList.remove("locked-shake");
        void dom.hubLabHotspot.offsetWidth;
        dom.hubLabHotspot.classList.add("locked-shake");
      }
      const req = (typeof GAME_DATA !== "undefined" && GAME_DATA.LAB_UNLOCK_LEVEL) || 6;
      showHubToast(`LABORATORIO BLOQUEADO · ALCANZÁ NIVEL ${req} (ACTUAL: NV.${player.level})`, true);
      return;
    }

    playSfx("uiClick");
    ui.closeModal(false);
    ui.closeLabStationPopup();
    if (dom.modalDungeons) dom.modalDungeons.classList.add("hidden");
    if (dom.modalAudio) dom.modalAudio.classList.add("hidden");
    ui.renderLabRoom();
    if (dom.labOverlay) dom.labOverlay.classList.remove("hidden");
  };

  window.closeLabRoom = () => {
    playSfx("uiClick");
    ui.closeLabStationPopup();
    if (dom.labOverlay) dom.labOverlay.classList.add("hidden");
    refreshHubUI();
  };

  window.openLabStationModal = (stationId) => {
    playSfx("uiClick");
    ui.openLabStationPopup(stationId);
  };

  window.closeLabStationModal = () => {
    playSfx("uiClick");
    ui.closeLabStationPopup();
  };

  window.uiUpgradeLabStation = (stationId) => {
    const res = player.upgradeLabStation(stationId);
    if (!res || !res.ok) {
      playSfx("uiError");
      return;
    }

    const st = typeof GAME_DATA !== "undefined" && GAME_DATA.getLabStationById(stationId);
    const stName = st ? st.shortName : stationId.toUpperCase();

    if (res.startedBuild) {
      playSfx("uiBuy");
      const timeTxt =
        typeof GAME_DATA !== "undefined" && typeof GAME_DATA.formatDurationClock === "function"
          ? GAME_DATA.formatDurationClock(res.durationMs)
          : "10:00";
      showHubToast(`EN OBRA: ${stName} NV.${res.targetLevel} · ${timeTxt}`, false);
    } else {
      playSfx("levelUp");
    }

    ui.renderLabRoom();
    ui.flashLabStation(stationId);
    refreshHubUI();
    saveProfile();
  };

  window.triggerUltimate = triggerUltimateAttack;

  window.openCharacterModal = () => {
    ui.openModal("character");
    ui.renderCharacterModal({ playerName, playtimeText: formatTime(totalPlaySeconds) });
  };
  window.closeCharacterModal = () => ui.closeModal(true);

  window.selectEnergyPalette = (paletteId) => {
    const cfg = getSafeVisualConfig();
    cfg.paletteId = paletteId;
    if (typeof ui.applyEnergyPaletteToRoot === "function") ui.applyEnergyPaletteToRoot(paletteId);
    syncAuraPaletteColors();
    playSfx("uiClick");
    ui.renderCharacterModal({ playerName, playtimeText: formatTime(totalPlaySeconds) });
    saveProfile();
  };

  window.selectCharacterAura = (tier) => {
    const cfg = getSafeVisualConfig();
    const auras = typeof ui.getUnlockedAuras === "function" ? ui.getUnlockedAuras(player) : [];
    const found = auras.find((a) => a.tier === Number(tier) && a.unlocked);
    if (!found) {
      playSfx("uiError");
      return;
    }
    cfg.aurasEnabled = true;
    cfg.selectedAuraTier = found.tier;
    playSfx("uiBuy");
    ui.renderCharacterModal({ playerName, playtimeText: formatTime(totalPlaySeconds) });
    saveProfile();
  };

  window.toggleAllAuras = () => {
    const cfg = getSafeVisualConfig();
    cfg.aurasEnabled = !(cfg.aurasEnabled !== false);
    playSfx("uiClick");
    ui.renderCharacterModal({ playerName, playtimeText: formatTime(totalPlaySeconds) });
    saveProfile();
  };

  window.openAudioModal = () => {
    playSfx("init");
    playSfx("uiClick");
    if (rt.gameState === "playing" || rt.gameState === "hub" || rt.gameState === "gameover") {
      prevStateBeforeAudio = rt.gameState;
    }
    if (rt.gameState === "playing") {
      rt.gameState = "paused";
      controls.resetJoystick();
    }
    syncAudioModalUI();
    if (dom.modalAudio) dom.modalAudio.classList.remove("hidden");
  };

  window.closeAudioModal = () => {
    playSfx("uiClick");
    if (dom.modalAudio) dom.modalAudio.classList.add("hidden");
    if (rt.gameState === "paused" && prevStateBeforeAudio === "playing") rt.gameState = "playing";
    syncSoundButtonIcon();
  };

  window.selectDifficulty = (mode) => {
    const target = mode === "hard" ? "hard" : "normal";
    if (target === "hard") {
      const canHard = DUNGEON_DATA.isHardModeUnlocked(selectedDungeonId, player.getWorldProgress());
      if (!canHard) {
        playSfx("uiError");
        return;
      }
    }
    selectedDifficulty = target;
    playSfx("uiClick");
    renderDungeonCarousel();
  };

  window.selectDungeonFromDot = (dungeonId) => {
    selectedDungeonId = Math.max(1, Math.min(DUNGEON_DATA.DUNGEONS.length, Number(dungeonId) || 1));
    playSfx("uiClick");
    renderDungeonCarousel();
  };

  window.retreatToHub = () => {
    playSfx("uiClick");
    saveProfile();
    goToHub();
  };

  window.openWeaponShopModal = () => ui.openModal("weapons");
  window.closeDungeonSelectorModal = () => {
    playSfx("uiClick");
    if (dom.modalDungeons) dom.modalDungeons.classList.remove("hidden");
  };

  window.uiUpgradeSkill = (skillKey) => {
    if (player.upgradeSkill(skillKey)) {
      playSfx("levelUp");
      ui.renderSkills();
      refreshHubUI();
      saveProfile();
    } else {
      playSfx("uiError");
    }
  };

  window.uiEquipWeapon = (uid) => {
    if (player.equipWeaponByUid(uid)) {
      ui.renderWeapons();
      refreshHubUI();
      saveProfile();
    }
  };

  window.uiUpgradeWeapon = (uid) => {
    if (player.upgradeWeapon(uid)) {
      playSfx("uiBuy");
      ui.renderWeapons();
      refreshHubUI();
      saveProfile();
    } else {
      playSfx("uiError");
    }
  };

  window.uiBuyWeapon = (templateId, price) => {
    if (player.gold < price || player.inventory.some((w) => w.templateId === templateId)) {
      playSfx("uiError");
      return;
    }
    player.gold -= price;
    const wpn = GAME_DATA.createWeaponInstance(templateId, 1);
    SHARK_ASSET_CACHE.ensureWeaponLoaded(wpn);
    player.inventory.push(wpn);
    player.triggerWeaponSwap(wpn);
    playSfx("uiBuy");
    ui.renderWeapons();
    if (ui.inspectedWeaponId === templateId) {
      ui.inspectedWeaponId = wpn.uid;
      ui.renderWeaponDetail(wpn.uid);
    }
    refreshHubUI();
    saveProfile();
  };

  window.uiBuyPotion = (type = "hp", requestedQty = 1) => {
    const potKey = type === "mp" ? "mp" : "hp";
    const potDef = (GAME_DATA.POTIONS && GAME_DATA.POTIONS[potKey]) || { price: 500, maxStack: 25 };
    const unitCost = potDef.price || 500;
    const maxStack = potDef.maxStack || GAME_DATA.MAX_POTION_STACK || 25;
    const owned = (player.potions && player.potions[potKey]) || 0;
    const space = Math.max(0, maxStack - owned);
    const affordable = Math.floor(player.gold / unitCost);
    const qty = Math.min(Math.max(1, Math.floor(Number(requestedQty) || 1)), space, affordable);

    if (qty <= 0) {
      playSfx("uiError");
      return;
    }

    player.gold -= qty * unitCost;
    player.addPotion(potKey, qty);
    playSfx("uiBuy");
    ui.renderShop();
    ui.updatePotionSlots(player);
    refreshHubUI();
    saveProfile();
  };

  window.usePotion = (type = "hp") => {
    const potKey = type === "mp" ? "mp" : "hp";
    const res = player.usePotion(potKey);
    if (!res.ok) {
      playSfx("uiError");
      return false;
    }

    playSfx("potionUse", potKey);
    ui.flashPotionSlot(potKey);
    ui.updatePotionSlots(player);

    if (rt.gameState === "playing") {
      const col = potKey === "mp" ? "#a5b4fc" : "#4ade80";
      const txt = potKey === "mp" ? `+${res.restored} MP` : `+${res.restored} HP`;
      vfx.addFloatingText(player.centerX, player.y - 22, txt, col, 1.25);
      vfx.addShockwaveRing(player.centerX, player.centerY, 54, false, col);
    }

    refreshHubUI();
    updateStageEffects();
    saveProfile();
    return true;
  };

  window.addEventListener("keydown", (e) => {
    if (document.activeElement && document.activeElement.tagName === "INPUT") return;
    if (rt.gameState !== "playing") return;
    if (e.code === "Digit1") window.usePotion("hp");
    if (e.code === "Digit2") window.usePotion("mp");
  });

  // Auto-pausa segura en celular y sincronización inmediata de relojes al volver a la app
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && rt.gameState === "playing") {
      controls.resetJoystick();
      saveProfile();
      window.openAudioModal();
    } else if (!document.hidden) {
      if (typeof ui.updateLabTimers === "function") {
        const finished = ui.updateLabTimers(Date.now());
        if (finished && finished.length > 0) handleLabBuildCompletions(finished);
      }
      if (rt.gameState === "hub") {
        updateHubFreeHealUI(true);
        refreshHubUI();
      }
    }
  });

  // ==================== EVENTOS DE BOTONES ====================
  if (dom.charSaveNameBtn && dom.charNameInput) {
    dom.charSaveNameBtn.addEventListener("click", () => {
      const clean = (dom.charNameInput.value || "STREEX").trim().toUpperCase().slice(0, 12) || "STREEX";
      playerName = clean;
      dom.charNameInput.value = clean;
      playSfx("uiBuy");
      refreshHubUI();
      ui.renderCharacterModal({ playerName, playtimeText: formatTime(totalPlaySeconds) });
      saveProfile();
    });
  }

  if (dom.charAskResetBtn && dom.resetConfirmRow) {
    dom.charAskResetBtn.addEventListener("click", () => {
      playSfx("uiClick");
      dom.charAskResetBtn.classList.add("hidden");
      dom.resetConfirmRow.classList.remove("hidden");
    });
  }
  if (dom.charCancelResetBtn) {
    dom.charCancelResetBtn.addEventListener("click", () => {
      playSfx("uiClick");
      ui.resetDeleteConfirmationUI();
    });
  }
  if (dom.charConfirmResetBtn) {
    dom.charConfirmResetBtn.addEventListener("click", () => {
      resetEntireGameProgress();
    });
  }

  if (dom.musicVolSlider) {
    dom.musicVolSlider.addEventListener("input", () => {
      const pct = Math.max(0, Math.min(100, Number(dom.musicVolSlider.value) || 0));
      playSfx("init");
      if (pct > 0 && typeof SFX !== "undefined" && SFX.isMuted()) SFX.muted = false;
      playSfx("setMusicVolume", pct / 100);
      syncAudioModalUI();
    });
  }
  if (dom.sfxVolSlider) {
    dom.sfxVolSlider.addEventListener("input", () => {
      const pct = Math.max(0, Math.min(100, Number(dom.sfxVolSlider.value) || 0));
      playSfx("init");
      if (pct > 0 && typeof SFX !== "undefined" && SFX.isMuted()) SFX.muted = false;
      playSfx("setSfxVolume", pct / 100);
      syncAudioModalUI();
    });
  }
  if (dom.vibrationToggleBtn) {
    dom.vibrationToggleBtn.addEventListener("click", () => {
      if (typeof SFX === "undefined") return;
      const on = SFX.toggleVibration();
      syncAudioModalUI();
      if (on) {
        SFX.vibrate(25);
        playSfx("uiClick");
      }
    });
  }
  if (dom.muteAllToggleBtn) {
    dom.muteAllToggleBtn.addEventListener("click", () => {
      if (typeof SFX === "undefined") return;
      const nowMuted = SFX.toggleMute();
      syncAudioModalUI();
      if (!nowMuted) playSfx("uiClick");
    });
  }

  if (dom.hubQuickPlayBtn) {
    dom.hubQuickPlayBtn.addEventListener("click", () => {
      playSfx("uiClick");
      renderDungeonCarousel();
      if (dom.modalDungeons) dom.modalDungeons.classList.remove("hidden");
    });
  }
  if (dom.modalPrevDungeon) {
    dom.modalPrevDungeon.addEventListener("click", () => {
      if (selectedDungeonId > 1) {
        playSfx("uiClick");
        selectedDungeonId--;
        renderDungeonCarousel();
      }
    });
  }
  if (dom.modalNextDungeon) {
    dom.modalNextDungeon.addEventListener("click", () => {
      if (selectedDungeonId < DUNGEON_DATA.DUNGEONS.length) {
        playSfx("uiClick");
        selectedDungeonId++;
        renderDungeonCarousel();
      }
    });
  }
  if (dom.dngModalEnterBtn) {
    dom.dngModalEnterBtn.addEventListener("click", () => {
      if (checkDungeonUnlocked(selectedDungeonId, player.maxDungeonUnlocked)) {
        startDungeon(selectedDungeonId, selectedDifficulty);
      } else {
        playSfx("uiError");
      }
    });
  }

  if (dom.hubFsBtn) {
    dom.hubFsBtn.addEventListener("click", () => {
      playSfx("uiClick");
      controls.toggleFullScreen();
    });
  }
  if (dom.fsToggleBtn) {
    dom.fsToggleBtn.addEventListener("click", () => {
      playSfx("uiClick");
      controls.toggleFullScreen();
    });
  }
  if (dom.retryDungeonBtn) {
    dom.retryDungeonBtn.addEventListener("click", () => {
      playSfx("uiClick");
      startDungeon(rt.currentDungeon.id, selectedDifficulty);
    });
  }
  if (dom.returnHubBtn) {
    dom.returnHubBtn.addEventListener("click", () => {
      playSfx("uiClick");
      goToHub();
    });
  }

  // ==================== PANTALLA DE CARGA Y ARRANQUE SEGURO ====================
  function bootGame() {
    try {
      resizeCanvas();
      loadProfile();
      generateBubbles();
      syncAudioModalUI();
      refreshHubUI();
    } catch (err) {
      if (typeof window.__showFatalError === "function") {
        window.__showFatalError("[BOOT] " + (err && err.message ? err.message : String(err)));
      }
    }

    const startTime = performance.now();
    const minDuration = 480;
    const maxDuration = 3400;

    function tickLoader(now) {
      const elapsed = now - startTime;
      const heroReady = SHARK_ASSET_CACHE.isHeroReady();
      const loadRatio = SHARK_ASSET_CACHE.getLoadProgress();
      const timeRatio = Math.min(1, elapsed / minDuration);
      const pct = Math.min(100, Math.round(Math.max(0.18, Math.min(loadRatio, timeRatio)) * 100));

      if (dom.loadingFill) dom.loadingFill.style.width = `${pct}%`;
      setText(dom.loadingPct, `${pct}%`);
      setText(dom.loadingMeta, heroReady ? "SINCRONIZANDO LABORATORIO Y ARSENAL" : "CARGANDO RECURSOS HD");

      if ((heroReady && elapsed >= minDuration) || elapsed >= maxDuration) {
        if (dom.loadingFill) dom.loadingFill.style.width = "100%";
        setText(dom.loadingPct, "100%");
        setText(dom.loadingMeta, "LISTO");
        if (dom.loadingScreen) {
          dom.loadingScreen.classList.add("fade-out");
          setTimeout(() => dom.loadingScreen.classList.add("hidden"), 360);
        }
        if (window.__trackedImages && typeof window.__trackedImages.clear === "function") {
          window.__trackedImages.clear();
        }
        goToHub();
        lastFrameTime = performance.now();
        requestAnimationFrame(gameLoop);
        return;
      }

      requestAnimationFrame(tickLoader);
    }

    requestAnimationFrame(tickLoader);
  }

  bootGame();
})();
