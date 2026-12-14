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
    this.timer = null;
    this.lastPaint = 0;
    this.running = false;
    this.intensity = 0;
    this.intensityAnimation = null;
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
      if (this.timer !== null) window.clearTimeout(this.timer);
      if (this.frame) cancelAnimationFrame(this.frame);
      this.timer = null;
      this.frame = 0;
      return;
    }
    this.lastPaint = 0;
    this.scheduleNextFrame();
  }

  paint(timestamp) {
    const ctx = this.context;
    const w = this.width;
    const h = this.height;
    if (!ctx || !w || !h) return;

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

  destroy() {
    this.running = false;
    if (this.timer !== null) window.clearTimeout(this.timer);
    if (this.frame) cancelAnimationFrame(this.frame);
    this.timer = null;
    this.frame = 0;
    this.resizeObserver.disconnect();
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
  }
}
