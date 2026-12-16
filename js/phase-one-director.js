const PASSAGES = [
  { scene: "first-soul", text: "Dos almas distintas, cada una con su esencia y su propia forma de iluminar el universo." },
  { scene: "second-soul", text: "En la oscuridad, una segunda luz despertó: diferente, única y llena de posibilidades." },
  { scene: "encounter", text: "En un universo inmenso, sus caminos se acercaron y sus pulsos empezaron a responderse." },
  { scene: "union", text: "Sin dejar de ser distintas, encontraron una manera de avanzar juntas." },
  { scene: "void", text: "Antes de aquel encuentro solo existía el vacío: un espacio sin color ni movimiento." },
  { scene: "void-soul-one", text: "En la oscuridad, una pequeña luz comenzó a respirar." },
  { scene: "void-soul-two", text: "Desde la distancia, otra luz respondió." },
  { scene: "approach", text: "Sus caminos se acercaron, no por ser iguales, sino porque podían encontrarse." },
  { scene: "fusion", text: "Sus energías se mezclaron sin borrar lo que hacía única a cada una." },
  { scene: "zero-point", text: "De aquella unión nació una energía nueva, formada por ambas almas." },
  { scene: "origin-explosion", text: "Al crecer, la energía se liberó y comenzó a expandir un universo." },
  { scene: "world-reveal", text: "El vacío se llenó de color y vida: un mundo creado por dos almas, abierto a todo lo que aún está por escribirse." },
  { scene: "phase-one-hook", text: "El universo ya nació. Ahora empieza la parte más nuestra de esta historia." },
];

const wait = milliseconds => new Promise(resolve => window.setTimeout(resolve, milliseconds));

export class PhaseOneDirector {
  constructor({ screen, ambientField, onPhaseTwoStart }) {
    this.screen = screen;
    this.ambientField = ambientField;
    this.onPhaseTwoStart = onPhaseTwoStart;
    this.content = screen.querySelector("#phase-one-content");
    this.caption = screen.querySelector("#phase-one-caption");
    this.button = screen.querySelector("#phase-continue");
    this.started = false;
    this.busy = false;
    this.index = 0;
    this.button.addEventListener("click", () => { void this.advance(); });
  }

  showCurrent() {
    const passage = PASSAGES[this.index];
    this.content.dataset.sequence = String(Math.min(5, Math.max(1, Math.ceil((this.index + 1) / 5))));
    this.content.dataset.scene = passage.scene;
    this.content.dataset.passage = String(this.index + 1);
    delete this.content.dataset.expanded;
    this.caption.textContent = passage.text;
    this.ambientField.setPhaseOneSequence(passage.scene);
    this.button.hidden = false;
    this.button.disabled = true;
    if (this.content.scrollHeight > this.content.clientHeight) this.content.dataset.expanded = "true";
  }

  async advance() {
    if (!this.started || this.busy) return;
    this.busy = true;
    this.button.disabled = true;
    const label = this.button.querySelector("span");
    if (PASSAGES[this.index]?.scene === "origin-explosion") {
      this.button.dataset.waiting = "true";
      this.button.setAttribute("aria-label", "Esperando a que la explosión termine");
      if (label) label.textContent = "La energía está a punto de liberarse…";
      await this.ambientField.waitForPhaseOneExplosion();
      delete this.button.dataset.waiting;
      this.button.removeAttribute("aria-label");
      if (label) label.textContent = "Continuar";
    }
    this.caption.classList.add("is-leaving");
    await wait(500);
    if (this.index === PASSAGES.length - 1) {
      const transitioned = await this.onPhaseTwoStart?.();
      this.busy = false;
      if (!transitioned) this.button.disabled = false;
      return;
    }
    this.showCurrentAt(++this.index);
    this.caption.classList.remove("is-leaving");
    await wait(650);
    this.busy = false;
    this.button.disabled = false;
  }

  showCurrentAt(index) {
    this.index = index;
    this.showCurrent();
  }

  start() {
    if (this.started) return false;
    this.started = true;
    this.index = 0;
    this.showCurrent();
    return true;
  }
}
