const DEFAULT_PREFERENCES = {
  musicVolume: 0.35,
  effectsVolume: 0.55,
  muted: false,
};

const CUE_COOLDOWN_SECONDS = {
  "master-beat": 0.08,
  "player-movement": 0.18,
  "relay-success": 0.35,
  "relay-failure": 0.35,
  "bridge-activate": 0.6,
  "cornice-warning": 0.8,
  "ice-collapse": 0.45,
  "blizzard-start": 0.8,
  "blizzard-end": 0.8,
  "level-complete": 1,
  "game-over": 1,
};

export class AudioManager {
  constructor({
    storage = globalThis.localStorage,
    storageKey = "glacier-chronograph-audio-v1",
  } = {}) {
    this.storage = storage;
    this.storageKey = storageKey;
    this.preferences = this.loadPreferences();
    this.context = null;
    this.masterGain = null;
    this.musicGain = null;
    this.effectsGain = null;
    this.ambientNodes = [];
    this.activeEffects = new Set();
    this.lastCueTimes = new Map();
    this.initializing = null;
    this.available = true;
    this.handleInteraction = this.handleInteraction.bind(this);
    this.handleCue = this.handleCue.bind(this);
    this.bindControls();
    this.bindInteraction();
    window.addEventListener("glacier:sound", this.handleCue);
  }

  bindControls() {
    this.musicVolumeControl = document.querySelector("#music-volume");
    this.effectsVolumeControl = document.querySelector("#effects-volume");
    this.muteControl = document.querySelector("#mute-all");
    this.musicVolumeValue = document.querySelector("#music-volume-value");
    this.effectsVolumeValue = document.querySelector("#effects-volume-value");

    this.musicVolumeControl?.addEventListener("input", () => {
      this.setMusicVolume(Number(this.musicVolumeControl.value));
    });
    this.effectsVolumeControl?.addEventListener("input", () => {
      this.setEffectsVolume(Number(this.effectsVolumeControl.value));
    });
    this.muteControl?.addEventListener("change", () => {
      this.setMuted(this.muteControl.checked);
    });

    this.syncControls();
  }

  bindInteraction() {
    window.addEventListener("pointerdown", this.handleInteraction, { once: true });
    window.addEventListener("keydown", this.handleInteraction, { once: true });
  }

  handleInteraction() {
    this.initialize();
  }

  handleCue(event) {
    this.playCue(event.detail?.cue, event.detail || {});
  }

  loadPreferences() {
    if (!this.storage || typeof this.storage.getItem !== "function") {
      return { ...DEFAULT_PREFERENCES };
    }

    try {
      const serialized = this.storage.getItem(this.storageKey);

      if (!serialized) {
        return { ...DEFAULT_PREFERENCES };
      }

      const saved = JSON.parse(serialized);

      if (
        !saved ||
        typeof saved.musicVolume !== "number" ||
        typeof saved.effectsVolume !== "number" ||
        typeof saved.muted !== "boolean"
      ) {
        throw new TypeError("Invalid saved audio preferences.");
      }

      return {
        musicVolume: Math.max(0, Math.min(1, saved.musicVolume)),
        effectsVolume: Math.max(0, Math.min(1, saved.effectsVolume)),
        muted: saved.muted,
      };
    } catch (error) {
      console.warn("Saved audio preferences could not be restored.", error);
      return { ...DEFAULT_PREFERENCES };
    }
  }

  savePreferences() {
    if (!this.storage || typeof this.storage.setItem !== "function") {
      return;
    }

    try {
      this.storage.setItem(this.storageKey, JSON.stringify(this.preferences));
    } catch (error) {
      console.warn("Audio preferences could not be saved.", error);
    }
  }

  syncControls() {
    if (this.musicVolumeControl) {
      this.musicVolumeControl.value = String(this.preferences.musicVolume);
    }

    if (this.effectsVolumeControl) {
      this.effectsVolumeControl.value = String(this.preferences.effectsVolume);
    }

    if (this.muteControl) {
      this.muteControl.checked = this.preferences.muted;
    }

    this.updateVolumeLabels();
  }

  updateVolumeLabels() {
    if (this.musicVolumeValue) {
      this.musicVolumeValue.textContent =
        `${Math.round(this.preferences.musicVolume * 100)}%`;
    }

    if (this.effectsVolumeValue) {
      this.effectsVolumeValue.textContent =
        `${Math.round(this.preferences.effectsVolume * 100)}%`;
    }
  }

  async initialize() {
    if (!this.available) {
      return false;
    }

    if (this.context) {
      if (this.context.state === "suspended") {
        await this.context.resume();
      }

      return true;
    }

    if (this.initializing) {
      return this.initializing;
    }

    this.initializing = this.createContext();
    return this.initializing;
  }

  async createContext() {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;

      if (!AudioContextClass) {
        this.available = false;
        return false;
      }

      this.context = new AudioContextClass();
      this.masterGain = this.context.createGain();
      this.musicGain = this.context.createGain();
      this.effectsGain = this.context.createGain();
      this.masterGain.connect(this.context.destination);
      this.musicGain.connect(this.masterGain);
      this.effectsGain.connect(this.masterGain);
      this.applyPreferences();
      await this.context.resume();
      this.startAmbient();
      return true;
    } catch (error) {
      this.available = false;
      console.warn("Web Audio could not be initialized.", error);
      return false;
    }
  }

  applyPreferences() {
    if (!this.context || !this.masterGain || !this.musicGain || !this.effectsGain) {
      return;
    }

    const now = this.context.currentTime;
    this.masterGain.gain.setTargetAtTime(
      this.preferences.muted ? 0 : 1,
      now,
      0.03,
    );
    this.musicGain.gain.setTargetAtTime(
      this.preferences.musicVolume,
      now,
      0.03,
    );
    this.effectsGain.gain.setTargetAtTime(
      this.preferences.effectsVolume,
      now,
      0.03,
    );
  }

  setMusicVolume(value) {
    if (!Number.isFinite(value)) {
      return;
    }

    this.preferences.musicVolume = Math.max(0, Math.min(1, value));
    this.applyPreferences();
    this.updateVolumeLabels();
    this.savePreferences();
  }

  setEffectsVolume(value) {
    if (!Number.isFinite(value)) {
      return;
    }

    this.preferences.effectsVolume = Math.max(0, Math.min(1, value));
    this.applyPreferences();
    this.updateVolumeLabels();
    this.savePreferences();
  }

  setMuted(muted) {
    this.preferences.muted = Boolean(muted);
    this.applyPreferences();
    this.savePreferences();
  }

  startAmbient() {
    if (!this.context || this.ambientNodes.length > 0) {
      return;
    }

    const now = this.context.currentTime;
    const musicFilter = this.context.createBiquadFilter();
    musicFilter.type = "lowpass";
    musicFilter.frequency.value = 520;
    musicFilter.Q.value = 0.7;
    musicFilter.connect(this.musicGain);

    const musicGain = this.context.createGain();
    musicGain.gain.value = 0.065;
    musicGain.connect(musicFilter);

    const frequencies = [55, 82.41, 110];

    for (const frequency of frequencies) {
      const oscillator = this.context.createOscillator();
      oscillator.type = frequency === 55 ? "sine" : "triangle";
      oscillator.frequency.value = frequency;
      oscillator.detune.value = frequency === 55 ? -4 : 3;
      oscillator.connect(musicGain);
      oscillator.start(now);
      this.ambientNodes.push(oscillator);
    }

    const lfo = this.context.createOscillator();
    const lfoGain = this.context.createGain();
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 0.035;
    lfo.connect(lfoGain);
    lfoGain.connect(musicGain.gain);
    lfo.start(now);
    this.ambientNodes.push(lfo, lfoGain, musicGain, musicFilter);

    const windNoise = this.createNoiseSource(2.5);
    const windFilter = this.context.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = 380;
    windFilter.Q.value = 0.45;
    const windGain = this.context.createGain();
    windGain.gain.value = 0.045;
    windNoise.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(this.effectsGain);
    windNoise.start(now);
    this.ambientNodes.push(windNoise, windFilter, windGain);

    const snowNoise = this.createNoiseSource(2);
    const snowFilter = this.context.createBiquadFilter();
    snowFilter.type = "highpass";
    snowFilter.frequency.value = 2400;
    const snowGain = this.context.createGain();
    snowGain.gain.value = 0.018;
    snowNoise.connect(snowFilter);
    snowFilter.connect(snowGain);
    snowGain.connect(this.effectsGain);
    snowNoise.start(now);
    this.ambientNodes.push(snowNoise, snowFilter, snowGain);
  }

  createNoiseSource(seconds) {
    const length = Math.floor(this.context.sampleRate * seconds);
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);

    for (let index = 0; index < length; index += 1) {
      data[index] = Math.random() * 2 - 1;
    }

    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    return source;
  }

  playCue(cue, details = {}) {
    if (!cue || !this.context || this.preferences.muted) {
      return;
    }

    const now = this.context.currentTime;
    const lastTime = this.lastCueTimes.get(cue) ?? -Infinity;
    const cooldown = CUE_COOLDOWN_SECONDS[cue] ?? 0.2;

    if (now - lastTime < cooldown) {
      return;
    }

    this.lastCueTimes.set(cue, now);

    switch (cue) {
      case "master-beat":
        this.playTick();
        break;
      case "relay-success":
        this.playSuccess();
        break;
      case "relay-failure":
        this.playFailure();
        break;
      case "bridge-activate":
        this.playBridgeActivation();
        break;
      case "cornice-warning":
        this.playWarning();
        break;
      case "ice-collapse":
        this.playIceCollapse();
        break;
      case "blizzard-start":
      case "blizzard-end":
        this.playBlizzard(cue === "blizzard-start");
        break;
      case "player-movement":
        this.playMovement();
        break;
      case "level-complete":
        this.playLevelComplete();
        break;
      case "game-over":
        this.playGameOver();
        break;
      default:
        break;
    }
  }

  createEffectGain(volume, duration) {
    const gain = this.context.createGain();
    const now = this.context.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    gain.connect(this.effectsGain);
    return gain;
  }

  registerEffect(nodes, duration) {
    if (this.activeEffects.size >= 6) {
      nodes.forEach((node) => node.disconnect());
      return;
    }

    const effect = { nodes };
    this.activeEffects.add(effect);
    window.setTimeout(() => {
      nodes.forEach((node) => {
        try {
          node.disconnect();
        } catch {
          // Nodes may already be disconnected by the browser.
        }
      });
      this.activeEffects.delete(effect);
    }, duration * 1000 + 80);
  }

  playTone(frequency, duration, volume, type = "sine", endFrequency = frequency) {
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.createEffectGain(volume, duration);
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(endFrequency, now + duration);
    oscillator.connect(gain);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
    this.registerEffect([oscillator, gain], duration);
  }

  playTick() {
    this.playTone(820, 0.055, 0.065, "sine", 520);
  }

  playSuccess() {
    this.playTone(520, 0.18, 0.09, "sine", 620);
    window.setTimeout(() => this.playTone(780, 0.22, 0.08, "sine", 920), 90);
  }

  playFailure() {
    this.playTone(230, 0.28, 0.09, "sawtooth", 135);
  }

  playBridgeActivation() {
    this.playTone(95, 0.7, 0.12, "triangle", 250);
    window.setTimeout(() => this.playTone(410, 0.42, 0.08, "sine", 650), 160);
  }

  playWarning() {
    this.playTone(480, 0.14, 0.09, "square", 360);
    window.setTimeout(() => this.playTone(420, 0.16, 0.07, "square", 310), 190);
  }

  playIceCollapse() {
    const now = this.context.currentTime;
    const source = this.createNoiseSource(0.7);
    const filter = this.context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    const gain = this.createEffectGain(0.13, 0.7);
    source.connect(filter);
    filter.connect(gain);
    source.start(now);
    source.stop(now + 0.72);
    this.registerEffect([source, filter, gain], 0.72);
  }

  playBlizzard(active) {
    const now = this.context.currentTime;
    const source = this.createNoiseSource(0.9);
    const filter = this.context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = active ? 520 : 260;
    filter.Q.value = 0.5;
    const gain = this.createEffectGain(active ? 0.085 : 0.055, 0.9);
    source.connect(filter);
    filter.connect(gain);
    source.start(now);
    source.stop(now + 0.92);
    this.registerEffect([source, filter, gain], 0.92);
  }

  playMovement() {
    const now = this.context.currentTime;
    const source = this.createNoiseSource(0.12);
    const filter = this.context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 720;
    const gain = this.createEffectGain(0.025, 0.12);
    source.connect(filter);
    filter.connect(gain);
    source.start(now);
    source.stop(now + 0.13);
    this.registerEffect([source, filter, gain], 0.13);
  }

  playLevelComplete() {
    [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
      window.setTimeout(
        () => this.playTone(frequency, 0.55, 0.075, "triangle", frequency * 1.01),
        index * 130,
      );
    });
  }

  playGameOver() {
    [260, 210, 155].forEach((frequency, index) => {
      window.setTimeout(
        () => this.playTone(frequency, 0.45, 0.08, "triangle", frequency * 0.82),
        index * 150,
      );
    });
  }
}
