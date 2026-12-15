// js/controls.js — Motor de Controles Multitouch Mobile AAA (3+ Dedos Simultáneos) de STREEX v3.8 PRO
// Recorrido completo del knob dentro del botón TIRO 360° gigante (152px/136px) para apuntado de alta precisión,
// Respuesta háptica instantánea en el dedo al tocar cada botón de combate, stick izquierdo y botones de menú,
// Seguimiento Independiente por touch.identifier para 3-5 Dedos Simultáneos (Joystick + Disparo 360° + Salto/Dash/Ulti + Pociones HP/MP),
// Disparo Instantáneo (0ms) de Pociones en touchstart sin Cortar Movimiento ni Apuntado,
// Joystick Izquierdo Flotante Dinámico (Follow-Thumb) y Soporte VisualViewport / Teclado / Mouse

class InputController {
  constructor(options = {}) {
    this.appStage = options.appStage;
    this.canvas = options.canvas;
    this.joyBase = options.joyBase;
    this.joyKnob = options.joyKnob;
    this.shootBtn = options.shootBtn || document.getElementById("shootBtn");
    this.shootKnob = options.shootKnob || document.getElementById("shootStickKnob");
    this.getGameState = options.getGameState || (() => "hub");
    this.onResize = options.onResize || (() => {});

    this.isPortraitRotated = false;
    this.mouseJoyDown = false;
    this.mouseShootDown = false;

    this.keyInput = {
      left: false,
      right: false,
      up: false,
      down: false,
      jump: false,
      shoot: false,
      swap: false,
      dash: false,
      ult: false
    };

    this.touchInput = {
      jump: false,
      shoot: false,
      swap: false,
      dash: false,
      ult: false
    };

    // Mapas independientes por touch.identifier para soportar 3, 4 o 5 dedos sin interferencia
    this.actionTouches = new Map(); // touchId -> "jump" | "dash" | "swap" | "ult"
    this.potionTouches = new Set(); // touchIds que tocaron pociones HP/MP en combate
    this.lastPotionTouchAt = { hp: 0, mp: 0 };

    // Stick Izquierdo Flotante con Follow-Thumb (sigue al pulgar si se aleja demasiado)
    this.joyState = {
      active: false,
      touchId: null,
      originX: 0,
      originY: 0,
      moveX: 0,
      moveMagnitude: 0,
      turnDir: 0,
      down: false
    };

    // Stick Derecho integrado en TIRO: origen exacto donde apoya el pulgar -> recto al tocar, 360° al deslizar
    this.shootStick = {
      active: false,
      touchId: null,
      originX: 0,
      originY: 0,
      hasAim: false,
      aimWorldAngle: 0,
      aimAngle: 0,
      aimFacing: 0,
      aimStrength: 0
    };

    this._bindEvents();
  }

  _ensureShootElements() {
    if (!this.shootBtn) this.shootBtn = document.getElementById("shootBtn");
    if (!this.shootKnob) this.shootKnob = document.getElementById("shootStickKnob");
  }

  _triggerHaptic(kind = "ui") {
    if (typeof SFX === "undefined") return;
    if (typeof SFX.tapButton === "function") {
      SFX.tapButton(kind);
    } else if (typeof SFX.vibrate === "function") {
      SFX.vibrate(10);
    }
  }

  getStageSize() {
    const vv = window.visualViewport;
    const vw = Math.max(200, Math.round((vv && vv.width) || window.innerWidth || 800));
    const vh = Math.max(200, Math.round((vv && vv.height) || window.innerHeight || 450));
    if (vh > vw) {
      return { width: vh, height: vw, rotated: true };
    }
    return { width: vw, height: vh, rotated: false };
  }

  applyForcedLandscapeLayout() {
    const stage = this.getStageSize();
    this.isPortraitRotated = stage.rotated;
    if (this.appStage) {
      this.appStage.classList.toggle("forced-landscape", this.isPortraitRotated);
    }
    return stage;
  }

  toStageCoords(clientX, clientY) {
    if (!this.isPortraitRotated) {
      return { x: clientX, y: clientY };
    }
    const vw = window.innerWidth || 360;
    return { x: clientY, y: vw - clientX };
  }

  lockLandscapeOrientation() {
    try {
      if (screen.orientation && typeof screen.orientation.lock === "function") {
        screen.orientation.lock("landscape").catch(() => {});
      } else if (typeof screen.lockOrientation === "function") {
        screen.lockOrientation("landscape");
      } else if (typeof screen.mozLockOrientation === "function") {
        screen.mozLockOrientation("landscape");
      } else if (typeof screen.msLockOrientation === "function") {
        screen.msLockOrientation("landscape");
      }
    } catch (_) {}
  }

  isFullscreenActive() {
    return Boolean(
      document.fullscreenElement ||
        document.webkitFullscreenElement ||
        document.mozFullScreenElement ||
        document.msFullscreenElement
    );
  }

  enterFullScreen() {
    this.lockLandscapeOrientation();
    if (this.isFullscreenActive()) return;
    const el = document.documentElement;
    try {
      const req =
        el.requestFullscreen ||
        el.webkitRequestFullscreen ||
        el.mozRequestFullScreen ||
        el.msRequestFullscreen;
      if (typeof req === "function") {
        const p = req.call(el);
        if (p && typeof p.then === "function") {
          p.then(() => {
            this.lockLandscapeOrientation();
            setTimeout(() => this.onResize(), 60);
          }).catch(() => {});
        } else {
          this.lockLandscapeOrientation();
          setTimeout(() => this.onResize(), 60);
        }
      }
    } catch (_) {}
  }

  toggleFullScreen() {
    if (this.isFullscreenActive()) {
      const exit =
        document.exitFullscreen ||
        document.webkitExitFullscreen ||
        document.mozCancelFullScreen ||
        document.msExitFullscreen;
      if (typeof exit === "function") {
        try {
          const p = exit.call(document);
          if (p && typeof p.catch === "function") p.catch(() => {});
        } catch (_) {}
      }
    } else {
      this.enterFullScreen();
    }
  }

  // ==================== STICK IZQUIERDO: ALTA SENSIBILIDAD + FOLLOW-THUMB ====================
  updateJoystickVisual(stageX, stageY) {
    const visualMaxR = 30;
    const activeMaxR = 32;
    const followMaxR = 52;
    const deadX = 2.5;

    let rawDx = stageX - this.joyState.originX;
    let rawDy = stageY - this.joyState.originY;
    let dist = Math.hypot(rawDx, rawDy);

    // Follow-thumb: permite girar instantáneamente en sentido contrario aunque el pulgar haya derivado
    if (dist > followMaxR) {
      const stage = this.getStageSize();
      const pull = dist - followMaxR;
      const nextOx = this.joyState.originX + (rawDx / dist) * pull;
      const nextOy = this.joyState.originY + (rawDy / dist) * pull;
      this.joyState.originX = Math.max(44, Math.min(stage.width * 0.48, nextOx));
      this.joyState.originY = Math.max(64, Math.min(stage.height - 44, nextOy));
      if (this.joyBase) {
        this.joyBase.style.left = `${this.joyState.originX.toFixed(1)}px`;
        this.joyBase.style.top = `${this.joyState.originY.toFixed(1)}px`;
      }
      rawDx = stageX - this.joyState.originX;
      rawDy = stageY - this.joyState.originY;
      dist = Math.hypot(rawDx, rawDy);
    }

    const clamped = Math.min(visualMaxR, dist);
    const knobX = dist > 0 ? (rawDx / dist) * clamped : 0;
    const knobY = dist > 0 ? (rawDy / dist) * clamped : 0;

    if (this.joyKnob) {
      this.joyKnob.style.transform = `translate3d(${knobX.toFixed(1)}px, ${knobY.toFixed(1)}px, 0)`;
    }

    const absDx = Math.abs(rawDx);
    if (absDx > deadX) {
      const sign = rawDx > 0 ? 1 : -1;
      const norm = Math.min(1, (absDx - deadX) / (activeMaxR - deadX));
      const curved = Math.pow(norm, 0.92);
      const speedMag = 0.24 + 0.76 * curved;
      this.joyState.turnDir = sign;
      this.joyState.moveMagnitude = speedMag;
      this.joyState.moveX = sign * speedMag;
    } else {
      this.joyState.turnDir = 0;
      this.joyState.moveMagnitude = 0;
      this.joyState.moveX = 0;
    }

    this.joyState.down = rawDy > 22 && rawDy > absDx * 0.85;
  }

  // ==================== STICK DERECHO (BOTÓN TIRO 360° GIGANTE): RECORRIDO COMPLETO ====================
  updateShootStickVisual(stageX, stageY) {
    this._ensureShootElements();

    // Recorrido visual libre adaptado al aro grande de 152px / 136px
    const btnRadius = this.shootBtn && this.shootBtn.offsetWidth ? this.shootBtn.offsetWidth * 0.5 : 70;
    const knobRadius = this.shootKnob && this.shootKnob.offsetWidth ? this.shootKnob.offsetWidth * 0.5 : 29;
    const visualMaxR = Math.max(18, Math.min(48, btnRadius - knobRadius - 2));
    const maxR = Math.max(38, Math.round(visualMaxR * 1.15));
    const aimDead = 9; // Apoyar el pulgar dispara recto; deslizar >9px activa 360° libre

    const rawDx = stageX - this.shootStick.originX;
    const rawDy = stageY - this.shootStick.originY;
    const dist = Math.hypot(rawDx, rawDy);

    if (dist > aimDead) {
      const strength = Math.min(1, (dist - aimDead) / (maxR - aimDead));
      const visualR = visualMaxR * strength;
      const knobX = (rawDx / dist) * visualR;
      const knobY = (rawDy / dist) * visualR;

      if (this.shootKnob) {
        this.shootKnob.style.transform = `translate3d(${knobX.toFixed(1)}px, ${knobY.toFixed(1)}px, 0)`;
      }

      const worldAngle = Math.atan2(rawDy, rawDx);
      this.shootStick.hasAim = true;
      this.shootStick.aimWorldAngle = worldAngle;
      this.shootStick.aimStrength = strength;

      if (Math.abs(rawDx) > 5) {
        this.shootStick.aimFacing = rawDx > 0 ? 1 : -1;
      }

      this.shootStick.aimAngle = Math.atan2(rawDy, Math.max(0.001, Math.abs(rawDx)));

      if (this.shootBtn) {
        this.shootBtn.classList.add("active", "aiming");
      }
    } else {
      if (this.shootKnob) {
        this.shootKnob.style.transform = "translate3d(0px, 0px, 0)";
      }
      this.shootStick.hasAim = false;
      this.shootStick.aimStrength = 0;
      this.shootStick.aimAngle = 0;
      this.shootStick.aimFacing = 0;
      if (this.shootBtn) {
        this.shootBtn.classList.add("active");
        this.shootBtn.classList.remove("aiming");
      }
    }
  }

  resetShootStick() {
    this._ensureShootElements();
    this.shootStick.active = false;
    this.shootStick.touchId = null;
    this.shootStick.hasAim = false;
    this.shootStick.aimWorldAngle = 0;
    this.shootStick.aimAngle = 0;
    this.shootStick.aimFacing = 0;
    this.shootStick.aimStrength = 0;
    this.touchInput.shoot = false;
    if (this.shootKnob) {
      this.shootKnob.style.transform = "translate3d(0px, 0px, 0)";
    }
    if (this.shootBtn) {
      this.shootBtn.classList.remove("active", "aiming");
    }
  }

  resetLeftStick() {
    this.joyState.active = false;
    this.joyState.touchId = null;
    this.joyState.moveX = 0;
    this.joyState.moveMagnitude = 0;
    this.joyState.turnDir = 0;
    this.joyState.down = false;
    if (this.joyBase) this.joyBase.style.display = "none";
    if (this.joyKnob) this.joyKnob.style.transform = "translate3d(0px, 0px, 0)";
  }

  resetTouchButtons() {
    this.actionTouches.clear();
    this.potionTouches.clear();
    this.touchInput.jump = false;
    this.touchInput.shoot = false;
    this.touchInput.swap = false;
    this.touchInput.dash = false;
    this.touchInput.ult = false;
    document.querySelectorAll("[data-action]").forEach((btn) => {
      btn.classList.remove("active", "aiming");
    });
  }

  resetJoystick() {
    this.mouseJoyDown = false;
    this.mouseShootDown = false;
    this.resetLeftStick();
    this.resetShootStick();
    this.resetTouchButtons();
  }

  _syncActionTouchState() {
    this.touchInput.jump = false;
    this.touchInput.swap = false;
    this.touchInput.dash = false;
    this.touchInput.ult = false;

    for (const act of this.actionTouches.values()) {
      if (act in this.touchInput) {
        this.touchInput[act] = true;
      }
    }
    this.touchInput.shoot = this.shootStick.active;

    document.querySelectorAll("[data-action]").forEach((btn) => {
      const act = btn.dataset.action;
      if (act === "shoot") return;
      btn.classList.toggle("active", Boolean(this.touchInput[act]));
    });
  }

  _triggerCombatPotionInstant(potType) {
    const key = potType === "mp" ? "mp" : "hp";
    const now = performance.now();
    if (now - (this.lastPotionTouchAt[key] || 0) < 180) return;
    this.lastPotionTouchAt[key] = now;
    if (typeof window.usePotion === "function") {
      window.usePotion(key);
    }
  }

  getInput() {
    const keyAxis = (this.keyInput.right ? 1 : 0) - (this.keyInput.left ? 1 : 0);
    const keyVert = (this.keyInput.down ? 1 : 0) - (this.keyInput.up ? 1 : 0);

    const moveX = this.joyState.active ? this.joyState.moveX : keyAxis;
    const moveMagnitude = this.joyState.active ? this.joyState.moveMagnitude : Math.abs(keyAxis);
    const turnDir =
      this.joyState.active && this.joyState.turnDir !== 0 ? this.joyState.turnDir : keyAxis;

    let hasAim = false;
    let aimWorldAngle = 0;
    let aimAngle = 0;
    let aimFacing = 0;
    let aimStrength = 0;
    const isRightStickAim = this.shootStick.active && this.shootStick.hasAim;

    if (isRightStickAim) {
      hasAim = true;
      aimWorldAngle = this.shootStick.aimWorldAngle;
      aimAngle = this.shootStick.aimAngle;
      aimFacing = this.shootStick.aimFacing;
      aimStrength = this.shootStick.aimStrength;
    } else if (!this.shootStick.active && keyVert !== 0) {
      hasAim = true;
      aimStrength = 1;
      if (keyAxis !== 0) {
        aimFacing = keyAxis;
        aimWorldAngle = Math.atan2(keyVert, keyAxis);
        aimAngle = keyVert < 0 ? -Math.PI / 4 : Math.PI / 4;
      } else {
        aimFacing = 0;
        aimWorldAngle = keyVert < 0 ? -Math.PI / 2 : Math.PI / 2;
        aimAngle = aimWorldAngle;
      }
    }

    return {
      moveX,
      moveMagnitude,
      turnDir,
      left: moveX < -0.06,
      right: moveX > 0.06,
      down: this.keyInput.down || this.joyState.down,

      hasAim,
      aimWorldAngle,
      aimAngle,
      aimFacing,
      aimStrength,
      isRightStickAim,

      jump: this.keyInput.jump || this.touchInput.jump,
      shoot: this.keyInput.shoot || this.touchInput.shoot || this.shootStick.active,
      swap: this.keyInput.swap || this.touchInput.swap,
      dash: this.keyInput.dash || this.touchInput.dash,
      ult: this.keyInput.ult || this.touchInput.ult
    };
  }

  _bindEvents() {
    const autoFs = () => {
      if (!this.isFullscreenActive()) this.enterFullScreen();
      else this.lockLandscapeOrientation();
    };

    window.addEventListener("load", () => this.enterFullScreen());
    window.addEventListener("touchend", autoFs, { capture: true, passive: true });
    window.addEventListener("click", autoFs, { capture: true, passive: true });
    window.addEventListener("keydown", autoFs, { capture: true, passive: true });

    document.addEventListener("fullscreenchange", () => {
      this.lockLandscapeOrientation();
      this.onResize();
    });
    document.addEventListener("webkitfullscreenchange", () => {
      this.lockLandscapeOrientation();
      this.onResize();
    });

    window.addEventListener("resize", () => this.onResize());
    if (window.visualViewport && typeof window.visualViewport.addEventListener === "function") {
      window.visualViewport.addEventListener("resize", () => this.onResize());
    }
    window.addEventListener("orientationchange", () => {
      this.resetJoystick();
      this.lockLandscapeOrientation();
      setTimeout(() => {
        this.onResize();
        this.enterFullScreen();
      }, 80);
    });

    window.addEventListener("blur", () => {
      this.resetJoystick();
      Object.keys(this.keyInput).forEach((k) => {
        this.keyInput[k] = false;
      });
    });

    // ==================== MULTITOUCH REAL DE 3 A 5 DEDOS + HÁPTICA INSTANTÁNEA ====================
    const isNonCombatUi = (el) => {
      if (!el || typeof el.closest !== "function") return false;
      return Boolean(
        el.closest(".rpg-modal") ||
          el.closest(".overlay") ||
          el.closest("#labOverlay") ||
          el.closest(".hud-right-top")
      );
    };

    const handleTouchStart = (e) => {
      if (this.getGameState() !== "playing") {
        // Confirmación háptica inmediata al tocar botones en HUB / Laboratorio / Modales
        const t0 = e.changedTouches && e.changedTouches[0];
        if (t0) {
          const el = document.elementFromPoint(t0.clientX, t0.clientY) || e.target;
          if (el && el.closest && el.closest("button:not(:disabled)")) {
            this._triggerHaptic("ui");
          }
        }
        return;
      }

      this._ensureShootElements();

      const stage = this.getStageSize();
      let handledCombatTouch = false;

      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        const el = document.elementFromPoint(t.clientX, t.clientY) || e.target;

        if (isNonCombatUi(el)) {
          if (el && el.closest && el.closest("button:not(:disabled)")) {
            this._triggerHaptic("ui");
          }
          continue;
        }

        // 1. Pociones rápidas HP / MP: respuesta instantánea 0ms en touchstart con 3er dedo
        const potBtn = el && el.closest ? el.closest("#hudHpPotBtn, #hudMpPotBtn") : null;
        if (potBtn) {
          this.potionTouches.add(t.identifier);
          const potType = potBtn.id === "hudMpPotBtn" ? "mp" : "hp";
          this._triggerCombatPotionInstant(potType);
          handledCombatTouch = true;
          continue;
        }

        const pt = this.toStageCoords(t.clientX, t.clientY);
        const actionBtn = el && el.closest ? el.closest("[data-action]") : null;

        // 2. Botones de combate (TIRO 360°, SALTO, DASH, ARMA, ULTI) con pulso táctil en el dedo
        if (actionBtn) {
          const act = actionBtn.dataset.action;
          if (act === "shoot") {
            if (!this.shootStick.active) {
              this.shootStick.active = true;
              this.shootStick.touchId = t.identifier;
              this.shootStick.originX = pt.x;
              this.shootStick.originY = pt.y;
              this.shootStick.hasAim = false;
              this.shootStick.aimAngle = 0;
              this.shootStick.aimFacing = 0;
              this.shootStick.aimStrength = 0;
              this.updateShootStickVisual(pt.x, pt.y);
              this._triggerHaptic("shoot");
            }
            handledCombatTouch = true;
            continue;
          }
          if (act === "jump" || act === "dash" || act === "swap" || act === "ult") {
            this.actionTouches.set(t.identifier, act);
            this._triggerHaptic(act);
            handledCombatTouch = true;
            continue;
          }
        }

        // 3. Stick izquierdo flotante en mitad izquierda de la pantalla
        if (!this.joyState.active && pt.x < stage.width * 0.56) {
          this.joyState.active = true;
          this.joyState.touchId = t.identifier;
          this.joyState.originX = pt.x;
          this.joyState.originY = pt.y;
          if (this.joyBase) {
            this.joyBase.style.left = `${pt.x}px`;
            this.joyBase.style.top = `${pt.y}px`;
            this.joyBase.style.display = "block";
          }
          this.updateJoystickVisual(pt.x, pt.y);
          if (typeof SFX !== "undefined" && typeof SFX.vibrate === "function") {
            SFX.vibrate(6, 35);
          }
          handledCombatTouch = true;
          continue;
        }

        handledCombatTouch = true;
      }

      if (handledCombatTouch) {
        e.preventDefault();
      }
      this._syncActionTouchState();
    };

    const handleTouchMove = (e) => {
      if (this.getGameState() !== "playing") return;
      this._ensureShootElements();

      let hasTracked = false;
      for (let i = 0; i < e.touches.length; i++) {
        const t = e.touches[i];
        if (this.joyState.active && t.identifier === this.joyState.touchId) {
          const pt = this.toStageCoords(t.clientX, t.clientY);
          this.updateJoystickVisual(pt.x, pt.y);
          hasTracked = true;
        } else if (this.shootStick.active && t.identifier === this.shootStick.touchId) {
          const pt = this.toStageCoords(t.clientX, t.clientY);
          this.updateShootStickVisual(pt.x, pt.y);
          hasTracked = true;
        } else if (this.actionTouches.has(t.identifier) || this.potionTouches.has(t.identifier)) {
          hasTracked = true;
        }
      }

      if (hasTracked || !isNonCombatUi(e.target)) {
        e.preventDefault();
      }
    };

    const handleTouchEndOrCancel = (e) => {
      if (this.getGameState() !== "playing") {
        if (this.joyState.active || this.shootStick.active || this.actionTouches.size > 0) {
          this.resetJoystick();
        }
        return;
      }

      const aliveIds = new Set();
      for (let i = 0; i < e.touches.length; i++) {
        aliveIds.add(e.touches[i].identifier);
      }

      let hadCombatRelease = false;

      if (this.joyState.active && !aliveIds.has(this.joyState.touchId)) {
        this.resetLeftStick();
        hadCombatRelease = true;
      }

      if (this.shootStick.active && !aliveIds.has(this.shootStick.touchId)) {
        this.resetShootStick();
        hadCombatRelease = true;
      }

      for (const id of Array.from(this.actionTouches.keys())) {
        if (!aliveIds.has(id)) {
          this.actionTouches.delete(id);
          hadCombatRelease = true;
        }
      }

      for (const id of Array.from(this.potionTouches.values())) {
        if (!aliveIds.has(id)) {
          this.potionTouches.delete(id);
          hadCombatRelease = true;
        }
      }

      if (hadCombatRelease && !isNonCombatUi(e.target)) {
        e.preventDefault();
      }
      this._syncActionTouchState();
    };

    window.addEventListener("touchstart", handleTouchStart, { passive: false });
    window.addEventListener("touchmove", handleTouchMove, { passive: false });
    window.addEventListener("touchend", handleTouchEndOrCancel, { passive: false });
    window.addEventListener("touchcancel", handleTouchEndOrCancel, { passive: false });

    // ==================== SOPORTE MOUSE / ESCRITORIO ====================
    if (this.canvas) {
      this.canvas.addEventListener("mousedown", (e) => {
        if (this.getGameState() !== "playing") return;
        const stage = this.getStageSize();
        const pt = this.toStageCoords(e.clientX, e.clientY);
        if (pt.x < stage.width * 0.54) {
          this.mouseJoyDown = true;
          this.joyState.active = true;
          this.joyState.originX = pt.x;
          this.joyState.originY = pt.y;
          if (this.joyBase) {
            this.joyBase.style.left = `${pt.x}px`;
            this.joyBase.style.top = `${pt.y}px`;
            this.joyBase.style.display = "block";
          }
          this.updateJoystickVisual(pt.x, pt.y);
        }
      });
    }

    ["hudHpPotBtn", "hudMpPotBtn"].forEach((id) => {
      const btn = document.getElementById(id);
      if (!btn) return;
      btn.addEventListener("mousedown", (e) => {
        if (this.getGameState() !== "playing") return;
        e.preventDefault();
        this._triggerCombatPotionInstant(id === "hudMpPotBtn" ? "mp" : "hp");
      });
    });

    document.querySelectorAll("[data-action]").forEach((btn) => {
      const act = btn.dataset.action;
      if (act === "shoot") {
        btn.addEventListener("mousedown", (e) => {
          if (this.getGameState() !== "playing") return;
          e.preventDefault();
          this.mouseShootDown = true;
          const pt = this.toStageCoords(e.clientX, e.clientY);
          this.shootStick.active = true;
          this.shootStick.originX = pt.x;
          this.shootStick.originY = pt.y;
          this.shootStick.hasAim = false;
          this.shootStick.aimAngle = 0;
          this.shootStick.aimFacing = 0;
          this.shootStick.aimStrength = 0;
          this.touchInput.shoot = true;
          this.updateShootStickVisual(pt.x, pt.y);
        });
        return;
      }

      btn.addEventListener("mousedown", (e) => {
        e.preventDefault();
        if (act in this.touchInput) {
          this.touchInput[act] = true;
          btn.classList.add("active");
        }
      });
      const release = () => {
        if (act in this.touchInput) {
          this.touchInput[act] = false;
          btn.classList.remove("active");
        }
      };
      btn.addEventListener("mouseup", release);
      btn.addEventListener("mouseleave", release);
    });

    window.addEventListener("mousemove", (e) => {
      if (this.mouseJoyDown && this.joyState.active) {
        const pt = this.toStageCoords(e.clientX, e.clientY);
        this.updateJoystickVisual(pt.x, pt.y);
      }
      if (this.mouseShootDown && this.shootStick.active) {
        const pt = this.toStageCoords(e.clientX, e.clientY);
        this.updateShootStickVisual(pt.x, pt.y);
      }
    });

    window.addEventListener("mouseup", () => {
      if (this.mouseJoyDown) {
        this.mouseJoyDown = false;
        this.resetLeftStick();
      }
      if (this.mouseShootDown) {
        this.mouseShootDown = false;
        this.resetShootStick();
      }
    });

    // ==================== TECLADO COMPLETO (INCLUYE E / U PARA ULTI) ====================
    window.addEventListener("keydown", (e) => {
      if (document.activeElement && document.activeElement.tagName === "INPUT") return;
      if (
        this.getGameState() === "playing" &&
        (e.code === "Space" || e.code === "Tab" || e.code.startsWith("Arrow"))
      ) {
        e.preventDefault();
      }
      if (e.code === "ArrowLeft" || e.code === "KeyA") this.keyInput.left = true;
      if (e.code === "ArrowRight" || e.code === "KeyD") this.keyInput.right = true;
      if (e.code === "ArrowUp" || e.code === "KeyW") this.keyInput.up = true;
      if (e.code === "ArrowDown" || e.code === "KeyS") this.keyInput.down = true;
      if (e.code === "Space") this.keyInput.jump = true;
      if (e.code === "KeyJ" || e.code === "KeyZ" || e.code === "Enter") this.keyInput.shoot = true;
      if (e.code === "KeyQ" || e.code === "Tab") this.keyInput.swap = true;
      if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "KeyK" || e.code === "KeyX") {
        this.keyInput.dash = true;
      }
      if (e.code === "KeyE" || e.code === "KeyU") this.keyInput.ult = true;
    });

    window.addEventListener("keyup", (e) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") this.keyInput.left = false;
      if (e.code === "ArrowRight" || e.code === "KeyD") this.keyInput.right = false;
      if (e.code === "ArrowUp" || e.code === "KeyW") this.keyInput.up = false;
      if (e.code === "ArrowDown" || e.code === "KeyS") this.keyInput.down = false;
      if (e.code === "Space") this.keyInput.jump = false;
      if (e.code === "KeyJ" || e.code === "KeyZ" || e.code === "Enter") this.keyInput.shoot = false;
      if (e.code === "KeyQ" || e.code === "Tab") this.keyInput.swap = false;
      if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "KeyK" || e.code === "KeyX") {
        this.keyInput.dash = false;
      }
      if (e.code === "KeyE" || e.code === "KeyU") this.keyInput.ult = false;
    });
  }
}

if (typeof window !== "undefined") {
  window.InputController = InputController;
}
