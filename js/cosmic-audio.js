const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** Procedural score for the welcome collision sequence; starts only from the user's Continue click. */
export class CosmicSequenceAudio {
  constructor() {
    this.context = null;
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
  }

  start() {
    if (this.context) return;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;

    try {
      const context = new Context();
      this.context = context;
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
      this.reverbLevel = context.createGain();
      this.reverbLevel.gain.value = .24;
      this.convolver.connect(this.reverbLevel);
      this.reverbLevel.connect(this.output);

      this.battleLow = this.createTone(46, "sine");
      this.battleHigh = this.createTone(73, "triangle");
      this.battleNoise = this.createNoiseBed();
      this.resumePromise = context.resume().catch(() => {});
    } catch {
      this.context = null;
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
    if (!this.context || !parameter) return;
    const now = this.context.currentTime;
    parameter.setTargetAtTime(Math.max(.0001, value), now, timeConstant);
  }

  connectEffect(source) {
    source.connect(this.master);
    source.connect(this.convolver);
  }

  playThud(intensity = 1) {
    if (!this.context) return;
    const context = this.context;
    const now = context.currentTime;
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

    const noise = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const noiseLevel = context.createGain();
    noise.buffer = this.makeNoise(.62);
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
  }

  playWhoosh(intensity = .5, duration = .8) {
    if (!this.context) return;
    const context = this.context;
    const now = context.currentTime;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const level = context.createGain();
    source.buffer = this.makeNoise(duration + .05);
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
  }

  enterPhase(nextPhase) {
    if (this.phase === nextPhase) return;
    this.phase = nextPhase;
    if (!this.context) return;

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
      for (const voice of this.fusionVoices ?? []) this.target(voice.level.gain, .0001, .34);
      this.pointVoices = [this.createTone(45, "sine"), this.createTone(67, "triangle")];
      this.target(this.pointVoices[0].level.gain, .065, .42);
      this.target(this.pointVoices[1].level.gain, .024, .42);
      this.target(this.battleNoise.level.gain, .016, .5);
    } else if (nextPhase === "explosion") {
      this.explosionImpactPlayed = false;
      this.explosionRiserPlayed = false;
      for (const voice of this.pointVoices ?? []) this.target(voice.level.gain, .0001, .18);
      this.target(this.battleLow?.level.gain, .0001, .2);
      this.target(this.battleHigh?.level.gain, .0001, .2);
      this.target(this.battleNoise?.level.gain, .0001, .2);
    } else if (nextPhase === "white" || nextPhase === "morph" || nextPhase === "universe") {
      for (const voice of [...(this.pointVoices ?? []), ...(this.fusionVoices ?? [])]) this.target(voice.level.gain, .0001, nextPhase === "white" ? .4 : .16);
      this.target(this.battleLow?.level.gain, .0001, .16);
      this.target(this.battleHigh?.level.gain, .0001, .16);
      this.target(this.battleNoise?.level.gain, .0001, .16);
    }
  }

  updateBattle(motion, clashPulse, finalRush, states) {
    if (!this.context) return;
    if (motion >= 3 && !this.greenEntryPlayed) {
      this.greenEntryPlayed = true;
      this.playWhoosh(.48, .9);
    }
    if (clashPulse > .56 && !this.impactActive) {
      this.impactActive = true;
      this.playThud(.34 + clashPulse * .22);
      this.playWhoosh(.24, .48);
    } else if (clashPulse < .12) this.impactActive = false;

    const now = this.context.currentTime;
    if (now - this.lastControlTime < .05) return;
    this.lastControlTime = now;
    const speed = (states[0].speed + states[1].speed) * .5;
    const rush = clamp(finalRush, 0, 1);
    this.target(this.battleNoise.filter.frequency, 390 + speed * 390 + rush * 420, .18);
    this.target(this.battleNoise.level.gain, .02 + speed * .025 + rush * .02, .16);
    this.target(this.battleLow.oscillator.frequency, 45 + speed * 13 + rush * 9, .18);
    this.target(this.battleHigh.oscillator.frequency, 71 + speed * 20 + rush * 15, .16);
  }

  updateFusion(progress) {
    if (!this.context || !this.fusionVoices) return;
    const now = this.context.currentTime;
    if (now - this.lastControlTime < .05) return;
    this.lastControlTime = now;
    const p = clamp(progress, 0, 1);
    this.fusionVoices[0].oscillator.frequency.setTargetAtTime(124 - 38 * p, now, .11);
    this.fusionVoices[1].oscillator.frequency.setTargetAtTime(176 - 89 * p, now, .11);
    this.target(this.fusionVoices[0].level.gain, .047 * (1 - p * .55), .14);
    this.target(this.fusionVoices[1].level.gain, .036 * (1 - p * .72), .14);
  }

  updateZeroPoint(progress, motion) {
    if (!this.context || !this.pointVoices) return;
    if (progress > .84 && !this.chargeCuePlayed) {
      this.chargeCuePlayed = true;
      this.playWhoosh(.44, .72);
    }
    const now = this.context.currentTime;
    if (now - this.lastControlTime < .05) return;
    this.lastControlTime = now;
    const p = clamp(progress, 0, 1);
    const pulse = .5 + .5 * Math.sin(motion * (5 + p * 13));
    this.pointVoices[0].oscillator.frequency.setTargetAtTime(43 + p * 22, now, .12);
    this.pointVoices[1].oscillator.frequency.setTargetAtTime(64 + p * 34, now, .12);
    this.target(this.pointVoices[0].level.gain, .035 + p * (.045 + pulse * .045), .12);
    this.target(this.pointVoices[1].level.gain, .015 + p * (.018 + pulse * .018), .12);
    this.target(this.battleNoise.filter.frequency, 380 + p * 980, .18);
    this.target(this.battleNoise.level.gain, .012 + p * (.014 + pulse * .014), .14);
  }

  updateExplosion(progress) {
    if (!this.context) return;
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

  destroy() {
    if (!this.context) return;
    const context = this.context;
    this.context = null;
    if (context.state !== "closed") void context.close().catch(() => {});
  }
}
