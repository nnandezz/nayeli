const CHAPTERS = [
  {
    title: "I · DOS ESENCIAS",
    passages: [
      "Pero aquellas dos almas no eran iguales. Cada una tenía su propia esencia, su propio ritmo, su propia manera de iluminar el universo.",
      "Una brillaba con una energía cálida, intensa, llena de vida. La otra tenía una fuerza distinta, igual de especial, con una luz que no se parecía a ninguna otra.",
      "Dos formas de existir. Dos mundos interiores. Dos energías que todavía no sabían todo lo que estaban a punto de crear.",
    ],
  },
  {
    title: "II · DOS FRECUENCIAS",
    passages: [
      "Durante un tiempo, cada una siguió su propio camino. Pero algo empezó a cambiar cuando sus frecuencias comenzaron a encontrarse.",
      "Sin dejar de ser quienes eran, empezaron a reconocerse. Sus movimientos dejaron de ser independientes. Sus luces respondían a la presencia de la otra, sus pulsos empezaron a coincidir y, poco a poco, algo invisible comenzó a unirlas.",
    ],
  },
  {
    title: "III · LA CONEXIÓN",
    passages: [
      "Y entonces ocurrió algo extraordinario.",
      "No tuvieron que convertirse en una sola cosa para estar conectadas. No tuvieron que perder su identidad ni dejar atrás aquello que las hacía diferentes.",
      "Simplemente encontraron una forma de avanzar juntas. Porque hay conexiones que no cambian lo que eres. Cambian todo lo que puedes llegar a ser.",
    ],
  },
  {
    title: "IV · UN UNIVERSO QUE RESPONDE",
    passages: [
      "Y aquel mundo que había nacido de su unión comenzó a despertar.",
      "Cada destello, cada onda y cada partícula formaban parte de algo nuevo. El universo ya no estaba vacío. Había encontrado dos fuerzas capaces de darle forma, de llenarlo de luz y de convertirlo en un lugar donde pudieran suceder cosas que antes ni siquiera existían.",
      "Aquel mundo era diferente porque su origen también lo era.",
    ],
  },
  {
    title: "V · UN MUNDO POR ESCRIBIR",
    passages: [
      "Y así nació un mundo que no estaba destinado a existir hasta que sus caminos se encontraron.",
      "Un lugar hecho de dos esencias, dos historias y una conexión que dio origen a algo completamente nuevo. Todavía quedan lugares por descubrir, historias por vivir y recuerdos que algún día formarán parte de este universo.",
      "Porque este mundo acaba de nacer. Y lo más bonito de todo es que todavía está por escribirse.",
    ],
  },
];

const wait = milliseconds => new Promise(resolve => window.setTimeout(resolve, milliseconds));

export class PhaseOneDirector {
  constructor({ screen, ambientField }) {
    this.screen = screen;
    this.ambientField = ambientField;
    this.content = screen.querySelector("#phase-one-content");
    this.title = screen.querySelector("#phase-one-chapter");
    this.caption = screen.querySelector("#phase-one-caption");
    this.button = screen.querySelector("#phase-continue");
    this.instruction = screen.querySelector(".phase-instruction");
    this.started = false;
    this.completed = false;
    this.chapterIndex = 0;
    this.passageIndex = 0;
    this.busy = false;
    this.button.addEventListener("click", () => { void this.advance(); });
  }

  passageDuration(text) {
    const wordCount = text.trim().split(/\s+/).length;
    return Math.max(5_200, Math.min(11_500, Math.round(wordCount * 286 + 1_800)));
  }

  showCurrent() {
    const chapter = CHAPTERS[this.chapterIndex];
    this.content.dataset.sequence = String(this.chapterIndex + 1);
    this.title.textContent = chapter.title;
    this.caption.textContent = chapter.passages[this.passageIndex];
    this.ambientField.setPhaseOneSequence(this.chapterIndex + 1);
    this.completed = this.chapterIndex === CHAPTERS.length - 1 && this.passageIndex === chapter.passages.length - 1;
    this.button.hidden = this.completed;
  }

  async advance() {
    if (!this.started || this.busy || this.completed) return;
    this.busy = true;
    this.button.disabled = true;
    this.caption.classList.add("is-leaving");
    await wait(500);
    const chapter = CHAPTERS[this.chapterIndex];
    if (++this.passageIndex >= chapter.passages.length) {
      this.chapterIndex++;
      this.passageIndex = 0;
    }
    this.showCurrent();
    if (this.chapterIndex !== 0 || this.passageIndex !== 0) this.instruction.hidden = true;
    this.caption.classList.remove("is-leaving");
    await wait(650);
    this.button.disabled = false;
    this.busy = false;
  }

  start() {
    if (this.started) return false;
    this.started = true;
    this.showCurrent();
    return true;
  }
}
