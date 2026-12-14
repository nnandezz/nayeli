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
    const blend = this.reducedMotion ? 0.5 : (Math.sin(motion * 0.052 - 1.1) + 1) / 2;
    const green = [80, 192, 125];
    const pink = [224, 112, 166];
    const mix = (a, b, amount) => a.map((channel, index) => Math.round(channel * (1 - amount) + b[index] * amount));
    const greenTint = mix(green, [131, 173, 151], blend * 0.34);
    const pinkTint = mix(pink, [190, 145, 169], (1 - blend) * 0.28);

    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#101713";
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "screen";

    const minSide = Math.min(w, h);
    const maxSide = Math.max(w, h);
    const lights = [
      { color: greenTint, x: .20, y: .32, radius: .76, phase: .0, ax: .11, ay: .12, speed: .12, weight: .34 + blend * .16 },
      { color: pinkTint, x: .78, y: .30, radius: .72, phase: 1.9, ax: .13, ay: .10, speed: .10, weight: .30 + (1 - blend) * .17 },
      { color: mix(green, pink, .48), x: .48, y: .82, radius: .70, phase: 4.1, ax: .12, ay: .08, speed: .075, weight: .19 },
      { color: greenTint, x: .88, y: .83, radius: .54, phase: 2.8, ax: .08, ay: .10, speed: .09, weight: .12 + blend * .04 },
      { color: pinkTint, x: .12, y: .77, radius: .56, phase: 5.2, ax: .10, ay: .08, speed: .08, weight: .12 + (1 - blend) * .04 },
    ];

    for (const light of lights) {
      const phase = motion * light.speed + light.phase;
      const x = (light.x + Math.sin(phase) * light.ax + Math.sin(phase * .43) * .035) * w;
      const y = (light.y + Math.cos(phase * .81) * light.ay + Math.sin(phase * .51) * .025) * h;
      const radius = minSide * light.radius * (1 + Math.sin(phase * .6) * .045);
      const [r, g, b] = light.color;
      const gradient = ctx.createRadialGradient(x, y, radius * .025, x, y, radius);
      gradient.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${light.weight})`);
      gradient.addColorStop(.42, `rgba(${r}, ${g}, ${b}, ${light.weight * .56})`);
      gradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.fillStyle = gradient;
      ctx.fillRect(x - maxSide, y - maxSide, maxSide * 2, maxSide * 2);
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
