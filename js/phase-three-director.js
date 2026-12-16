const MOMENTS = [
  { title: "Lo que permanece", body: "Hay cosas que no necesitan quedarse quietas para ser importantes. Algunas cambian de forma y, aun así, siguen acompañándonos.", action: "Seguir la luz" },
  { title: "Una forma de cuidar", body: "Cuidar algo no significa decidir por ello. A veces basta con dejar espacio, mirar con atención y permitir que encuentre su propio ritmo.", action: "Abrir el espacio" },
  { title: "Un lugar posible", body: "Imagina un lugar que no estaba en ningún mapa. No tiene una puerta fija: aparece cada vez que dos caminos se hacen sitio el uno al otro.", action: "Ver cómo despierta" },
  { title: "Lo que puede crecer", body: "En ese lugar, cada gesto pequeño cambia el paisaje. Nada está escrito de antemano; lo que venga tendrá la forma de quienes lo construyan.", action: "Dejarlo crecer" },
  { title: "Todavía por escribir", body: "No hace falta conocer el final para saber que el viaje importa. Algunas páginas esperan en blanco porque merecen ser llenadas a su tiempo.", action: "Guardar este instante" },
  { title: "Un silencio lleno de luz", body: "Y cuando las palabras descansan, lo que han creado permanece. La luz se recoge despacio, sin borrar el camino que la trajo hasta aquí.", action: "Cerrar los ojos" },
];

const wait = ms => new Promise(resolve => window.setTimeout(resolve, ms));

export class PhaseThreeDirector {
  constructor({ screen, progressStore, reducedMotion = false }) {
    this.screen = screen;
    this.scene = screen.querySelector("#phase-three-scene");
    this.progressStore = progressStore;
    this.reducedMotion = reducedMotion;
    this.index = 0;
    this.busy = false;
    this.finished = false;
    this.screen.addEventListener("click", event => {
      const button = event.target.closest("button[data-next]");
      if (button && !this.busy && !this.finished) void this.advance();
    });
  }

  start({ completed = false } = {}) {
    this.index = 0;
    this.finished = completed;
    this.screen.dataset.ending = String(completed);
    if (completed) {
      this.scene.replaceChildren();
      this.screen.classList.add("is-complete");
      return;
    }
    this.screen.classList.remove("is-complete");
    this.render();
  }

  render() {
    const moment = MOMENTS[this.index];
    this.scene.classList.remove("is-revealing");
    this.scene.innerHTML = `<p class="phase-three-overline">UN ESPACIO ENTRE DOS CAMINOS</p><h1>${moment.title}</h1><p class="phase-three-copy">${moment.body}</p><button class="phase-three-next" type="button" data-next>${moment.action}<span aria-hidden="true"> ↗</span></button><p class="phase-three-progress">${String(this.index + 1).padStart(2, "0")} <span>/</span> 06</p>`;
    void this.scene.offsetWidth;
    this.scene.classList.add("is-revealing");
  }

  async advance() {
    if (this.busy || this.finished) return;
    this.busy = true;
    this.scene.classList.remove("is-revealing");
    this.scene.classList.add("is-departing");
    await wait(this.reducedMotion ? 180 : 520);
    this.index++;
    if (this.index < MOMENTS.length) {
      this.scene.classList.remove("is-departing");
      this.render();
      await wait(this.reducedMotion ? 180 : 300);
      this.busy = false;
      return;
    }
    this.finished = true;
    this.screen.classList.add("is-complete");
    await wait(this.reducedMotion ? 400 : 2400);
    this.progressStore.completePhaseThree();
    this.scene.replaceChildren();
    this.busy = false;
  }
}
