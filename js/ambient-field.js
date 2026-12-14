const TAU = Math.PI * 2;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** Paints a low-resolution, slowly advecting field of colored light. */
export class AmbientField {
  constructor(canvas, { reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d", { alpha: false, desynchronized: true });
    this.reducedMotion = reducedMotion;
    this.lowPower = Boolean(navigator.connection?.saveData || (navigator.deviceMemory && navigator.deviceMemory <= 4));
    this.width = 0;
    this.height = 0;
    this.frame = 0;
    this.lastPaint = 0;
    this.visible = true;
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.onVisibilityChange = () => { this.visible = !document.hidden; };
    document.addEventListener("visibilitychange", this.onVisibilityChange);
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const mobile = window.matchMedia("(max-width: 700px)").matches;
    const scale = this.lowPower ? (mobile ? 0.24 : 0.3) : (mobile ? 0.34 : 0.42);
    this.width = Math.max(1, Math.round(rect.width * dpr * scale));
    this.height = Math.max(1, Math.round(rect.height * dpr * scale));
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.paint(performance.now());
  }

  prepare() {
    // The first complete frame is painted synchronously in resize().
    return new Promise(resolve => requestAnimationFrame(() => resolve()));
  }

  start() {
    if (this.reducedMotion) return;
    const tick = timestamp => {
      if (!this.visible) {
        this.frame = requestAnimationFrame(tick);
        return;
      }
      const targetFps = this.lowPower ? 18 : 24;
      if (timestamp - this.lastPaint >= 1000 / targetFps) {
        this.paint(timestamp);
        this.lastPaint = timestamp;
      }
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }

  paint(timestamp) {
    const ctx = this.context;
    const w = this.width;
    const h = this.height;
    if (!ctx || !w || !h) return;

    const t = timestamp / 1000;
    const motion = this.reducedMotion ? 0 : t;
    const blend = this.reducedMotion ? 0.5 : (Math.sin(motion * 0.15 - 0.8) + 1) / 2;
    const green = [68, 202, 128];
    const pink = [239, 112, 176];
    const mix = (a, b, amount) => a.map((channel, index) => Math.round(channel * (1 - amount) + b[index] * amount));
    const greenTint = mix(green, [154, 224, 183], blend * 0.3);
    const pinkTint = mix(pink, [222, 155, 194], (1 - blend) * 0.3);

    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#101713";
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "screen";

    const minSide = Math.min(w, h);
    const maxSide = Math.max(w, h);
    const lights = [
      { color: greenTint, radius: .78, phase: .1, speed: .22, stretch: 1.18, weight: .39 + blend * .15 },
      { color: pinkTint, radius: .76, phase: 2.1, speed: .19, stretch: .84, weight: .38 + (1 - blend) * .15 },
      { color: greenTint, radius: .62, phase: 3.8, speed: .17, stretch: .9, weight: .22 + blend * .1 },
      { color: pinkTint, radius: .64, phase: 5.4, speed: .24, stretch: 1.22, weight: .23 + (1 - blend) * .1 },
      { color: mix(green, pink, .5), radius: .91, phase: 4.5, speed: .14, stretch: 1.02, weight: .2 },
      { color: mix(green, pink, .28 + blend * .42), radius: .57, phase: .9, speed: .2, stretch: .78, weight: .18 },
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

    // A soft pearl highlight suggests a reflective glass atmosphere without a hard surface.
    ctx.globalCompositeOperation = "screen";
    const glintX = w * (.5 + Math.sin(motion * .035) * .06);
    const glintY = h * (.34 + Math.cos(motion * .041) * .045);
    const glint = ctx.createRadialGradient(glintX, glintY, 0, glintX, glintY, minSide * .48);
    glint.addColorStop(0, "rgba(255, 255, 255, .055)");
    glint.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = glint;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "source-over";
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
  }
}
