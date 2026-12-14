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
    this.transitionDuration = reducedMotion ? 1400 : 7800;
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
    const dpr = Math.min(window.devicePixelRatio || 1, this.lowPower ? 1.15 : 1.35);
    const baseScale = this.lowPower ? (mobile ? .2 : .23) : (mobile ? .3 : .34);
    const pixelBudget = this.lowPower ? 60_000 : 132_000;
    const budgetScale = Math.sqrt(pixelBudget / (rect.width * rect.height));
    const scale = Math.min(dpr * baseScale, budgetScale);
    const width = Math.max(1, Math.round(rect.width * scale));
    const height = Math.max(1, Math.round(rect.height * scale));

    if (width === this.width && height === this.height) return;
    this.width = width;
    this.height = height;
    this.canvas.width = width;
    this.canvas.height = height;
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
    this.transitionDuration = this.reducedMotion ? 1400 : 7800;
    this.intensityAnimation = null;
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
    const targetFps = this.lowPower ? 14 : 20;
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
    const blackout = reduced ? 500 : 1050;
    const darknessHold = reduced ? 150 : 450;
    const battle = reduced ? 0 : 5100;
    const blast = reduced ? 750 : 1200;
    const lavaStart = blackout + darknessHold + battle + blast;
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

    const motion = reduced ? 0 : timestamp / 1000;
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#020504";
    ctx.fillRect(0, 0, w, h);

    if (this.renderMode === "lava") {
      this.drawLava(motion);
      return;
    }

    if (t < blackout) {
      const remain = 1 - ease(t / blackout);
      if (remain > .001) {
        this.drawLava(motion, remain);
        const veil = ctx.createLinearGradient(0, 0, 0, h);
        veil.addColorStop(0, `rgba(0,0,0,${1 - remain})`);
        veil.addColorStop(1, `rgba(0,0,0,${1 - remain})`);
        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = veil;
        ctx.fillRect(0, 0, w, h);
      }
      return;
    }

    const elapsed = t - blackout - darknessHold;
    if (elapsed < 0) return;
    if (reduced) {
      const flash = ease((elapsed - battle) / blast);
      ctx.globalCompositeOperation = "screen";
      const glow = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, minSide * (.1 + flash * 1.15));
      glow.addColorStop(0, `rgba(255,245,250,${.12 + flash * .72})`);
      glow.addColorStop(.28, `rgba(92,235,155,${flash * .8})`);
      glow.addColorStop(.58, `rgba(246,92,177,${flash * .82})`);
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      return;
    }

    if (elapsed < battle) this.drawEnergyBattle(elapsed / battle);
    else this.drawBigBang((elapsed - battle) / blast);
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
      gradient.addColorStop(0, `rgba(${r},${g},${b},${.7 * strength})`);
      gradient.addColorStop(.32, `rgba(${r},${g},${b},${.39 * strength})`);
      gradient.addColorStop(.72, `rgba(${r},${g},${b},${.12 * strength})`);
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

  drawEnergyBattle(progress) {
    const ctx = this.context;
    const w = this.width;
    const h = this.height;
    const minSide = Math.min(w, h);
    const p = Math.max(0, Math.min(1, progress));
    const speed = 1.2 + p * 8.5;
    const orbit = minSide * (.34 - p * .22);
    const centerX = w / 2;
    const centerY = h / 2;
    const pulse = .5 + .5 * Math.sin(p * Math.PI * 17);
    const colors = [[255, 49, 164], [50, 255, 144]];
    ctx.globalCompositeOperation = "screen";
    for (let orb = 0; orb < 2; orb++) {
      const direction = orb === 0 ? 1 : -1;
      const angle = p * speed * 7.3 * direction + orb * Math.PI + Math.sin(p * 21 + orb) * .42;
      const perspective = .56 + .44 * (.5 + .5 * Math.sin(angle * 1.7 + orb));
      const radius = orbit * perspective;
      const x = centerX + Math.cos(angle) * radius;
      const y = centerY + Math.sin(angle * 1.15) * radius * .72;
      const orbSize = minSide * (.047 + p * .024 + pulse * .005);
      const [r, g, b] = colors[orb];

      // Short curved light trail follows each orb and fades into the black field.
      ctx.beginPath();
      for (let step = 0; step <= 24; step++) {
        const q = step / 24;
        const past = angle - direction * q * (1.45 + p * 1.5);
        const trailRadius = orbit * (.56 + .44 * (.5 + .5 * Math.sin(past * 1.7 + orb)));
        const tx = centerX + Math.cos(past) * trailRadius;
        const ty = centerY + Math.sin(past * 1.15) * trailRadius * .72;
        if (step === 0) ctx.moveTo(tx, ty); else ctx.lineTo(tx, ty);
      }
      ctx.strokeStyle = `rgba(${r},${g},${b},${.1 + p * .2})`;
      ctx.lineWidth = minSide * (.004 + p * .004);
      ctx.shadowBlur = minSide * .08;
      ctx.shadowColor = `rgb(${r},${g},${b})`;
      ctx.stroke();
      ctx.shadowBlur = 0;

      const glow = ctx.createRadialGradient(x, y, orbSize * .03, x, y, orbSize * (2.9 + pulse));
      glow.addColorStop(0, `rgba(255,255,255,${.55 + p * .35})`);
      glow.addColorStop(.13, `rgba(${r},${g},${b},.95)`);
      glow.addColorStop(.4, `rgba(${r},${g},${b},.52)`);
      glow.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = glow;
      ctx.fillRect(x - orbSize * 4, y - orbSize * 4, orbSize * 8, orbSize * 8);

      ctx.beginPath();
      ctx.ellipse(x, y, orbSize * 1.08, orbSize * .82, angle * .35, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${r},${g},${b},.8)`;
      ctx.shadowBlur = orbSize * 2.8;
      ctx.shadowColor = `rgb(${r},${g},${b})`;
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    for (let i = 0; i < 12; i++) {
      const angle = i * 2.399 + progress * (2.5 + i % 4);
      const distance = minSide * (.12 + ((i * 29) % 100) / 100 * .3) * (1 - progress * .45);
      const x = centerX + Math.cos(angle) * distance;
      const y = centerY + Math.sin(angle * 1.21) * distance;
      const size = minSide * (.002 + (i % 3) * .001);
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 ? "rgba(255,154,215,.82)" : "rgba(145,255,190,.85)";
      ctx.shadowBlur = size * 9;
      ctx.shadowColor = ctx.fillStyle;
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    const tension = Math.max(0, (p - .72) / .28);
    const core = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, minSide * (.03 + tension * .2));
    core.addColorStop(0, `rgba(255,255,255,${.12 + tension * .75})`);
    core.addColorStop(.35, `rgba(235,90,195,${tension * .48})`);
    core.addColorStop(.7, `rgba(70,245,160,${tension * .46})`);
    core.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = core;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "source-over";
  }

  drawBigBang(progress) {
    const ctx = this.context;
    const w = this.width;
    const h = this.height;
    const minSide = Math.min(w, h);
    const p = Math.max(0, Math.min(1, progress));
    const radius = minSide * (.045 + p * 1.25);
    const alpha = 1 - p * .12;
    ctx.globalCompositeOperation = "screen";
    const colors = [
      [255, 67, 174, -.16], [49, 255, 150, .15], [255, 192, 230, 0],
    ];
    for (const [r, g, b, offset] of colors) {
      const cx = w * (.5 + offset);
      const cy = h * (.5 + offset * .28);
      const gradient = ctx.createRadialGradient(cx, cy, radius * .03, cx, cy, radius * (1 + Math.sin(p * 12 + offset) * .04));
      gradient.addColorStop(0, `rgba(${r},${g},${b},${alpha * .55})`);
      gradient.addColorStop(.34, `rgba(${r},${g},${b},${alpha * .42})`);
      gradient.addColorStop(.78, `rgba(${r},${g},${b},${alpha * .16})`);
      gradient.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);
    }
    const fullFlash = Math.max(0, Math.min(1, (p - .62) / .32)) * .2;
    ctx.fillStyle = `rgba(246,236,245,${fullFlash})`;
    ctx.fillRect(0, 0, w, h);
    const ringRadius = radius * (.22 + p * .92);
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, ringRadius, ringRadius * (h / w), 0, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255,245,252,${.55 * (1 - p)})`;
    ctx.lineWidth = minSide * (.008 + .012 * (1 - p));
    ctx.shadowBlur = minSide * .13;
    ctx.shadowColor = "#fff";
    ctx.stroke();
    ctx.shadowBlur = 0;
    for (let i = 0; i < 20; i++) {
      const angle = i * 2.399 + p * .5;
      const distance = radius * (.18 + ((i * 37) % 100) / 100 * .72);
      const x = w / 2 + Math.cos(angle) * distance;
      const y = h / 2 + Math.sin(angle) * distance;
      const size = minSide * (.002 + ((i * 13) % 5) * .001) * (1 - p * .25);
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${i % 2 ? "80,255,174" : "255,166,218"},${.85 * (1 - p * .5)})`;
      ctx.fill();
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
