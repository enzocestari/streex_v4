// js/audio.js — Motor de Audio Estéreo 3D, Música Ambiental y Háptica Táctil de STREEX v3.8 PRO
// Sonidos multicapa realistas por arma (Blaster plasma nítido, Escopeta con boom + corredera metálica,
// Lanzabombas presurizado y Cañón Tesla de alto voltaje), Música tranqui ambiental submarina en HUB,
// Fix SFX.toggleVibration() para menú de Sonido y Vibración diferenciada por botón/acción (pasos, saltos, disparos, pociones)

(function () {
  "use strict";

  const SETTINGS_KEY = "streex_audio_settings_v3";

  let ctx = null;
  let masterGain = null;
  let sfxGain = null;
  let musicGain = null;
  let compressor = null;
  let noiseBuffer = null;
  let lastVibAt = 0;
  let lastStepVibAt = 0;

  const settings = {
    muted: false,
    musicVol: 0.55,
    sfxVol: 0.88,
    vibration: true
  };

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return;
      if (typeof parsed.muted === "boolean") settings.muted = parsed.muted;
      if (typeof parsed.musicVol === "number") settings.musicVol = Math.max(0, Math.min(1, parsed.musicVol));
      if (typeof parsed.sfxVol === "number") settings.sfxVol = Math.max(0, Math.min(1, parsed.sfxVol));
      if (typeof parsed.vibration === "boolean") settings.vibration = parsed.vibration;
    } catch (_) {}
  }

  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (_) {}
  }

  loadSettings();

  function applyGains() {
    if (!ctx || !masterGain || !sfxGain || !musicGain) return;
    const now = ctx.currentTime;
    const isHidden = typeof document !== "undefined" && document.hidden;
    const mVol = settings.muted || isHidden ? 0.0001 : Math.max(0.0001, settings.musicVol * 0.44);
    const sVol = settings.muted || isHidden ? 0.0001 : Math.max(0.0001, settings.sfxVol * 0.92);
    masterGain.gain.setTargetAtTime(settings.muted || isHidden ? 0.0001 : 0.94, now, 0.03);
    musicGain.gain.setTargetAtTime(mVol, now, 0.08);
    sfxGain.gain.setTargetAtTime(sVol, now, 0.02);
  }

  function ensureContext() {
    if (ctx) {
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.14;

      masterGain = ctx.createGain();
      sfxGain = ctx.createGain();
      musicGain = ctx.createGain();

      sfxGain.connect(compressor);
      musicGain.connect(compressor);
      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      // Buffer de ruido blanco pre-generado (cero alocaciones durante el combate)
      const len = Math.floor(ctx.sampleRate * 1.5);
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = Math.random() * 2 - 1;
      }

      applyGains();
      return ctx;
    } catch (_) {
      return null;
    }
  }

  function createPanDest(pan = 0, bus = null) {
    const dest = bus || sfxGain;
    if (!ctx || !dest) return null;
    const clamped = Math.max(-0.9, Math.min(0.9, Number(pan) || 0));
    if (typeof ctx.createStereoPanner === "function" && Math.abs(clamped) > 0.02) {
      const p = ctx.createStereoPanner();
      p.pan.value = clamped;
      p.connect(dest);
      return p;
    }
    return dest;
  }

  function playTone(opts) {
    const isMusic = opts.bus === musicGain;
    if (settings.muted) return;
    if (!isMusic && settings.sfxVol <= 0.001) return;
    if (isMusic && settings.musicVol <= 0.001) return;
    const ac = ensureContext();
    if (!ac || ac.state === "suspended") return;

    const now = ac.currentTime + (opts.delay || 0);
    const dur = Math.max(0.018, opts.dur || 0.12);
    const osc = ac.createOscillator();
    const gain = ac.createGain();

    osc.type = opts.type || "triangle";
    const f1 = Math.max(24, opts.freq || 440);
    const f2 = Math.max(20, opts.endFreq !== undefined ? opts.endFreq : f1);
    osc.frequency.setValueAtTime(f1, now);
    if (f2 !== f1) {
      if (opts.linear) osc.frequency.linearRampToValueAtTime(f2, now + dur);
      else osc.frequency.exponentialRampToValueAtTime(f2, now + dur);
    }

    const peak = Math.max(0.001, opts.gain || 0.22);
    const attack = Math.min(dur * 0.45, opts.attack || 0.006);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    const out = createPanDest(opts.pan || 0, opts.bus || sfxGain);
    if (!out) return;

    if (opts.filterFreq) {
      const flt = ac.createBiquadFilter();
      flt.type = opts.filterType || "lowpass";
      flt.frequency.setValueAtTime(Math.max(40, opts.filterFreq), now);
      if (opts.filterEndFreq) {
        flt.frequency.exponentialRampToValueAtTime(Math.max(40, opts.filterEndFreq), now + dur);
      }
      if (opts.q) flt.Q.value = opts.q;
      osc.connect(flt);
      flt.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(out);
    osc.start(now);
    osc.stop(now + dur + 0.025);
  }

  function playNoise(opts) {
    const isMusic = opts.bus === musicGain;
    if (settings.muted) return;
    if (!isMusic && settings.sfxVol <= 0.001) return;
    if (isMusic && settings.musicVol <= 0.001) return;
    const ac = ensureContext();
    if (!ac || !noiseBuffer || ac.state === "suspended") return;

    const now = ac.currentTime + (opts.delay || 0);
    const dur = Math.max(0.025, opts.dur || 0.16);
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer;

    const flt = ac.createBiquadFilter();
    flt.type = opts.filterType || "bandpass";
    flt.frequency.setValueAtTime(Math.max(60, opts.freq || 900), now);
    if (opts.endFreq) {
      flt.frequency.exponentialRampToValueAtTime(Math.max(50, opts.endFreq), now + dur);
    }
    flt.Q.value = opts.q || 1.2;

    const gain = ac.createGain();
    const peak = Math.max(0.001, opts.gain || 0.22);
    const attack = Math.min(0.015, opts.attack || dur * 0.18);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    const out = createPanDest(opts.pan || 0, opts.bus || sfxGain);
    if (!out) return;

    src.connect(flt);
    flt.connect(gain);
    gain.connect(out);

    const offset = Math.random() * Math.max(0, 1.3 - dur);
    src.start(now, offset, dur + 0.025);
  }

  // ==================== MOTOR HÁPTICO (VIBRACIÓN INDEPENDIENTE DEL MUTE DE AUDIO) ====================
  function vibrate(pattern, minGapMs = 24) {
    if (!settings.vibration) return;
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (minGapMs > 0 && now - lastVibAt < minGapMs) return;
    lastVibAt = now;
    try {
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        navigator.vibrate(pattern);
      }
    } catch (_) {}
  }

  // ==================== SECUENCIADOR MUSICAL ADAPTATIVO (AMBIENTAL TRANQUI EN HUB) ====================
  const musicState = {
    mode: "hub",
    fury: false,
    step: 0,
    timerId: null
  };

  // HUB: atmósfera submarina relajada y cálida (acordes lentos Am9 - Fmaj7 - Dm9 - Em7)
  const HUB_CHORDS = [
    { bass: 55.0, pad: [164.81, 196.0, 246.94], bell: 329.63 },
    { bass: 43.65, pad: [174.61, 220.0, 261.63], bell: 392.0 },
    { bass: 73.42, pad: [174.61, 220.0, 293.66], bell: 329.63 },
    { bass: 49.0, pad: [146.83, 196.0, 246.94], bell: 293.66 }
  ];

  const SCALES = {
    hub: {
      bpm: 64
    },
    abyss: {
      bpm: 112,
      bass: [55, 55, 65.41, 73.42, 55, 55, 49, 61.74],
      arp: [220, 261.63, 329.63, 261.63, 293.66, 329.63, 392, 329.63]
    },
    astral: {
      bpm: 118,
      bass: [61.74, 61.74, 73.42, 82.41, 55, 55, 65.41, 73.42],
      arp: [246.94, 293.66, 369.99, 493.88, 369.99, 329.63, 293.66, 440]
    },
    boss: {
      bpm: 134,
      bass: [55, 55, 65.41, 55, 73.42, 65.41, 58.27, 49],
      arp: [220, 233.08, 329.63, 220, 349.23, 329.63, 261.63, 233.08]
    }
  };

  function playMusicStep() {
    if (!ctx || settings.muted || settings.musicVol <= 0.001) return;
    if (typeof document !== "undefined" && document.hidden) return;
    if (ctx.state === "suspended") return;

    const modeKey = SCALES[musicState.mode] ? musicState.mode : "hub";
    const s = musicState.step++;

    // --- 1. HUB: Música submarina tranqui, cálida y envolvente (sin pitidos agudos) ---
    if (modeKey === "hub") {
      const stepDur = 60 / SCALES.hub.bpm / 2;
      const chordIdx = Math.floor(s / 8) % HUB_CHORDS.length;
      const chord = HUB_CHORDS[chordIdx];
      const beatInBar = s % 8;

      if (beatInBar === 0) {
        playTone({
          type: "sine",
          freq: chord.bass,
          endFreq: chord.bass * 0.996,
          dur: stepDur * 7.6,
          attack: 0.45,
          gain: 0.16,
          filterFreq: 180,
          bus: musicGain
        });
        chord.pad.forEach((f, idx) => {
          playTone({
            type: "triangle",
            freq: f,
            endFreq: f * 1.002,
            dur: stepDur * 7.2,
            attack: 0.6 + idx * 0.12,
            gain: 0.036,
            filterFreq: 420,
            pan: (idx - 1) * 0.35,
            bus: musicGain
          });
        });
      }

      if (beatInBar === 2 || beatInBar === 5) {
        const note = beatInBar === 2 ? chord.bell : chord.pad[2];
        playTone({
          type: "sine",
          freq: note,
          endFreq: note * 0.998,
          dur: stepDur * 2.4,
          attack: 0.08,
          gain: 0.038,
          filterFreq: 680,
          pan: beatInBar === 2 ? -0.28 : 0.28,
          bus: musicGain
        });
      }
      return;
    }

    // --- 2. Mazmorras y Jefes ---
    const sc = SCALES[modeKey];
    const isBoss = modeKey === "boss";
    const isFury = isBoss && musicState.fury;
    const stepDur = 60 / (sc.bpm * (isFury ? 1.14 : 1)) / 2;

    const bassFreq = sc.bass[Math.floor(s / 2) % sc.bass.length];
    if (s % 2 === 0 || isBoss) {
      playTone({
        type: isBoss ? "sawtooth" : "triangle",
        freq: bassFreq,
        endFreq: bassFreq * 0.992,
        dur: stepDur * 0.9,
        gain: isBoss ? 0.16 : 0.14,
        filterFreq: isFury ? 620 : 380,
        bus: musicGain
      });
    }

    if (s % 2 === 0 || isBoss) {
      const note = sc.arp[s % sc.arp.length] * (isFury && s % 4 === 0 ? 1.5 : 1);
      playTone({
        type: modeKey === "astral" ? "sine" : isBoss ? "triangle" : "triangle",
        freq: note,
        endFreq: note,
        dur: stepDur * 0.65,
        gain: isBoss ? 0.055 : 0.045,
        filterFreq: isFury ? 1750 : 980,
        pan: Math.sin(s * 0.7) * 0.35,
        bus: musicGain
      });
    }

    if (s % 4 === 0) {
      playTone({
        type: "sine",
        freq: isFury ? 124 : 108,
        endFreq: 36,
        dur: 0.11,
        gain: isBoss ? 0.21 : 0.15,
        bus: musicGain
      });
    }
    if (s % 2 === 1) {
      playNoise({
        freq: isFury ? 5600 : 4200,
        q: 2.6,
        dur: 0.032,
        gain: isBoss ? 0.038 : 0.022,
        pan: s % 4 === 1 ? -0.25 : 0.25,
        bus: musicGain
      });
    }
  }

  function restartMusicLoop() {
    if (musicState.timerId) {
      clearInterval(musicState.timerId);
      musicState.timerId = null;
    }
    const sc = SCALES[musicState.mode] || SCALES.hub;
    const effBpm = sc.bpm * (musicState.mode === "boss" && musicState.fury ? 1.14 : 1);
    const intervalMs = Math.max(95, Math.round((60 / effBpm / 2) * 1000));
    musicState.timerId = setInterval(playMusicStep, intervalMs);
  }

  // Desbloqueo automático de Web Audio en el primer toque/clic del usuario en celular
  function bindAutoUnlock() {
    if (typeof window === "undefined") return;
    const unlock = () => {
      const ac = ensureContext();
      if (ac && ac.state === "suspended") {
        ac.resume().catch(() => {});
      }
      if (!musicState.timerId) restartMusicLoop();
    };
    ["touchstart", "pointerdown", "mousedown", "keydown"].forEach((evt) => {
      window.addEventListener(evt, unlock, { passive: true });
    });
  }
  bindAutoUnlock();

  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", () => {
      applyGains();
    });
  }

  // ==================== CATÁLOGO DE EFECTOS DE SONIDO (SFX) Y HÁPTICA ====================
  const SFX = {
    get muted() {
      return settings.muted;
    },
    set muted(val) {
      settings.muted = Boolean(val);
      saveSettings();
      applyGains();
    },

    init() {
      ensureContext();
      if (!musicState.timerId) restartMusicLoop();
    },

    isMuted() {
      return settings.muted;
    },

    toggleMute() {
      settings.muted = !settings.muted;
      saveSettings();
      applyGains();
      return settings.muted;
    },

    getSettings() {
      return {
        muted: settings.muted,
        musicVol: settings.musicVol,
        sfxVol: settings.sfxVol,
        vibration: settings.vibration
      };
    },

    setMusicVolume(v) {
      settings.musicVol = Math.max(0, Math.min(1, Number(v) || 0));
      saveSettings();
      applyGains();
    },

    setSfxVolume(v) {
      settings.sfxVol = Math.max(0, Math.min(1, Number(v) || 0));
      saveSettings();
      applyGains();
    },

    setVibration(enabled) {
      settings.vibration = Boolean(enabled);
      saveSettings();
    },

    // Fix crítico: método que llama el botón de Vibración en el menú de Sonido
    toggleVibration() {
      settings.vibration = !settings.vibration;
      saveSettings();
      return settings.vibration;
    },

    isVibrationEnabled() {
      return settings.vibration;
    },

    vibrate,

    // Pulso táctil inmediato al tocar cualquier botón en pantalla
    tapButton(kind = "ui") {
      if (kind === "shoot") vibrate(10, 35);
      else if (kind === "jump") vibrate(12, 30);
      else if (kind === "dash") vibrate([14, 10, 12], 35);
      else if (kind === "ult") vibrate([24, 16, 32], 35);
      else if (kind === "swap") vibrate(10, 30);
      else if (kind === "potion") vibrate([14, 16, 20], 30);
      else vibrate(8, 28);
    },

    setAmbience(mode = "hub") {
      const next = SCALES[mode] ? mode : "hub";
      if (musicState.mode === next && musicState.timerId) return;
      musicState.mode = next;
      musicState.step = 0;
      if (next !== "boss") musicState.fury = false;
      restartMusicLoop();
    },

    setBossFuryMusic(enabled) {
      const next = Boolean(enabled);
      if (musicState.fury === next) return;
      musicState.fury = next;
      if (musicState.mode === "boss") restartMusicLoop();
    },

    // --- ARMAS DEL JUGADOR (DISEÑO MULTICAPA + HÁPTICA DIFERENCIADA EN CADA TIRO) ---
    shoot(type = "single", isPower = false, pan = 0, weaponLevel = 1) {
      const lvlBoost = Math.min(0.16, (Math.max(1, weaponLevel) - 1) * 0.009);

      if (type === "shotgun") {
        // 1. Boom subgrave de perdigones
        playTone({
          type: "sine",
          freq: isPower ? 165 : 140,
          endFreq: 34,
          dur: isPower ? 0.22 : 0.16,
          attack: 0.002,
          gain: (isPower ? 0.36 : 0.3) + lvlBoost * 0.2,
          pan
        });
        // 2. Estallido de pólvora ancho (cuerpo + crack agudo)
        playNoise({
          filterType: "lowpass",
          freq: isPower ? 2600 : 2100,
          endFreq: 280,
          q: 0.8,
          dur: isPower ? 0.22 : 0.16,
          attack: 0.002,
          gain: (isPower ? 0.34 : 0.27) + lvlBoost * 0.22,
          pan
        });
        playNoise({
          filterType: "highpass",
          freq: 1800,
          dur: 0.055,
          attack: 0.002,
          gain: 0.16,
          pan
        });
        // 3. Corredera metálica rápida (chk-chk) tras el disparo
        playNoise({
          filterType: "bandpass",
          freq: 3100,
          endFreq: 1900,
          q: 3.4,
          dur: 0.04,
          delay: 0.11,
          gain: 0.1,
          pan
        });
        playNoise({
          filterType: "bandpass",
          freq: 2400,
          endFreq: 3600,
          q: 3.0,
          dur: 0.045,
          delay: 0.155,
          gain: 0.11,
          pan
        });
        vibrate(isPower ? [24, 14, 18] : 18, 45);
      } else if (type === "bomb") {
        // Lanzagranadas neumático: "THOOMP" grave + soplo presurizado
        playTone({
          type: "sine",
          freq: isPower ? 210 : 175,
          endFreq: 42,
          dur: isPower ? 0.23 : 0.18,
          attack: 0.003,
          gain: 0.34,
          pan
        });
        playTone({
          type: "triangle",
          freq: isPower ? 320 : 270,
          endFreq: 86,
          dur: 0.13,
          attack: 0.003,
          gain: 0.18,
          filterFreq: 780,
          pan
        });
        playNoise({
          filterType: "bandpass",
          freq: 620,
          endFreq: 190,
          q: 1.6,
          dur: 0.16,
          gain: 0.22,
          pan
        });
        vibrate(isPower ? [22, 14, 20] : 16, 45);
      } else if (type === "lightning") {
        // Cañón Tesla: arco eléctrico de alto voltaje + chispazo agudo
        playTone({
          type: "sawtooth",
          freq: isPower ? 1850 : 1480,
          endFreq: isPower ? 310 : 240,
          dur: isPower ? 0.18 : 0.12,
          attack: 0.002,
          gain: 0.19 + lvlBoost * 0.22,
          filterType: "bandpass",
          filterFreq: 2600,
          filterEndFreq: 700,
          q: 2.2,
          pan
        });
        playTone({
          type: "square",
          freq: isPower ? 920 : 740,
          endFreq: 190,
          dur: isPower ? 0.14 : 0.09,
          delay: 0.015,
          gain: 0.12,
          filterFreq: 2200,
          pan
        });
        playNoise({
          filterType: "highpass",
          freq: 3600,
          endFreq: 1600,
          q: 2.4,
          dur: isPower ? 0.15 : 0.095,
          gain: isPower ? 0.22 : 0.17,
          pan
        });
        vibrate(isPower ? [16, 12, 18] : [10, 10, 10], 45);
      } else {
        // Pistolita / Blaster Base: láser plasma nítido con chasquido inicial (pew-snap!)
        playNoise({
          filterType: "bandpass",
          freq: 2900,
          endFreq: 950,
          q: 1.6,
          dur: 0.032,
          attack: 0.001,
          gain: isPower ? 0.19 : 0.14,
          pan
        });
        playTone({
          type: "sawtooth",
          freq: isPower ? 1280 : 1040,
          endFreq: isPower ? 185 : 220,
          dur: isPower ? 0.16 : 0.1,
          attack: 0.002,
          gain: 0.21 + lvlBoost * 0.18,
          filterFreq: isPower ? 3400 : 2600,
          filterEndFreq: 420,
          pan
        });
        playTone({
          type: "sine",
          freq: isPower ? 260 : 210,
          endFreq: 72,
          dur: isPower ? 0.11 : 0.075,
          attack: 0.002,
          gain: isPower ? 0.2 : 0.14,
          pan
        });
        if (isPower) {
          playTone({
            type: "triangle",
            freq: 1620,
            endFreq: 420,
            dur: 0.14,
            delay: 0.012,
            gain: 0.15,
            pan
          });
        }
        vibrate(isPower ? [16, 10, 14] : 10, 40);
      }
    },

    droneShoot(pan = 0) {
      playTone({
        type: "triangle",
        freq: 1420,
        endFreq: 520,
        dur: 0.06,
        attack: 0.002,
        gain: 0.1,
        filterFreq: 2800,
        pan
      });
    },

    // --- LOCOMOCIÓN: PASOS AL CAMINAR, SALTO, ATERRIZAJE Y DASH CON HÁPTICA ---
    footstep(speedRatio = 0.7) {
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      const clamped = Math.max(0.3, Math.min(1, Number(speedRatio) || 0.7));
      // Sonido metálico/submarino muy sutil de pisada
      playTone({
        type: "sine",
        freq: 92 + clamped * 28,
        endFreq: 44,
        dur: 0.045,
        attack: 0.002,
        gain: 0.065 * clamped
      });
      playNoise({
        filterType: "lowpass",
        freq: 520,
        dur: 0.032,
        gain: 0.04 * clamped
      });
      // Micro-vibración suave de caminata (throttled para que se sienta rítmica y cómoda)
      if (now - lastStepVibAt >= 165) {
        lastStepVibAt = now;
        vibrate(clamped > 0.75 ? 8 : 6, 40);
      }
    },

    land(intensity = 0.6) {
      const k = Math.max(0.25, Math.min(1, Number(intensity) || 0.6));
      playTone({
        type: "sine",
        freq: 118,
        endFreq: 38,
        dur: 0.095,
        attack: 0.002,
        gain: 0.15 * k
      });
      playNoise({
        filterType: "lowpass",
        freq: 480,
        dur: 0.07,
        gain: 0.09 * k
      });
      vibrate(Math.round(10 + k * 8), 35);
    },

    jump(stage = 1, pan = 0) {
      const isDouble = stage >= 2;
      const f = isDouble ? 390 : 255;
      playTone({
        type: "sine",
        freq: f,
        endFreq: f * 2.05,
        dur: 0.13,
        attack: 0.004,
        gain: 0.18,
        pan
      });
      if (isDouble) {
        playNoise({
          filterType: "bandpass",
          freq: 1600,
          endFreq: 680,
          q: 1.5,
          dur: 0.09,
          gain: 0.12,
          pan
        });
        vibrate([10, 12, 14], 25);
      } else {
        vibrate(12, 25);
      }
    },

    dash(dir = 0) {
      playNoise({
        filterType: "bandpass",
        freq: 2000,
        endFreq: 420,
        q: 1.1,
        dur: 0.17,
        gain: 0.22,
        pan: dir * 0.3
      });
      playTone({
        type: "triangle",
        freq: 560,
        endFreq: 170,
        dur: 0.15,
        gain: 0.16,
        pan: dir * 0.3
      });
      vibrate([16, 12, 12], 25);
    },

    swap() {
      playTone({ type: "triangle", freq: 440, endFreq: 720, dur: 0.07, gain: 0.15 });
      playTone({ type: "sine", freq: 720, endFreq: 960, dur: 0.07, delay: 0.045, gain: 0.13 });
      vibrate(10, 25);
    },

    // --- IMPACTOS, ESCUDOS Y BOTÍN ---
    hit(isPower = false, pan = 0) {
      playTone({
        type: "triangle",
        freq: isPower ? 290 : 220,
        endFreq: 85,
        dur: isPower ? 0.09 : 0.065,
        gain: isPower ? 0.21 : 0.15,
        pan
      });
      playNoise({ freq: 1600, endFreq: 500, q: 1.4, dur: 0.05, gain: 0.11, pan });
    },

    critHit(pan = 0) {
      playTone({ type: "sawtooth", freq: 880, endFreq: 1320, dur: 0.09, gain: 0.2, filterFreq: 3200, pan });
      playTone({ type: "triangle", freq: 1320, endFreq: 660, dur: 0.13, delay: 0.04, gain: 0.18, pan });
      vibrate(16, 30);
    },

    shieldHit(pan = 0, isBoss = false) {
      playTone({ type: "sine", freq: isBoss ? 620 : 780, endFreq: isBoss ? 920 : 1140, dur: 0.08, gain: 0.18, pan });
      playNoise({ freq: 3400, q: 3.2, dur: 0.05, gain: 0.09, pan });
    },

    shieldBreak(pan = 0, isBig = false) {
      playTone({ type: "triangle", freq: isBig ? 980 : 1120, endFreq: 180, dur: isBig ? 0.26 : 0.17, gain: 0.25, pan });
      playNoise({ freq: 2900, endFreq: 680, q: 1.8, dur: isBig ? 0.24 : 0.15, gain: 0.23, pan });
      vibrate(isBig ? [26, 20, 26] : 18, 20);
    },

    explosion(isBig = false, pan = 0) {
      playNoise({
        filterType: "lowpass",
        freq: isBig ? 900 : 1100,
        endFreq: 95,
        q: 0.7,
        dur: isBig ? 0.44 : 0.26,
        gain: isBig ? 0.36 : 0.25,
        pan
      });
      playTone({
        type: "sine",
        freq: isBig ? 148 : 122,
        endFreq: 30,
        dur: isBig ? 0.38 : 0.22,
        gain: isBig ? 0.36 : 0.25,
        pan
      });
      vibrate(isBig ? [28, 20, 34] : 18, 25);
    },

    coin(pan = 0) {
      playTone({ type: "sine", freq: 987.77, endFreq: 1318.51, dur: 0.09, gain: 0.14, pan });
      vibrate(7, 50);
    },

    xp(pan = 0) {
      playTone({ type: "sine", freq: 659.25, endFreq: 880, dur: 0.08, gain: 0.11, pan });
    },

    orbFragment(pan = 0) {
      [587.33, 880, 1174.66].forEach((f, idx) => {
        playTone({ type: "sine", freq: f, endFreq: f * 1.02, dur: 0.18, delay: idx * 0.055, gain: 0.17, pan });
      });
      vibrate([16, 16, 24], 20);
    },

    orbEquip() {
      [440, 554.37, 659.25, 880].forEach((f, idx) => {
        playTone({ type: "triangle", freq: f, endFreq: f, dur: 0.16, delay: idx * 0.05, gain: 0.16 });
      });
      vibrate([16, 18, 24], 20);
    },

    levelUp() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        playTone({ type: "triangle", freq: f, endFreq: f * 1.01, dur: 0.22, delay: idx * 0.07, gain: 0.21 });
      });
      vibrate([20, 20, 32], 15);
    },

    potionUse(type = "hp") {
      const base = type === "mp" ? 493.88 : 440;
      playTone({ type: "sine", freq: base, endFreq: base * 1.5, dur: 0.16, gain: 0.19 });
      playTone({ type: "triangle", freq: base * 1.5, endFreq: base * 2, dur: 0.2, delay: 0.08, gain: 0.17 });
      vibrate([14, 18, 22], 15);
    },

    chestOpen() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
        playTone({ type: "triangle", freq: f, endFreq: f, dur: 0.2, delay: idx * 0.055, gain: 0.19 });
      });
      vibrate([22, 18, 30], 15);
    },

    playerHit() {
      playTone({ type: "sawtooth", freq: 180, endFreq: 56, dur: 0.2, gain: 0.28, filterFreq: 720 });
      playNoise({ freq: 720, endFreq: 200, q: 1.0, dur: 0.16, gain: 0.21 });
      vibrate([32, 20, 28], 15);
    },

    gameOver() {
      [329.63, 293.66, 261.63, 196].forEach((f, idx) => {
        playTone({ type: "sawtooth", freq: f, endFreq: f * 0.94, dur: 0.28, delay: idx * 0.13, gain: 0.18, filterFreq: 950 });
      });
      vibrate([45, 35, 65], 10);
    },

    // --- OBSTÁCULOS, ENEMIGOS Y JEFES ---
    hammerSlam(pan = 0) {
      playTone({ type: "sine", freq: 118, endFreq: 30, dur: 0.26, gain: 0.34, pan });
      playNoise({ freq: 420, endFreq: 90, q: 0.8, dur: 0.22, gain: 0.24, pan });
      vibrate(24, 25);
    },

    wallHit(pan = 0) {
      playTone({ type: "square", freq: 240, endFreq: 110, dur: 0.07, gain: 0.15, filterFreq: 900, pan });
    },

    wallBreak(pan = 0) {
      playNoise({ freq: 860, endFreq: 140, q: 0.8, dur: 0.34, gain: 0.3, pan });
      playTone({ type: "sawtooth", freq: 170, endFreq: 42, dur: 0.28, gain: 0.24, filterFreq: 680, pan });
      vibrate([25, 20, 30], 20);
    },

    hazardPulse(type = "fire_burner", pan = 0) {
      if (type === "laser_gate") {
        playTone({ type: "sawtooth", freq: 760, endFreq: 420, dur: 0.22, gain: 0.14, filterFreq: 2400, pan });
      } else if (type === "geyser") {
        playNoise({ freq: 1450, endFreq: 480, q: 1.5, dur: 0.26, gain: 0.18, pan });
      } else {
        playNoise({ freq: 780, endFreq: 220, q: 0.9, dur: 0.28, gain: 0.2, pan });
      }
    },

    enemyPower(kind = "bio_dart", pan = 0) {
      if (kind === "electric_orb") {
        playTone({ type: "sawtooth", freq: 860, endFreq: 340, dur: 0.11, gain: 0.12, filterFreq: 2200, pan });
      } else if (kind === "missile") {
        playNoise({ freq: 1100, endFreq: 360, q: 1.3, dur: 0.16, gain: 0.15, pan });
      } else if (kind === "blue_fire") {
        this.blueFire(pan);
      } else {
        playTone({ type: "triangle", freq: 520, endFreq: 240, dur: 0.1, gain: 0.12, pan });
      }
    },

    telegraph(pan = 0) {
      playTone({ type: "sine", freq: 420, endFreq: 740, dur: 0.18, gain: 0.16, pan });
    },

    bossRoar() {
      playTone({ type: "sawtooth", freq: 145, endFreq: 52, dur: 0.55, gain: 0.3, filterFreq: 640 });
      playNoise({ freq: 520, endFreq: 120, q: 0.8, dur: 0.48, gain: 0.22 });
      vibrate([40, 25, 55], 15);
    },

    bossFuryRevive() {
      playTone({ type: "sawtooth", freq: 160, endFreq: 620, dur: 0.42, gain: 0.24, filterFreq: 1800 });
      playTone({ type: "triangle", freq: 320, endFreq: 960, dur: 0.38, delay: 0.1, gain: 0.2 });
      playNoise({ freq: 1600, endFreq: 340, q: 0.9, dur: 0.45, gain: 0.22 });
      vibrate([30, 20, 40, 20, 45], 15);
    },

    seismicSlam(pan = 0) {
      playTone({ type: "sine", freq: 135, endFreq: 28, dur: 0.34, gain: 0.36, pan });
      playNoise({ freq: 460, endFreq: 90, q: 0.7, dur: 0.3, gain: 0.28, pan });
      vibrate([35, 20, 35], 20);
    },

    electricShock(pan = 0) {
      playTone({ type: "sawtooth", freq: 1320, endFreq: 280, dur: 0.22, gain: 0.18, filterFreq: 3400, pan });
      playNoise({ freq: 4200, endFreq: 900, q: 2.0, dur: 0.2, gain: 0.18, pan });
    },

    blueFire(pan = 0) {
      playNoise({ freq: 920, endFreq: 260, q: 1.0, dur: 0.2, gain: 0.18, pan });
      playTone({ type: "triangle", freq: 340, endFreq: 140, dur: 0.16, gain: 0.14, pan });
    },

    ultimateBeam(pan = 0) {
      playTone({ type: "sawtooth", freq: 220, endFreq: 880, dur: 0.22, gain: 0.26, filterFreq: 2600, pan });
      playTone({ type: "sine", freq: 140, endFreq: 44, dur: 0.48, delay: 0.04, gain: 0.34, pan });
      playNoise({ freq: 2400, endFreq: 380, q: 1.0, dur: 0.46, delay: 0.04, gain: 0.26, pan });
      vibrate([35, 18, 55], 15);
    },

    // --- UI TÁCTICA CON CONFIRMACIÓN HÁPTICA EN CADA BOTÓN ---
    uiClick() {
      playTone({ type: "triangle", freq: 640, endFreq: 840, dur: 0.045, gain: 0.11 });
      vibrate(8, 25);
    },

    uiBuy() {
      playTone({ type: "triangle", freq: 587.33, endFreq: 587.33, dur: 0.08, gain: 0.14 });
      playTone({ type: "sine", freq: 880, endFreq: 1174.66, dur: 0.13, delay: 0.055, gain: 0.16 });
      vibrate([12, 12, 16], 20);
    },

    uiError() {
      playTone({ type: "sawtooth", freq: 190, endFreq: 135, dur: 0.12, gain: 0.14, filterFreq: 680 });
      vibrate([16, 14, 16], 20);
    }
  };

  const GameAudio = {
    playShoot: (type, isPower, pan, weaponLevel) => SFX.shoot(type, isPower, pan, weaponLevel),
    playJump: (stage, pan) => SFX.jump(stage, pan),
    playLand: (intensity) => SFX.land(intensity),
    playFootstep: (speedRatio) => SFX.footstep(speedRatio),
    playDash: (dir) => SFX.dash(dir),
    playPickup: (pan) => SFX.coin(pan),
    playExplosion: (isBig, pan) => SFX.explosion(isBig, pan),
    playHit: (isPower, pan) => SFX.hit(isPower, pan),
    playEnemyPower: (kind, pan) => SFX.enemyPower(kind, pan),
    playShieldHit: (pan, isBoss) => SFX.shieldHit(pan, isBoss),
    playShieldBreak: (pan, isBig) => SFX.shieldBreak(pan, isBig),
    playCrit: (pan) => SFX.critHit(pan),
    toggleMute: () => SFX.toggleMute(),
    isMuted: () => SFX.isMuted(),
    toggleVibration: () => SFX.toggleVibration(),
    setAmbience: (mode) => SFX.setAmbience(mode),
    vibrate: (pattern) => SFX.vibrate(pattern),
    tapButton: (kind) => SFX.tapButton(kind)
  };

  window.SFX = SFX;
  window.GameAudio = GameAudio;
})();
