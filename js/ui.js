// js/ui.js — Interfaz RPG Modular Mobile AAA de STREEX v3.7 PRO
// Sala Interactiva del Laboratorio con Construcción Real por Hora Reloj:
// - Estaciones en Nv.0 aparecen vacías/ocultas como espacio sin construir hasta completar Nv.1
// - Obras activas muestran andamiaje holográfico, barra de progreso y reloj regresivo en vivo (updateLabTimers)
// - Dirty-Checking en HUD (cero escrituras DOM redundantes a 60 Hz), ULTI "Furia Abisal", Pociones x25,
//   Modal Personaje, Ficha de Armas Nv.1-20 e Iconografía Vectorial SVG (0 emojis)

const STREEX_COLOR_PALETTES = [
  { id: "cyan", name: "CIAN ABISAL", primary: "#22d3ee", secondary: "#38bdf8", glow: "rgba(34, 211, 238, 0.55)" },
  { id: "solar", name: "FUEGO SOLAR", primary: "#f97316", secondary: "#facc15", glow: "rgba(249, 115, 22, 0.55)" },
  { id: "astral", name: "VACÍO ASTRAL", primary: "#c084fc", secondary: "#e879f9", glow: "rgba(192, 132, 252, 0.55)" },
  { id: "emerald", name: "BIO ESMERALDA", primary: "#10b981", secondary: "#4ade80", glow: "rgba(74, 222, 128, 0.55)" },
  { id: "crimson", name: "CARMESÍ OMEGA", primary: "#f43f5e", secondary: "#fb7185", glow: "rgba(244, 63, 94, 0.55)" },
  { id: "gold", name: "ORO SUPREMO", primary: "#eab308", secondary: "#fef08a", glow: "rgba(250, 204, 21, 0.55)" }
];

const STREEX_AURA_CATALOG = [
  { tier: 1, badge: "I", iconKey: "spark", name: "Destello Abisal", minLevel: 1, minSkillPts: 0, reqText: "Base · Nv. 1", color: "#38bdf8" },
  { tier: 2, badge: "II", iconKey: "bolt", name: "Corriente Voltaica", minLevel: 7, minSkillPts: 3, reqText: "Nv. 7 ó 3 Hab.", color: "#22d3ee" },
  { tier: 3, badge: "III", iconKey: "fireRate", name: "Llama Solar", minLevel: 15, minSkillPts: 7, reqText: "Nv. 15 ó 7 Hab.", color: "#f97316" },
  { tier: 4, badge: "IV", iconKey: "burst", name: "Ascensión Astral", minLevel: 25, minSkillPts: 12, reqText: "Nv. 25 ó 12 Hab.", color: "#c084fc" },
  { tier: 5, badge: "V", iconKey: "crown", name: "Soberano Supremo", minLevel: 35, minSkillPts: 18, reqText: "Nv. 35 ó 18 Hab.", color: "#facc15" }
];

function uiSvg(iconKey, className = "ui-svg") {
  if (typeof GAME_DATA !== "undefined" && typeof GAME_DATA.renderIcon === "function") {
    return GAME_DATA.renderIcon(iconKey, className);
  }
  return "";
}

function uiFormatLabClock(ms) {
  if (typeof GAME_DATA !== "undefined" && typeof GAME_DATA.formatDurationClock === "function") {
    return GAME_DATA.formatDurationClock(ms);
  }
  const s = Math.max(0, Math.ceil((Number(ms) || 0) / 1000));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function uiFormatLabBuildTime(curLvl) {
  if (typeof GAME_DATA !== "undefined" && typeof GAME_DATA.formatBuildMinutesLabel === "function") {
    return GAME_DATA.formatBuildMinutesLabel(curLvl);
  }
  return "10 min";
}

class GameUI {
  constructor(onPauseToggle) {
    this.onPauseToggle = onPauseToggle || (() => {});
    this.player = null;
    this.activeCharTab = "stats";
    this.inspectedWeaponId = null;
    this.inspectedLabStationId = null;
    this._wasDashOnCooldown = false;
    this._dashFlashTimeout = null;
    this._wasUltReady = false;
    this._lastLabTickSec = -1;
    this._hudCache = {};

    this.el = {
      // HUD Combate
      hpFill: document.getElementById("hpFill"),
      hpNum: document.getElementById("hpNum"),
      mpFill: document.getElementById("mpFill"),
      mpNum: document.getElementById("mpNum"),
      ultFill: document.getElementById("ultFill"),
      ultPct: document.getElementById("ultPct"),
      lvlNum: document.getElementById("lvlNum"),
      xpFill: document.getElementById("xpFill"),
      mapProgressFill: document.getElementById("mapProgressFill"),
      goldNum: document.getElementById("goldNum"),
      hudFragNum: document.getElementById("hudFragNum"),
      activeWpnLabel: document.getElementById("activeWpnLabel"),
      hudOrbBadge: document.getElementById("hudOrbBadge"),
      waveNum: document.getElementById("waveNum"),
      scoreNum: document.getElementById("scoreNum"),

      // Carga MP (3 núcleos)
      chargePips: document.getElementById("chargePips"),
      chargePip1: document.getElementById("chargePip1"),
      chargePip2: document.getElementById("chargePip2"),
      chargePip3: document.getElementById("chargePip3"),

      // Pociones rápidas HUD (Botones Pro x25)
      hudHpPotBtn: document.getElementById("hudHpPotBtn"),
      hudHpPotCount: document.getElementById("hudHpPotCount"),
      hudMpPotBtn: document.getElementById("hudMpPotBtn"),
      hudMpPotCount: document.getElementById("hudMpPotCount"),

      // Botones DASH y ULTI
      dashBtn: document.getElementById("dashBtn"),
      dashCooldownFill: document.getElementById("dashCooldownFill"),
      dashBtnLabel: document.getElementById("dashBtnLabel"),
      ultBtn: document.getElementById("ultBtn"),
      ultBtnFill: document.getElementById("ultBtnFill"),
      ultBtnLabel: document.getElementById("ultBtnLabel"),

      // HUD Jefe Final + Escudo Multicapa
      bossHud: document.getElementById("bossHud"),
      bossTitle: document.getElementById("bossHudTitle"),
      bossPhaseTag: document.getElementById("bossPhaseTag"),
      bossHudSub: document.getElementById("bossHudSub"),
      bossShieldWrap: document.getElementById("bossShieldWrap"),
      bossShieldFill: document.getElementById("bossShieldFill"),
      bossShieldCount: document.getElementById("bossShieldCount"),
      bossHpFill: document.getElementById("bossHpFill"),

      // Modales principales
      modalSkills: document.getElementById("modal-skills"),
      modalWeapons: document.getElementById("modal-weapons"),
      modalWeaponDetail: document.getElementById("modal-weapon-detail"),
      modalShop: document.getElementById("modal-shop"),
      modalCharacter: document.getElementById("modal-character"),

      // Sala Interactiva del Laboratorio + Popup de Mejora
      labOverlay: document.getElementById("labOverlay"),
      labOrbBalance: document.getElementById("labOrbBalance"),
      labTotalLevels: document.getElementById("labTotalLevels"),
      labHotspotsLayer: document.getElementById("labHotspotsLayer"),
      labStationModal: document.getElementById("labStationModal"),
      labPopIcon: document.getElementById("labPopIcon"),
      labPopRole: document.getElementById("labPopRole"),
      labPopTitle: document.getElementById("labPopTitle"),
      labPopLevel: document.getElementById("labPopLevel"),
      labPopProgressFill: document.getElementById("labPopProgressFill"),
      labPopDesc: document.getElementById("labPopDesc"),
      labPopCurrent: document.getElementById("labPopCurrent"),
      labPopNext: document.getElementById("labPopNext"),
      labPopCost: document.getElementById("labPopCost"),
      labPopUpgradeBtn: document.getElementById("labPopUpgradeBtn"),

      // Habilidades
      spAvailable: document.getElementById("spAvailable"),
      statSummary: document.getElementById("statSummary"),
      skillsList: document.getElementById("skillsList"),

      // Armas y Ficha Detallada
      weaponsGold: document.getElementById("weaponsGold"),
      weaponsList: document.getElementById("weaponsList"),
      weaponStoreList: document.getElementById("weaponStoreList"),
      wpnDetailCategory: document.getElementById("wpnDetailCategory"),
      wpnDetailTitle: document.getElementById("wpnDetailTitle"),
      wpnDetailImg: document.getElementById("wpnDetailImg"),
      wpnDetailDmgType: document.getElementById("wpnDetailDmgType"),
      wpnDetailLvlBadge: document.getElementById("wpnDetailLvlBadge"),
      wpnDetailDesc: document.getElementById("wpnDetailDesc"),
      wpnDetailStatsGrid: document.getElementById("wpnDetailStatsGrid"),
      wpnDetailMilestones: document.getElementById("wpnDetailMilestones"),
      wpnDetailActions: document.getElementById("wpnDetailActions"),

      // Tienda (Pociones x25)
      shopGold: document.getElementById("shopGold"),
      shopFragments: document.getElementById("shopFragments"),
      shopItemsList: document.getElementById("shopItemsList"),

      // Modal Personaje (Stats, Colores/Auras, Reinicio)
      charNameTitle: document.getElementById("charNameTitle"),
      charTabStats: document.getElementById("charTabStats"),
      charTabVisuals: document.getElementById("charTabVisuals"),
      charTabReset: document.getElementById("charTabReset"),
      charPanelStats: document.getElementById("charPanelStats"),
      charPanelVisuals: document.getElementById("charPanelVisuals"),
      charPanelReset: document.getElementById("charPanelReset"),
      charLvlVal: document.getElementById("charLvlVal"),
      charGoldVal: document.getElementById("charGoldVal"),
      charFragVal: document.getElementById("charFragVal"),
      charPlaytimeVal: document.getElementById("charPlaytimeVal"),
      charStatBars: document.getElementById("charStatBars"),
      charNameInput: document.getElementById("charNameInput"),
      charActivePaletteName: document.getElementById("charActivePaletteName"),
      charColorSwatches: document.getElementById("charColorSwatches"),
      charAuraCounter: document.getElementById("charAuraCounter"),
      charAuraMasterBtn: document.getElementById("charAuraMasterBtn"),
      charAuraList: document.getElementById("charAuraList"),
      charAskResetBtn: document.getElementById("charAskResetBtn"),
      resetConfirmRow: document.getElementById("resetConfirmRow")
    };

    this._bindGlobalTabHelpers();
  }

  bind(player) {
    this.player = player;
    this._hudCache = {};
    this.ensureVisualConfig();
  }

  // Helpers con dirty-checking para evitar escrituras DOM innecesarias a 60 FPS en móvil
  _setTextCached(key, el, val) {
    if (!el) return;
    const str = String(val);
    if (this._hudCache[key] === str) return;
    this._hudCache[key] = str;
    el.textContent = str;
  }

  _setHtmlCached(key, el, html) {
    if (!el) return;
    if (this._hudCache[key] === html) return;
    this._hudCache[key] = html;
    el.innerHTML = html;
  }

  _setWidthCached(key, el, pctNum) {
    if (!el) return;
    const rounded = Math.round(pctNum * 10) / 10;
    if (this._hudCache[key] === rounded) return;
    this._hudCache[key] = rounded;
    el.style.width = `${rounded}%`;
  }

  _bindGlobalTabHelpers() {
    window.switchCharacterTab = (tab) => {
      if (typeof SFX !== "undefined" && SFX.uiClick) SFX.uiClick();
      this.setCharacterTab(tab);
    };
    window.openWeaponDetailModal = (weaponIdOrUid) => {
      if (typeof SFX !== "undefined" && SFX.uiClick) SFX.uiClick();
      this.openWeaponDetail(weaponIdOrUid);
    };
    window.closeWeaponDetailModal = () => {
      if (typeof SFX !== "undefined" && SFX.uiClick) SFX.uiClick();
      this.closeWeaponDetail();
    };
  }

  ensureVisualConfig() {
    if (!this.player) return { paletteId: "cyan", aurasEnabled: true, selectedAuraTier: null };
    if (!this.player.visualConfig || typeof this.player.visualConfig !== "object") {
      this.player.visualConfig = { paletteId: "cyan", aurasEnabled: true, selectedAuraTier: null };
    }
    this.applyEnergyPaletteToRoot(this.player.visualConfig.paletteId);
    return this.player.visualConfig;
  }

  applyEnergyPaletteToRoot(paletteId) {
    const pal = STREEX_COLOR_PALETTES.find((c) => c.id === paletteId) || STREEX_COLOR_PALETTES[0];
    if (typeof document !== "undefined" && document.documentElement) {
      document.documentElement.style.setProperty("--accent-energy", pal.primary);
    }
    return pal;
  }

  getTotalSkillLevels(p) {
    if (!p || !p.skills) return 0;
    return Object.values(p.skills).reduce((acc, v) => acc + (Number(v) || 0), 0);
  }

  getUnlockedAuras(p) {
    const lvl = (p && p.level) || 1;
    const skillTotal = this.getTotalSkillLevels(p);
    return STREEX_AURA_CATALOG.map((a) => ({
      ...a,
      unlocked: lvl >= a.minLevel || skillTotal >= a.minSkillPts
    }));
  }

  // ==================== GESTIÓN DE MODALES ====================
  openModal(type) {
    if (!this.player) return;
    this.closeModal(false);

    if (type === "skills" && this.el.modalSkills) {
      this.renderSkills();
      this.el.modalSkills.classList.remove("hidden");
    } else if (type === "weapons" && this.el.modalWeapons) {
      this.renderWeapons();
      this.el.modalWeapons.classList.remove("hidden");
    } else if (type === "shop" && this.el.modalShop) {
      this.renderShop();
      this.el.modalShop.classList.remove("hidden");
    } else if (type === "character" && this.el.modalCharacter) {
      this.setCharacterTab(this.activeCharTab || "stats");
      this.el.modalCharacter.classList.remove("hidden");
    }

    this.onPauseToggle(true);
  }

  closeModal(resumeGame = true) {
    if (this.el.modalSkills) this.el.modalSkills.classList.add("hidden");
    if (this.el.modalWeapons) this.el.modalWeapons.classList.add("hidden");
    if (this.el.modalWeaponDetail) this.el.modalWeaponDetail.classList.add("hidden");
    if (this.el.modalShop) this.el.modalShop.classList.add("hidden");
    if (this.el.modalCharacter) this.el.modalCharacter.classList.add("hidden");
    this.inspectedWeaponId = null;

    if (resumeGame) {
      this.onPauseToggle(false);
    }
  }

  closeWeaponDetail() {
    if (this.el.modalWeaponDetail) {
      this.el.modalWeaponDetail.classList.add("hidden");
    }
    this.inspectedWeaponId = null;
  }

  // ==================== SALA INTERACTIVA DEL LABORATORIO (CONSTRUCCIÓN EN TIEMPO REAL) ====================
  renderLabRoom() {
    const p = this.player;
    if (!p || !this.el.labHotspotsLayer) return;

    const now = Date.now();
    if (typeof p.processCompletedLabBuilds === "function") {
      p.processCompletedLabBuilds(now);
    }

    const stations = (typeof GAME_DATA !== "undefined" && GAME_DATA.LAB_STATIONS) || [];
    const maxLvl = (typeof GAME_DATA !== "undefined" && GAME_DATA.MAX_LAB_LEVEL) || 10;
    const orbs = p.orbFragments || 0;
    const totalLevels = stations.reduce((acc, s) => acc + p.getLabStationLevel(s.id), 0);
    const maxTotal = stations.length * maxLvl;

    if (this.el.labOrbBalance) this.el.labOrbBalance.textContent = orbs;
    if (this.el.labTotalLevels) this.el.labTotalLevels.textContent = `${totalLevels} / ${maxTotal}`;

    this.el.labHotspotsLayer.innerHTML = stations
      .map((s) => {
        const lvl = p.getLabStationLevel(s.id);
        const build = typeof p.getLabBuildState === "function" ? p.getLabBuildState(s.id, now) : null;
        const isBuilding = Boolean(build && build.remainingMs > 0);
        const isUnbuilt = lvl <= 0;
        const isMax = lvl >= maxLvl;
        const cost = p.getLabUpgradeCost(s.id);
        const canAfford = !isBuilding && !isMax && cost !== null && orbs >= cost;
        const isSelected = this.inspectedLabStationId === s.id;
        const hs = s.hotspot || { left: 50, top: 60, width: 16, height: 32 };
        const lp = s.labelPos || { left: hs.left, top: Math.max(14, hs.top - 22) };
        const clockStr = isBuilding ? uiFormatLabClock(build.remainingMs) : "";
        const buildPct = isBuilding ? Math.round(build.progress * 100) : 0;

        const stateCls = [
          "lab-station-node",
          isUnbuilt ? "is-unbuilt" : "is-active",
          isBuilding ? "is-building" : "",
          isMax ? "is-max" : "",
          canAfford ? "can-upgrade" : "",
          isSelected ? "is-selected" : ""
        ]
          .filter(Boolean)
          .join(" ");

        let tagMetaHtml = "";
        if (isBuilding) {
          tagMetaHtml = `
            <b>NV.${lvl}→${build.targetLevel}</b>
            <em class="lab-pill-build" data-lab-tag-clock="${s.id}">${clockStr}</em>
          `;
        } else if (isUnbuilt) {
          tagMetaHtml = canAfford
            ? `<b>VACÍO</b><em class="lab-pill-up">CONSTRUIR · ${cost}</em>`
            : `<b>VACÍO</b><em class="lab-pill-cost">${cost} ${uiSvg("orb", "ui-svg mini-orb-svg")}</em>`;
        } else if (isMax) {
          tagMetaHtml = `<b>NV.${lvl}/${maxLvl}</b><em class="lab-pill-max">MAX</em>`;
        } else if (canAfford) {
          tagMetaHtml = `<b>NV.${lvl}/${maxLvl}</b><em class="lab-pill-up">+1 · ${cost}</em>`;
        } else {
          tagMetaHtml = `<b>NV.${lvl}/${maxLvl}</b><em class="lab-pill-cost">${cost} ${uiSvg("orb", "ui-svg mini-orb-svg")}</em>`;
        }

        // Si está en Nv.0 cubre la máquina de lab_interior.jpg como espacio vacío sin construir
        let hotspotInnerHtml = "";
        if (isBuilding) {
          hotspotInnerHtml = `
            ${isUnbuilt ? `<span class="lab-unbuilt-cover building-bay"></span>` : ""}
            <span class="lab-build-scaff">
              <span class="lab-build-badge">${uiSvg("wrench", "ui-svg mini-svg")} EN OBRA</span>
              <span class="lab-build-clock" data-lab-build-clock="${s.id}">${clockStr}</span>
              <span class="lab-build-track">
                <span class="lab-build-bar" data-lab-build-bar="${s.id}" style="width:${buildPct}%"></span>
              </span>
            </span>
          `;
        } else if (isUnbuilt) {
          hotspotInnerHtml = `
            <span class="lab-unbuilt-cover">
              <span class="lab-blueprint-frame">
                ${uiSvg(s.iconKey, "ui-svg lab-blueprint-ico")}
                <span class="lab-blueprint-txt">SIN CONSTRUIR</span>
                <span class="lab-blueprint-sub">${uiFormatLabBuildTime(0)}</span>
              </span>
            </span>
          `;
        } else {
          hotspotInnerHtml = `
            <span class="lab-hs-aura"></span>
            <span class="lab-hs-ring"></span>
            <span class="lab-hs-pulse"></span>
          `;
        }

        return `
          <div class="${stateCls}" data-lab-id="${s.id}" style="--st-col:${s.color};--st-glow:${s.glowColor}">
            <button
              class="lab-station-tag"
              type="button"
              style="left:${lp.left}%;top:${lp.top}%"
              onclick="window.openLabStationModal && window.openLabStationModal('${s.id}')">
              <span class="lab-tag-title">${uiSvg(s.iconKey, "ui-svg lab-tag-svg")}<span>${s.shortName}</span></span>
              <span class="lab-tag-meta">${tagMetaHtml}</span>
            </button>

            <button
              class="lab-station-hotspot"
              type="button"
              style="left:${hs.left}%;top:${hs.top}%;width:${hs.width}%;height:${hs.height}%"
              onclick="window.openLabStationModal && window.openLabStationModal('${s.id}')"
              aria-label="${s.name}">
              ${hotspotInnerHtml}
            </button>
          </div>
        `;
      })
      .join("");

    if (
      this.inspectedLabStationId &&
      this.el.labStationModal &&
      !this.el.labStationModal.classList.contains("hidden")
    ) {
      this.renderLabStationPopup(this.inspectedLabStationId);
    }
  }

  openLabStationPopup(stationId) {
    if (!this.player || !this.el.labStationModal) return;
    this.inspectedLabStationId = stationId;
    this.renderLabStationPopup(stationId);
    this.el.labStationModal.classList.remove("hidden");
    this.renderLabRoom();
  }

  closeLabStationPopup() {
    this.inspectedLabStationId = null;
    if (this.el.labStationModal) {
      this.el.labStationModal.classList.add("hidden");
    }
    this.renderLabRoom();
  }

  flashLabStation(stationId) {
    if (!this.el.labHotspotsLayer) return;
    const node = this.el.labHotspotsLayer.querySelector(`[data-lab-id="${stationId}"]`);
    if (!node) return;
    node.classList.remove("upgrade-flash");
    void node.offsetWidth;
    node.classList.add("upgrade-flash");
  }

  renderLabStationPopup(stationId) {
    const p = this.player;
    if (!p || !this.el.labStationModal) return;
    const station = typeof GAME_DATA !== "undefined" && GAME_DATA.getLabStationById(stationId);
    if (!station) return;

    const now = Date.now();
    const maxLvl = (typeof GAME_DATA !== "undefined" && GAME_DATA.MAX_LAB_LEVEL) || 10;
    const lvl = p.getLabStationLevel(stationId);
    const build = typeof p.getLabBuildState === "function" ? p.getLabBuildState(stationId, now) : null;
    const isBuilding = Boolean(build && build.remainingMs > 0);
    const isMax = lvl >= maxLvl;
    const cost = p.getLabUpgradeCost(stationId);
    const orbs = p.orbFragments || 0;
    const canAfford = !isBuilding && !isMax && cost !== null && orbs >= cost;
    const timeLbl = uiFormatLabBuildTime(lvl);
    const clockStr = isBuilding ? uiFormatLabClock(build.remainingMs) : "";

    this.el.labStationModal.style.setProperty("--st-col", station.color);
    this.el.labStationModal.style.setProperty("--st-glow", station.glowColor);

    if (this.el.labPopIcon) {
      this.el.labPopIcon.innerHTML = uiSvg(isBuilding ? "wrench" : station.iconKey, "ui-svg lab-pop-svg");
    }
    if (this.el.labPopRole) this.el.labPopRole.textContent = station.role;
    if (this.el.labPopTitle) {
      this.el.labPopTitle.textContent = station.name;
      this.el.labPopTitle.style.color = station.color;
    }
    if (this.el.labPopLevel) {
      this.el.labPopLevel.textContent = isBuilding
        ? `EN OBRA · NV.${build.targetLevel}`
        : lvl <= 0
        ? "SIN CONSTRUIR"
        : `NV. ${lvl} / ${maxLvl}`;
    }
    if (this.el.labPopProgressFill) {
      const pct = isBuilding ? Math.round(build.progress * 100) : Math.round((lvl / maxLvl) * 100);
      this.el.labPopProgressFill.style.width = `${pct}%`;
      this.el.labPopProgressFill.setAttribute("data-lab-pop-bar", isBuilding ? stationId : "");
    }
    if (this.el.labPopDesc) this.el.labPopDesc.textContent = station.desc;
    if (this.el.labPopCurrent) this.el.labPopCurrent.textContent = station.formatBonus(lvl);
    if (this.el.labPopNext) {
      this.el.labPopNext.textContent = isMax
        ? "ESTACIÓN AL NIVEL MÁXIMO"
        : isBuilding
        ? `AL COMPLETAR NV.${build.targetLevel}: ${station.formatBonus(build.targetLevel)}`
        : station.formatBonus(lvl + 1);
    }

    if (this.el.labPopCost) {
      if (isBuilding) {
        this.el.labPopCost.innerHTML = `
          <span class="lab-cost-building">
            ${uiSvg("clock", "ui-svg mini-svg")}
            <span>RESTANTE:</span>
            <b class="ok" data-lab-pop-clock="${stationId}">${clockStr}</b>
          </span>
        `;
      } else if (isMax) {
        this.el.labPopCost.innerHTML = `<span class="lab-cost-max">${uiSvg("check", "ui-svg mini-svg")} COMPLETADO</span>`;
      } else {
        const orbIcon = (typeof GAME_DATA !== "undefined" && GAME_DATA.ORB_ICON_SRC) || "assets/img/drop_orb.png";
        const actionWord = lvl <= 0 ? "CONSTRUCCIÓN NV.1:" : `COSTO NV.${lvl + 1}:`;
        this.el.labPopCost.innerHTML = `
          <span>${actionWord}</span>
          <b class="${canAfford ? "ok" : "lack"}">
            <img class="inline-orb-ico" src="${orbIcon}" onerror="this.onerror=null;this.src='assets/img/drop_orb.jpg'" alt="Orbe" />
            ${cost} ${cost === 1 ? "ORBE" : "ORBES"}
          </b>
          <small>· ${uiSvg("clock", "ui-svg mini-orb-svg")} ${timeLbl} (Stock: ${orbs})</small>
        `;
      }
    }

    if (this.el.labPopUpgradeBtn) {
      this.el.labPopUpgradeBtn.disabled = !canAfford;
      if (isBuilding) {
        this.el.labPopUpgradeBtn.innerHTML = `${uiSvg("clock", "ui-svg mini-svg")} <span data-lab-pop-btn-clock="${stationId}">${clockStr}</span>`;
      } else if (isMax) {
        this.el.labPopUpgradeBtn.textContent = "NIVEL MÁXIMO";
      } else if (canAfford) {
        const verb = lvl <= 0 ? "CONSTRUIR" : `MEJORAR NV.${lvl + 1}`;
        this.el.labPopUpgradeBtn.textContent = `${verb} · ${cost} ${cost === 1 ? "ORBE" : "ORBES"} (${timeLbl})`;
      } else {
        this.el.labPopUpgradeBtn.textContent = `FALTAN ${Math.max(0, (cost || 0) - orbs)} ORBES`;
      }
      this.el.labPopUpgradeBtn.onclick = () => {
        if (window.uiUpgradeLabStation) window.uiUpgradeLabStation(stationId);
      };
    }
  }

  // Actualiza contadores de construcción 1 vez por segundo sin destruir el DOM (60 FPS estables)
  updateLabTimers(now = Date.now()) {
    const p = this.player;
    if (!p) return [];

    const secTick = Math.floor(now / 1000);
    if (secTick === this._lastLabTickSec) return [];
    this._lastLabTickSec = secTick;

    const completed = typeof p.processCompletedLabBuilds === "function" ? p.processCompletedLabBuilds(now) : [];
    const labOpen = Boolean(this.el.labOverlay && !this.el.labOverlay.classList.contains("hidden"));

    if (completed.length > 0) {
      if (labOpen) {
        this.renderLabRoom();
        completed.forEach((c) => this.flashLabStation(c.stationId));
      }
      return completed;
    }

    if (!labOpen || typeof p.getLabBuildState !== "function") return [];

    const stations = (typeof GAME_DATA !== "undefined" && GAME_DATA.LAB_STATIONS) || [];
    for (let i = 0; i < stations.length; i++) {
      const id = stations[i].id;
      const b = p.getLabBuildState(id, now);
      if (!b || b.remainingMs <= 0) continue;

      const clockStr = uiFormatLabClock(b.remainingMs);
      const pctStr = `${Math.round(b.progress * 100)}%`;

      if (this.el.labHotspotsLayer) {
        const tagClock = this.el.labHotspotsLayer.querySelector(`[data-lab-tag-clock="${id}"]`);
        if (tagClock) tagClock.textContent = clockStr;
        const bodyClock = this.el.labHotspotsLayer.querySelector(`[data-lab-build-clock="${id}"]`);
        if (bodyClock) bodyClock.textContent = clockStr;
        const barEl = this.el.labHotspotsLayer.querySelector(`[data-lab-build-bar="${id}"]`);
        if (barEl) barEl.style.width = pctStr;
      }

      if (
        this.inspectedLabStationId === id &&
        this.el.labStationModal &&
        !this.el.labStationModal.classList.contains("hidden")
      ) {
        const popClock = this.el.labStationModal.querySelector(`[data-lab-pop-clock="${id}"]`);
        if (popClock) popClock.textContent = clockStr;
        const popBtnClock = this.el.labStationModal.querySelector(`[data-lab-pop-btn-clock="${id}"]`);
        if (popBtnClock) popBtnClock.textContent = clockStr;
        if (this.el.labPopProgressFill && this.el.labPopProgressFill.getAttribute("data-lab-pop-bar") === id) {
          this.el.labPopProgressFill.style.width = pctStr;
        }
      }
    }

    return [];
  }

  // ==================== SECTOR PERSONAJE (BARRAS, COLORES/AURAS, REINICIO) ====================
  setCharacterTab(tab = "stats") {
    const valid = tab === "visuals" || tab === "reset" ? tab : "stats";
    this.activeCharTab = valid;

    if (this.el.charTabStats) this.el.charTabStats.classList.toggle("active", valid === "stats");
    if (this.el.charTabVisuals) this.el.charTabVisuals.classList.toggle("active", valid === "visuals");
    if (this.el.charTabReset) this.el.charTabReset.classList.toggle("active", valid === "reset");

    if (this.el.charPanelStats) this.el.charPanelStats.classList.toggle("hidden", valid !== "stats");
    if (this.el.charPanelVisuals) this.el.charPanelVisuals.classList.toggle("hidden", valid !== "visuals");
    if (this.el.charPanelReset) this.el.charPanelReset.classList.toggle("hidden", valid !== "reset");

    if (valid !== "reset") {
      this.resetDeleteConfirmationUI();
    }

    this.renderCharacterModal();
  }

  resetDeleteConfirmationUI() {
    if (this.el.resetConfirmRow) this.el.resetConfirmRow.classList.add("hidden");
    if (this.el.charAskResetBtn) this.el.charAskResetBtn.classList.remove("hidden");
  }

  renderCharacterModal(meta = null) {
    const p = this.player;
    if (!p) return;
    const cfg = this.ensureVisualConfig();

    const pName =
      (meta && meta.playerName) ||
      (window.getStreexPlayerName && window.getStreexPlayerName()) ||
      "STREEX";
    const playStr =
      (meta && meta.playtimeText) ||
      (window.getStreexPlaytimeText && window.getStreexPlaytimeText()) ||
      "00:00";

    if (this.el.charNameTitle) this.el.charNameTitle.textContent = pName;
    if (this.el.charNameInput && document.activeElement !== this.el.charNameInput) {
      this.el.charNameInput.value = pName;
    }

    if (this.el.charLvlVal) this.el.charLvlVal.textContent = p.level;
    if (this.el.charGoldVal) this.el.charGoldVal.textContent = `${p.gold}g`;
    if (this.el.charFragVal) this.el.charFragVal.textContent = p.orbFragments || 0;
    if (this.el.charPlaytimeVal) this.el.charPlaytimeVal.textContent = playStr;

    if (this.el.charStatBars) {
      const shotsSec = Number((1000 / Math.max(60, p.fireRate || 335)).toFixed(1));
      const dashSec = Number(((p.dashMaxCooldown || 360) / 60).toFixed(1));
      const lab = typeof p.getLabEffects === "function" ? p.getLabEffects() : { critChance: 0 };
      const critPct = Math.round((lab.critChance || 0) * 100);
      const statRows = [
        { iconKey: "heart", label: "VIDA MÁX", val: `${p.maxHp}`, pct: Math.min(100, Math.round((p.maxHp / 600) * 100)), c1: "#16a34a", c2: "#4ade80" },
        { iconKey: "potionMp", label: "RESERVA MP", val: `${p.maxMp || 100}`, pct: Math.min(100, Math.round(((p.maxMp || 100) / 300) * 100)), c1: "#4f46e5", c2: "#a78bfa" },
        { iconKey: "strength", label: "POTENCIA", val: `${p.totalDamage}`, pct: Math.min(100, Math.round((p.totalDamage / 260) * 100)), c1: "#ea580c", c2: "#facc15" },
        { iconKey: "shield", label: "BLINDAJE", val: `${p.defense}`, pct: Math.min(100, Math.round((p.defense / 45) * 100)), c1: "#0284c7", c2: "#38bdf8" },
        { iconKey: "agility", label: "VEL · DASH", val: `${p.speed.toFixed(1)} · ${dashSec}s`, pct: Math.min(100, Math.round((p.speed / 8.5) * 100)), c1: "#0d9488", c2: "#2dd4bf" },
        { iconKey: "fireRate", label: "CADENCIA · CRIT", val: `${shotsSec}/s · ${critPct}%`, pct: Math.min(100, Math.round((shotsSec / 10.5) * 100)), c1: "#c026d3", c2: "#f472b6" }
      ];

      this.el.charStatBars.innerHTML = statRows
        .map(
          (row) => `
          <div class="char-stat-item">
            <div class="char-stat-top">
              <span class="char-stat-lbl">${uiSvg(row.iconKey, "ui-svg stat-svg")} ${row.label}</span>
              <span class="char-stat-val">${row.val}</span>
            </div>
            <div class="char-bar-track">
              <div class="char-bar-fill" style="width:${Math.max(8, row.pct)}%;--bar-c1:${row.c1};--bar-c2:${row.c2}"></div>
            </div>
          </div>
        `
        )
        .join("");
    }

    const activePal = STREEX_COLOR_PALETTES.find((c) => c.id === cfg.paletteId) || STREEX_COLOR_PALETTES[0];
    if (this.el.charActivePaletteName) {
      this.el.charActivePaletteName.textContent = activePal.name;
      this.el.charActivePaletteName.style.color = activePal.primary;
      this.el.charActivePaletteName.style.borderColor = activePal.primary;
    }

    if (this.el.charColorSwatches) {
      this.el.charColorSwatches.innerHTML = STREEX_COLOR_PALETTES.map((c) => {
        const active = c.id === activePal.id;
        return `
          <button
            class="color-swatch-btn ${active ? "active" : ""}"
            type="button"
            style="--sw-c1:${c.primary};--sw-c2:${c.secondary};--sw-glow:${c.glow}"
            onclick="window.selectEnergyPalette && window.selectEnergyPalette('${c.id}')">
            <span class="swatch-orb"></span>
            <span>${c.name.split(" ")[0]}</span>
          </button>
        `;
      }).join("");
    }

    const auras = this.getUnlockedAuras(p);
    const unlockedCount = auras.filter((a) => a.unlocked).length;
    const highestUnlocked = auras.reduce((best, a) => (a.unlocked ? a.tier : best), 1);
    const effectiveTier = cfg.selectedAuraTier ? Math.min(cfg.selectedAuraTier, highestUnlocked) : highestUnlocked;

    if (this.el.charAuraCounter) {
      this.el.charAuraCounter.textContent = `${unlockedCount} / ${auras.length}`;
    }

    if (this.el.charAuraMasterBtn) {
      const enabled = cfg.aurasEnabled !== false;
      this.el.charAuraMasterBtn.textContent = enabled ? "AURA: ON" : "AURA: OFF";
      this.el.charAuraMasterBtn.classList.toggle("btn-cyan", enabled);
      this.el.charAuraMasterBtn.classList.toggle("btn-off", !enabled);
    }

    if (this.el.charAuraList) {
      this.el.charAuraList.innerHTML = auras
        .map((a) => {
          const isSelected = cfg.aurasEnabled !== false && a.unlocked && effectiveTier === a.tier;
          const stateHtml = !a.unlocked
            ? uiSvg("lock", "ui-svg lock-svg")
            : isSelected
            ? "ACTIVA"
            : "USAR";
          return `
            <button
              class="aura-card ${isSelected ? "aura-active" : ""} ${!a.unlocked ? "aura-locked" : ""}"
              style="--aura-col:${a.color}"
              type="button"
              ${a.unlocked ? "" : "disabled"}
              onclick="window.selectCharacterAura && window.selectCharacterAura(${a.tier})">
              <div class="aura-card-info">
                <div class="aura-card-title" style="color:${a.unlocked ? a.color : "#94a3b8"}">
                  ${uiSvg(a.iconKey, "ui-svg aura-svg")} ${a.name}
                </div>
                <div class="aura-card-req">${a.reqText}</div>
              </div>
              <span class="aura-state-pill">${stateHtml}</span>
            </button>
          `;
        })
        .join("");
    }
  }

  // ==================== SECTOR ARMAS + FICHA DETALLADA (NV. 1 / 5 / 10 / 15 / 20) ====================
  renderWeapons() {
    const p = this.player;
    if (!p) return;

    if (this.el.weaponsGold) this.el.weaponsGold.textContent = p.gold;

    if (this.el.weaponsList) {
      this.el.weaponsList.innerHTML = p.inventory
        .map((wpn) => {
          const isEq = p.equippedWeapon && p.equippedWeapon.uid === wpn.uid;
          const dmg = GAME_DATA.getWeaponDamage(wpn) + (p.skills.strength || 0) * 5;
          const wpnId = wpn.templateId || "base_blaster";
          const iconUrl =
            typeof SHARK_ASSET_CACHE !== "undefined"
              ? SHARK_ASSET_CACHE.getWeaponIconUrl(wpn)
              : wpn.imageSrc || "assets/img/ArmaBase.png";

          return `
            <div class="compact-card weapon-item-card ${isEq ? "active-card" : ""}" onclick="window.openWeaponDetailModal('${wpn.uid}')">
              <div class="wpn-thumb">
                <img data-wpn-icon="${wpnId}" src="${iconUrl}" alt="${wpn.name}" />
              </div>
              <div class="card-info">
                <div class="card-title" style="color:${wpn.color}">${wpn.name} <span class="lvl-pill">Nv.${wpn.level}</span></div>
                <div class="card-sub">Daño <b>${dmg}</b> · <span class="card-inspect-hint">VER FICHA</span></div>
              </div>
              <div class="card-actions" onclick="event.stopPropagation()">
                ${
                  isEq
                    ? `<span class="eq-badge">EN MANO</span>`
                    : `<button class="btn-mini btn-cyan" type="button" onclick="window.uiEquipWeapon('${wpn.uid}')">EQUIPAR</button>`
                }
              </div>
            </div>
          `;
        })
        .join("");
    }

    if (this.el.weaponStoreList) {
      const storeItems = Object.values(GAME_DATA.WEAPONS).filter((w) => w.price > 0);
      this.el.weaponStoreList.innerHTML = storeItems
        .map((w) => {
          const ownedInst = p.inventory.find((item) => item.templateId === w.id);
          const owned = Boolean(ownedInst);
          const canBuy = !owned && p.gold >= w.price;
          const inspectKey = ownedInst ? ownedInst.uid : w.id;
          const iconUrl =
            typeof SHARK_ASSET_CACHE !== "undefined"
              ? SHARK_ASSET_CACHE.getWeaponIconUrl(w)
              : w.imageSrc || `assets/img/${w.id}.png`;

          return `
            <div class="compact-card weapon-item-card ${owned ? "active-card" : ""}" onclick="window.openWeaponDetailModal('${inspectKey}')">
              <div class="wpn-thumb">
                <img data-wpn-icon="${w.id}" src="${iconUrl}" alt="${w.name}" />
              </div>
              <div class="card-info">
                <div class="card-title" style="color:${w.color}">${w.name}</div>
                <div class="card-sub">${w.damageType || w.weaponCategory || ""} · <span class="card-inspect-hint">VER FICHA</span></div>
              </div>
              <div class="card-actions" onclick="event.stopPropagation()">
                ${
                  owned
                    ? `<span class="eq-badge">ADQUIRIDA</span>`
                    : `<button class="btn-mini btn-gold" type="button" ${canBuy ? "" : "disabled"} onclick="window.uiBuyWeapon('${w.id}', ${w.price})">${w.price}g</button>`
                }
              </div>
            </div>
          `;
        })
        .join("");
    }

    if (
      this.inspectedWeaponId &&
      this.el.modalWeaponDetail &&
      !this.el.modalWeaponDetail.classList.contains("hidden")
    ) {
      this.renderWeaponDetail(this.inspectedWeaponId);
    }
  }

  openWeaponDetail(weaponIdOrUid) {
    if (!this.player || !this.el.modalWeaponDetail) return;
    this.inspectedWeaponId = weaponIdOrUid;
    this.renderWeaponDetail(weaponIdOrUid);
    this.el.modalWeaponDetail.classList.remove("hidden");
  }

  renderWeaponDetail(weaponIdOrUid) {
    const p = this.player;
    if (!p || !this.el.modalWeaponDetail) return;

    const ownedInst =
      p.inventory.find((w) => w.uid === weaponIdOrUid) ||
      p.inventory.find((w) => w.templateId === weaponIdOrUid) ||
      null;

    const stats = GAME_DATA.getWeaponDetailedStats(ownedInst || weaponIdOrUid, p.skills);
    const tpl = stats.template;
    const isOwned = Boolean(ownedInst);
    const isEq = isOwned && p.equippedWeapon && p.equippedWeapon.uid === ownedInst.uid;
    const iconUrl =
      typeof SHARK_ASSET_CACHE !== "undefined"
        ? SHARK_ASSET_CACHE.getWeaponIconUrl(ownedInst || tpl)
        : tpl.imageSrc || "assets/img/ArmaBase.png";

    if (this.el.wpnDetailCategory) {
      this.el.wpnDetailCategory.textContent = (tpl.weaponCategory || "ARMA TÁCTICA").toUpperCase();
    }
    if (this.el.wpnDetailTitle) {
      this.el.wpnDetailTitle.textContent = tpl.name.toUpperCase();
      this.el.wpnDetailTitle.style.color = tpl.color || "#f0f9ff";
    }
    if (this.el.wpnDetailImg) {
      this.el.wpnDetailImg.src = iconUrl;
      this.el.wpnDetailImg.setAttribute("data-wpn-icon", tpl.id);
    }
    if (this.el.wpnDetailDmgType) {
      this.el.wpnDetailDmgType.textContent = (tpl.damageType || "PLASMA").toUpperCase();
      this.el.wpnDetailDmgType.style.color = tpl.damageTagColor || tpl.color || "#67e8f9";
      this.el.wpnDetailDmgType.style.borderColor = tpl.damageTagColor || tpl.color || "#38bdf8";
    }
    if (this.el.wpnDetailLvlBadge) {
      this.el.wpnDetailLvlBadge.textContent = isOwned ? `NV. ${stats.level}` : `ARSENAL · ${tpl.price}g`;
    }
    if (this.el.wpnDetailDesc) {
      this.el.wpnDetailDesc.textContent = tpl.desc || "";
    }

    if (this.el.wpnDetailStatsGrid) {
      this.el.wpnDetailStatsGrid.innerHTML = `
        <div class="wpn-stat-cell"><span>DAÑO</span><b style="color:${tpl.color}">${stats.totalDamage}</b></div>
        <div class="wpn-stat-cell"><span>CADENCIA</span><b>${stats.shotsPerSec}/s</b></div>
        <div class="wpn-stat-cell"><span>VEL. TIRO</span><b>${stats.projectileSpeed}</b></div>
        <div class="wpn-stat-cell"><span>CARGA MP</span><b style="color:#c4b5fd">${stats.mpCost} MP</b></div>
      `;
    }

    if (this.el.wpnDetailMilestones) {
      this.el.wpnDetailMilestones.innerHTML = stats.milestones
        .map((m) => {
          const unlocked = isOwned && m.unlocked;
          const isMaster = m.level >= 20;
          const cls = [
            "wpn-milestone-item",
            unlocked ? "ms-unlocked" : "ms-locked",
            isMaster ? "ms-master" : ""
          ]
            .filter(Boolean)
            .join(" ");

          return `
            <div class="${cls}">
              <span class="ms-lvl-tag">NV.${m.level}</span>
              <div class="ms-body">
                <div class="ms-name">${uiSvg(m.iconKey || "pulse", "ui-svg ms-svg")} ${m.name}</div>
                <div class="ms-desc">${m.desc}</div>
              </div>
              <span class="ms-state">${unlocked ? uiSvg("check", "ui-svg") : uiSvg("lock", "ui-svg")}</span>
            </div>
          `;
        })
        .join("");
    }

    if (this.el.wpnDetailActions) {
      if (isOwned) {
        const canUpgrade = p.gold >= stats.upgradeCost;
        this.el.wpnDetailActions.innerHTML = `
          <button class="btn-mini btn-cyan" type="button" ${isEq ? "disabled" : ""} onclick="window.uiEquipWeapon('${ownedInst.uid}')">
            ${isEq ? "EN MANO" : "EQUIPAR"}
          </button>
          <button class="btn-mini btn-gold" type="button" ${canUpgrade ? "" : "disabled"} onclick="window.uiUpgradeWeapon('${ownedInst.uid}')">
            MEJORAR NV.${stats.level + 1} · ${stats.upgradeCost}g
          </button>
        `;
      } else {
        const canBuy = p.gold >= tpl.price;
        this.el.wpnDetailActions.innerHTML = `
          <button class="btn-mini btn-gold" type="button" ${canBuy ? "" : "disabled"} onclick="window.uiBuyWeapon('${tpl.id}', ${tpl.price})">
            ADQUIRIR · ${tpl.price}g
          </button>
        `;
      }
    }
  }

  // ==================== SECTOR TIENDA (POCIONES x25 CON COMPRA RÁPIDA +1 / +5) ====================
  renderShop() {
    const p = this.player;
    if (!p) return;

    if (this.el.shopGold) this.el.shopGold.textContent = p.gold;
    if (this.el.shopFragments) this.el.shopFragments.textContent = p.orbFragments || 0;

    if (this.el.shopItemsList) {
      const potDefs = GAME_DATA.POTIONS || {};
      this.el.shopItemsList.innerHTML = ["hp", "mp"]
        .map((type) => {
          const pot = potDefs[type];
          if (!pot) return "";
          const ownedQty = (p.potions && p.potions[type]) || 0;
          const maxStack = pot.maxStack || GAME_DATA.MAX_POTION_STACK || 25;
          const remaining = Math.max(0, maxStack - ownedQty);
          const isFullStack = remaining <= 0;
          const canBuy1 = !isFullStack && p.gold >= pot.price;
          const bulkCount = Math.min(5, remaining);
          const bulkCost = bulkCount * pot.price;
          const canBuyBulk = bulkCount > 1 && p.gold >= bulkCost;
          const pct = Math.round((ownedQty / maxStack) * 100);
          const thumbSrc =
            pot.dropImg ||
            (type === "mp" ? "assets/img/drop_potion_mp.png" : "assets/img/drop_potion_hp.png");
          const fallbackSrc =
            type === "mp" ? "assets/img/drop_potion_mp.jpg" : "assets/img/drop_potion_hp.jpg";

          return `
            <div class="compact-card shop-potion-card ${ownedQty > 0 ? "active-card" : ""}">
              <div class="wpn-thumb pot-shop-thumb" style="border-color:${pot.color}">
                <img src="${thumbSrc}" onerror="this.onerror=null;this.src='${fallbackSrc}'" alt="${pot.name}" />
              </div>
              <div class="card-info">
                <div class="card-title" style="color:${pot.color}">
                  ${pot.name} <span class="lvl-pill">${ownedQty}/${maxStack}</span>
                </div>
                <div class="card-sub">${pot.desc}</div>
                <div class="pot-stock-bar">
                  <div class="pot-stock-fill" style="width:${pct}%;background:${pot.color}"></div>
                </div>
              </div>
              <div class="card-actions pot-buy-col">
                ${
                  isFullStack
                    ? `<span class="eq-badge">MÁXIMO (${maxStack})</span>`
                    : `
                      <button class="btn-mini btn-gold" type="button" ${canBuy1 ? "" : "disabled"} onclick="window.uiBuyPotion('${type}', 1)">
                        +1 · ${pot.price}g
                      </button>
                      ${
                        bulkCount > 1
                          ? `<button class="btn-mini btn-cyan" type="button" ${canBuyBulk ? "" : "disabled"} onclick="window.uiBuyPotion('${type}', ${bulkCount})">
                              +${bulkCount} · ${bulkCost}g
                            </button>`
                          : ""
                      }
                    `
                }
              </div>
            </div>
          `;
        })
        .join("");
    }
  }

  // ==================== SECTOR HABILIDADES ====================
  renderSkills() {
    const p = this.player;
    if (!p || !this.el.skillsList) return;

    if (this.el.spAvailable) this.el.spAvailable.textContent = p.skillPoints;

    if (this.el.statSummary) {
      const dashSec = ((p.dashMaxCooldown || 360) / 60).toFixed(1);
      this.el.statSummary.innerHTML = `
        <div><span>HP/MP</span><b>${p.maxHp}/${p.maxMp || 100}</b></div>
        <div><span>DAÑO</span><b>${p.totalDamage}</b></div>
        <div><span>DEF</span><b>${p.defense}</b></div>
        <div><span>DASH</span><b>${dashSec}s</b></div>
        <div><span>TIRO</span><b>${(1000 / Math.max(60, p.fireRate)).toFixed(1)}/s</b></div>
      `;
    }

    this.el.skillsList.innerHTML = GAME_DATA.SKILLS_LIST.map((sk) => {
      const lvl = p.skills[sk.key] || 0;
      const disabled = p.skillPoints <= 0 ? "disabled" : "";
      return `
        <div class="compact-card">
          <div class="card-info">
            <div class="card-title">${uiSvg(sk.iconKey || "spark", "ui-svg skill-svg")} ${sk.name} <span class="lvl-pill">Nv.${lvl}</span></div>
            <div class="card-sub">${sk.desc}</div>
          </div>
          <div class="card-actions">
            <button class="btn-mini btn-cyan" type="button" ${disabled} onclick="window.uiUpgradeSkill('${sk.key}')">+1</button>
          </div>
        </div>
      `;
    }).join("");
  }

  // ==================== ACTUALIZACIÓN EN TIEMPO REAL DEL HUD ====================
  flashPotionSlot(type) {
    const btn = type === "mp" ? this.el.hudMpPotBtn : this.el.hudHpPotBtn;
    if (!btn) return;
    btn.classList.remove("used-flash");
    void btn.offsetWidth;
    btn.classList.add("used-flash");
  }

  updateChargeIndicator(p) {
    if (!this.el.chargePips || typeof p.getChargeProgress !== "function") return;
    const ch = p.getChargeProgress();
    const stateSig = `${ch.count}_${ch.ready ? 1 : 0}_${ch.noMp ? 1 : 0}_${ch.color}`;
    if (this._hudCache.chargeSig === stateSig) return;
    this._hudCache.chargeSig = stateSig;

    this.el.chargePips.style.setProperty("--pip-color", ch.color || "#22d3ee");
    this.el.chargePips.classList.toggle("no-mp", Boolean(ch.noMp));

    if (this.el.chargePip1) this.el.chargePip1.classList.toggle("filled", ch.count >= 1);
    if (this.el.chargePip2) this.el.chargePip2.classList.toggle("filled", ch.count >= 2);
    if (this.el.chargePip3) {
      this.el.chargePip3.classList.toggle("ready", Boolean(ch.ready));
      this.el.chargePip3.classList.toggle("no-mp", Boolean(ch.noMp));
    }
  }

  updatePotionSlots(p) {
    const hpQty = (p.potions && p.potions.hp) || 0;
    const mpQty = (p.potions && p.potions.mp) || 0;
    const canHp = typeof p.canUsePotion === "function" ? p.canUsePotion("hp") : hpQty > 0 && p.hp < p.maxHp;
    const canMp = typeof p.canUsePotion === "function" ? p.canUsePotion("mp") : mpQty > 0 && p.mp < p.maxMp;
    const lowHpAlert = hpQty > 0 && p.hp / Math.max(1, p.maxHp) <= 0.38;
    const lowMpAlert = mpQty > 0 && (p.mp || 0) / Math.max(1, p.maxMp || 100) <= 0.25;

    this._setTextCached("hudHpQty", this.el.hudHpPotCount, hpQty);
    if (this.el.hudHpPotBtn) {
      this.el.hudHpPotBtn.disabled = !canHp;
      this.el.hudHpPotBtn.classList.toggle("empty", hpQty <= 0);
      this.el.hudHpPotBtn.classList.toggle("low-alert", lowHpAlert);
    }

    this._setTextCached("hudMpQty", this.el.hudMpPotCount, mpQty);
    if (this.el.hudMpPotBtn) {
      this.el.hudMpPotBtn.disabled = !canMp;
      this.el.hudMpPotBtn.classList.toggle("empty", mpQty <= 0);
      this.el.hudMpPotBtn.classList.toggle("low-alert", lowMpAlert);
    }
  }

  updateDashButton(p) {
    if (!this.el.dashBtn || typeof p.getDashCooldownRatio !== "function") return;
    const ratio = p.getDashCooldownRatio();
    const onCd = ratio > 0;

    if (this.el.dashCooldownFill) {
      const hPct = Math.round(ratio * 100);
      if (this._hudCache.dashFillH !== hPct) {
        this._hudCache.dashFillH = hPct;
        this.el.dashCooldownFill.style.height = `${hPct}%`;
      }
    }

    this.el.dashBtn.classList.toggle("on-cooldown", onCd);

    const lbl = onCd && p.dashCooldown > 0 ? `${(p.dashCooldown / 60).toFixed(1)}s` : "DASH";
    this._setTextCached("dashLbl", this.el.dashBtnLabel, lbl);

    if (this._wasDashOnCooldown && !onCd) {
      this.el.dashBtn.classList.remove("ready-flash");
      void this.el.dashBtn.offsetWidth;
      this.el.dashBtn.classList.add("ready-flash");
      if (this._dashFlashTimeout) clearTimeout(this._dashFlashTimeout);
      this._dashFlashTimeout = setTimeout(() => {
        if (this.el.dashBtn) this.el.dashBtn.classList.remove("ready-flash");
      }, 380);
    }
    this._wasDashOnCooldown = onCd;
  }

  updateUltButton(p) {
    if (typeof p.getUltChargeRatio !== "function") return;
    const ratio = p.getUltChargeRatio();
    const pct = Math.round(ratio * 100);
    const ready = p.isUltReady();
    const active = p.isUltActive();

    this._setWidthCached("ultFill", this.el.ultFill, pct);
    if (this.el.ultFill) {
      this.el.ultFill.classList.toggle("ult-ready-bar", ready);
      this.el.ultFill.classList.toggle("ult-active-bar", active);
    }

    const barTxt = active ? `${(p.ultActiveTimer / 60).toFixed(1)}s` : ready ? "LISTA" : `${pct}%`;
    this._setTextCached("ultPct", this.el.ultPct, barTxt);

    if (this.el.ultBtn) {
      this.el.ultBtn.classList.toggle("ult-ready", ready);
      this.el.ultBtn.classList.toggle("ult-active", active);
      this.el.ultBtn.classList.toggle("ult-charging", !ready && !active);
      if (this.el.ultBtnFill && this._hudCache.ultBtnH !== pct) {
        this._hudCache.ultBtnH = pct;
        this.el.ultBtnFill.style.height = `${pct}%`;
      }
      const btnTxt = active ? `${(p.ultActiveTimer / 60).toFixed(1)}s` : ready ? "ULTI" : `${pct}%`;
      this._setTextCached("ultBtnLbl", this.el.ultBtnLabel, btnTxt);
    }

    this._wasUltReady = ready;
  }

  updateHud(dungeonLabel, score, progressRatio, boss) {
    const p = this.player;
    if (!p) return;

    const hpPct = Math.max(0, Math.min(100, (p.hp / Math.max(1, p.maxHp)) * 100));
    this._setWidthCached("hpFill", this.el.hpFill, hpPct);
    this._setTextCached("hpNum", this.el.hpNum, `${Math.ceil(p.hp)}/${p.maxHp}`);

    const maxMp = Math.max(1, p.maxMp || 100);
    const curMp = Math.max(0, Math.min(maxMp, p.mp !== undefined ? p.mp : maxMp));
    const mpPct = (curMp / maxMp) * 100;
    this._setWidthCached("mpFill", this.el.mpFill, mpPct);
    this._setTextCached("mpNum", this.el.mpNum, `${Math.floor(curMp)}/${maxMp}`);

    this._setTextCached("lvlNum", this.el.lvlNum, p.level);
    const xpPct = Math.max(0, Math.min(100, (p.xp / Math.max(1, p.xpToNext)) * 100));
    this._setWidthCached("xpFill", this.el.xpFill, xpPct);

    const mapPct = Math.max(0, Math.min(100, (progressRatio || 0) * 100));
    this._setWidthCached("mapFill", this.el.mapProgressFill, mapPct);

    this._setTextCached("goldNum", this.el.goldNum, p.gold);
    this._setTextCached("fragNum", this.el.hudFragNum, p.orbFragments || 0);

    if (p.equippedWeapon && this.el.activeWpnLabel) {
      const wpnTxt = `${p.equippedWeapon.name} +${p.equippedWeapon.level}`;
      if (this._hudCache.wpnTxt !== wpnTxt) {
        this._hudCache.wpnTxt = wpnTxt;
        this.el.activeWpnLabel.textContent = wpnTxt;
        this.el.activeWpnLabel.style.color = p.equippedWeapon.color || "#22d3ee";
      }
    }

    if (this.el.hudOrbBadge) {
      const lab = typeof p.getLabEffects === "function" ? p.getLabEffects() : null;
      const tags = [];
      if (p.labShieldMaxLayers > 0) {
        tags.push(`${uiSvg("shield", "ui-svg hud-mini-svg")} ${p.labShieldLayers}/${p.labShieldMaxLayers}`);
      }
      if (lab && lab.droneEnabled) {
        tags.push(`${uiSvg("drone", "ui-svg hud-mini-svg")} NV.${lab.droneLevel}`);
      }
      const hasActiveSystems = tags.length > 0;
      const badgeHtml = hasActiveSystems
        ? tags.join(" · ")
        : `${uiSvg("lab", "ui-svg hud-mini-svg")} ${p.canOpenLab && p.canOpenLab() ? "LAB ACTIVO" : "LAB NV.6+"}`;

      if (this._hudCache.orbBadgeHtml !== badgeHtml) {
        this._hudCache.orbBadgeHtml = badgeHtml;
        this.el.hudOrbBadge.innerHTML = badgeHtml;
        this.el.hudOrbBadge.classList.toggle("active-orb", hasActiveSystems);
        this.el.hudOrbBadge.style.color = hasActiveSystems ? "#67e8f9" : "";
      }
    }

    this.updateChargeIndicator(p);
    this.updatePotionSlots(p);
    this.updateDashButton(p);
    this.updateUltButton(p);

    this._setTextCached("waveNum", this.el.waveNum, dungeonLabel);
    this._setTextCached("scoreNum", this.el.scoreNum, score);

    if (this.el.bossHud) {
      if (boss && (boss.hp > 0 || boss.state === "reviving")) {
        if (this._hudCache.bossVisible !== true) {
          this._hudCache.bossVisible = true;
          this.el.bossHud.classList.remove("hidden");
        }
        const bossPct = Math.max(0, Math.min(100, (boss.hp / Math.max(1, boss.maxHp)) * 100));
        const isReviving = boss.state === "reviving";
        const isFury = Boolean(boss.furyMode || (boss.currentPhase || 1) >= 2);
        const layers = Math.max(0, Number(boss.shieldLayers) || 0);

        this.el.bossHud.classList.toggle("enraged", isFury || isReviving);
        this.el.bossHud.classList.toggle("fury", isFury || isReviving);

        const titleStr = isFury ? `${boss.name} · FURIA` : boss.name;
        this._setTextCached("bossTitle", this.el.bossTitle, titleStr);

        const subStr = isReviving
          ? "SOBRECARGA DE FURIA · VELOCIDAD x2"
          : isFury
          ? `${boss.title || "JEFE"} · VELOCIDAD x2`
          : boss.title || boss.specialLabel || "GUARDIÁN ABISAL";
        this._setTextCached("bossSub", this.el.bossHudSub, subStr);

        if (this.el.bossPhaseTag) {
          const tagTxt = isReviving ? "SOBRECARGA" : isFury ? "FASE 2 · FURIA" : "FASE 1";
          this._setTextCached("bossPhaseTag", this.el.bossPhaseTag, tagTxt);
          this.el.bossPhaseTag.className =
            isReviving || isFury ? "boss-phase-tag fury" : "boss-phase-tag";
        }

        if (this.el.bossShieldWrap) {
          if (layers > 0 && !isReviving) {
            this.el.bossShieldWrap.classList.remove("hidden");
            const curLayerHp = typeof boss.shieldLayerHp === "number" ? boss.shieldLayerHp : 1;
            const maxLayerHp = Math.max(1, boss.maxShieldLayerHp || curLayerHp || 1);
            const shPct = Math.max(4, Math.min(100, (curLayerHp / maxLayerHp) * 100));
            this._setWidthCached("bossShieldFill", this.el.bossShieldFill, shPct);
            this._setTextCached("bossShieldCount", this.el.bossShieldCount, `x${layers}`);
          } else {
            this.el.bossShieldWrap.classList.add("hidden");
          }
        }

        this._setWidthCached("bossHpFill", this.el.bossHpFill, bossPct);
      } else if (this._hudCache.bossVisible !== false) {
        this._hudCache.bossVisible = false;
        this.el.bossHud.classList.add("hidden");
        this.el.bossHud.classList.remove("enraged", "fury");
      }
    }
  }
}

if (typeof window !== "undefined") {
  window.STREEX_COLOR_PALETTES = STREEX_COLOR_PALETTES;
  window.STREEX_AURA_CATALOG = STREEX_AURA_CATALOG;
  window.GameUI = GameUI;
}
