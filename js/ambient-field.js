import { CosmicSequenceAudio } from "./cosmic-audio.js";

/** Adaptive procedural color light with bounded rendering and visibility-aware scheduling. */
const BATTLE_DURATION_MS = 11_500;
export const FULL_TRANSITION_DURATION_MS = 23_450;
const BATTLE_SECONDS = BATTLE_DURATION_MS / 1000;
const PINK_BIRTH_SECONDS = 3;
const GREEN_ENTRY_SECONDS = .72;
const FINAL_RUSH_SECONDS = 1.2;
const FINAL_RUSH_START = BATTLE_SECONDS - FINAL_RUSH_SECONDS;
const FIGHT_START = PINK_BIRTH_SECONDS + GREEN_ENTRY_SECONDS;
const FIGHT_BEATS = [0, .08, .17, .27, .36, .45, .53, .62, .7, .79, .9, 1];
const FIGHT_PATHS = [
  [[.41, .5, .52], [.2, .22, .85], [.7, .12, .3], [.93, .48, .75], [.68, .74, .25], [.58, .51, .52], [.1, .9, .28], [.14, .28, .9], [.56, .2, .25], [.38, .71, .55], [.93, .9, .76], [.13, .425, .5]],
  [[.58, .48, .55], [.83, .8, .25], [.3, .92, .78], [.08, .46, .32], [.36, .23, .84], [.58, .51, .52], [.97, .1, .76], [.82, .82, .22], [.48, .61, .8], [.38, .71, .55], [.08, .1, .24], [.87, .575, .5]],
];
const BATTLE_COLORS = [[255, 42, 157], [35, 255, 131]];
const LAVA_GREEN_PINK = [
  [18, 211, 116], [244, 61, 151], [45, 237, 151], [255, 104, 183],
  [95, 235, 133], [199, 61, 171], [32, 170, 144], [241, 130, 164],
  [8, 98, 58], [91, 34, 88], [11, 105, 66], [105, 220, 150], [215, 75, 165],
];
const LAVA_BLUE = [
  [15, 54, 206], [28, 155, 255], [39, 93, 231], [31, 207, 255],
  [69, 129, 255], [12, 118, 212], [17, 74, 180], [75, 224, 255],
  [3, 12, 62], [8, 40, 121], [4, 17, 79], [58, 158, 255], [85, 226, 255],
];
const LIGHTNING_GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smoothStep = value => { const p = clamp(value); return p * p * (3 - 2 * p); };

function seededUnit(a, b, c = 0) {
  const value = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

function sampleFightPath(path, progress, output) {
  const p = clamp(progress);
  let segment = 0;
  while (segment < FIGHT_BEATS.length - 2 && p > FIGHT_BEATS[segment + 1]) segment++;
  const start = FIGHT_BEATS[segment];
  const end = FIGHT_BEATS[segment + 1];
  const amount = clamp((p - start) / (end - start));
  const a = path[Math.max(0, segment - 1)];
  const b = path[segment];
  const c = path[segment + 1];
  const d = path[Math.min(path.length - 1, segment + 2)];
  for (let axis = 0; axis < 3; axis++) {
    output[axis] = .5 * ((2 * b[axis]) + (-a[axis] + c[axis]) * amount + (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * amount * amount + (-a[axis] + 3 * b[axis] - 3 * c[axis] + d[axis]) * amount * amount * amount);
  }
}

export class AmbientField {
  constructor(canvas, { reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d", { alpha: false, desynchronized: true });
    this.vignette = canvas.parentElement?.querySelector(".ambient-vignette") ?? null;
    this.reducedMotion = reducedMotion;
    this.sequenceAudio = new CosmicSequenceAudio();
    this.lowPower = Boolean(navigator.connection?.saveData || (navigator.deviceMemory && navigator.deviceMemory <= 4));
    this.phaseOneSequence = 0;
    this.phaseSequenceStart = 0;
    this.phaseEnergyStart = null;
    this.phaseExplosionStart = null;
    this.phaseExplosionComplete = false;
    this.phaseExplosionWaiters = [];
    this.phaseVisualState = null;
    this.phaseVisualTimestamp = null;
    this.paletteTransition = null;
    this.paletteMode = "green-pink";
    this.phaseOneParticles = Array.from({ length: this.lowPower ? 28 : 54 }, (_, index) => ({
      x: seededUnit(index, 1),
      y: seededUnit(index, 2),
      radius: .55 + seededUnit(index, 3) * 1.65,
      phase: seededUnit(index, 4) * Math.PI * 2,
      hue: index % 2,
    }));
    this.width = 0;
    this.height = 0;
    this.frame = 0;
    this.reducedTransitionFrame = 0;
    this.pausedAt = 0;
    this.lastPaint = null;
    this.running = false;
    this.intensity = 0;
    this.intensityAnimation = null;
    this.renderMode = "ambient";
    this.transitionStart = 0;
    this.chapterTransition = null;
    this.blackHoleTransition = null;
    this.finaleEnergyTrails = [[], []];
    this.finaleEnergyParticles = Array.from({ length: this.lowPower ? 48 : 88 }, () => ({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, lifetime: 1, size: 1, hue: 0 }));
    this.finaleParticleCursor = 0;
    this.finaleParticleLastTime = null;
    this.transitionDuration = reducedMotion ? 2250 : FULL_TRANSITION_DURATION_MS;
    this.battleTrail = [[], []];
    this.battleLastSample = [null, null];
    this.battleStates = [{}, {}];
    this.positionScratch = [new Float64Array(3), new Float64Array(3)];
    this.auraEdgeX = [new Float32Array(56), new Float32Array(56)];
    this.auraEdgeY = [new Float32Array(56), new Float32Array(56)];
    const particleCapacity = this.lowPower ? 28 : 48;
    this.energyParticles = [0, 1].map(() => Array.from({ length: particleCapacity }, () => ({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, lifetime: 1, size: 1 })));
    this.particleCursor = [0, 0];
    this.particleEmission = [0, 0];
    this.particleLastTime = null;
    this.lightningEpoch = [-1, -1];
    this.lightningTemplates = [0, 1].map(() => Array.from({ length: 5 }, (_, bolt) => ({
      angle: bolt * LIGHTNING_GOLDEN_ANGLE,
      length: 1,
      jitter: new Float32Array(8),
      branches: Array.from({ length: 2 }, (_, branch) => ({
        segment: branch ? 5 : 2,
        angle: 0,
        length: 1,
        jitter: new Float32Array(5),
      })),
    })));
    this.lightningX = [new Float32Array(8), new Float32Array(8)];
    this.lightningY = [new Float32Array(8), new Float32Array(8)];
    this.visible = !document.hidden;
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.onVisibilityChange = () => this.updateVisibility();
    document.addEventListener("visibilitychange", this.onVisibilityChange);
    this.resize();
  }

  runAudio(method, first, second, third, fourth) {
    try {
      const audio = this.sequenceAudio;
      const result = audio?.[method]?.(first, second, third, fourth);
      result?.catch?.(() => audio?.disable?.());
    } catch {
      try { this.sequenceAudio?.disable?.(); } catch {}
    }
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const mobile = window.matchMedia("(max-width: 700px)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, this.lowPower ? 1.6 : 2);
    const baseScale = this.lowPower ? (mobile ? .58 : .68) : (mobile ? .72 : .85);
    const pixelBudget = this.lowPower ? 420_000 : 960_000;
    const budgetScale = Math.sqrt(pixelBudget / (rect.width * rect.height));
    const scale = Math.min(dpr * baseScale, budgetScale);
    const width = Math.max(1, Math.round(rect.width * scale));
    const height = Math.max(1, Math.round(rect.height * scale));

    if (width === this.width && height === this.height) return;
    this.width = width;
    this.height = height;
    this.canvas.width = width;
    this.canvas.height = height;
    this.context.imageSmoothingEnabled = true;
    this.context.imageSmoothingQuality = "high";
    this.paint(performance.now());
  }

  prepare() {
    // Paint the still frame before the field is revealed.
    return new Promise(resolve => requestAnimationFrame(resolve));
  }

  start() {
    if (this.reducedMotion || this.running) return;
    this.running = true;
    this.visible = !document.hidden;
    this.scheduleNextFrame();
  }

  setIntensity(intensity) {
    this.intensity = Math.min(1, Math.max(0, intensity));
    this.intensityAnimation = null;
    this.paint(performance.now());
  }

  reveal(duration = 1500) {
    this.renderMode = "ambient";
    const now = performance.now();
    const from = this.getIntensity(now);
    this.intensityAnimation = { from, to: 1, start: now, duration: this.reducedMotion ? 450 : duration };
    if (this.reducedMotion) {
      const fade = timestamp => {
        this.paint(timestamp);
        if (this.intensityAnimation) requestAnimationFrame(fade);
      };
      requestAnimationFrame(fade);
      return;
    }
    this.start();
    this.paint(now);
  }

  startWelcomeTransition() {
    this.renderMode = "transition";
    this.transitionStart = performance.now();
    this.transitionDuration = this.reducedMotion ? 2250 : FULL_TRANSITION_DURATION_MS;
    this.intensityAnimation = null;
    this.runAudio("start");
    this.vignette?.style.removeProperty("opacity");
    this.battleTrail = [[], []];
    this.battleLastSample = [null, null];
    this.particleCursor[0] = this.particleCursor[1] = 0;
    this.particleEmission[0] = this.particleEmission[1] = 0;
    this.particleLastTime = null;
    this.lightningEpoch[0] = this.lightningEpoch[1] = -1;
    for (const pool of this.energyParticles) for (const particle of pool) particle.active = false;
    const completion = new Promise(resolve => { this.transitionResolve = resolve; });
    if (this.reducedMotion) {
      this.scheduleReducedTransitionFrame();
      return completion;
    }
    this.start();
    this.paint(this.transitionStart);
    return completion;
  }

  startLavaField() {
    this.renderMode = "lava";
    this.intensity = 1;
    this.intensityAnimation = null;
    if (!this.reducedMotion) this.start();
    this.paint(performance.now());
  }

  setPhaseOneSequence(sequence) {
    const next = String(sequence || "");
    if (!next || next === this.phaseOneSequence) return;
    this.phaseOneSequence = next;
    const now = performance.now();
    this.phaseSequenceStart = now;
    if (next === "zero-point") {
      this.phaseEnergyStart = now;
      this.phaseExplosionStart = null;
    }
    if (next === "origin-explosion") {
      this.phaseExplosionStart = null;
      this.phaseExplosionComplete = false;
    }
    if (next === "origin-explosion" && this.phaseEnergyStart === null) this.phaseEnergyStart = now - 9500;
    if (next === "world-reveal") {
      this.phaseEnergyStart = null;
      this.phaseExplosionStart = null;
    }
    const audioPhase = { fusion: "fusion", "zero-point": "zero-point", "world-reveal": "universe" }[next];
    if (audioPhase) this.runAudio("enterPhase", audioPhase);
    if (next === "world-reveal") this.setLavaPalette("green-pink", 0);
    if (this.reducedMotion) this.paint(performance.now());
    else this.start();
  }

  getLavaPalette(timestamp) {
    const transition = this.paletteTransition;
    if (!transition) return this.paletteMode === "blue" ? LAVA_BLUE : LAVA_GREEN_PINK;
    const progress = Math.min(1, Math.max(0, (timestamp - transition.start) / transition.duration));
    const eased = progress * progress * (3 - 2 * progress);
    const palette = transition.from.map((color, index) => color.map((channel, component) =>
      Math.round(channel + (transition.to[index][component] - channel) * eased)));
    if (progress === 1) {
      this.paletteMode = transition.target;
      this.paletteTransition = null;
      return this.paletteMode === "blue" ? LAVA_BLUE : LAVA_GREEN_PINK;
    }
    return palette;
  }

  setLavaPalette(target, duration) {
    const now = performance.now();
    const current = this.getLavaPalette(now).map(color => [...color]);
    this.paletteMode = target === "blue" ? "blue" : "green-pink";
    if (!duration) {
      this.paletteTransition = null;
      return;
    }
    this.paletteTransition = {
      from: current,
      to: (target === "blue" ? LAVA_BLUE : LAVA_GREEN_PINK).map(color => [...color]),
      target: this.paletteMode,
      start: now,
      duration,
    };
  }

  waitForPhaseOneExplosion() {
    if (this.phaseExplosionComplete) return Promise.resolve(true);
    return new Promise(resolve => this.phaseExplosionWaiters.push(resolve));
  }

  startPhaseTwoChapterTransition() {
    if (this.chapterTransition) return this.chapterTransition.completion;
    const now = performance.now();
    const transition = {
      start: now,
      blackout: this.reducedMotion ? 450 : 1250,
      darkness: this.reducedMotion ? 220 : 520,
      blueReveal: this.reducedMotion ? 700 : 1750,
      settle: this.reducedMotion ? 500 : 2600,
      completion: null,
      resolve: null,
    };
    transition.completion = new Promise(resolve => { transition.resolve = resolve; });
    this.chapterTransition = transition;
    this.paletteTransition = null;
    this.paletteMode = "green-pink";
    this.phaseOneSequence = null;
    this.phaseExplosionComplete = false;
    this.vignette?.style.removeProperty("opacity");
    this.lastPaint = null;
    if (this.reducedMotion) this.scheduleReducedTransitionFrame();
    else this.start();
    this.paint(now);
    return transition.completion;
  }

  completePhaseOneExplosion() {
    if (this.phaseExplosionComplete) return;
    this.phaseExplosionComplete = true;
    const waiters = this.phaseExplosionWaiters.splice(0);
    for (const resolve of waiters) resolve(true);
  }

  playUiPop() { this.runAudio("playUiPop"); }

  prepareAudio() { return this.sequenceAudio.prepare(); }

  getIntensity(timestamp) {
    const animation = this.intensityAnimation;
    if (!animation) return this.intensity;
    const progress = Math.min(1, Math.max(0, (timestamp - animation.start) / animation.duration));
    const eased = (1 - Math.cos(Math.PI * progress)) / 2;
    const intensity = animation.from + (animation.to - animation.from) * eased;
    if (progress === 1) {
      this.intensity = animation.to;
      this.intensityAnimation = null;
    }
    return intensity;
  }

  scheduleNextFrame() {
    if (!this.running || !this.visible || this.frame) return;
    const targetInterval = 1000 / (this.lowPower ? 30 : 60);
    this.frame = requestAnimationFrame(timestamp => {
      this.frame = 0;
      if (!this.running || !this.visible) return;
      if (this.lastPaint === null || timestamp - this.lastPaint >= targetInterval - .25) {
        this.paint(timestamp);
        this.lastPaint = timestamp;
      }
      this.scheduleNextFrame();
    });
  }

  updateVisibility() {
    this.visible = !document.hidden;
    this.runAudio("setVisible", this.visible);
    if (!this.visible) {
      this.pausedAt = performance.now();
      if (this.frame) cancelAnimationFrame(this.frame);
      if (this.reducedTransitionFrame) cancelAnimationFrame(this.reducedTransitionFrame);
      this.frame = 0;
      this.reducedTransitionFrame = 0;
      return;
    }
    if (this.pausedAt) {
      const pausedDuration = performance.now() - this.pausedAt;
      if (this.renderMode === "transition") this.transitionStart += pausedDuration;
      if (this.chapterTransition) this.chapterTransition.start += pausedDuration;
      if (this.blackHoleTransition) this.blackHoleTransition.start += pausedDuration;
      if (this.phaseOneSequence) {
        this.phaseSequenceStart += pausedDuration;
        if (this.phaseEnergyStart !== null) this.phaseEnergyStart += pausedDuration;
        if (this.phaseExplosionStart !== null) this.phaseExplosionStart += pausedDuration;
      }
    }
    this.pausedAt = 0;
    this.lastPaint = null;
    if (this.reducedMotion && (this.renderMode === "transition" || this.chapterTransition || this.blackHoleTransition)) this.scheduleReducedTransitionFrame();
    this.scheduleNextFrame();
  }

  scheduleReducedTransitionFrame() {
    if (!this.visible || this.reducedTransitionFrame || (this.renderMode !== "transition" && !this.chapterTransition && !this.blackHoleTransition)) return;
    this.reducedTransitionFrame = requestAnimationFrame(timestamp => {
      this.reducedTransitionFrame = 0;
      this.paint(timestamp);
      if (this.renderMode === "transition" || this.chapterTransition || (this.blackHoleTransition && this.blackHoleTransition.stage !== "black")) {
        this.scheduleReducedTransitionFrame();
      }
    });
  }

  paint(timestamp) {
    const ctx = this.context;
    const w = this.width;
    const h = this.height;
    if (!ctx || !w || !h) return;

    if (this.renderMode === "transition" || this.renderMode === "lava") {
      this.paintLavaAndTransition(timestamp);
      return;
    }

    const intensity = this.getIntensity(timestamp);
    const motion = this.reducedMotion ? 0 : timestamp / 1000;
    const balance = this.reducedMotion ? .5 : (Math.sin(motion * .15 - .8) + 1) / 2;
    const green = [68, 202, 128];
    const pink = [239, 112, 176];
    const mix = (a, b, amount) => a.map((channel, index) => Math.round(channel * (1 - amount) + b[index] * amount));
    const greenTint = mix(green, [154, 224, 183], balance * .3);
    const pinkTint = mix(pink, [222, 155, 194], (1 - balance) * .3);

    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = `rgb(${Math.round(16 * intensity)}, ${Math.round(23 * intensity)}, ${Math.round(19 * intensity)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "screen";

    const minSide = Math.min(w, h);
    const maxSide = Math.max(w, h);
    const lights = [
      { color: greenTint, radius: .78, phase: .1, speed: .22, stretch: 1.18, weight: (.39 + balance * .15) * intensity },
      { color: pinkTint, radius: .76, phase: 2.1, speed: .19, stretch: .84, weight: (.38 + (1 - balance) * .15) * intensity },
      { color: greenTint, radius: .62, phase: 3.8, speed: .17, stretch: .9, weight: (.22 + balance * .1) * intensity },
      { color: pinkTint, radius: .64, phase: 5.4, speed: .24, stretch: 1.22, weight: (.23 + (1 - balance) * .1) * intensity },
      { color: mix(green, pink, .5), radius: .91, phase: 4.5, speed: .14, stretch: 1.02, weight: .2 * intensity },
      { color: mix(green, pink, .28 + balance * .42), radius: .57, phase: .9, speed: .2, stretch: .78, weight: .18 * intensity },
    ];

    for (const light of lights) {
      const phase = motion * light.speed + light.phase;
      const x = (.5 + Math.sin(phase) * .29 + Math.sin(phase * .47 + light.phase) * .055) * w;
      const y = (.5 + Math.cos(phase * .79) * .27 + Math.sin(phase * .53 + light.phase * .7) * .055) * h;
      const radius = minSide * light.radius * (1 + Math.sin(phase * .72 + light.phase) * .16);
      const [r, g, b] = light.color;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(phase * .31) * .16);
      ctx.scale(light.stretch + Math.sin(phase * .61) * .12, .88 + Math.cos(phase * .58) * .1);
      const gradient = ctx.createRadialGradient(0, 0, radius * .025, 0, 0, radius);
      gradient.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${light.weight})`);
      gradient.addColorStop(.42, `rgba(${r}, ${g}, ${b}, ${light.weight * .56})`);
      gradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.fillStyle = gradient;
      ctx.fillRect(-maxSide, -maxSide, maxSide * 2, maxSide * 2);
      ctx.restore();
    }

    ctx.globalCompositeOperation = "screen";
    const glintX = w * (.5 + Math.sin(motion * .035) * .06);
    const glintY = h * (.34 + Math.cos(motion * .041) * .045);
    const glint = ctx.createRadialGradient(glintX, glintY, 0, glintX, glintY, minSide * .48);
    glint.addColorStop(0, `rgba(255, 255, 255, ${.055 * intensity})`);
    glint.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = glint;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "source-over";
  }

  paintLavaAndTransition(timestamp) {
    const ctx = this.context;
    const w = this.width;
    const h = this.height;
    const minSide = Math.min(w, h);
    const t = this.renderMode === "transition" ? Math.max(0, timestamp - this.transitionStart) : timestamp - this.transitionStart;
    const reduced = this.reducedMotion;
    const blackout = reduced ? 450 : 1000;
    const darknessHold = reduced ? 250 : 400;
    const battle = reduced ? 0 : BATTLE_DURATION_MS;
    const fusion = reduced ? 0 : 1_800;
    const zeroPoint = reduced ? 0 : 3_000;
    const blast = reduced ? 750 : 1_400;
    const whiteHold = reduced ? 70 : 2_700;
    const morph = reduced ? 730 : 1650;
    const blastEnd = blackout + darknessHold + battle + fusion + zeroPoint + blast;
    const morphStart = blastEnd + whiteHold;
    const lavaStart = morphStart + morph;
    const ease = value => { const p = Math.max(0, Math.min(1, value)); return p * p * (3 - 2 * p); };

    if (this.blackHoleTransition) {
      this.paintBlackHoleTransition(timestamp);
      return;
    }

    if (this.renderMode === "transition" && t >= lavaStart) {
      this.runAudio("enterPhase", "universe");
      this.renderMode = "lava";
      this.transitionStart = timestamp;
      this.intensity = 1;
      this.vignette?.style.removeProperty("opacity");
      this.paintLavaAndTransition(timestamp);
      this.transitionResolve?.();
      this.transitionResolve = null;
      return;
    }

    if (this.renderMode === "lava") {
      if (!this.phaseOneSequence) this.runAudio("enterPhase", "universe");
      if (this.chapterTransition) {
        const transition = this.chapterTransition;
        const elapsed = Math.max(0, timestamp - transition.start);
        const ease = value => { const p = clamp(value); return p * p * (3 - 2 * p); };
        ctx.globalCompositeOperation = "source-over";
        if (elapsed < transition.blackout) {
          const palette = this.getLavaPalette(timestamp);
          this.drawLava(timestamp / 1000, 1, palette);
          ctx.fillStyle = `rgba(0,0,0,${ease(elapsed / transition.blackout)})`;
          ctx.fillRect(0, 0, w, h);
        } else if (elapsed < transition.blackout + transition.darkness) {
          ctx.fillStyle = "#000";
          ctx.fillRect(0, 0, w, h);
        } else if (elapsed < transition.blackout + transition.darkness + transition.blueReveal) {
          this.paletteMode = "blue";
          this.paletteTransition = null;
          this.drawLava(timestamp / 1000, 1, LAVA_BLUE);
          const reveal = ease((elapsed - transition.blackout - transition.darkness) / transition.blueReveal);
          ctx.fillStyle = `rgba(0,0,0,${1 - reveal})`;
          ctx.fillRect(0, 0, w, h);
        } else {
          this.paletteMode = "blue";
          this.paletteTransition = null;
          this.drawLava(timestamp / 1000, 1, LAVA_BLUE);
          if (elapsed >= transition.blackout + transition.darkness + transition.blueReveal + transition.settle) {
            this.chapterTransition = null;
            this.runAudio("enterPhase", "universe");
            transition.resolve?.();
          }
        }
        ctx.globalCompositeOperation = "source-over";
        return;
      }
      ctx.globalCompositeOperation = "source-over";
      const palette = this.getLavaPalette(timestamp);
      const base = palette[8];
      ctx.fillStyle = `rgb(${base.join(",")})`;
      ctx.fillRect(0, 0, w, h);
      this.drawLava(timestamp / 1000, 1, palette);
      if (this.phaseOneSequence) this.drawPhaseOne(timestamp / 1000, timestamp);
      return;
    }

    const motion = reduced ? 0 : timestamp / 1000;
    ctx.globalCompositeOperation = "source-over";

    if (t < blackout) {
      this.runAudio("enterPhase", "blackout");
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, w, h);
      return;
    }

    const elapsed = t - blackout - darknessHold;
    if (elapsed < 0) {
      this.runAudio("enterPhase", "blackout");
      return;
    }
    if (elapsed < battle) {
      this.runAudio("enterPhase", "battle");
      const progress = elapsed / battle;
      ctx.fillStyle = "rgba(0,0,0,.34)";
      ctx.fillRect(0, 0, w, h);
      this.drawEnergyBattle(progress, elapsed / 1000);
      return;
    }

    if (reduced && elapsed < blast) {
      this.runAudio("enterPhase", "explosion");
      this.runAudio("updateExplosion", elapsed / blast);
      this.drawBigBang(elapsed / blast);
      return;
    }

    if (!reduced && elapsed < battle + fusion) {
      const progress = (elapsed - battle) / fusion;
      const motion = elapsed / 1000;
      this.runAudio("enterPhase", "fusion");
      this.runAudio("updateFusion", progress);
      this.drawEnergyFusion(progress, motion);
      return;
    }

    if (!reduced && elapsed < battle + fusion + zeroPoint) {
      const progress = (elapsed - battle - fusion) / zeroPoint;
      const motion = elapsed / 1000;
      this.runAudio("enterPhase", "zero-point");
      this.runAudio("updateZeroPoint", progress, motion);
      this.drawZeroPoint(progress, motion);
      return;
    }

    if ((!reduced && elapsed < battle + fusion + zeroPoint + blast) || (reduced && elapsed >= blast)) {
      const progress = reduced ? 1 : (elapsed - battle - fusion - zeroPoint) / blast;
      const motion = reduced ? 0 : elapsed / 1000;
      this.runAudio("enterPhase", "explosion");
      this.runAudio("updateExplosion", progress);
      if (!reduced && !this.vignette?.style.opacity) this.vignette?.style.setProperty("opacity", "0");
      if (reduced) this.drawBigBang(progress);
      else this.drawZeroPointExplosion(progress, motion);
      return;
    }

    if (t < morphStart) {
      this.runAudio("enterPhase", "white");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, w, h);
      return;
    }

    this.vignette?.style.removeProperty("opacity");
    this.runAudio("enterPhase", "morph");
    const reveal = ease((t - morphStart) / morph);
    ctx.fillStyle = "#020504";
    ctx.fillRect(0, 0, w, h);
    this.drawLava(motion);
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = `rgba(255,255,255,${1 - reveal})`;
    ctx.fillRect(0, 0, w, h);
  }

  beginBlackHoleTransition() {
    this.renderMode = "lava";
    this.paletteMode = "blue";
    this.paletteTransition = null;
    this.blackHoleTransition = { stage: "arrival", start: performance.now(), duration: 1 };
    this.finaleEnergyTrails = [[], []];
    this.finaleParticleLastTime = null;
    for (const particle of this.finaleEnergyParticles) particle.active = false;
    if (this.reducedMotion) this.scheduleReducedTransitionFrame();
    else this.start();
    this.paint(performance.now());
  }

  setBlackHoleTransitionStage(stage, duration = 1) {
    if (!this.blackHoleTransition) this.beginBlackHoleTransition();
    this.blackHoleTransition.stage = stage;
    this.blackHoleTransition.start = performance.now();
    this.blackHoleTransition.duration = Math.max(1, Number(duration) || 1);
    if (stage === "consuming-view" || stage === "black") {
      this.paint(performance.now());
      this.running = false;
      if (this.frame) cancelAnimationFrame(this.frame);
      if (this.reducedTransitionFrame) cancelAnimationFrame(this.reducedTransitionFrame);
      this.frame = 0;
      this.reducedTransitionFrame = 0;
      return;
    }
    if (this.reducedMotion) this.scheduleReducedTransitionFrame();
  }

  paintBlackHoleTransition(timestamp) {
    const ctx = this.context;
    const w = this.width;
    const h = this.height;
    const state = this.blackHoleTransition;
    if (!ctx || !state || !w || !h) return;

    const elapsed = Math.max(0, timestamp - state.start);
    const progress = clamp(elapsed / state.duration);
    const ease = value => { const p = clamp(value); return p * p * (3 - 2 * p); };
    const eased = ease(progress);
    const stage = state.stage;
    const motion = this.reducedMotion ? 0 : timestamp / 1000;

    if (stage === "consuming-view" || stage === "black") {
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#01020a";
      ctx.fillRect(0, 0, w, h);
      return;
    }

    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#01020a";
    ctx.fillRect(0, 0, w, h);
    if (stage === "absorbing-universe") {
      this.drawBlueSurfaceAbsorption(timestamp, eased);
      this.drawGravityStreams(timestamp, eased);
    } else {
      // The blue world remains intact while the ten memories fall inward.
      // Only its liquid texture ripples; the viewport and canvas stay fixed.
      const agitation = stage === "absorbing-cards" ? .7 + eased * .35 : 0;
      this.drawLava(motion, 1, LAVA_BLUE, agitation);
    }

    if (stage === "arrival" || stage === "fusion" || stage === "charge") {
      this.drawFinaleEnergies(stage, progress, motion, timestamp);
    } else if (stage === "explosion") {
      this.drawFinaleExplosion(progress, motion);
    }
    ctx.globalCompositeOperation = "source-over";
  }

  drawGravityStreams(timestamp, fold) {
    const ctx = this.context;
    const w = this.width;
    const h = this.height;
    const minSide = Math.min(w, h);
    const motion = this.reducedMotion ? 0 : timestamp / 1000;
    const cx = w * .5;
    const cy = h * .5;
    const count = this.lowPower ? 8 : 14;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.lineCap = "round";
    for (let index = 0; index < count; index++) {
      const angle = index / count * Math.PI * 2 + motion * (.08 + fold * .12);
      const radius = minSide * (.34 + seededUnit(index, 51) * .52);
      const bend = Math.sin(motion * .7 + index * 2.4) * minSide * (.018 + fold * .055);
      const sx = cx + Math.cos(angle) * radius * (w / minSide);
      const sy = cy + Math.sin(angle) * radius * (h / minSide);
      const tx = cx + Math.cos(angle + Math.PI * .34) * bend;
      const ty = cy + Math.sin(angle + Math.PI * .34) * bend;
      const gradient = ctx.createLinearGradient(sx, sy, cx, cy);
      const blue = index % 2 ? "80,174,255" : "102,218,255";
      gradient.addColorStop(0, `rgba(${blue},0)`);
      gradient.addColorStop(.42, `rgba(${blue},${.06 + fold * .11})`);
      gradient.addColorStop(.78, `rgba(${index % 2 ? "193,126,255" : "80,225,230"},${.12 + fold * .24})`);
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(tx, ty, cx, cy);
      ctx.strokeStyle = gradient;
      ctx.lineWidth = minSide * (.002 + fold * .004) * (.6 + seededUnit(index, 52));
      ctx.shadowColor = index % 2 ? "#75bfff" : "#8ff5ef";
      ctx.shadowBlur = minSide * (.012 + fold * .022);
      ctx.stroke();
    }
    const lensRadius = minSide * (.08 + fold * .31);
    const lens = ctx.createRadialGradient(cx, cy, lensRadius * .25, cx, cy, lensRadius);
    lens.addColorStop(0, `rgba(136,210,255,${.045 + fold * .09})`);
    lens.addColorStop(.24, `rgba(94,187,255,${.07 + fold * .13})`);
    lens.addColorStop(.62, `rgba(157,111,255,${.035 + fold * .065})`);
    lens.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = lens;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  drawBlueSurfaceAbsorption(timestamp, progress) {
    const ctx = this.context;
    const w = this.width;
    const h = this.height;
    const diagonal = Math.hypot(w, h);
    const cx = w * .5;
    const cy = h * .5;
    const motion = this.reducedMotion ? 0 : timestamp / 1000;
    const p = clamp(progress);
    const minSide = Math.min(w, h);
    const vertices = this.lowPower ? 64 : 96;
    // Keep the liquid mask beyond the farthest corner at progress zero.
    // The old .62×diagonal radius, combined with the wave troughs, exposed
    // rectangular blue remnants along the lower viewport corners.
    const radius = diagonal * (.86 * (1 - p) + .006);
    const alpha = p > .9 ? 1 - clamp((p - .9) / .1) : 1;

    // The empty space is revealed as the blue lava itself retracts into the
    // singularity. An irregular liquid edge replaces the former black overlay.
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#01020a";
    ctx.fillRect(0, 0, w, h);
    ctx.beginPath();
    for (let index = 0; index <= vertices; index++) {
      const angle = index / vertices * Math.PI * 2;
      const wave = 1
        + .13 * Math.sin(angle * 5 + motion * .8)
        + .075 * Math.sin(angle * 9 - motion * .51 + 1.7)
        + .043 * Math.sin(angle * 15 + motion * .38)
        + .025 * Math.sin(angle * 23 - motion * .22);
      const contourRadius = Math.max(0, radius * wave);
      const x = cx + Math.cos(angle) * contourRadius;
      const y = cy + Math.sin(angle) * contourRadius;
      if (!index) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.clip();
    ctx.globalAlpha = alpha;
    const squeeze = .96 - p * .42;
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(motion * .27) * p * .095);
    ctx.scale(squeeze * (1 + Math.sin(motion * .31) * p * .045), squeeze * (.92 + Math.cos(motion * .24) * p * .06));
    ctx.translate(-cx, -cy);
    this.drawLava(motion, 1, LAVA_BLUE);
    ctx.restore();

    // Blue current filaments stay attached to the retreating liquid boundary,
    // stretch toward the hole and narrow as the available surface contracts.
    if (p > .045 && alpha > .02) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = alpha;
      ctx.lineCap = "round";
      const streams = this.lowPower ? 8 : 12;
      const currentRadius = Math.max(minSide * .02, radius * .9);
      for (let index = 0; index < streams; index++) {
        const seed = seededUnit(index, 91);
        const angle = index / streams * Math.PI * 2 + Math.sin(motion * .34 + index * 1.9) * .12;
        const outer = currentRadius * (.72 + seed * .3);
        const bend = Math.sin(motion * .62 + index * 2.7) * minSide * (.018 + p * .07);
        const sx = cx + Math.cos(angle) * outer;
        const sy = cy + Math.sin(angle) * outer;
        const ex = cx + Math.cos(angle + Math.PI) * minSide * (.008 + p * .06);
        const ey = cy + Math.sin(angle + Math.PI) * minSide * (.008 + p * .06);
        const controlX = cx + Math.cos(angle) * outer * .56 - Math.sin(angle) * bend;
        const controlY = cy + Math.sin(angle) * outer * .56 + Math.cos(angle) * bend;
        const current = ctx.createLinearGradient(sx, sy, ex, ey);
        current.addColorStop(0, `rgba(73,171,255,${.18 + (1 - p) * .34})`);
        current.addColorStop(.55, `rgba(55,136,250,${.12 + p * .3})`);
        current.addColorStop(1, `rgba(160,226,255,${.16 + p * .37})`);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(controlX, controlY, ex, ey);
        ctx.strokeStyle = current;
        ctx.lineWidth = minSide * (.002 + p * (.004 + seed * .006));
        ctx.shadowColor = "rgba(65,151,255,.68)";
        ctx.shadowBlur = minSide * (.008 + p * .017);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawFinaleExplosion(progress, motion) {
    const ctx = this.context;
    const w = this.width;
    const h = this.height;
    const minSide = Math.min(w, h);
    const cx = w * .5;
    const cy = h * .5;
    const p = clamp(progress);
    const expand = clamp(p / .48);
    const collapse = clamp((p - .48) / .52);
    const smooth = value => value * value * (3 - 2 * value);
    const outer = minSide * (.035 + smooth(expand) * 1.34) * (1 - smooth(collapse) * .78);
    const inner = minSide * (.012 + smooth(collapse) * .16);
    const pulse = 1 - p * .58;
    if (p < .2) {
      const compression = p / .2;
      const chargePulse = Math.sin(motion * 11) * .008;
      const separation = minSide * (.004 + Math.sin(motion * 9.4) * .005) * (1 - smooth(compression));
      const auraBase = minSide * (.136 + chargePulse - compression * .086);
      const auraOpacity = 1 - smooth(compression) * .9;
      const instabilityWobble = 1 + Math.sin(motion * 8.4) * .135;
      this.drawEnergyAura(cx - separation, cy, auraBase * instabilityWobble, motion, 0, [255, 74, 181], .96 + compression * .04, 1, 0, 1.8, 1.6, auraOpacity);
      const greenWobble = 1 + Math.sin(motion * 8.4 + 1) * .135;
      this.drawEnergyAura(cx + separation, cy, auraBase * greenWobble, motion, 1, [77, 255, 169], .96 + compression * .04, -1, 0, 1.8, 1.6, auraOpacity);
    }
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const glow = ctx.createRadialGradient(cx, cy, inner * .2, cx, cy, Math.max(inner, outer * .9));
    glow.addColorStop(0, `rgba(255,255,255,${.88 * pulse})`);
    glow.addColorStop(.12, `rgba(255,246,255,${.72 * pulse})`);
    glow.addColorStop(.31, `rgba(255,91,189,${.45 * (1 - collapse)})`);
    glow.addColorStop(.58, `rgba(78,255,177,${.37 * (1 - collapse)})`);
    glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    for (let ring = 0; ring < 3; ring++) {
      const offset = ring * .15;
      const ringProgress = clamp((expand - offset) / (1 - offset));
      const radius = minSide * (.035 + smooth(ringProgress) * 1.28) * (1 - smooth(collapse) * (.68 + ring * .08));
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${ring === 1 ? "99,255,190" : ring === 2 ? "255,118,207" : "255,255,255"},${.82 * (1 - p * .42)})`;
      ctx.lineWidth = minSide * (.004 + (1 - ring * .22) * .009) * (1 - collapse * .48);
      ctx.shadowColor = ring === 1 ? "#7dffc7" : ring === 2 ? "#ff7ac8" : "#fff";
      ctx.shadowBlur = minSide * (.035 + (1 - p) * .025);
      ctx.stroke();
    }

    const rays = this.lowPower ? 24 : 38;
    for (let index = 0; index < rays; index++) {
      const angle = index / rays * Math.PI * 2 + Math.sin(motion * .8 + index) * .022;
      const start = inner * (.8 + seededUnit(index, 81) * .6);
      const reach = minSide * (.14 + expand * 1.16) * (.72 + seededUnit(index, 82) * .48) * (1 - collapse * .62);
      const bend = Math.sin(motion * .7 + index * 2.3) * minSide * (.012 + (1 - p) * .022);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * start, cy + Math.sin(angle) * start);
      ctx.quadraticCurveTo(cx + Math.cos(angle) * reach * .54 - Math.sin(angle) * bend, cy + Math.sin(angle) * reach * .54 + Math.cos(angle) * bend, cx + Math.cos(angle) * reach, cy + Math.sin(angle) * reach);
      ctx.strokeStyle = `rgba(${index % 2 ? "255,125,208" : "113,255,187"},${.28 * (1 - p * .72)})`;
      ctx.lineWidth = minSide * (.0015 + (index % 4) * .00065);
      ctx.shadowColor = index % 2 ? "#ff7ac8" : "#73ffbb";
      ctx.shadowBlur = minSide * .018;
      ctx.stroke();
    }

    if (collapse > 0) {
      const coreRadius = minSide * (.008 + smooth(collapse) * .104);
      ctx.globalCompositeOperation = "source-over";
      const core = ctx.createRadialGradient(cx, cy, coreRadius * .25, cx, cy, coreRadius * 1.85);
      core.addColorStop(0, "#000");
      core.addColorStop(.56, "rgba(0,0,4,.98)");
      core.addColorStop(.78, `rgba(255,255,255,${.62 * (1 - collapse)})`);
      core.addColorStop(.88, `rgba(96,255,190,${.24 * (1 - collapse)})`);
      core.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy, coreRadius * 1.85, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawFinaleEnergies(stage, progress, motion, timestamp) {
    const ctx = this.context;
    const w = this.width;
    const h = this.height;
    const minSide = Math.min(w, h);
    const ease = value => { const p = clamp(value); return p * p * (3 - 2 * p); };
    const p = ease(progress);
    let separation = minSide * .09;
    let radius = minSide * .074;
    let instability = 0;
    if (stage === "arrival") separation = 0;
    if (stage === "fusion") {
      const fusion = ease(progress);
      separation = w * (.08 * (1 - fusion));
      radius = minSide * (.074 + .034 * fusion);
    }
    if (stage === "charge") {
      instability = progress;
      separation = minSide * instability * (.004 + Math.sin(motion * (2.4 + instability * 7)) * .005);
      radius = minSide * (.108 + .028 * instability + Math.sin(motion * (3 + instability * 8)) * .008 * instability);
    }
    const y = h * .5 + Math.sin(motion * .63) * minSide * .018;
    const centers = stage === "arrival"
      ? [(-radius * 1.8) + (w * .42 + radius * 1.8) * p, w + radius * 1.8 + (w * .58 - (w + radius * 1.8)) * p]
      : [w * .5 - separation, w * .5 + separation];
    const colors = [[255, 74, 181], [77, 255, 169]];
    const delta = this.finaleParticleLastTime === null ? 0 : clamp((timestamp - this.finaleParticleLastTime) / 1000, 0, .05);
    this.finaleParticleLastTime = timestamp;
    for (let orb = 0; orb < 2; orb++) {
      const centerX = centers[orb];
      const direction = orb === 0 ? 1 : -1;
      const trail = this.finaleEnergyTrails[orb];
      trail.push({ x: centerX, y: y + Math.sin(motion * 1.7 + orb) * radius * .2 });
      if (trail.length > 26) trail.shift();
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.lineCap = "round";
      for (let i = 1; i < trail.length; i++) {
        const a = trail[i - 1];
        const b = trail[i];
        const life = i / trail.length;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo((a.x + b.x) * .5 + Math.sin(motion * 3 + i) * radius * .28, (a.y + b.y) * .5, b.x, b.y);
        ctx.strokeStyle = `rgba(${colors[orb].join(",")},${life * (.08 + instability * .2)})`;
        ctx.lineWidth = radius * (.05 + life * .3);
        ctx.shadowBlur = radius * .5;
        ctx.shadowColor = `rgb(${colors[orb].join(",")})`;
        ctx.stroke();
      }
      ctx.restore();
      this.drawEnergyAura(centerX, y, radius * (1 + Math.sin(motion * (3.4 + instability * 5) + orb) * (.025 + instability * .11)), motion, orb, colors[orb], .24 + instability * .72, direction, Math.sin(motion + orb) * .16, 1 + instability * .8, instability * 1.6, 1);
    }
    const particleCount = this.lowPower ? 1 : 2;
    for (let n = 0; n < particleCount; n++) {
      const orb = (this.finaleParticleCursor + n) % 2;
      const particle = this.finaleEnergyParticles.find(item => !item.active);
      if (!particle) break;
      const angle = Math.random() * Math.PI * 2;
      const speed = minSide * (.12 + Math.random() * (.2 + instability * .42));
      particle.active = true;
      particle.x = centers[orb] + Math.cos(angle) * radius * (1 + Math.random() * .28);
      particle.y = y + Math.sin(angle) * radius * (1 + Math.random() * .28);
      particle.vx = Math.cos(angle) * speed + (orb ? -1 : 1) * separation * .35;
      particle.vy = Math.sin(angle) * speed;
      particle.life = 0;
      particle.lifetime = .55 + Math.random() * 1.15;
      particle.size = 1 + Math.random() * minSide * .006;
      particle.hue = orb;
    }
    this.finaleParticleCursor = (this.finaleParticleCursor + particleCount) % 2;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const particle of this.finaleEnergyParticles) {
      if (!particle.active) continue;
      particle.life += delta;
      if (particle.life >= particle.lifetime) { particle.active = false; continue; }
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
      const alpha = 1 - particle.life / particle.lifetime;
      ctx.fillStyle = particle.hue ? `rgba(111,255,188,${alpha})` : `rgba(255,127,207,${alpha})`;
      ctx.shadowColor = particle.hue ? "#53ffad" : "#ff64bc";
      ctx.shadowBlur = particle.size * 5;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    if (instability > 0) {
      const pulse = .07 + instability * .25;
      const wave = ctx.createRadialGradient(w * .5, y, radius * .55, w * .5, y, minSide * (.17 + instability * .22));
      wave.addColorStop(0, `rgba(255,255,255,${pulse * .42})`);
      wave.addColorStop(.32, `rgba(255,95,190,${pulse})`);
      wave.addColorStop(.66, `rgba(77,255,169,${pulse * .76})`);
      wave.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = wave;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "source-over";
    }
  }

  drawLava(motion, strength = 1, palette = null, textureWobble = 0) {
    const ctx = this.context;
    const w = this.width;
    const h = this.height;
    const minSide = Math.min(w, h);
    palette ||= this.getLavaPalette(performance.now());
    const colors = palette.slice(0, 8);
    ctx.globalCompositeOperation = "source-over";
    const bed = ctx.createLinearGradient(0, h, w, 0);
    const [bedA, bedMix, bedB] = palette.slice(8, 11);
    bed.addColorStop(0, `rgba(${bedA.join(",")},${strength})`);
    bed.addColorStop(.48, `rgba(${bedMix.join(",")},${strength})`);
    bed.addColorStop(1, `rgba(${bedB.join(",")},${strength})`);
    ctx.fillStyle = bed;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < colors.length; i++) {
      const phase = motion * (.12 + (i % 3) * .035) + i * 1.71;
      const x = (.5 + Math.sin(phase * .73 + i) * .33 + Math.sin(phase * .31) * .12 + Math.sin(motion * 3.2 + i * 1.7) * .006 * textureWobble) * w;
      const y = (.5 + Math.cos(phase * .61 + i * .8) * .31 + Math.sin(phase * .27) * .13 + Math.cos(motion * 2.8 + i * 1.3) * .006 * textureWobble) * h;
      const swell = 1 + Math.sin(phase * .8 + i) * .22 + Math.sin(motion * 3.6 + i * 2.1) * .018 * textureWobble;
      const radius = minSide * (.6 + (i % 3) * .16) * swell;
      const [r, g, b] = colors[i];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(phase * .45) * .8 + Math.sin(motion * 3.1 + i) * .012 * textureWobble);
      ctx.scale(1.05 + Math.sin(phase * .5) * .26, .62 + Math.cos(phase * .38) * .2);
      const gradient = ctx.createRadialGradient(0, 0, radius * .02, 0, 0, radius);
      gradient.addColorStop(0, `rgba(${r},${g},${b},${.82 * strength})`);
      gradient.addColorStop(.32, `rgba(${r},${g},${b},${.48 * strength})`);
      gradient.addColorStop(.72, `rgba(${r},${g},${b},${.18 * strength})`);
      gradient.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
      ctx.restore();
    }
    const center = ctx.createRadialGradient(w * .5, h * .5, 0, w * .5, h * .5, minSide * .8);
    center.addColorStop(0, `rgba(${palette[11].join(",")},${.13 * strength})`);
    center.addColorStop(.42, `rgba(${palette[12].join(",")},${.12 * strength})`);
    center.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = center;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "source-over";
  }

  drawPhaseOne(motion, timestamp) {
    const ctx = this.context;
    const w = this.width;
    const h = this.height;
    const minSide = Math.min(w, h);
    const scene = this.phaseOneSequence;
    if (scene === "phase-one-hook") return;
    const t = this.reducedMotion ? 0 : motion;
    const elapsed = this.reducedMotion ? 10_000 : Math.max(0, timestamp - this.phaseSequenceStart);
    const ease = value => { const p = Math.min(1, Math.max(0, value)); return p * p * (3 - 2 * p); };
    const pink = [255, 82, 184];
    const green = [74, 255, 165];
    const isVoid = ["void", "void-soul-one", "void-soul-two", "approach", "fusion", "zero-point", "origin-explosion"].includes(scene);

    if (scene === "void") {
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = `rgba(0,0,0,${ease(elapsed / (this.reducedMotion ? 450 : 2100))})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (isVoid) {
      ctx.globalCompositeOperation = "source-over";
      if (scene !== "void") {
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, w, h);
      }
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < (this.lowPower ? 22 : 42); i++) {
        const x = seededUnit(i, 17) * w;
        const y = seededUnit(i, 29) * h;
        const glow = .18 + .16 * Math.sin(t * .4 + i * 2.7);
        ctx.fillStyle = `rgba(220,235,255,${glow})`;
        ctx.beginPath();
        ctx.arc(x, y, .7 + seededUnit(i, 31) * 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    let pinkX = w * (.32 + Math.sin(t * .24) * .025);
    let pinkY = h * (.70 + Math.sin(t * .31) * .025);
    let greenX = w * (.68 + Math.sin(t * .21 + 1.8) * .025);
    let greenY = h * (.70 + Math.cos(t * .28 + .7) * .025);
    let radius = minSide * .115;
    let pinkRadius = radius;
    let greenRadius = radius;
    let showPink = true;
    let showGreen = true;
    let opacityPink = 1;
    let opacityGreen = 1;

    if (scene === "void" && this.phaseVisualState) {
      pinkX = this.phaseVisualState[0].x * w;
      pinkY = this.phaseVisualState[0].y * h;
      greenX = this.phaseVisualState[1].x * w;
      greenY = this.phaseVisualState[1].y * h;
      pinkRadius = this.phaseVisualState[0].radius * minSide;
      greenRadius = this.phaseVisualState[1].radius * minSide;
      const fadeOut = 1 - ease(elapsed / (this.reducedMotion ? 450 : 1250));
      opacityPink = opacityGreen = fadeOut;
    }
    if (scene === "first-soul") {
      showGreen = false;
      pinkRadius *= ease(elapsed / (this.reducedMotion ? 450 : 1450));
    }
    if (scene === "second-soul") {
      pinkX = w * .34;
      greenX = w * .66;
      greenRadius *= ease(elapsed / (this.reducedMotion ? 450 : 1650));
      opacityGreen = ease(elapsed / (this.reducedMotion ? 450 : 1250));
    }
    if (scene === "encounter" || scene === "union") {
      const orbit = t * .22;
      pinkX = w * (.5 + Math.cos(orbit) * .21);
      pinkY = h * (.70 + Math.sin(orbit) * .065);
      greenX = w * (.5 + Math.cos(orbit + Math.PI) * .21);
      greenY = h * (.70 + Math.sin(orbit + Math.PI) * .065);
      radius = minSide * (scene === "encounter" ? .096 : .104);
    }
    if (scene === "void-soul-one") {
      showGreen = false;
      pinkRadius *= ease(elapsed / (this.reducedMotion ? 450 : 1700));
    }
    if (scene === "void-soul-two") {
      greenRadius *= ease(elapsed / (this.reducedMotion ? 450 : 1700));
      opacityGreen = ease((elapsed - 350) / (this.reducedMotion ? 250 : 1250));
    }
    if (scene === "approach") {
      const approach = ease(elapsed / (this.reducedMotion ? 450 : 1900));
      pinkX = w * (.3 + .2 * approach);
      greenX = w * (.7 - .2 * approach);
      pinkY = h * (.70 + Math.sin(t * .7) * .02);
      greenY = h * (.70 - Math.sin(t * .7) * .02);
      radius = minSide * (.105 + .025 * approach);
    }
    if (scene === "fusion") {
      const fuse = ease(elapsed / (this.reducedMotion ? 450 : 1600));
      const separation = minSide * (.105 * (1 - fuse));
      pinkX = w * .5 - separation;
      greenX = w * .5 + separation;
      pinkY = greenY = h * .70;
      radius = minSide * (.12 + .045 * fuse);
      pinkRadius = greenRadius = radius;
    }
    if (scene === "zero-point") {
      const pulse = this.reducedMotion ? 0 : Math.sin(t * 4.5) * .01;
      pinkX = w * .5 - minSide * .025;
      greenX = w * .5 + minSide * .025;
      pinkY = greenY = h * .70;
      radius = minSide * (.17 + pulse);
      pinkRadius = greenRadius = radius;
    }

    // Keep both energies as persistent visual bodies across passage changes.
    // Interpolate normalized coordinates so resize/orientation changes stay continuous too.
    const targets = [
      { x: pinkX / w, y: pinkY / h, radius: pinkRadius / minSide, opacity: showPink ? opacityPink : 0 },
      { x: greenX / w, y: greenY / h, radius: greenRadius / minSide, opacity: showGreen ? opacityGreen : 0 },
    ];
    const delta = this.phaseVisualTimestamp === null ? 0 : Math.max(0, Math.min(100, timestamp - this.phaseVisualTimestamp));
    const blend = this.reducedMotion || !this.phaseVisualState ? 1 : 1 - Math.exp(-delta / 190);
    if (!this.phaseVisualState) this.phaseVisualState = targets.map(target => ({ ...target }));
    else {
      for (let index = 0; index < targets.length; index++) {
        const state = this.phaseVisualState[index];
        const target = targets[index];
        state.x += (target.x - state.x) * blend;
        state.y += (target.y - state.y) * blend;
        state.radius += (target.radius - state.radius) * blend;
        state.opacity += (target.opacity - state.opacity) * blend;
      }
    }
    this.phaseVisualTimestamp = timestamp;
    [pinkX, pinkY, pinkRadius, opacityPink] = [
      this.phaseVisualState[0].x * w,
      this.phaseVisualState[0].y * h,
      this.phaseVisualState[0].radius * minSide,
      this.phaseVisualState[0].opacity,
    ];
    [greenX, greenY, greenRadius, opacityGreen] = [
      this.phaseVisualState[1].x * w,
      this.phaseVisualState[1].y * h,
      this.phaseVisualState[1].radius * minSide,
      this.phaseVisualState[1].opacity,
    ];
    showPink = opacityPink > .006 && pinkRadius > 1;
    showGreen = opacityGreen > .006 && greenRadius > 1;

    const souls = {
      pink: { x: pinkX, y: pinkY, radius: pinkRadius, opacity: opacityPink },
      green: { x: greenX, y: greenY, radius: greenRadius, opacity: opacityGreen },
    };
    souls.center = {
      x: (souls.pink.x + souls.green.x) * .5,
      y: (souls.pink.y + souls.green.y) * .5,
      radius: Math.max(souls.pink.radius, souls.green.radius),
    };

    if (scene === "origin-explosion") {
      const chargeDuration = this.reducedMotion ? 450 : 9500;
      const instability = this.reducedMotion ? 1 : clamp((timestamp - (this.phaseEnergyStart ?? timestamp)) / chargeDuration);
      if (instability < 1) {
        this.phaseExplosionStart = null;
        const formation = .72 + .28 * instability;
        this.runAudio("updateZeroPoint", instability, t);
        this.drawZeroPoint(formation, t, souls.center.x, souls.center.y, instability);
        return;
      }
      if (this.phaseExplosionStart === null) {
        this.phaseExplosionStart = this.reducedMotion ? timestamp - 1400 : timestamp;
      }
      this.runAudio("enterPhase", "explosion");
      const duration = this.reducedMotion ? 750 : 1400;
      const blast = this.reducedMotion ? 1 : clamp((timestamp - this.phaseExplosionStart) / duration);
      this.runAudio("updateExplosion", blast);
      this.drawZeroPointExplosion(blast, t, souls.center.x, souls.center.y);
      if (blast >= 1) this.completePhaseOneExplosion();
      return;
    }
    if (scene === "zero-point") {
      const chargeDuration = this.reducedMotion ? 450 : 9500;
      const instability = this.reducedMotion ? 1 : clamp((timestamp - (this.phaseEnergyStart ?? this.phaseSequenceStart)) / chargeDuration);
      const formation = .72 + .28 * instability;
      this.runAudio("updateZeroPoint", instability, t);
      this.drawZeroPoint(formation, t, souls.center.x, souls.center.y, instability);
      return;
    }
    if (scene === "world-reveal") {
      ctx.globalCompositeOperation = "source-over";
      const fade = 1 - ease(elapsed / (this.reducedMotion ? 450 : 2200));
      if (fade > 0) {
        ctx.fillStyle = `rgba(0,0,0,${fade})`;
        ctx.fillRect(0, 0, w, h);
      }
      return;
    }

    if (scene === "phase-one-hook") return;
    ctx.globalCompositeOperation = "lighter";
    if (scene === "encounter" || scene === "union" || scene === "approach" || scene === "fusion") {
      this.drawSoulBridge(souls.pink.x, souls.pink.y, souls.green.x, souls.green.y, minSide, t, 3);
      if (scene === "union" || scene === "fusion") {
        this.drawSharedOrbit(souls.center.x, souls.center.y, minSide, t, 3, souls.center.radius / (minSide * .115));
      }
    }
    if (showPink) this.drawSoulMass(souls.pink.x, souls.pink.y, Math.max(1, souls.pink.radius), t, pink, 0, souls.pink.opacity);
    if (showGreen) this.drawSoulMass(souls.green.x, souls.green.y, Math.max(1, souls.green.radius), t, green, 1, souls.green.opacity);
  }

  drawSoulMass(x, y, radius, motion, color, identity, opacity) {
    const ctx = this.context;
    const [red, green, blue] = color;
    const pulse = this.reducedMotion ? 1 : 1 + Math.sin(motion * (1.3 + identity * .12) + identity * 1.7) * .065;
    const r = radius * pulse;

    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = opacity;
    ctx.shadowColor = `rgba(${red},${green},${blue},.78)`;
    ctx.shadowBlur = r * .8;
    const halo = ctx.createRadialGradient(0, 0, r * .12, 0, 0, r * 2.35);
    halo.addColorStop(0, `rgba(${red},${green},${blue},.32)`);
    halo.addColorStop(.38, `rgba(${red},${green},${blue},.14)`);
    halo.addColorStop(1, `rgba(${red},${green},${blue},0)`);
    ctx.fillStyle = halo;
    ctx.fillRect(-r * 2.4, -r * 2.4, r * 4.8, r * 4.8);

    ctx.shadowBlur = r * .32;
    ctx.beginPath();
    for (let point = 0; point <= 56; point++) {
      const angle = point / 56 * Math.PI * 2;
      const wave = this.reducedMotion ? 0 : Math.sin(angle * 3 + motion * .92 + identity) * .075 + Math.sin(angle * 7 - motion * .67 + identity * 2) * .045 + Math.cos(angle * 5 + motion * .48) * .035;
      const edge = r * (1 + wave);
      const px = Math.cos(angle) * edge * (1 + Math.sin(motion * .18 + identity) * .035);
      const py = Math.sin(angle) * edge * (1 + Math.cos(motion * .2 + identity) * .045);
      if (point === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const body = ctx.createRadialGradient(-r * .26, -r * .34, r * .04, 0, 0, r * 1.1);
    body.addColorStop(0, `rgba(255,255,255,.92)`);
    body.addColorStop(.16, `rgba(${red},${green},${blue},.9)`);
    body.addColorStop(.56, `rgba(${red},${green},${blue},.58)`);
    body.addColorStop(1, `rgba(${red},${green},${blue},.08)`);
    ctx.fillStyle = body;
    ctx.fill();
    ctx.strokeStyle = `rgba(${red},${green},${blue},.84)`;
    ctx.lineWidth = Math.max(1.2, r * .035);
    ctx.stroke();

    ctx.globalAlpha = opacity * .62;
    ctx.lineWidth = Math.max(1, r * .018);
    ctx.strokeStyle = `rgba(255,255,255,.8)`;
    ctx.shadowBlur = r * .35;
    for (let filament = 0; filament < 5; filament++) {
      const angle = filament * 1.256 + motion * (this.reducedMotion ? 0 : .18) * (identity ? -1 : 1);
      const reach = r * (.72 + .12 * Math.sin(motion * .6 + filament));
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * r * .12, Math.sin(angle) * r * .12);
      ctx.quadraticCurveTo(Math.cos(angle + .72) * reach * .58, Math.sin(angle - .55) * reach * .62, Math.cos(angle) * reach, Math.sin(angle) * reach);
      ctx.stroke();
    }

    ctx.globalAlpha = opacity;
    const core = ctx.createRadialGradient(-r * .24, -r * .28, 0, 0, 0, r * .57);
    core.addColorStop(0, "rgba(255,255,255,.94)");
    core.addColorStop(.32, `rgba(${red},${green},${blue},.88)`);
    core.addColorStop(1, `rgba(${red},${green},${blue},0)`);
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, r * .57, 0, Math.PI * 2);
    ctx.fill();

    const particles = this.lowPower ? 12 : 20;
    for (let index = 0; index < particles; index++) {
      const angle = index * 2.399 + motion * (this.reducedMotion ? 0 : .24) * (identity ? -1 : 1);
      const orbit = r * (1.2 + ((index * 7) % 11) * .085);
      const sparkle = .58 + .42 * Math.sin(motion * 1.8 + index * 2.1 + identity);
      ctx.globalAlpha = opacity * sparkle;
      ctx.fillStyle = index % 4 === 0 ? "rgba(255,255,255,.94)" : `rgba(${red},${green},${blue},.9)`;
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * orbit, Math.sin(angle) * orbit, Math.max(.8, r * (.012 + (index % 3) * .004)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawSoulBridge(x1, y1, x2, y2, minSide, motion, sequence) {
    const ctx = this.context;
    const midpointX = (x1 + x2) * .5;
    const midpointY = (y1 + y2) * .5 + Math.sin(motion * .7) * minSide * .04;
    const gradient = ctx.createLinearGradient(x1, y1, x2, y2);
    gradient.addColorStop(0, "rgba(255,82,184,0)");
    gradient.addColorStop(.34, "rgba(255,102,198,.56)");
    gradient.addColorStop(.52, "rgba(233,255,242,.5)");
    gradient.addColorStop(.72, "rgba(74,255,165,.56)");
    gradient.addColorStop(1, "rgba(74,255,165,0)");
    ctx.save();
    ctx.strokeStyle = gradient;
    ctx.lineCap = "round";
    ctx.shadowColor = "rgba(217,255,236,.58)";
    ctx.shadowBlur = minSide * .055;
    ctx.lineWidth = minSide * (sequence === 2 ? .016 : .011);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(midpointX, midpointY, x2, y2);
    ctx.stroke();
    ctx.globalAlpha = .68;
    ctx.shadowBlur = minSide * .025;
    ctx.lineWidth = Math.max(1, minSide * .003);
    for (let wave = 0; wave < 3; wave++) {
      const offset = (wave - 1) * minSide * .025;
      ctx.beginPath();
      ctx.moveTo(x1, y1 + offset * .25);
      ctx.quadraticCurveTo(midpointX, midpointY + offset + Math.sin(motion * .8 + wave) * minSide * .018, x2, y2 - offset * .25);
      ctx.stroke();
    }
    const pulse = (motion * .22 % 1 + 1) % 1;
    const pulseX = (1 - pulse) * (1 - pulse) * x1 + 2 * (1 - pulse) * pulse * midpointX + pulse * pulse * x2;
    const pulseY = (1 - pulse) * (1 - pulse) * y1 + 2 * (1 - pulse) * pulse * midpointY + pulse * pulse * y2;
    const glow = ctx.createRadialGradient(pulseX, pulseY, 0, pulseX, pulseY, minSide * .035);
    glow.addColorStop(0, "rgba(255,255,255,.9)");
    glow.addColorStop(.28, "rgba(246,255,249,.42)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(pulseX, pulseY, minSide * .035, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawSharedOrbit(centerX, centerY, minSide, motion, sequence, scale = 1) {
    const ctx = this.context;
    const fade = sequence === 3 ? 1 : .48;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(centerX, centerY);
    ctx.rotate(this.reducedMotion ? -.16 : motion * .055);
    ctx.lineWidth = Math.max(1, minSide * .002);
    for (let ring = 0; ring < 3; ring++) {
      ctx.beginPath();
      ctx.ellipse(0, 0, minSide * (.22 + ring * .045) * scale, minSide * (.072 + ring * .018) * scale, ring * .34, 0, Math.PI * 2);
      ctx.strokeStyle = ring % 2 ? "rgba(255,118,202,.28)" : "rgba(131,255,190,.3)";
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = minSide * .022;
      ctx.stroke();
    }
    ctx.restore();
  }

  drawNewWorldDetails(w, h, minSide, motion, sequence) {
    const ctx = this.context;
    const reveal = sequence === 4 ? .72 : .38;
    const time = this.reducedMotion ? 0 : motion;
    ctx.save();
    ctx.lineWidth = Math.max(.8, minSide * .0014);
    for (let index = 0; index < this.phaseOneParticles.length; index++) {
      const particle = this.phaseOneParticles[index];
      const x = (particle.x + Math.sin(time * .055 + particle.phase) * .012) * w;
      const y = (particle.y + Math.cos(time * .043 + particle.phase) * .012) * h;
      const alpha = reveal * (.3 + .7 * (.5 + .5 * Math.sin(time * .55 + particle.phase)));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.hue ? "rgba(255,140,209,.94)" : "rgba(158,255,202,.94)";
      ctx.beginPath();
      ctx.arc(x, y, particle.radius * (this.lowPower ? .8 : 1), 0, Math.PI * 2);
      ctx.fill();
      if (index % 6 === 0 && index + 1 < this.phaseOneParticles.length) {
        const next = this.phaseOneParticles[index + 1];
        ctx.strokeStyle = particle.hue ? "rgba(255,154,215,.18)" : "rgba(160,255,204,.18)";
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(next.x * w, next.y * h);
        ctx.stroke();
      }
    }

    const shards = this.lowPower ? 4 : 7;
    for (let index = 0; index < shards; index++) {
      const px = (.15 + seededUnit(index, 9) * .7) * w;
      const py = (.18 + seededUnit(index, 10) * .64) * h;
      const size = minSide * (.012 + (index % 3) * .006);
      const angle = time * (.06 + index * .008) + index;
      ctx.save();
      ctx.translate(px + Math.sin(time * .08 + index) * size * 2, py + Math.cos(time * .07 + index) * size * 2);
      ctx.rotate(angle);
      ctx.globalAlpha = reveal * .45;
      ctx.fillStyle = index % 2 ? "rgba(250,142,206,.08)" : "rgba(149,255,195,.08)";
      ctx.strokeStyle = index % 2 ? "rgba(255,170,219,.52)" : "rgba(158,255,204,.52)";
      ctx.beginPath();
      ctx.moveTo(0, -size);
      ctx.lineTo(size * .72, size * .65);
      ctx.lineTo(-size * .72, size * .65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  drawEnergyBattle(progress, motion) {
    const ctx = this.context;
    const w = this.width;
    const h = this.height;
    const minSide = Math.min(w, h);
    const centerX = w * .5;
    const centerY = h * .5;
    const colors = BATTLE_COLORS;
    const pink = this.battleStates[0];
    const green = this.battleStates[1];
    pink.present = false;
    green.present = false;
    pink.clash = green.clash = 0;
    pink.scale = green.scale = 1;
    pink.opacity = green.opacity = 1;
    const pinkPoint = this.positionScratch[0];
    const greenPoint = this.positionScratch[1];
    let finalRush = 0;
    let clashPulse = 0;

    if (motion < PINK_BIRTH_SECONDS) {
      const formation = smoothStep(motion / 2.7);
      const angle = motion * 1.8;
      const radius = minSide * (.0015 + formation * .0425);
      pinkPoint[0] = w * (.255 + formation * .035) + Math.cos(angle) * radius;
      pinkPoint[1] = h * (.56 + Math.sin(angle * 1.27) * .045 * formation) + Math.sin(angle) * radius * .62;
      pinkPoint[2] = .34 + formation * .28;
      pink.present = true;
      pink.scale = .012 + .988 * formation;
      pink.opacity = .006 + .994 * smoothStep((motion - .08) / 2.55);
    } else if (motion < FIGHT_START) {
      const q = clamp((motion - PINK_BIRTH_SECONDS) / GREEN_ENTRY_SECONDS);
      const dash = 1 - Math.pow(1 - q, 3);
      const arrival = q * q * (3 - 2 * q);
      const birthRadius = minSide * .044;
      const birthX = .29 + Math.cos(PINK_BIRTH_SECONDS * 1.8) * birthRadius / w;
      const birthY = .56 + Math.sin(PINK_BIRTH_SECONDS * 1.8) * birthRadius * .62 / h;
      pinkPoint[0] = w * (birthX + (.41 - birthX) * arrival + Math.sin(q * Math.PI * 1.5) * .035);
      pinkPoint[1] = h * (birthY + (.495 - birthY) * arrival + Math.sin(q * Math.PI) * .055);
      pinkPoint[2] = .62 - .1 * q;
      greenPoint[0] = w * (1.38 - .8 * dash);
      greenPoint[1] = h * (.3 + .18 * arrival + Math.sin(q * Math.PI * 1.2) * .045);
      greenPoint[2] = .88 - .33 * arrival;
      pink.present = green.present = true;
    } else if (motion < FINAL_RUSH_START) {
      const fightProgress = clamp((motion - FIGHT_START) / (FINAL_RUSH_START - FIGHT_START));
      sampleFightPath(FIGHT_PATHS[0], fightProgress, pinkPoint);
      sampleFightPath(FIGHT_PATHS[1], fightProgress, greenPoint);
      const firstImpact = Math.exp(-Math.pow((fightProgress - .45) / .028, 2));
      const secondImpact = Math.exp(-Math.pow((fightProgress - .79) / .028, 2));
      clashPulse = clamp(firstImpact + secondImpact);
      pink.clash = green.clash = clashPulse;

      const dx = (greenPoint[0] - pinkPoint[0]) * w;
      const dy = (greenPoint[1] - pinkPoint[1]) * h;
      const distance = Math.max(1, Math.hypot(dx, dy));
      const evade = clamp(1 - distance / (minSide * .3)) * (1 - clashPulse);
      const evadeSign = Math.sin(motion * 3.2) >= 0 ? 1 : -1;
      const sideStep = minSide * .105 * evade * evadeSign;
      pinkPoint[0] += (-dy / distance) * sideStep / w;
      pinkPoint[1] += (dx / distance) * sideStep / h;
      greenPoint[0] -= (-dy / distance) * sideStep / w;
      greenPoint[1] -= (dx / distance) * sideStep / h;

      const whip = Math.min(1, (1 - clashPulse) * .55);
      pinkPoint[0] += Math.sin(motion * 7.1) * .007 * whip;
      pinkPoint[1] += Math.sin(motion * 9.7 + 1.1) * .009 * whip;
      greenPoint[0] += Math.sin(motion * 8.3 + 2.4) * .007 * whip;
      greenPoint[1] += Math.sin(motion * 10.1 + .6) * .009 * whip;
      pink.present = green.present = true;
    } else {
      const q = smoothStep((motion - FINAL_RUSH_START) / FINAL_RUSH_SECONDS);
      finalRush = q;
      pinkPoint[0] = (.13 + .37 * q) * w;
      pinkPoint[1] = (.5 - .075 * (1 - q)) * h;
      pinkPoint[2] = .5 + .12 * Math.sin(q * Math.PI);
      greenPoint[0] = (.87 - .37 * q) * w;
      greenPoint[1] = (.5 + .075 * (1 - q)) * h;
      greenPoint[2] = .5 + .12 * Math.sin(q * Math.PI);
      pink.present = green.present = true;
    }

    const states = this.battleStates;
    const inFight = motion >= FIGHT_START && motion < FINAL_RUSH_START;
    for (let orb = 0; orb < 2; orb++) {
      const state = states[orb];
      const point = orb === 0 ? pinkPoint : greenPoint;
      if (!state.present) {
        this.battleLastSample[orb] = null;
        continue;
      }
      const x = inFight ? point[0] * w : point[0];
      const y = inFight ? point[1] * h : point[1];
      const depth = point[2];
      const trail = this.battleTrail[orb];
      const previous = this.battleLastSample[orb];
      const delta = previous ? Math.max(.001, motion - previous.time) : 1 / 60;
      const velocityX = previous ? (x - previous.x) / delta : 0;
      const velocityY = previous ? (y - previous.y) / delta : 0;
      const speed = Math.min(2.5, Math.hypot(velocityX, velocityY) / (minSide * 1.15));
      const acceleration = previous ? Math.max(0, (speed - previous.speed) / delta) : 0;
      const sample = { x, y, depth, time: motion, speed };
      if (!previous || motion - previous.time >= 1 / 70) trail.push(sample);
      this.battleLastSample[orb] = sample;
      const trailLifetime = this.lowPower ? 1.15 : 1.5;
      while (trail.length && motion - trail[0].time > trailLifetime) trail.shift();
      const velocityLength = Math.max(1, Math.hypot(velocityX, velocityY));
      state.x = x; state.y = y; state.depth = depth;
      state.speed = speed; state.acceleration = acceleration;
      state.velocityX = velocityX; state.velocityY = velocityY;
      state.directionX = velocityX / velocityLength;
      state.directionY = velocityY / velocityLength;
    }

    ctx.globalCompositeOperation = "screen";
    for (let orb = 0; orb < 2; orb++) if (states[orb].present) this.drawBattleTrail(orb, colors[orb], motion);
    const bothPresent = states[0].present && states[1].present;
    const dx = bothPresent ? states[0].x - states[1].x : 0;
    const dy = bothPresent ? states[0].y - states[1].y : 0;
    const distance = bothPresent ? Math.hypot(dx, dy) : minSide;
    const closeness = bothPresent ? 1 - Math.min(1, distance / (minSide * .52)) : 0;
    const midX = bothPresent ? (states[0].x + states[1].x) * .5 : states[0].x;
    const midY = bothPresent ? (states[0].y + states[1].y) * .5 : states[0].y;

    for (let orb = 0; orb < 2; orb++) {
      const state = states[orb];
      if (!state.present) continue;
      const energy = Math.max(finalRush, closeness * .72, state.clash);
      const depthScale = .72 + state.depth * .72;
      const auraRadius = minSide * (.062 + .014 * state.speed + .072 * finalRush + .025 * state.clash) * depthScale * state.scale;
      state.auraRadius = auraRadius;
      this.drawEnergyAura(state.x, state.y, auraRadius, motion, orb, colors[orb], energy, state.directionX, state.directionY, state.speed, state.acceleration, state.opacity);
      this.drawElectricalBranches(state, orb, colors[orb], motion, auraRadius);
    }

    const deltaTime = this.particleLastTime === null ? 0 : clamp(motion - this.particleLastTime, 0, .05);
    this.particleLastTime = motion;
    this.updateEnergyParticles(states, deltaTime, motion, colors);

    ctx.globalCompositeOperation = "screen";
    const distortionWaves = this.lowPower ? 1 : 2;
    const distortionSegments = this.lowPower ? 20 : 28;
    for (let wave = 0; bothPresent && wave < distortionWaves; wave++) {
      const waveRadius = minSide * (.035 + ((motion * .36 + wave * .34) % 1) * (.11 + closeness * .18));
      ctx.beginPath();
      for (let step = 0; step <= distortionSegments; step++) {
        const angle = step / distortionSegments * Math.PI * 2;
        const warp = 1 + .035 * Math.sin(angle * 5 + motion * 5 + wave) + .022 * Math.sin(angle * 9 - motion * 3);
        const px = midX + Math.cos(angle) * waveRadius * warp;
        const py = midY + Math.sin(angle) * waveRadius * warp * (h / w);
        if (step === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle = `rgba(${wave % 2 ? "77,255,162" : "255,88,183"},${(.06 + closeness * .2) * (1 - wave * .2)})`;
      ctx.lineWidth = minSide * (.003 + closeness * .006);
      ctx.shadowBlur = minSide * .035;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    if (clashPulse > .025 && bothPresent) {
      const coreRadius = minSide * (.035 + clashPulse * .11);
      const core = ctx.createRadialGradient(midX, midY, 0, midX, midY, coreRadius);
      core.addColorStop(0, `rgba(255,255,255,${.2 + clashPulse * .72})`);
      core.addColorStop(.24, `rgba(255,87,180,${clashPulse * .68})`);
      core.addColorStop(.52, `rgba(63,255,156,${clashPulse * .64})`);
      core.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = core;
      ctx.fillRect(0, 0, w, h);
    }
    this.runAudio("updateBattle", motion, clashPulse, finalRush, states);
    ctx.globalCompositeOperation = "source-over";
  }

  drawBattleTrail(orb, color, motion) {
    const ctx = this.context;
    const trail = this.battleTrail[orb];
    if (trail.length < 2) return;
    const minSide = Math.min(this.width, this.height);
    const [r, g, b] = color;
    const count = trail.length;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const bands = this.lowPower ? 3 : 4;
    for (let band = 0; band < bands; band++) {
      const start = Math.floor((count - 1) * band / bands);
      const end = Math.min(count - 1, Math.max(start + 1, Math.floor((count - 1) * (band + 1) / bands)));
      const fade = .2 + .8 * band / (bands - 1);
      const makePath = () => {
        ctx.beginPath();
        for (let i = start; i <= end; i++) {
          const sample = trail[i];
          const before = trail[Math.max(start, i - 1)];
          const after = trail[Math.min(end, i + 1)];
          const dx = after.x - before.x;
          const dy = after.y - before.y;
          const length = Math.max(1, Math.hypot(dx, dy));
          const turbulence = Math.sin(sample.time * 18 + orb * 2.4 + i * .31) * minSide * .008 * sample.speed;
          const x = sample.x - dy / length * turbulence;
          const y = sample.y + dx / length * turbulence;
          if (i === start) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
      };

      makePath();
      ctx.setLineDash(band === 0 ? [minSide * .025, minSide * .02] : []);
      ctx.lineDashOffset = -motion * minSide * .18;
      ctx.strokeStyle = `rgba(${r},${g},${b},${.1 + fade * .27})`;
      ctx.lineWidth = minSide * (.018 + fade * .064) * (.78 + trail[Math.floor((start + end) / 2)].depth * .32);
      ctx.shadowBlur = minSide * (.02 + fade * .075);
      ctx.shadowColor = `rgb(${r},${g},${b})`;
      ctx.stroke();

      if (band === bands - 1) {
        makePath();
        ctx.setLineDash([]);
        ctx.strokeStyle = `rgba(${r},${g},${b},${.18 + fade * .38})`;
        ctx.lineWidth = minSide * (.01 + fade * .024);
        ctx.shadowBlur = minSide * .04;
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  drawElectricalBranches(state, orb, color, motion, radius) {
    const ctx = this.context;
    const [r, g, b] = color;
    const epoch = Math.floor(motion * 15);
    const templates = this.lightningTemplates[orb];
    if (this.lightningEpoch[orb] !== epoch) {
      for (let bolt = 0; bolt < templates.length; bolt++) {
        const template = templates[bolt];
        template.angle = bolt * LIGHTNING_GOLDEN_ANGLE + (seededUnit(bolt, epoch, orb) - .5) * 1.15;
        template.length = 1.8 + seededUnit(bolt + 11, epoch, orb) * 1.35;
        for (let i = 0; i < template.jitter.length; i++) template.jitter[i] = seededUnit(i + bolt * 13, epoch, orb) - .5;
        for (let branch = 0; branch < template.branches.length; branch++) {
          const item = template.branches[branch];
          item.segment = branch ? 5 : 2;
          item.angle = (seededUnit(bolt + branch * 3, epoch, orb) - .5) * 1.75;
          item.length = .48 + seededUnit(bolt + branch * 7, epoch, orb) * .68;
          for (let i = 0; i < item.jitter.length; i++) item.jitter[i] = seededUnit(i + bolt * 17 + branch, epoch, orb) - .5;
        }
      }
      this.lightningEpoch[orb] = epoch;
    }

    const boltCount = this.lowPower ? 2 : 3;
    const segments = this.lowPower ? 4 : 5;
    const flow = Math.min(1.5, state.speed * .34 + state.acceleration * .055);
    const xPoints = this.lightningX[orb];
    const yPoints = this.lightningY[orb];
    const brightR = Math.min(255, r + 75);
    const brightG = Math.min(255, g + 75);
    const brightB = Math.min(255, b + 75);
    ctx.save();
    ctx.globalAlpha *= state.opacity ?? 1;
    ctx.globalCompositeOperation = "screen";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (let bolt = 0; bolt < boltCount; bolt++) {
      const template = templates[bolt];
      const angle = template.angle + motion * (.08 + bolt * .012);
      const length = radius * (template.length + flow * .75);
      const origin = radius * (.22 + (bolt % 3) * .12);
      for (let step = 0; step <= segments; step++) {
        const progress = step / segments;
        const envelope = Math.sin(progress * Math.PI);
        const jitter = template.jitter[step] * radius * (.72 + flow * .25) * envelope;
        const distance = origin + length * progress;
        xPoints[step] = state.x + Math.cos(angle) * distance - Math.sin(angle) * jitter;
        yPoints[step] = state.y + Math.sin(angle) * distance + Math.cos(angle) * jitter;
      }

      ctx.beginPath();
      ctx.moveTo(xPoints[0], yPoints[0]);
      for (let step = 1; step <= segments; step++) ctx.lineTo(xPoints[step], yPoints[step]);
      ctx.strokeStyle = `rgba(${r},${g},${b},${.34 + .2 * (1 + Math.sin(epoch + bolt)) / 2})`;
      ctx.lineWidth = radius * (.11 + flow * .025);
      ctx.shadowBlur = radius * .32;
      ctx.shadowColor = `rgb(${r},${g},${b})`;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(xPoints[0], yPoints[0]);
      for (let step = 1; step <= segments; step++) ctx.lineTo(xPoints[step], yPoints[step]);
      ctx.strokeStyle = `rgba(${brightR},${brightG},${brightB},.9)`;
      ctx.lineWidth = radius * .032;
      ctx.shadowBlur = radius * .14;
      ctx.stroke();
      ctx.shadowBlur = 0;

      const branchCount = this.lowPower ? 1 : 2;
      for (let branch = 0; branch < branchCount; branch++) {
        const item = template.branches[branch];
        const start = Math.min(segments - 1, item.segment);
        const branchAngle = angle + item.angle;
        const branchLength = radius * (item.length + flow * .28);
        ctx.beginPath();
        ctx.moveTo(xPoints[start], yPoints[start]);
        for (let step = 1; step <= 4; step++) {
          const progress = step / 4;
          const envelope = Math.sin(progress * Math.PI);
          const jitter = item.jitter[step] * radius * .24 * envelope;
          const distance = branchLength * progress;
          const bx = xPoints[start] + Math.cos(branchAngle) * distance - Math.sin(branchAngle) * jitter;
          const by = yPoints[start] + Math.sin(branchAngle) * distance + Math.cos(branchAngle) * jitter;
          ctx.lineTo(bx, by);
        }
        ctx.strokeStyle = `rgba(${r},${g},${b},.8)`;
        ctx.lineWidth = radius * (.045 + flow * .01);
        ctx.shadowBlur = radius * .16;
        ctx.shadowColor = `rgb(${r},${g},${b})`;
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
    }
    ctx.restore();
  }

  updateEnergyParticles(states, deltaTime, motion, colors) {
    const ctx = this.context;
    const minSide = Math.min(this.width, this.height);
    ctx.save();
    ctx.globalCompositeOperation = "screen";

    for (let orb = 0; orb < 2; orb++) {
      const state = states[orb];
      const pool = this.energyParticles[orb];
      if (state.present && deltaTime > 0) {
        this.particleEmission[orb] += deltaTime * (8 + state.speed * 23 + state.clash * 22) * state.opacity;
        while (this.particleEmission[orb] >= 1) {
          this.particleEmission[orb] -= 1;
          const cursor = this.particleCursor[orb]++;
          const particle = pool[cursor % pool.length];
          const random = seededUnit(cursor + 1, orb + 3, Math.floor(motion * 6));
          const angle = cursor * LIGHTNING_GOLDEN_ANGLE + motion * (orb ? 2.4 : 2.8);
          const radialSpeed = minSide * (.17 + random * .23 + state.speed * .08);
          particle.x = state.x + Math.cos(angle) * state.auraRadius * (.7 + random * .45);
          particle.y = state.y + Math.sin(angle) * state.auraRadius * (.7 + random * .45);
          particle.vx = Math.cos(angle) * radialSpeed + state.velocityX * .16;
          particle.vy = Math.sin(angle) * radialSpeed + state.velocityY * .16;
          particle.lifetime = .3 + random * .48;
          particle.life = particle.lifetime;
          particle.size = minSide * (.002 + random * .0035);
          particle.active = true;
        }
      }

      const [r, g, b] = colors[orb];
      const damping = Math.pow(.987, deltaTime * 60);
      for (let i = 0; i < pool.length; i++) {
        const particle = pool[i];
        if (!particle.active) continue;
        particle.x += particle.vx * deltaTime;
        particle.y += particle.vy * deltaTime;
        particle.vx *= damping;
        particle.vy = particle.vy * damping + minSide * .018 * deltaTime;
        particle.life -= deltaTime;
        if (particle.life <= 0) { particle.active = false; continue; }
        const fade = particle.life / particle.lifetime;
        ctx.beginPath();
        ctx.moveTo(particle.x - particle.vx * .018, particle.y - particle.vy * .018);
        ctx.lineTo(particle.x + particle.vx * .004, particle.y + particle.vy * .004);
        ctx.strokeStyle = `rgba(${r},${g},${b},${fade * .9})`;
        ctx.lineWidth = particle.size * (.35 + fade);
        ctx.shadowBlur = particle.size * 2.4;
        ctx.shadowColor = `rgb(${r},${g},${b})`;
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
    }
    ctx.restore();
  }

  drawEnergyAura(x, y, radius, motion, orb, color, compression, directionX, directionY, speed, acceleration, opacity = 1) {
    const ctx = this.context;
    const minSide = Math.min(this.width, this.height);
    const [r, g, b] = color;
    const phase = motion * (orb ? 5.3 : 4.7) + orb * 2.1;
    const flow = Math.min(1.7, speed + acceleration * 1.6);
    ctx.save();
    ctx.globalAlpha *= opacity;
    const haloRadius = radius * (3.3 + compression * .8 + flow * .38);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(directionY, directionX));
    ctx.scale(1 + flow * .3, 1 + flow * .08);
    const halo = ctx.createRadialGradient(-radius * flow * .18, 0, radius * .08, -radius * flow * .18, 0, haloRadius);
    halo.addColorStop(0, `rgba(${r},${g},${b},.48)`);
    halo.addColorStop(.28, `rgba(${r},${g},${b},.27)`);
    halo.addColorStop(.68, `rgba(${r},${g},${b},.075)`);
    halo.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = halo;
    ctx.fillRect(-haloRadius * 1.5, -haloRadius * 1.5, haloRadius * 3, haloRadius * 3);
    ctx.restore();

    const points = this.lowPower ? 32 : 48;
    const edgeX = this.auraEdgeX[orb];
    const edgeY = this.auraEdgeY[orb];
    for (let i = 0; i < points; i++) {
      const angle = i / points * Math.PI * 2;
      const turbulence = 1 + .17 * Math.sin(angle * 5 + phase * 1.2) + .105 * Math.sin(angle * 9 - phase * 1.7) + .055 * Math.sin(angle * 15 + phase * 2.1);
      const radiusAt = radius * turbulence;
      const radialX = Math.cos(angle) * radiusAt;
      const radialY = Math.sin(angle) * radiusAt * .88;
      const rear = Math.max(0, -(Math.cos(angle) * directionX + Math.sin(angle) * directionY));
      const drag = radius * flow * rear * (.2 + .1 * Math.sin(phase + angle * 3));
      edgeX[i] = x + radialX - directionX * drag;
      edgeY[i] = y + radialY - directionY * drag;
    }
    ctx.beginPath();
    ctx.moveTo((edgeX[0] + edgeX[points - 1]) * .5, (edgeY[0] + edgeY[points - 1]) * .5);
    for (let i = 0; i < points; i++) {
      const next = (i + 1) % points;
      ctx.quadraticCurveTo(edgeX[i], edgeY[i], (edgeX[i] + edgeX[next]) * .5, (edgeY[i] + edgeY[next]) * .5);
    }
    ctx.closePath();
    const body = ctx.createRadialGradient(x - radius * .18, y - radius * .2, radius * .02, x, y, radius * 1.4);
    body.addColorStop(0, `rgba(255,255,255,${.98 - compression * .1})`);
    body.addColorStop(.17, `rgba(${Math.min(255, r + 75)},${Math.min(255, g + 70)},${Math.min(255, b + 75)},.98)`);
    body.addColorStop(.52, `rgba(${r},${g},${b},.9)`);
    body.addColorStop(.83, `rgba(${r},${g},${b},.58)`);
    body.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = body;
    ctx.shadowBlur = radius * (.72 + flow * .16 + compression * .28);
    ctx.shadowColor = `rgb(${r},${g},${b})`;
    ctx.fill();
    ctx.lineWidth = radius * (.095 + flow * .035);
    ctx.strokeStyle = `rgba(${r},${g},${b},.9)`;
    ctx.shadowBlur = radius * .55;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Curved filaments break the silhouette into a turbulent, flame-like aura.
    ctx.globalCompositeOperation = "screen";
    const filamentCount = this.lowPower ? 6 : 11;
    for (let i = 0; i < filamentCount; i++) {
      const angle = i * 2.399 + phase * .58;
      const curl = .38 + .4 * (.5 + .5 * Math.sin(i * 3.7 + phase * 1.4));
      const length = radius * (1.12 + .48 * (.5 + .5 * Math.sin(i * 4.1 + phase * 1.9)) + flow * .28);
      const sx = x + Math.cos(angle) * radius * .72;
      const sy = y + Math.sin(angle) * radius * .66;
      const exAngle = angle + curl * (i % 2 ? 1 : -1);
      const rear = Math.max(0, -(Math.cos(exAngle) * directionX + Math.sin(exAngle) * directionY));
      const ex = x + Math.cos(exAngle) * length - directionX * length * flow * rear * .58;
      const ey = y + Math.sin(exAngle) * length * .9 - directionY * length * flow * rear * .58;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.bezierCurveTo(
        x + Math.cos(angle + curl * .4) * radius * 1.18,
        y + Math.sin(angle + curl * .4) * radius * .95,
        x + Math.cos(exAngle - curl * .5) * length * .78 - directionX * radius * flow * .28,
        y + Math.sin(exAngle - curl * .5) * length * .78 - directionY * radius * flow * .28,
        ex, ey,
      );
      ctx.strokeStyle = `rgba(${r},${g},${b},${.28 + .42 * (.5 + .5 * Math.sin(phase * 2 + i))})`;
      ctx.lineWidth = radius * (.025 + (i % 4) * .012 + flow * .018);
      ctx.lineCap = "round";
      ctx.shadowBlur = radius * .3;
      ctx.shadowColor = `rgb(${r},${g},${b})`;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    ctx.restore();
  }

  drawEnergyFusion(progress, motion) {
    const ctx = this.context;
    const w = this.width;
    const h = this.height;
    const minSide = Math.min(w, h);
    const p = smoothStep(progress);
    const centerX = w * .5;
    const centerY = h * .5;
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = `rgba(0,0,0,${.24 - p * .05})`;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.globalAlpha = 1 - p;
    this.drawBattleTrail(0, BATTLE_COLORS[0], motion);
    this.drawBattleTrail(1, BATTLE_COLORS[1], motion);
    ctx.restore();

    const orbit = motion * 3.8;
    const separation = minSide * .105 * Math.sin(p * Math.PI) * (1 - p * .25);
    const radius = minSide * (.14472 * (1 - p) + .032 * p);
    const centers = [
      [centerX - separation + Math.cos(orbit) * separation * .22, centerY + Math.sin(orbit) * separation * .28],
      [centerX + separation - Math.cos(orbit) * separation * .22, centerY - Math.sin(orbit) * separation * .28],
    ];
    for (let orb = 0; orb < 2; orb++) {
      const [x, y] = centers[orb];
      const battleState = this.battleStates[orb];
      const targetDirectionX = orb ? -1 : 1;
      const directionX = battleState.directionX * (1 - p) + targetDirectionX * p;
      const directionY = battleState.directionY * (1 - p);
      const directionLength = Math.max(.001, Math.hypot(directionX, directionY));
      const auraMotion = motion * (1 + .2 * p);
      const wobble = 1 + .11 * p * Math.sin(auraMotion * 12 + orb);
      this.drawEnergyAura(x, y, radius * wobble, auraMotion, orb,
        BATTLE_COLORS[orb], 1, directionX / directionLength, directionY / directionLength,
        battleState.speed * (1 - p) + 1.4 * p,
        battleState.acceleration * (1 - p) + .55 * p,
        .3 + .7 * (1 - smoothStep((p - .15) / .85)));
    }

    ctx.globalCompositeOperation = "screen";
    for (let band = 0; band < 4; band++) {
      const color = BATTLE_COLORS[band % 2];
      const twist = motion * (2.1 + band * .24) + band * Math.PI * .5;
      const spread = separation * (.45 + band * .16) * (1 - p * .7);
      ctx.beginPath();
      ctx.moveTo(centerX - spread, centerY + Math.sin(twist) * spread * .3);
      ctx.bezierCurveTo(centerX + Math.cos(twist) * minSide * .12, centerY - spread * 1.3,
        centerX - Math.cos(twist * .8) * minSide * .12, centerY + spread * 1.3, centerX + spread, centerY);
      ctx.strokeStyle = `rgba(${color[0]},${color[1]},${color[2]},${.55 * (1 - p)})`;
      ctx.lineWidth = minSide * (.025 - p * .008);
      ctx.lineCap = "round";
      ctx.shadowBlur = minSide * .055;
      ctx.shadowColor = `rgb(${color[0]},${color[1]},${color[2]})`;
      ctx.stroke();
    }
    const impact = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius * 2.3);
    impact.addColorStop(0, `rgba(255,255,255,${.72 - p * .2})`);
    impact.addColorStop(.24, `rgba(255,151,213,${.5 - p * .12})`);
    impact.addColorStop(.58, `rgba(110,255,177,${.32 - p * .08})`);
    impact.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = impact;
    ctx.fillRect(centerX - radius * 2.3, centerY - radius * 2.3, radius * 4.6, radius * 4.6);
    const mergePulse = .5 + .5 * Math.sin(motion * 5);
    const mergeRadius = minSide * (.093 + mergePulse * .006);
    const mergeOpacity = .18 + .82 * smoothStep(p / .72);
    this.drawFusedCore(centerX, centerY, mergeRadius, motion, mergePulse, mergeOpacity);
    ctx.globalCompositeOperation = "source-over";
    ctx.shadowBlur = 0;
  }

  drawFusedCore(x, y, radius, motion, pulse, opacity = 1, progress = 0, turbulenceScale = 1) {
    const ctx = this.context;
    const points = this.lowPower ? 32 : 48;
    ctx.save();
    ctx.globalAlpha *= opacity;
    ctx.globalCompositeOperation = "screen";
    ctx.beginPath();
    for (let i = 0; i <= points; i++) {
      const angle = i / points * Math.PI * 2;
      const turbulence = 1 + .14 * turbulenceScale * Math.sin(angle * 5 + motion * 5) + .09 * turbulenceScale * Math.sin(angle * 9 - motion * 7) + .06 * turbulenceScale * Math.sin(angle * 13 + motion * 3);
      const r = radius * turbulence;
      const px = x + Math.cos(angle) * r;
      const py = y + Math.sin(angle) * r * .86;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const core = ctx.createRadialGradient(x - radius * .25, y - radius * .24, radius * .02, x, y, radius * 1.15);
    core.addColorStop(0, `rgba(255,255,255,${.98 - pulse * .12})`);
    core.addColorStop(.23, `rgba(255,159,216,${.95 - progress * .12})`);
    core.addColorStop(.49, `rgba(228,54,169,${.93 - progress * .13})`);
    core.addColorStop(.73, `rgba(48,224,144,${.9 - progress * .1})`);
    core.addColorStop(1, "rgba(34,255,145,0)");
    ctx.fillStyle = core;
    ctx.shadowBlur = radius * (.8 + progress * .8);
    ctx.shadowColor = "#ed5dab";
    ctx.fill();
    ctx.restore();
  }

  drawZeroPoint(progress, motion, originX = this.width * .5, originY = this.height * .5, instabilityProgress = null) {
    const ctx = this.context;
    const w = this.width;
    const h = this.height;
    const minSide = Math.min(w, h);
    const p = clamp(progress);
    const phaseOneEvolution = instabilityProgress !== null;
    const instability = phaseOneEvolution ? clamp(instabilityProgress) : p;
    const pulseFrequency = 5 + instability * 13;
    const pulseWander = phaseOneEvolution ? Math.sin(motion * 2.3) * instability * .55 : 0;
    const pulse = .5 + .5 * Math.sin(motion * pulseFrequency + pulseWander);
    const radius = minSide * (.093 + .077 * smoothStep(p) + pulse * (.006 + instability * .022));
    const x = originX;
    const y = originY;
    const colorProgress = phaseOneEvolution ? instability : p;

    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "rgba(0,0,0,.19)";
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "screen";

    const space = ctx.createRadialGradient(x, y, radius * .55, x, y, radius * (2.5 + p * 1.3));
    space.addColorStop(0, `rgba(255,255,255,${.5 + colorProgress * .34})`);
    space.addColorStop(.24, `rgba(255,54,164,${.38 + colorProgress * .32})`);
    space.addColorStop(.5, `rgba(48,255,143,${.34 + colorProgress * .3})`);
    space.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = space;
    ctx.fillRect(x - radius * 4, y - radius * 4, radius * 8, radius * 8);

    for (let layer = 0; layer < 3; layer++) {
      const spinSpeed = phaseOneEvolution
        ? (layer % 2 ? -(.55 + instability * 1.15) : .75 + instability * 1.55)
        : (layer % 2 ? -1.7 : 2.3);
      const spin = motion * spinSpeed + layer * 1.9;
      const rx = radius * (1.1 + layer * .31 + pulse * .08);
      const waveWarp = phaseOneEvolution ? instability * .035 * Math.sin(motion * 3.1 + layer * 2.4) : 0;
      const ry = rx * (.72 + .12 * Math.sin(spin) + waveWarp);
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, spin * .18, spin, spin + Math.PI * (1.48 + colorProgress * .42));
      const color = BATTLE_COLORS[layer % 2];
      const ringAlpha = phaseOneEvolution ? .18 + colorProgress * .7 : .58 + p * .3;
      ctx.strokeStyle = `rgba(${color[0]},${color[1]},${color[2]},${ringAlpha})`;
      ctx.lineWidth = radius * (.055 - layer * .009);
      ctx.shadowBlur = radius * .34;
      ctx.shadowColor = `rgb(${color[0]},${color[1]},${color[2]})`;
      ctx.stroke();
    }

    const remnantOpacity = .3 * (1 - smoothStep(p / .12));
    if (remnantOpacity > .001) {
      const remnantRadius = minSide * .032;
      for (let orb = 0; orb < 2; orb++) {
        this.drawEnergyAura(x, y, remnantRadius * (1 + .11 * Math.sin(motion * 12 + orb)), motion * 1.2, orb,
          BATTLE_COLORS[orb], 1, orb ? -1 : 1, 0, 1.4, .55, remnantOpacity);
      }
    }

    this.drawFusedCore(x, y, radius, motion, pulse, 1, colorProgress, phaseOneEvolution ? .12 + instability * .88 : 1);

    const lashCount = this.lowPower ? 4 : 7;
    const previousAlpha = ctx.globalAlpha;
    if (phaseOneEvolution) ctx.globalAlpha = previousAlpha * (.025 + .975 * instability ** 1.3);
    for (let lash = 0; lash < lashCount; lash++) {
      const lashMotion = phaseOneEvolution ? .6 + instability * 2.4 : 1.3 + p * 1.7;
      const lashProgress = phaseOneEvolution ? instability : p;
      const angle = lash * LIGHTNING_GOLDEN_ANGLE + motion * lashMotion;
      const lashPulseRate = phaseOneEvolution ? 3 + instability * 8 : 11;
      const length = radius * (phaseOneEvolution ? 1.15 + instability * 2.6 : 1.35 + p * 2.4) * (.72 + .28 * Math.sin(motion * lashPulseRate + lash * 2));
      const color = BATTLE_COLORS[(lash + Math.floor(motion * 2)) % 2];
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(angle) * radius * .72, y + Math.sin(angle) * radius * .72);
      ctx.quadraticCurveTo(x + Math.cos(angle + .42) * length * .6, y + Math.sin(angle - .31) * length * .58,
        x + Math.cos(angle + .12 * Math.sin(motion * 9 + lash)) * length,
        y + Math.sin(angle + .15 * Math.cos(motion * 8 + lash)) * length);
      ctx.strokeStyle = `rgba(${color[0]},${color[1]},${color[2]},${.58 + .36 * pulse})`;
      ctx.lineWidth = radius * (phaseOneEvolution ? .012 + lashProgress * .031 : .025 + .018 * pulse);
      ctx.lineCap = "round";
      ctx.shadowBlur = radius * .28;
      ctx.shadowColor = `rgb(${color[0]},${color[1]},${color[2]})`;
      ctx.stroke();
    }
    ctx.globalAlpha = previousAlpha;
    ctx.globalCompositeOperation = "source-over";
    ctx.shadowBlur = 0;
  }

  drawZeroPointExplosion(progress, motion, originX = this.width * .5, originY = this.height * .5) {
    const ctx = this.context;
    const w = this.width;
    const h = this.height;
    const minSide = Math.min(w, h);
    const maxSide = Math.max(w, h);
    const p = clamp(progress);
    const x = originX;
    const y = originY;
    if (p >= .94) {
      ctx.globalCompositeOperation = "source-over";
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, w, h);
      return;
    }

    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "rgba(0,0,0,.28)";
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "screen";
    const squeeze = p < .2 ? 1 - smoothStep(p / .2) * .88 : .12 + .88 * smoothStep((p - .2) / .16);
    const radius = minSide * (.15 + .035 * Math.sin(motion * 24)) * squeeze;

    if (p < .38) {
      const impactScale = Math.max(.035, squeeze);
      this.drawEnergyAura(x, y, radius * impactScale, motion * 1.6, 0, BATTLE_COLORS[0], 1, 1, 0, 1.4, 1.2, 1);
      this.drawEnergyAura(x, y, radius * impactScale * .82, motion * 1.6, 1, BATTLE_COLORS[1], 1, -1, 0, 1.4, 1.2, .92);
      ctx.globalCompositeOperation = "screen";
    }

    const expansion = smoothStep((p - .12) / .76);
    const waveRadius = maxSide * 1.52 * expansion;
    for (let ring = 0; ring < 3; ring++) {
      const ringProgress = clamp(expansion - ring * .19);
      const r = maxSide * 1.52 * ringProgress;
      if (r <= 0) continue;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * h / w, Math.sin(motion * 2 + ring) * .04, 0, Math.PI * 2);
      const color = BATTLE_COLORS[ring % 2];
      ctx.strokeStyle = `rgba(${color[0]},${color[1]},${color[2]},${.54 * (1 - ringProgress)})`;
      ctx.lineWidth = minSide * (.045 * (1 - ringProgress) + .006);
      ctx.shadowBlur = minSide * .09;
      ctx.shadowColor = `rgb(${color[0]},${color[1]},${color[2]})`;
      ctx.stroke();
    }

    const glowRadius = Math.max(radius, waveRadius);
    const blast = ctx.createRadialGradient(x, y, radius * .02, x, y, glowRadius);
    blast.addColorStop(0, `rgba(255,255,255,${.98 - p * .06})`);
    blast.addColorStop(.1, `rgba(255,201,232,${.98 - p * .16})`);
    blast.addColorStop(.28, `rgba(255,55,166,${.86 * (1 - p * .35)})`);
    blast.addColorStop(.48, `rgba(44,255,149,${.74 * (1 - p * .32)})`);
    blast.addColorStop(.72, `rgba(236,120,207,${.46 * (1 - p * .24)})`);
    blast.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = blast;
    ctx.fillRect(0, 0, w, h);

    for (let ray = 0; ray < 18; ray++) {
      const angle = ray * LIGHTNING_GOLDEN_ANGLE + motion * .13;
      const start = radius * (.22 + (ray % 4) * .055);
      const end = Math.max(start + 1, waveRadius * (.72 + seededUnit(ray, 3) * .42));
      const color = BATTLE_COLORS[ray % 2];
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(angle) * start, y + Math.sin(angle) * start);
      ctx.quadraticCurveTo(x + Math.cos(angle + .035 * Math.sin(motion * 11 + ray)) * (start + end) * .52,
        y + Math.sin(angle + .03 * Math.cos(motion * 8 + ray)) * (start + end) * .52,
        x + Math.cos(angle) * end, y + Math.sin(angle) * end);
      ctx.strokeStyle = `rgba(${color[0]},${color[1]},${color[2]},${.7 * (1 - p * .48)})`;
      ctx.lineWidth = minSide * (.012 + (ray % 3) * .006) * (1 - p * .45);
      ctx.shadowBlur = minSide * .055;
      ctx.shadowColor = `rgb(${color[0]},${color[1]},${color[2]})`;
      ctx.stroke();
    }

    const white = smoothStep((p - .67) / .27);
    if (white > 0) {
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = `rgba(255,255,255,${white})`;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.shadowBlur = 0;
  }

  drawBigBang(progress) {
    const ctx = this.context;
    const w = this.width;
    const h = this.height;
    const minSide = Math.min(w, h);
    const maxSide = Math.max(w, h);
    const p = Math.max(0, Math.min(1, progress));
    const ease = value => { const q = Math.max(0, Math.min(1, value)); return q * q * (3 - 2 * q); };
    const radius = minSide * (.025 + p * 1.38);
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "screen";

    // Broad radial spokes make the blast read as an expanding shockwave.
    for (let i = 0; i < 40; i++) {
      const angle = i * 2.399;
      const inner = radius * (.06 + (i % 5) * .018);
      const outer = Math.max(maxSide, radius) * (1.05 + (i % 4) * .12);
      const x1 = w * .5 + Math.cos(angle) * inner;
      const y1 = h * .5 + Math.sin(angle) * inner;
      const x2 = w * .5 + Math.cos(angle + .018 * Math.sin(p * 12 + i)) * outer;
      const y2 = h * .5 + Math.sin(angle + .018 * Math.cos(p * 9 + i)) * outer;
      const tint = i % 2 ? "255,54,164" : "48,255,143";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = `rgba(${tint},${.08 + .18 * (1 - p)})`;
      ctx.lineWidth = minSide * (.012 + (i % 3) * .005) * (1 - p * .35);
      ctx.shadowBlur = minSide * .06;
      ctx.shadowColor = `rgb(${tint})`;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    for (let ring = 0; ring < 4; ring++) {
      const wave = ((p * 1.65 + ring * .25) % 1);
      const ringRadius = minSide * (.035 + wave * 1.42);
      ctx.beginPath();
      ctx.ellipse(w * .5, h * .5, ringRadius, ringRadius * (h / w), Math.sin(p * 4 + ring) * .025, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${ring % 2 ? "255,89,181" : "77,255,160"},${.3 * (1 - wave) * (1 - p * .22)})`;
      ctx.lineWidth = minSide * (.016 * (1 - wave) + .003);
      ctx.shadowBlur = minSide * .075;
      ctx.shadowColor = ctx.strokeStyle;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    const cloud = ctx.createRadialGradient(w / 2, h / 2, minSide * .015, w / 2, h / 2, radius);
    cloud.addColorStop(0, `rgba(255,255,255,${.94 - p * .05})`);
    cloud.addColorStop(.18, `rgba(255,179,226,${.8 * (1 - p * .25)})`);
    cloud.addColorStop(.42, `rgba(255,52,166,${.55 * (1 - p * .4)})`);
    cloud.addColorStop(.66, `rgba(38,255,142,${.45 * (1 - p * .35)})`);
    cloud.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = cloud;
    ctx.fillRect(0, 0, w, h);

    // The impact reaches opaque white across the entire backing canvas, corners included.
    const white = ease((p - .62) / .24);
    if (white > 0) {
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = `rgba(255,255,255,${white})`;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.globalCompositeOperation = "source-over";
  }
  destroy() {
    this.running = false;
    if (this.frame) cancelAnimationFrame(this.frame);
    if (this.reducedTransitionFrame) cancelAnimationFrame(this.reducedTransitionFrame);
    this.frame = 0;
    this.reducedTransitionFrame = 0;
    this.resizeObserver.disconnect();
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
    this.runAudio("destroy");
  }
}
