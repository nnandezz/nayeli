const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** Procedural score for the welcome collision sequence; starts only from the user's Continue click. */
export class CosmicSequenceAudio {
  constructor() {
    this.context = null;
    this.audioFailed = false;
    this.lastValidTime = 0;
    this.lastTargets = new WeakMap();
    this.wantsVisible = true;
    this.visibilityQueue = Promise.resolve();
    this.phase = "idle";
    this.lastControlTime = 0;
    this.impactActive = false;
    this.greenEntryPlayed = false;
    this.chargeCuePlayed = false;
    this.explosionImpactPlayed = false;
    this.explosionRiserPlayed = false;
    this.battleLow = null;
    this.battleHigh = null;
    this.battleNoise = null;
    this.fusionVoices = null;
    this.pointVoices = null;
    this.bedStopped = false;
    this.phaseOneVoices = null;
    this.phaseOnePulseVoices = null;
    this.phaseOneVoices = null;
    this.phaseOnePulseVoices = null;
  }

  start() {
    if (this.context || this.audioFailed) return;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;

    try {
      const context = new Context();
      this.context = context;
      this.lastValidTime = Number.isFinite(context.currentTime) && context.currentTime >= 0 ? context.currentTime : 0;
      this.output = context.createDynamicsCompressor();
      this.output.threshold.value = -12;
      this.output.knee.value = 18;
      this.output.ratio.value = 3;
      this.output.attack.value = .012;
      this.output.release.value = .24;
      this.master = context.createGain();
      this.master.gain.value = .58;
      this.master.connect(this.output);
      this.output.connect(context.destination);

      this.convolver = context.createConvolver();
      this.convolver.normalize = false;
      this.convolver.buffer = this.makeImpulse(1.9);
      this.eventNoise = this.makeNoise(1.7);
      this.reverbLevel = context.createGain();
      this.reverbLevel.gain.value = .24;
      this.convolver.connect(this.reverbLevel);
      this.reverbLevel.connect(this.output);

      this.battleLow = this.createTone(46, "sine");
      this.battleHigh = this.createTone(73, "triangle");
      this.battleNoise = this.createNoiseBed();
      this.resumePromise = context.resume().catch(() => this.disable());
    } catch {
      try { void this.context?.close?.().catch(() => {}); } catch {}
      this.context = null;
      this.audioFailed = true;
    }
  }

  makeImpulse(seconds) {
    const context = this.context;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const impulse = context.createBuffer(2, length, context.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const samples = impulse.getChannelData(channel);
      for (let i = 0; i < length; i++) {
        const tail = Math.pow(1 - i / length, 3.6);
        samples[i] = (Math.random() * 2 - 1) * tail * .55;
      }
    }
    return impulse;
  }

  makeNoise(seconds = 2) {
    const context = this.context;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const fade = Math.min(1, i / (context.sampleRate * .025), (length - i) / (context.sampleRate * .025));
      samples[i] = (Math.random() * 2 - 1) * Math.max(0, fade);
    }
    return buffer;
  }

  createTone(frequency, type) {
    const context = this.context;
    const oscillator = context.createOscillator();
    const level = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    level.gain.value = .0001;
    oscillator.connect(level);
    level.connect(this.master);
    oscillator.start();
    return { oscillator, level };
  }

  createNoiseBed() {
    const context = this.context;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const level = context.createGain();
    source.buffer = this.makeNoise(2.4);
    source.loop = true;
    filter.type = "lowpass";
    filter.frequency.value = 440;
    filter.Q.value = .45;
    level.gain.value = .0001;
    source.connect(filter);
    filter.connect(level);
    level.connect(this.master);
    source.start();
    return { source, filter, level };
  }

  target(parameter, value, timeConstant = .12) {
    if (!this.context || this.audioFailed || !parameter || typeof parameter.setTargetAtTime !== "function") return;
    try {
      const now = this.audioTime();
      if (!Number.isFinite(now) || now < 0) return;

      const previous = this.lastTargets.get(parameter);
      const parameterValue = Number(parameter.value);
      const candidate = Number(value);
      const safeValue = Number.isFinite(candidate)
        ? clamp(candidate, .0001, 20_000)
        : Number.isFinite(previous) ? previous : Number.isFinite(parameterValue) ? clamp(parameterValue, .0001, 20_000) : .0001;
      const candidateTimeConstant = Number(timeConstant);
      const safeTimeConstant = Number.isFinite(candidateTimeConstant) && candidateTimeConstant > 0
        ? clamp(candidateTimeConstant, .001, 2)
        : .12;
      const minimumChange = Math.max(.001, Math.abs(previous ?? safeValue) * .004);
      if (Number.isFinite(previous) && Math.abs(safeValue - previous) < minimumChange) return;

      parameter.setTargetAtTime(safeValue, now, safeTimeConstant);
      this.lastTargets.set(parameter, safeValue);
    } catch {
      this.disable();
    }
  }

  audioTime() {
    if (!this.context) return null;
    const currentTime = Number(this.context.currentTime);
    if (Number.isFinite(currentTime) && currentTime >= 0) this.lastValidTime = currentTime;
    return Number.isFinite(this.lastValidTime) && this.lastValidTime >= 0 ? this.lastValidTime : null;
  }

  disable() {
    this.audioFailed = true;
    try {
      const result = this.context?.suspend?.();
      result?.catch?.(() => {});
    } catch {}
  }

  setVisible(visible) {
    if (!this.context || this.audioFailed) return;
    this.wantsVisible = Boolean(visible);
    this.lastControlTime = 0;
    const context = this.context;
    this.visibilityQueue = this.visibilityQueue.then(async () => {
      if (this.context !== context || context.state === "closed") return;
      const shouldRun = this.wantsVisible;
      if (shouldRun && context.state !== "running") await context.resume();
      else if (!shouldRun && context.state !== "suspended") await context.suspend();
    }).catch(() => this.disable());
  }

  connectEffect(source) {
    source.connect(this.master);
    source.connect(this.convolver);
  }

  playThud(intensity = 1) {
    if (!this.context || this.audioFailed) return;
    const context = this.context;
    const now = this.audioTime();
    if (!Number.isFinite(now)) return;
    intensity = Number.isFinite(intensity) ? clamp(intensity, .05, 2) : .5;
    const duration = .82;
    const oscillator = context.createOscillator();
    const toneLevel = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(112, now);
    oscillator.frequency.exponentialRampToValueAtTime(31, now + .54);
    toneLevel.gain.setValueAtTime(.0001, now);
    toneLevel.gain.exponentialRampToValueAtTime(.17 * intensity, now + .035);
    toneLevel.gain.exponentialRampToValueAtTime(.0001, now + duration);
    oscillator.connect(toneLevel);
    this.connectEffect(toneLevel);
    oscillator.start(now);
    oscillator.stop(now + duration + .04);
    oscillator.onended = () => { oscillator.disconnect(); toneLevel.disconnect(); };

    const noise = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const noiseLevel = context.createGain();
    noise.buffer = this.eventNoise;
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(980, now);
    filter.frequency.exponentialRampToValueAtTime(145, now + .48);
    noiseLevel.gain.setValueAtTime(.0001, now);
    noiseLevel.gain.exponentialRampToValueAtTime(.095 * intensity, now + .025);
    noiseLevel.gain.exponentialRampToValueAtTime(.0001, now + .62);
    noise.connect(filter);
    filter.connect(noiseLevel);
    this.connectEffect(noiseLevel);
    noise.start(now);
    noise.stop(now + .65);
    noise.onended = () => { noise.disconnect(); filter.disconnect(); noiseLevel.disconnect(); };
  }

  playWhoosh(intensity = .5, duration = .8) {
    if (!this.context || this.audioFailed) return;
    const context = this.context;
    const now = this.audioTime();
    if (!Number.isFinite(now)) return;
    intensity = Number.isFinite(intensity) ? clamp(intensity, .05, 2) : .5;
    duration = Number.isFinite(duration) ? clamp(duration, .08, 1.65) : .8;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const level = context.createGain();
    source.buffer = this.eventNoise;
    filter.type = "bandpass";
    filter.Q.value = .55;
    filter.frequency.setValueAtTime(1280, now);
    filter.frequency.exponentialRampToValueAtTime(170, now + duration);
    level.gain.setValueAtTime(.0001, now);
    level.gain.exponentialRampToValueAtTime(.06 * intensity, now + .14);
    level.gain.exponentialRampToValueAtTime(.0001, now + duration);
    source.connect(filter);
    filter.connect(level);
    this.connectEffect(level);
    source.start(now);
    source.stop(now + duration + .02);
    source.onended = () => { source.disconnect(); filter.disconnect(); level.disconnect(); };
  }

  enterPhase(nextPhase) {
    if (this.phase === nextPhase) return;
    this.phase = nextPhase;
    if (!this.context || this.audioFailed) return;

    if (nextPhase === "battle") {
      this.impactActive = false;
      this.greenEntryPlayed = false;
      this.target(this.battleLow.level.gain, .09, .8);
      this.target(this.battleHigh.level.gain, .035, .8);
      this.target(this.battleNoise.level.gain, .027, .8);
      this.playWhoosh(.34, 1.35);
    } else if (nextPhase === "fusion") {
      this.playThud(.72);
      this.playWhoosh(.54, 1.1);
      this.target(this.battleLow.level.gain, .025, .32);
      this.target(this.battleHigh.level.gain, .012, .32);
      this.target(this.battleNoise.level.gain, .009, .3);
      this.fusionVoices = [this.createTone(124, "sine"), this.createTone(176, "triangle")];
      this.target(this.fusionVoices[0].level.gain, .047, .28);
      this.target(this.fusionVoices[1].level.gain, .036, .28);
    } else if (nextPhase === "zero-point") {
      this.chargeCuePlayed = false;
      this.playWhoosh(.32, .8);
      this.retireVoices(this.fusionVoices, .7, .34);
      this.fusionVoices = null;
      this.pointVoices = [this.createTone(45, "sine"), this.createTone(67, "triangle")];
      this.target(this.pointVoices[0].level.gain, .065, .42);
      this.target(this.pointVoices[1].level.gain, .024, .42);
      this.target(this.battleNoise.level.gain, .016, .5);
    } else if (nextPhase === "explosion") {
      this.explosionImpactPlayed = false;
      this.explosionRiserPlayed = false;
      this.retireVoices(this.pointVoices, 1.4, .18);
      this.pointVoices = null;
      this.target(this.battleLow?.level.gain, .0001, .2);
      this.target(this.battleHigh?.level.gain, .0001, .2);
      this.target(this.battleNoise?.level.gain, .0001, .2);
    } else if (nextPhase === "white" || nextPhase === "morph" || nextPhase === "universe") {
      this.retireVoices(this.pointVoices, 1.2, nextPhase === "white" ? .4 : .16);
      this.retireVoices(this.fusionVoices, 1.2, nextPhase === "white" ? .4 : .16);
      this.pointVoices = null;
      this.fusionVoices = null;
      this.target(this.battleLow?.level.gain, .0001, .16);
      this.target(this.battleHigh?.level.gain, .0001, .16);
      this.target(this.battleNoise?.level.gain, .0001, .16);
      if (!this.bedStopped) {
        const now = this.audioTime();
        if (Number.isFinite(now)) {
          this.bedStopped = true;
          for (const voice of [this.battleLow, this.battleHigh]) {
            if (!voice) continue;
            voice.oscillator.onended = () => { voice.oscillator.disconnect(); voice.level.disconnect(); };
            try { voice.oscillator.stop(now + 1.25); } catch {}
          }
          if (this.battleNoise) {
            this.battleNoise.source.onended = () => {
              this.battleNoise.source.disconnect();
              this.battleNoise.filter.disconnect();
              this.battleNoise.level.disconnect();
            };
            try { this.battleNoise.source.stop(now + 1.25); } catch {}
          }
        }
      }
    }
  }

  retireVoices(voices, delay, fade = .2) {
    if (!this.context || !voices) return;
    const now = this.audioTime();
    if (!Number.isFinite(now)) return;
    for (const voice of voices) {
      this.target(voice.level.gain, .0001, fade);
      if (voice.stopping) continue;
      voice.stopping = true;
      try {
        voice.oscillator.onended = () => { voice.oscillator.disconnect(); voice.level.disconnect(); };
        voice.oscillator.stop(now + delay);
      } catch {}
    }
  }

  updateBattle(motion, clashPulse, finalRush, states) {
    if (!this.context || this.audioFailed) return;
    if (Number.isFinite(motion) && motion >= 3 && !this.greenEntryPlayed) {
      this.greenEntryPlayed = true;
      this.playWhoosh(.48, .9);
    }
    const pulse = Number.isFinite(clashPulse) ? clamp(clashPulse, 0, 1) : 0;
    if (pulse > .56 && !this.impactActive) {
      this.impactActive = true;
      this.playThud(.34 + pulse * .22);
      this.playWhoosh(.24, .48);
    } else if (pulse < .12) this.impactActive = false;

    const now = this.audioTime();
    if (!Number.isFinite(now)) return;
    if (now - this.lastControlTime < .05) return;
    this.lastControlTime = now;
    let speedTotal = 0;
    let speedCount = 0;
    const activeStates = Array.isArray(states) ? states : [];
    for (let orb = 0; orb < activeStates.length; orb++) {
      const state = activeStates[orb];
      if (!state?.present || !Number.isFinite(state.speed)) continue;
      speedTotal += clamp(state.speed, 0, 2.5);
      speedCount++;
    }
    const speed = speedCount ? speedTotal / speedCount : 0;
    const rush = Number.isFinite(finalRush) ? clamp(finalRush, 0, 1) : 0;
    this.target(this.battleNoise.filter.frequency, 390 + speed * 390 + rush * 420, .18);
    this.target(this.battleNoise.level.gain, .02 + speed * .025 + rush * .02, .16);
    this.target(this.battleLow.oscillator.frequency, 45 + speed * 13 + rush * 9, .18);
    this.target(this.battleHigh.oscillator.frequency, 71 + speed * 20 + rush * 15, .16);
  }

  updateFusion(progress) {
    if (!this.context || this.audioFailed || !this.fusionVoices) return;
    const now = this.audioTime();
    if (!Number.isFinite(now)) return;
    if (now - this.lastControlTime < .05) return;
    this.lastControlTime = now;
    const p = clamp(progress, 0, 1);
    this.target(this.fusionVoices[0].oscillator.frequency, 124 - 38 * p, .11);
    this.target(this.fusionVoices[1].oscillator.frequency, 176 - 89 * p, .11);
    this.target(this.fusionVoices[0].level.gain, .047 * (1 - p * .55), .14);
    this.target(this.fusionVoices[1].level.gain, .036 * (1 - p * .72), .14);
  }

  updateZeroPoint(progress, motion) {
    if (!this.context || this.audioFailed || !this.pointVoices) return;
    if (progress > .84 && !this.chargeCuePlayed) {
      this.chargeCuePlayed = true;
      this.playWhoosh(.44, .72);
    }
    const now = this.audioTime();
    if (!Number.isFinite(now)) return;
    if (now - this.lastControlTime < .05) return;
    this.lastControlTime = now;
    const p = clamp(progress, 0, 1);
    const pulse = .5 + .5 * Math.sin(motion * (5 + p * 13));
    this.target(this.pointVoices[0].oscillator.frequency, 43 + p * 22, .12);
    this.target(this.pointVoices[1].oscillator.frequency, 64 + p * 34, .12);
    this.target(this.pointVoices[0].level.gain, .035 + p * (.045 + pulse * .045), .12);
    this.target(this.pointVoices[1].level.gain, .015 + p * (.018 + pulse * .018), .12);
    this.target(this.battleNoise.filter.frequency, 380 + p * 980, .18);
    this.target(this.battleNoise.level.gain, .012 + p * (.014 + pulse * .014), .14);
  }

  updateExplosion(progress) {
    if (!this.context || this.audioFailed) return;
    if (progress >= .12 && !this.explosionImpactPlayed) {
      this.explosionImpactPlayed = true;
      this.playThud(1.18);
      this.playWhoosh(.98, 1.55);
    }
    if (progress >= .72 && !this.explosionRiserPlayed) {
      this.explosionRiserPlayed = true;
      this.playWhoosh(.42, .62);
    }
  }

  startPhaseOneScore() {
    if (this.audioFailed) return;
    if (!this.context) this.start();
    const context = this.context;
    if (!context || context.state === "closed") return;
    if (context.state !== "running") this.resumePromise = context.resume().catch(() => this.disable());
    if (this.phaseOneVoices) return;

    try {
      this.phaseOneVoices = [
        this.createTone(110, "sine"),
        this.createTone(164.81, "sine"),
        this.createTone(220, "triangle"),
      ];
      this.phaseOnePulseVoices = [this.createTone(523.25, "sine"), this.createTone(783.99, "sine")];
      for (const voice of [...this.phaseOneVoices, ...this.phaseOnePulseVoices]) voice.level.connect(this.convolver);
      this.target(this.phaseOneVoices[0].level.gain, .016, 2.4);
      this.target(this.phaseOneVoices[1].level.gain, .009, 2.8);
      this.target(this.phaseOneVoices[2].level.gain, .005, 3.2);
    } catch {
      this.disable();
    }
  }

  updatePhaseOneScore(sequence) {
    if (!this.context || this.audioFailed || !this.phaseOneVoices) return;
    const voicings = [
      [110, 164.81, 220],
      [123.47, 185, 246.94],
      [130.81, 196, 261.63],
      [98, 146.83, 196],
      [110, 164.81, 220],
    ];
    const notes = voicings[Math.max(0, Math.min(voicings.length - 1, Math.round(sequence) - 1))];
    for (let index = 0; index < this.phaseOneVoices.length; index++) {
      this.target(this.phaseOneVoices[index].oscillator.frequency, notes[index], 1.8 + index * .35);
    }
  }

  playPhaseOnePulse(sequence) {
    if (!this.context || this.audioFailed || !this.phaseOnePulseVoices) return;
    const now = this.audioTime();
    if (!Number.isFinite(now)) return;
    const voice = this.phaseOnePulseVoices[Math.round(sequence) % this.phaseOnePulseVoices.length];
    try {
      voice.oscillator.frequency.setTargetAtTime(sequence % 2 ? 659.25 : 587.33, now, .16);
      voice.level.gain.cancelScheduledValues(now);
      voice.level.gain.setValueAtTime(.0001, now);
      voice.level.gain.exponentialRampToValueAtTime(.014, now + .34);
      voice.level.gain.exponentialRampToValueAtTime(.0001, now + 2.6);
    } catch {
      this.disable();
    }
  }

  startPhaseOneScore() {
    if (this.audioFailed) return;
    if (!this.context) this.start();
    const context = this.context;
    if (!context || context.state === "closed") return;
    if (context.state !== "running") this.resumePromise = context.resume().catch(() => this.disable());
    if (this.phaseOneVoices) return;

    try {
      this.phaseOneVoices = [
        this.createTone(110, "sine"),
        this.createTone(164.81, "sine"),
        this.createTone(220, "triangle"),
      ];
      this.phaseOnePulseVoices = [this.createTone(523.25, "sine"), this.createTone(783.99, "sine")];
      for (const voice of [...this.phaseOneVoices, ...this.phaseOnePulseVoices]) voice.level.connect(this.convolver);
      this.target(this.phaseOneVoices[0].level.gain, .016, 2.4);
      this.target(this.phaseOneVoices[1].level.gain, .009, 2.8);
      this.target(this.phaseOneVoices[2].level.gain, .005, 3.2);
    } catch {
      this.disable();
    }
  }

  updatePhaseOneScore(sequence) {
    if (!this.context || this.audioFailed || !this.phaseOneVoices) return;
    const voicings = [
      [110, 164.81, 220],
      [123.47, 185, 246.94],
      [130.81, 196, 261.63],
      [98, 146.83, 196],
      [110, 164.81, 220],
    ];
    const notes = voicings[Math.max(0, Math.min(voicings.length - 1, Math.round(sequence) - 1))];
    for (let index = 0; index < this.phaseOneVoices.length; index++) {
      this.target(this.phaseOneVoices[index].oscillator.frequency, notes[index], 1.8 + index * .35);
    }
  }

  playPhaseOnePulse(sequence) {
    if (!this.context || this.audioFailed || !this.phaseOnePulseVoices) return;
    const now = this.audioTime();
    if (!Number.isFinite(now)) return;
    const voice = this.phaseOnePulseVoices[Math.round(sequence) % this.phaseOnePulseVoices.length];
    try {
      voice.oscillator.frequency.setTargetAtTime(sequence % 2 ? 659.25 : 587.33, now, .16);
      voice.level.gain.cancelScheduledValues(now);
      voice.level.gain.setValueAtTime(.0001, now);
      voice.level.gain.exponentialRampToValueAtTime(.014, now + .34);
      voice.level.gain.exponentialRampToValueAtTime(.0001, now + 2.6);
    } catch {
      this.disable();
    }
  }

  destroy() {
    if (!this.context) return;
    const context = this.context;
    this.context = null;
    if (context.state !== "closed") void context.close().catch(() => {});
  }
}
