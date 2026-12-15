const PASSAGES = [
  { scene: "first-soul", text: "Pero aquellas dos almas no eran iguales. Cada una tenía su propia esencia, su propio ritmo, su propia manera de iluminar el universo." },
  { scene: "first-soul", text: "Una brillaba con una energía cálida, intensa, llena de vida. Tenía una historia propia y una luz que solo podía pertenecerle." },
  { scene: "second-soul", text: "La otra tenía una fuerza distinta, igual de especial, con una luz que no se parecía a ninguna otra." },
  { scene: "second-soul", text: "Dos formas de existir. Dos mundos interiores. Cada una tenía su propio recorrido y su propia manera de transformar lo que la rodeaba." },
  { scene: "encounter", text: "Durante un tiempo, cada una siguió su propio camino. Pero algo empezó a cambiar cuando sus frecuencias comenzaron a encontrarse." },
  { scene: "encounter", text: "Sin dejar de ser quienes eran, empezaron a reconocerse. Sus movimientos dejaron de ser independientes. Sus luces respondían a la presencia de la otra, sus pulsos empezaron a coincidir y, poco a poco, algo invisible comenzó a unirlas." },
  { scene: "union", text: "Y entonces ocurrió algo extraordinario." },
  { scene: "union", text: "No tuvieron que convertirse en una sola cosa para estar conectadas. No tuvieron que perder su identidad ni dejar atrás aquello que las hacía diferentes." },
  { scene: "union", text: "Simplemente encontraron una forma de avanzar juntas. Porque hay conexiones que no cambian lo que eres. Cambian todo lo que puedes llegar a ser." },
  { scene: "void", text: "Antes de que existiera este mundo, antes incluso de que estas dos energías se encontraran, solo había vacío." },
  { scene: "void", text: "No había colores, movimiento ni conexiones. No existía nada que pudiera crecer, cambiar o compartirse." },
  { scene: "void", text: "Solo un espacio infinito y solitario." },
  { scene: "void-soul-one", text: "En medio de aquel vacío aparecieron dos fuerzas diferentes. Primero, una pequeña luz comenzó a respirar en la oscuridad." },
  { scene: "void-soul-two", text: "Después apareció otra. Cada una tenía su propia naturaleza, su propio recorrido y su propia forma de existir." },
  { scene: "approach", text: "Sus caminos empezaron a acercarse. No porque fueran iguales, sino porque podían descubrirse y complementarse." },
  { scene: "approach", text: "Las dos almas no eran iguales, ni necesitaban serlo. Su encuentro permitió que dos fuerzas independientes comenzaran a responderse." },
  { scene: "fusion", text: "Al entrar en contacto, sus energías se mezclaron sin borrar sus diferencias. Al unirse no dejaron de ser quienes eran." },
  { scene: "fusion", text: "Dos existencias comenzaron a crear algo que no existía antes. El rosa y el verde se entrelazaron; cada pulso conservaba algo de su origen." },
  { scene: "zero-point", text: "El instante en que ambas energías se unieron dio lugar a algo nuevo: una energía compartida, formada por las dos almas." },
  { scene: "origin-explosion", text: "La energía creció dentro de aquella unión hasta volverse inestable. Al liberar toda su fuerza, inició la expansión de un universo." },
  { scene: "world-reveal", text: "Y aquel mundo que había nacido de su unión comenzó a despertar. Cada destello, cada onda y cada partícula formaban parte de algo nuevo." },
  { scene: "world-reveal", text: "El universo ya no estaba vacío. Había encontrado dos fuerzas capaces de darle forma, de llenarlo de luz y de convertirlo en un lugar donde pudieran suceder cosas que antes ni siquiera existían." },
  { scene: "world-reveal", text: "Aquel mundo era diferente porque su origen también lo era. No pertenecía de antemano a una de las dos: era algo nuevo, creado por ambas." },
  { scene: "world-reveal", text: "Y así nació un mundo que no estaba destinado a existir hasta que sus caminos se encontraron." },
  { scene: "world-reveal", text: "Un lugar hecho de dos esencias, dos historias y una conexión que dio origen a algo completamente nuevo. Todavía quedan lugares por descubrir, historias por vivir y recuerdos que algún día formarán parte de este universo." },
  { scene: "world-reveal", text: "Porque este mundo acaba de nacer. Y lo más bonito de todo es que todavía está por escribirse." },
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
