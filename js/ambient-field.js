/** Low-resolution procedural color light, with bounded work and visibility-aware scheduling. */
export class AmbientField {
  constructor(canvas, { reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d", { alpha: false, desynchronized: true });
    this.reducedMotion = reducedMotion;
    this.lowPower = Boolean(navigator.connection?.saveData || (navigator.deviceMemory && navigator.deviceMemory <= 4));
    this.width = 0;
    this.height = 0;
    this.frame = 0;
    this.reducedTransitionFrame = 0;
    this.pausedAt = 0;
    this.timer = null;
    this.lastPaint = 0;
    this.running = false;
    this.intensity = 0;
    this.intensityAnimation = null;
    this.renderMode = "ambient";
    this.transitionStart = 0;
    this.transitionDuration = reducedMotion ? 2250 : 9370;
    this.battleTrail = [[], []];
    this.battleLastSample = [null, null];
    this.visible = !document.hidden;
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.onVisibilityChange = () => this.updateVisibility();
    document.addEventListener("visibilitychange", this.onVisibilityChange);
    this.resize();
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
    this.transitionDuration = this.reducedMotion ? 2250 : 9370;
    this.intensityAnimation = null;
    this.battleTrail = [[], []];
    this.battleLastSample = [null, null];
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
    if (!this.running || !this.visible || this.timer !== null || this.frame) return;
    const targetFps = this.lowPower ? 16 : 24;
    const interval = 1000 / targetFps;
    const wait = this.lastPaint ? Math.max(0, interval - (performance.now() - this.lastPaint)) : 0;
    this.timer = window.setTimeout(() => {
      this.timer = null;
      this.frame = requestAnimationFrame(timestamp => {
        this.frame = 0;
        if (!this.running || !this.visible) return;
        this.paint(timestamp);
        this.lastPaint = timestamp;
        this.scheduleNextFrame();
      });
    }, wait);
  }

  updateVisibility() {
    this.visible = !document.hidden;
    if (!this.visible) {
      this.pausedAt = performance.now();
      if (this.timer !== null) window.clearTimeout(this.timer);
      if (this.frame) cancelAnimationFrame(this.frame);
      if (this.reducedTransitionFrame) cancelAnimationFrame(this.reducedTransitionFrame);
      this.timer = null;
      this.frame = 0;
      this.reducedTransitionFrame = 0;
      return;
    }
    if (this.pausedAt && this.renderMode === "transition") this.transitionStart += performance.now() - this.pausedAt;
    this.pausedAt = 0;
    this.lastPaint = 0;
    if (this.reducedMotion && this.renderMode === "transition") this.scheduleReducedTransitionFrame();
    this.scheduleNextFrame();
  }

  scheduleReducedTransitionFrame() {
    if (!this.visible || this.reducedTransitionFrame || this.renderMode !== "transition") return;
    this.reducedTransitionFrame = requestAnimationFrame(timestamp => {
      this.reducedTransitionFrame = 0;
      this.paint(timestamp);
      this.scheduleReducedTransitionFrame();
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
    const battle = reduced ? 0 : 5200;
    const blast = reduced ? 750 : 1000;
    const whiteHold = reduced ? 70 : 120;
    const morph = reduced ? 730 : 1650;
    const blastEnd = blackout + darknessHold + battle + blast;
    const morphStart = blastEnd + whiteHold;
    const lavaStart = morphStart + morph;
    const ease = value => { const p = Math.max(0, Math.min(1, value)); return p * p * (3 - 2 * p); };

    if (this.renderMode === "transition" && t >= lavaStart) {
      this.renderMode = "lava";
      this.transitionStart = timestamp;
      this.intensity = 1;
      this.paintLavaAndTransition(timestamp);
      this.transitionResolve?.();
      this.transitionResolve = null;
      return;
    }

    if (this.renderMode === "lava") {
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#04120d";
      ctx.fillRect(0, 0, w, h);
      this.drawLava(timestamp / 1000);
      return;
    }

    const motion = reduced ? 0 : timestamp / 1000;
    ctx.globalCompositeOperation = "source-over";

    if (t < blackout) {
      const remain = 1 - ease(t / blackout);
      ctx.fillStyle = "#020504";
      ctx.fillRect(0, 0, w, h);
      if (remain > .001) this.drawLava(motion, remain);
      return;
    }

    const elapsed = t - blackout - darknessHold;
    if (elapsed < 0) return;
    if (reduced && elapsed < blast) {
      this.drawBigBang(elapsed / blast);
      return;
    }

    if (elapsed < battle) {
      const progress = elapsed / battle;
      ctx.fillStyle = "rgba(2,5,4,.34)";
      ctx.fillRect(0, 0, w, h);
      this.drawEnergyBattle(progress, elapsed / 1000);
      return;
    }

    if (!reduced && elapsed < battle + blast) {
      this.drawBigBang((elapsed - battle) / blast);
      return;
    }

    if (t < morphStart) {
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, w, h);
      return;
    }

    const reveal = ease((t - morphStart) / morph);
    ctx.fillStyle = "#020504";
    ctx.fillRect(0, 0, w, h);
    this.drawLava(motion);
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = `rgba(255,255,255,${1 - reveal})`;
    ctx.fillRect(0, 0, w, h);
    this.drawRevealBloom(motion, reveal);
  }

  drawLava(motion, strength = 1) {
    const ctx = this.context;
    const w = this.width;
    const h = this.height;
    const minSide = Math.min(w, h);
    const colors = [
      [18, 211, 116], [244, 61, 151], [45, 237, 151],
      [255, 104, 183], [95, 235, 133], [199, 61, 171],
      [32, 170, 144], [241, 130, 164],
    ];
    ctx.globalCompositeOperation = "source-over";
    const bed = ctx.createLinearGradient(0, h, w, 0);
    bed.addColorStop(0, `rgba(8,98,58,${strength})`);
    bed.addColorStop(.48, `rgba(91,34,88,${strength})`);
    bed.addColorStop(1, `rgba(11,105,66,${strength})`);
    ctx.fillStyle = bed;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < colors.length; i++) {
      const phase = motion * (.12 + (i % 3) * .035) + i * 1.71;
      const x = (.5 + Math.sin(phase * .73 + i) * .33 + Math.sin(phase * .31) * .12) * w;
      const y = (.5 + Math.cos(phase * .61 + i * .8) * .31 + Math.sin(phase * .27) * .13) * h;
      const swell = 1 + Math.sin(phase * .8 + i) * .22;
      const radius = minSide * (.6 + (i % 3) * .16) * swell;
      const [r, g, b] = colors[i];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(phase * .45) * .8);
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
    center.addColorStop(0, `rgba(105,220,150,${.13 * strength})`);
    center.addColorStop(.42, `rgba(215,75,165,${.12 * strength})`);
    center.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = center;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "source-over";
  }

  drawEnergyBattle(progress, motion) {
    const ctx = this.context;
    const w = this.width;
    const h = this.height;
    const minSide = Math.min(w, h);
    const p = Math.max(0, Math.min(1, progress));
    const centerX = w * .5;
    const centerY = h * .5;
    const impactStart = .84;
    const impact = Math.max(0, Math.min(1, (p - impactStart) / (1 - impactStart)));
    const finalRush = impact * impact * (3 - 2 * impact);
    const keys = [
      [[.14, .35, .28], [.48, .16, .86], [.82, .25, .48], [.69, .66, .18], [.32, .8, .76], [.16, .53, .42], [.49, .29, .2], [.83, .67, .82], [.13, .48, .4]],
      [[.85, .68, .78], [.52, .82, .3], [.18, .72, .68], [.34, .27, .18], [.78, .18, .65], [.84, .6, .32], [.53, .74, .82], [.17, .3, .24], [.87, .52, .62]],
    ];
    const colors = [[255, 42, 157], [35, 255, 131]];
    const pointAt = (orb, amount) => {
      if (amount >= impactStart) {
        const q = Math.max(0, Math.min(1, (amount - impactStart) / (1 - impactStart)));
        const x = orb === 0 ? .13 + .37 * q : .87 - .37 * q;
        const y = .5 + (orb === 0 ? -1 : 1) * .075 * (1 - q);
        return [x * w, y * h, .5 + .12 * Math.sin(q * Math.PI)];
      }
      const path = keys[orb];
      const q = (amount / impactStart) * (path.length - 1);
      const index = Math.min(path.length - 2, Math.floor(q));
      const f = q - index;
      const a = path[Math.max(0, index - 1)];
      const b = path[index];
      const c = path[index + 1];
      const d = path[Math.min(path.length - 1, index + 2)];
      const catmull = axis => .5 * ((2 * b[axis]) + (-a[axis] + c[axis]) * f + (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * f * f + (-a[axis] + 3 * b[axis] - 3 * c[axis] + d[axis]) * f * f * f);
      const dodge = 1 - amount / impactStart;
      return [
        (catmull(0) + (Math.sin(motion * 5.1 + orb * 2.7) * .007 + Math.sin(motion * 9.3 + orb * 1.8) * .004) * dodge) * w,
        (catmull(1) + (Math.sin(motion * 6.7 + orb * 1.9) * .011 + Math.sin(motion * 11.1 + orb * 2.2) * .005) * dodge) * h,
        Math.max(0, Math.min(1, catmull(2) + Math.sin(motion * 3.8 + orb * 2.4) * .05 * dodge)),
      ];
    };

    const states = [];
    for (let orb = 0; orb < 2; orb++) {
      const [x, y, depth] = pointAt(orb, p);
      const trail = this.battleTrail[orb];
      const previous = this.battleLastSample[orb];
      const delta = previous ? Math.max(.001, motion - previous.time) : 1 / 24;
      const velocityX = previous ? (x - previous.x) / delta : 0;
      const velocityY = previous ? (y - previous.y) / delta : 0;
      const speed = Math.min(1.55, Math.hypot(velocityX, velocityY) / (minSide * 2.2));
      const acceleration = previous ? Math.max(0, speed - previous.speed) : 0;
      const sample = { x, y, depth, time: motion, speed };
      if (!previous || motion - previous.time >= 1 / 50) trail.push(sample);
      this.battleLastSample[orb] = sample;
      while (trail.length && motion - trail[0].time > 1.5) trail.shift();
      const velocityLength = Math.max(1, Math.hypot(velocityX, velocityY));
      states.push({
        x, y, depth, speed, acceleration,
        directionX: velocityX / velocityLength,
        directionY: velocityY / velocityLength,
      });
    }

    ctx.globalCompositeOperation = "screen";
    for (let orb = 0; orb < 2; orb++) this.drawBattleTrail(orb, colors[orb], motion);

    const [pinkX, pinkY] = states[0] ? [states[0].x, states[0].y] : [0, 0];
    const [greenX, greenY] = states[1] ? [states[1].x, states[1].y] : [0, 0];
    const distance = Math.hypot(pinkX - greenX, pinkY - greenY);
    const closeness = 1 - Math.min(1, distance / (minSide * .52));
    const midX = (pinkX + greenX) * .5;
    const midY = (pinkY + greenY) * .5;

    for (let orb = 0; orb < 2; orb++) {
      const state = states[orb];
      const energy = Math.max(finalRush, closeness * .72);
      const depthScale = .72 + state.depth * .72;
      const auraRadius = minSide * (.063 + .018 * state.speed + .082 * finalRush) * depthScale;
      this.drawEnergyAura(state.x, state.y, auraRadius, motion, orb, colors[orb], energy, state.directionX, state.directionY, state.speed, state.acceleration);
    }

    ctx.globalCompositeOperation = "screen";
    for (let wave = 0; wave < 3; wave++) {
      const waveRadius = minSide * (.035 + ((motion * .36 + wave * .34) % 1) * (.11 + closeness * .18));
      ctx.beginPath();
      for (let step = 0; step <= 64; step++) {
        const angle = step / 64 * Math.PI * 2;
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

    if (impact > .72) {
      const compression = (impact - .72) / .28;
      const coreRadius = minSide * (.035 + compression * .11);
      const core = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, coreRadius);
      core.addColorStop(0, `rgba(255,255,255,${.35 + compression * .62})`);
      core.addColorStop(.24, `rgba(255,87,180,${.25 + compression * .5})`);
      core.addColorStop(.52, `rgba(63,255,156,${.22 + compression * .48})`);
      core.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = core;
      ctx.fillRect(0, 0, w, h);
    }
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
    for (let band = 0; band < 4; band++) {
      const start = Math.floor((count - 1) * band / 4);
      const end = Math.min(count - 1, Math.max(start + 1, Math.floor((count - 1) * (band + 1) / 4)));
      const fade = .2 + .8 * band / 3;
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

      if (band >= 2) {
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

  drawEnergyAura(x, y, radius, motion, orb, color, compression, directionX, directionY, speed, acceleration) {
    const ctx = this.context;
    const w = this.width;
    const h = this.height;
    const minSide = Math.min(w, h);
    const [r, g, b] = color;
    const phase = motion * (orb ? 5.3 : 4.7) + orb * 2.1;
    const flow = Math.min(1.7, speed + acceleration * 1.6);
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

    const points = 72;
    const edge = [];
    for (let i = 0; i < points; i++) {
      const angle = i / points * Math.PI * 2;
      const turbulence = 1 + .17 * Math.sin(angle * 5 + phase * 1.2) + .105 * Math.sin(angle * 9 - phase * 1.7) + .055 * Math.sin(angle * 15 + phase * 2.1);
      const radiusAt = radius * turbulence;
      const radialX = Math.cos(angle) * radiusAt;
      const radialY = Math.sin(angle) * radiusAt * .88;
      const rear = Math.max(0, -(Math.cos(angle) * directionX + Math.sin(angle) * directionY));
      const drag = radius * flow * rear * (.2 + .1 * Math.sin(phase + angle * 3));
      edge.push([x + radialX - directionX * drag, y + radialY - directionY * drag]);
    }
    ctx.beginPath();
    ctx.moveTo((edge[0][0] + edge[points - 1][0]) * .5, (edge[0][1] + edge[points - 1][1]) * .5);
    for (let i = 0; i < points; i++) {
      const current = edge[i];
      const next = edge[(i + 1) % points];
      ctx.quadraticCurveTo(current[0], current[1], (current[0] + next[0]) * .5, (current[1] + next[1]) * .5);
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
    for (let i = 0; i < 20; i++) {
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

    // Fine sparks drift off the moving boundary, with short colored tails.
    for (let i = 0; i < 34; i++) {
      const angle = i * 2.399 + phase * (.18 + (i % 5) * .025);
      const drift = .84 + .3 * (.5 + .5 * Math.sin(phase * 2.4 + i * 1.7));
      const distance = radius * drift;
      const px = x + Math.cos(angle) * distance - directionX * radius * flow * .24;
      const py = y + Math.sin(angle) * distance * .9 - directionY * radius * flow * .24;
      const size = minSide * (.0017 + (i % 4) * .00075);
      ctx.beginPath();
      ctx.moveTo(px - Math.cos(angle) * size * 5, py - Math.sin(angle) * size * 5);
      ctx.lineTo(px + Math.cos(angle) * size, py + Math.sin(angle) * size);
      ctx.strokeStyle = `rgba(${r},${g},${b},${.4 + .45 * (.5 + .5 * Math.sin(i + phase * 3))})`;
      ctx.lineWidth = size * 1.4;
      ctx.shadowBlur = size * 6;
      ctx.shadowColor = `rgb(${r},${g},${b})`;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    ctx.globalCompositeOperation = "source-over";
  }

  drawRevealBloom(motion, amount) {
    if (amount <= 0) return;
    const ctx = this.context;
    const w = this.width;
    const h = this.height;
    const minSide = Math.min(w, h);
    const radius = minSide * (.08 + amount * 1.28);
    const centers = [
      [w * (.32 + Math.sin(motion * .18) * .08), h * (.52 + Math.sin(motion * .14) * .12), [31, 243, 132]],
      [w * (.68 + Math.cos(motion * .16) * .08), h * (.46 + Math.cos(motion * .12) * .12), [255, 76, 168]],
    ];
    ctx.globalCompositeOperation = "source-over";
    for (const [x, y, [r, g, b]] of centers) {
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, `rgba(${r},${g},${b},${.82 * amount})`);
      gradient.addColorStop(.38, `rgba(${r},${g},${b},${.45 * amount})`);
      gradient.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);
    }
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
    ctx.fillStyle = "#020504";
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
    if (this.timer !== null) window.clearTimeout(this.timer);
    if (this.frame) cancelAnimationFrame(this.frame);
    if (this.reducedTransitionFrame) cancelAnimationFrame(this.reducedTransitionFrame);
    this.timer = null;
    this.frame = 0;
    this.reducedTransitionFrame = 0;
    this.resizeObserver.disconnect();
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
  }
}
