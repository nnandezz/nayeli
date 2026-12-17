const MEMORIES = [
  {
    kind: "song", layout: "blue-current", title: "ACELERÁ", artist: "Lucho RK", indexLabel: "• ACELERÁ",
    paragraphs: [
      "Esta canción es muy especial para mí, no solo porque describe literalmente nuestro amor, sino porque fue la primera canción que escuché de Lucho. El 27 de marzo de 2025 salió esta canción y YouTube me recomendó el videoclip. Desde que la escuché me enamoré de la música de Lulú y, desde que te conozco, entiendo perfectamente lo que sintió al escribirla.",
      "Además, tanto la portada como el videoclip están llenos del color azul, que como ya sabrás, es nuestro color. Cada vez que veo ese azul me acuerdo de ti."
    ],
    trackId: "acelera"
  },
  {
    kind: "song", layout: "soft-orbit", title: "AIRE", artist: "Lucho RK", indexLabel: "• AIRE",
    paragraphs: [
      "Esta perfectamente una de mis canciones favoritas de Lucho, significa muchas cosas, pero sobre todo, la vuelta del Lucho romántico que tanto estaba esperando.",
      "Además de que salió en una fecha en la que tú y yo estábamos separados, cosa que no volverá a ocurrir nunca más."
    ],
    trackId: "aire"
  },
  {
    kind: "song", layout: "resonance", title: "POR QUÉ SERÁ", artist: "Lucho RK", indexLabel: "• POR QUÉ SERÁ",
    paragraphs: [
      "La canción que probablemente más sentido le da a todo esto, tanto a esta página como a todo lo que hemos construido juntos hasta ahora.",
      "Ha llegado un punto en el que ese \"por algo será\" se ha vuelto muy importante para mí. No sé si para ti significa lo mismo, pero para mí le da sentido a todo lo que tenemos como pareja.",
      "Cada pregunta que te hagas, cada duda que tengas, cada vez que estés sensible... Piensa que será por algo."
    ],
    quote: "No sé si es casualidad,\nque nuestros horóscopos sean compatibles\nen amor y amistad,\npor algo será...",
    trackId: "porque-sera"
  },
  {
    kind: "song", layout: "horizon", title: "GÁLDAR", artist: "Quevedo", indexLabel: "• GÁLDAR",
    paragraphs: [
      "Con esta canción pasa algo diferente. Cuando salió, tú ya me habías olvidado, porque estábamos separados, (nada nuevo) pero al reencontrarnos entendí perfectamente por qué esta canción me recuerda tanto a nosotros.",
      "Habla de esa sensación de conocer a alguien y sentir que llevas toda la vida junto a esa persona. De cómo, aunque tuviésemos todo el tiempo del mundo para conocernos, desde el primer momento sentíamos una conexión enorme.",
      "Lo mejor de todo esto es que el resultado ha sido tal y como esperábamos: no una vida perfecta, sino una vida juntos."
    ],
    trackId: "galdar"
  },
  {
    kind: "song", layout: "summer-glass", title: "COLUMBIA", artist: "Quevedo", indexLabel: "• Columbia",
    paragraphs: [
      "Esta canción tiene algo especial, aunque no nos describa exactamente, ya que habla de una pareja que se conoce por sorpresa.",
      "Cuenta la historia de una chica que no tenía pensado tener una relación durante el verano, porque solo quería salir y disfrutar, mientras que él insistía e insistía hasta finalmente conseguir estar con ella.",
      "Tristemente, la canción no tiene un buen final, ya que en el videoclip se ve cómo terminan separándose y ella acaba pasando de él cuando la llama, pese a todo lo que han vivido durante ese verano juntos.",
      "Por supuesto, espero que nosotros no acabemos así, porque todavía tenemos toda una vida por delante para seguir construyendo nuestra historia juntitos."
    ],
    trackId: "columbia"
  },
  {
    kind: "playlist", layout: "playlist-reveal",
    title: "¿Te pensabas que solo iban a ser 5 canciones?",
    link: "https://open.spotify.com/playlist/1F5H5UjYqPnmWZVvEDop1D?si=DdvItgSlRN6QHI5dtcmUQQ&utm_source=copy-link&pi=Z2eyY8bYQ_aNg&sci=spotify%3Acard-config%3A7abWKuLoVKs8Jz1EkY1328",
    linkText: "Entra aquí para morirte de amor"
  },
  {
    kind: "character", layout: "character-duo", title: "Peter y Gwen", subtitle: "The Amazing Spider-Man 2", indexLabel: "• Peter y Gwen",
    paragraphs: [
      "Esta es probablemente mi pareja favorita de toda la historia. En muchos universos existirán muchos Peter y muchas Gwen, pero especialmente estos hacen que llore cada vez que veo la película.",
      "Spider-Man es un personaje entendido para sacrificar todo lo que tiene por su deber, pero este eligió a su novia por delante de todo sin tener que renunciar a ser Spider-Man.",
      "Es lo que le dice Peter a Gwen justo después de escribir con telarañas \"I Love You\" en un puente para que Gwen lo vea.",
      "Tristemente, la historia no acaba muy bien. Peter sabía de sobra que tener a Gwen en su vida iba a traerle problemas, ya que la estaría poniendo en peligro, y finalmente es lo que ocurre."
    ],
    quote: "\"Tú eres mi camino\"",
    image: "https://i.pinimg.com/736x/fa/a4/3c/faa43c106235239d262d93913d55f4ee.jpg",
    alt: "Peter Parker y Gwen Stacy"
  },
  {
    kind: "character", layout: "character-portrait", title: "Anakin y Padme", subtitle: "Star Wars", indexLabel: "• Anakin y Padme",
    paragraphs: [
      "Sé que no te gusta Star Wars, así que voy a explicarte qué es lo que más me gusta de la franquicia: esta relación.",
      "A los Jedi les tiene prohibido tener emociones fuertes, ya que creen que al tenerlas se desvían del camino de la fuerza. Por eso estos dos llevaban su relación con discreción, pero pasó lo inevitable.",
      "Anakin amaba tanto a Padme que cayó al lado oscuro buscando poder únicamente porque quería salvarla de una premonición que había tenido donde veía que moría.",
      "Él quería evitar eso a toda costa. Sería capaz de sacrificarse solamente por su amada, la cual estaba embarazada. Quería el poder de toda la galaxia únicamente para salvarla."
    ],
    image: "https://static.wikia.nocookie.net/esstarwars/images/7/7d/IIWdD015.jpg/revision/latest?cb=20061128214612",
    alt: "Anakin y Padme"
  },
  {
    kind: "character", layout: "character-memory", title: "Mia y Sebastian", subtitle: "La La Land", indexLabel: "• Mia y Sebastian",
    paragraphs: [
      "Son literalmente IlloJuan y Masi, y espero que nunca tengamos que ser nosotros.",
      "Aunque sinceramente, si hay que sacrificar la relación solo porque tú cumplas tus sueños, estaría totalmente de acuerdo, aunque tú me lo niegues, porque te conozco, pero sabes en el fondo que es lo que debemos hacer si algún día nos encontramos en esa situación. Siempre te desearé lo mejor, lo más grande y que seas feliz, incluso si eso implica no estar juntos."
    ],
    image: "https://i1.sndcdn.com/artworks-000200484643-zcpkdx-t1080x1080.jpg",
    alt: "Mia y Sebastian"
  },
  {
    kind: "character", layout: "character-wide", title: "Woody y Bo Peep", subtitle: "Toy Story", indexLabel: "• Woody y Bo Peep",
    paragraphs: [
      "Cuando era pequeño Toy Story era mi saga favorita de películas, me las veía una y otra y otra vez, hasta el punto de querer tener todos los muñecos de las películas, aunque a día de hoy con la edad me gustaría más tener una mansión de juguetes para quedarme con ese mundo tan bonito.",
      "Woody y Bo nunca han tenido una relación confirmada, aunque en la primera película queda claro que existe una atracción entre ellos. Bo es una chica reservada y tranquila que sabe perfectamente lo que hace y todo lo que quiere, mientras que Woody es un vaquero que siempre ha vivido con su dueño.",
      "Y Woody es un valiente vaquero que siempre se ha mantenido fiel a su dueño, pero llegó un punto en el que entendió que su amor por Bo estaba por encima de todo, así que dejó todo atrás y se fue detrás de ella.",
      "Todo esto ocurre tras un parón de más de diez años. Bo, al ser una muñeca que venía en una lámpara, fue vendida, separando sus caminos durante mucho tiempo. Sin embargo, el destino quiso que se reencontraran y que esta vez no se separaran jamás."
    ],
    image: "https://i.pinimg.com/736x/c2/b6/a6/c2b6a6ded9872eb06606c1d85abc45d8.jpg",
    alt: "Woody y Bo Peep"
  },
  {
    kind: "character", layout: "character-orbit", title: "Derek y Abi", subtitle: "REFLEJO.42", indexLabel: "• Derek y Abi",
    paragraphs: [
      "Esto es probablemente lo que menos te esperabas: dos personajes de un libro. Efectivamente, mi amor, yo también leo libros, y precisamente este es uno de los que más me gustan.",
      "Pero te voy a hablar de ellos dos, no de la historia del libro. Ambos aparecen desorientados en un mundo apocalíptico sin recordar nada y con un 42 tatuado en el brazo, y eso es lo que los empieza a unir.",
      "Lo que más me gusta de ellos, y es lo que probablemente más se asemeja a nosotros, es que ella es una tía cabezota e hiperactiva y que él es un tío cabezón e impaciente. Literalmente nosotros.",
      "Y realmente no recuerdo qué ocurre entre ellos, porque la última vez que me lo leí fue el año pasado, pero recuerdo a la perfección que había una TSNR (Tensión Sexual No Resuelta) entre ellos apoteósica."
    ],
    image: "https://m.media-amazon.com/images/I/91q8rsx+DXL._UF1000,1000_QL80_.jpg",
    alt: "Derek y Abi"
  }
];

const wait = milliseconds => new Promise(resolve => window.setTimeout(resolve, milliseconds));

const FINALE_IMAGE_PATHS = Object.freeze([
  { x: -68, y: -32, mx: -33, my: -19, turn: -24, delay: 0, flight: 2800 },
  { x: 66, y: -48, mx: 31, my: -24, turn: 19, delay: 620, flight: 3000 },
  { x: -61, y: 38, mx: -29, my: 18, turn: 32, delay: 1240, flight: 2700 },
  { x: 69, y: 30, mx: 35, my: 15, turn: -17, delay: 1860, flight: 3100 },
  { x: -14, y: -69, mx: -7, my: -34, turn: 14, delay: 2480, flight: 2850 },
  { x: 23, y: 68, mx: 12, my: 34, turn: -28, delay: 3100, flight: 3050 },
  { x: 68, y: -8, mx: 34, my: -4, turn: 28, delay: 3720, flight: 2750 },
  { x: -69, y: 4, mx: -34, my: 2, turn: -14, delay: 4340, flight: 3000 },
  { x: 29, y: -68, mx: 14, my: -34, turn: 23, delay: 4960, flight: 2900 },
  { x: -35, y: 66, mx: -17, my: 33, turn: -21, delay: 5580, flight: 3100 },
]);

const finaleStarMarkup = () => Array.from({ length: 42 }, (_, index) => {
  const angle = index * 2.399963229728653;
  const radius = 8 + ((index * 37) % 46);
  const x = 50 + Math.cos(angle) * radius;
  const y = 50 + Math.sin(angle) * radius * .62;
  const size = .8 + ((index * 13) % 16) / 10;
  const delay = -((index * 173) % 3600);
  return `<i style="--x:${x.toFixed(2)}%;--y:${y.toFixed(2)}%;--star-size:${size.toFixed(1)}px;--star-delay:${delay}ms"></i>`;
}).join("");

const finaleBurstMarkup = () => Array.from({ length: 36 }, (_, index) => {
  const angle = index * 2.399963229728653;
  const reach = 42 + ((index * 29) % 48);
  const dx = Math.cos(angle) * reach;
  const dy = Math.sin(angle) * reach;
  const size = 2 + ((index * 7) % 4);
  return `<i class="${index % 2 ? "is-rose" : "is-mint"}" style="--dx:${dx.toFixed(1)}vw;--dy:${dy.toFixed(1)}vh;--burst-size:${size}px;--burst-delay:${(index % 7) * 18}ms"></i>`;
}).join("");

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

export class PhaseTwoDirector {
  constructor({ screen, reducedMotion = false, audio, sequenceAudio = null, ambientField = null }) {
    this.screen = screen;
    this.world = screen.querySelector("#phase-two-world");
    this.reducedMotion = reducedMotion;
    this.audio = audio;
    this.sequenceAudio = sequenceAudio;
    this.ambientField = ambientField;
    this.title = screen.querySelector("#phase-two-title-screen");
    this.announcement = screen.querySelector("#phase-two-announcement");
    this.memory = screen.querySelector("#phase-two-memory");
    this.navigation = screen.querySelector("#phase-two-navigation");
    this.previousButton = screen.querySelector("#phase-two-previous");
    this.nextButton = screen.querySelector("#phase-two-next");
    this.counter = screen.querySelector("#phase-two-counter");
    this.current = -1;
    this.step = "title";
    this.busy = false;
    this.started = false;
    this.memoryCache = new Map();
    this.preloadedImages = new Set();
    this.audio.onUpdate = () => {
      this.screen.querySelectorAll(".memory-player").forEach(player => this.audio.refreshPlayer(player));
      if (this.busy) this.screen.querySelectorAll("button").forEach(button => { button.disabled = true; });
    };
    this.screen.addEventListener("click", event => {
      const button = event.target.closest("button[data-phase-two-action]");
      if (!button || button.disabled || this.busy) return;
      if (button.dataset.phaseTwoAction === "title-continue") void this.showAnnouncement();
      else if (button.dataset.phaseTwoAction === "announcement-continue") void this.goTo(0);
      else if (button.dataset.phaseTwoAction === "track-toggle") void this.audio.toggle(button.dataset.trackId);
      else if (button.dataset.phaseTwoAction === "loop-toggle") this.audio.toggleLoop(button.dataset.trackId);
    });
    this.previousButton.addEventListener("click", () => { if (!this.busy) void this.goTo(this.current - 1); });
    this.nextButton.addEventListener("click", () => {
      if (this.busy) return;
      if (this.current === MEMORIES.length - 1) void this.finishChapter();
      else void this.goTo(this.current + 1);
    });
  }

  shouldSuppressUiPop(button) {
    return button === this.nextButton
      && this.started
      && !this.busy
      && this.current === MEMORIES.length - 1;
  }

  async finishChapter() {
    if (!this.started || this.busy || this.current !== MEMORIES.length - 1) return false;
    this.busy = true;
    this.screen.querySelectorAll("button").forEach(button => { button.disabled = true; });
    this.navigation.classList.add("is-finalizing");
    void this.navigation.offsetWidth;
    const hideNavigation = wait(this.reducedMotion ? 350 : 900).then(() => {
      this.navigation.hidden = true;
      this.navigation.classList.remove("is-finalizing");
    });
    const outgoing = this.memory;
    if (outgoing) {
      outgoing.inert = true;
      outgoing.classList.add("is-leaving-forward");
    }

    const timing = this.reducedMotion
      ? { arrival: 1500, fusion: 900, charge: 1200, hole: 700, cardLead: 350, cards: 4200, universe: 1700, camera: 2100 }
      : { arrival: 9500, fusion: 6500, charge: 7000, hole: 2600, cardLead: 1600, cards: 9000, universe: 9000, camera: 6200 };
    const finale = document.createElement("div");
    finale.className = "phase-two-finale";
    finale.style.setProperty("--orb-arrival-duration", `${timing.arrival}ms`);
    finale.style.setProperty("--orb-fusion-duration", `${timing.fusion}ms`);
    finale.style.setProperty("--orb-charge-duration", `${timing.charge}ms`);
    finale.style.setProperty("--hole-birth-duration", `${timing.hole}ms`);
    finale.style.setProperty("--card-wave-duration", `${timing.cards}ms`);
    finale.style.setProperty("--universe-fold-duration", `${timing.universe}ms`);
    finale.style.setProperty("--camera-fall-duration", `${timing.camera}ms`);
    finale.innerHTML = `
      <div class="finale-starfield" aria-hidden="true">${finaleStarMarkup()}</div>
      <div class="finale-orb finale-orb--rose" aria-hidden="true"><i class="finale-orb-flare"></i><i class="finale-orb-ember"></i></div>
      <div class="finale-orb finale-orb--mint" aria-hidden="true"><i class="finale-orb-flare"></i><i class="finale-orb-ember"></i></div>
      <div class="finale-fusion-core" aria-hidden="true"><i class="finale-fusion-ribbon finale-fusion-ribbon--rose"></i><i class="finale-fusion-ribbon finale-fusion-ribbon--mint"></i><i class="finale-fusion-glint"></i></div>
      <div class="finale-explosion" aria-hidden="true"><i class="finale-white-flash"></i><i class="finale-shockwave finale-shockwave--one"></i><i class="finale-shockwave finale-shockwave--two"></i><div class="finale-burst-particles">${finaleBurstMarkup()}</div></div>
      <svg class="finale-lensing-filters" xmlns="http://www.w3.org/2000/svg" width="0" height="0" focusable="false" aria-hidden="true">
        <defs>
          <filter id="finale-gravity-lens-soft" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".018 .031" numOctaves="1" seed="11" result="field"/><feDisplacementMap in="SourceGraphic" in2="field" scale="11" xChannelSelector="R" yChannelSelector="G"/></filter>
          <filter id="finale-gravity-lens-mid" x="-28%" y="-28%" width="156%" height="156%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".014 .027" numOctaves="2" seed="19" result="field"/><feDisplacementMap in="SourceGraphic" in2="field" scale="26" xChannelSelector="R" yChannelSelector="G"/></filter>
          <filter id="finale-gravity-lens-strong" x="-38%" y="-38%" width="176%" height="176%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".012 .023" numOctaves="2" seed="27" result="field"/><feDisplacementMap in="SourceGraphic" in2="field" scale="48" xChannelSelector="R" yChannelSelector="G"/></filter>
        </defs>
      </svg>
      <div class="finale-black-hole" aria-hidden="true"><i class="finale-polar-jet finale-polar-jet--top"></i><i class="finale-polar-jet finale-polar-jet--bottom"></i><i class="finale-accretion-disc"></i><i class="finale-event-horizon"></i><i class="finale-singularity"></i></div>
      <div class="finale-suction-cards" aria-hidden="true"></div>
      <div class="finale-space-warp" aria-hidden="true"></div>
      <div class="finale-gravity-shadow" aria-hidden="true"></div>
      <div class="finale-blackout" aria-hidden="true"></div>
      <h1 class="finale-entry-title" aria-hidden="true">texto de ejemplo</h1>`;
    this.world.append(finale);
    this.populateFinaleMemoryCards(finale);
    this.ambientField?.beginBlackHoleTransition?.();
    await new Promise(resolve => requestAnimationFrame(() => { finale.classList.add("is-active"); resolve(); }));

    const removeOutgoing = wait(this.reducedMotion ? 450 : 2300).then(() => outgoing?.remove());
    this.ambientField?.setBlackHoleTransitionStage?.("arrival", timing.arrival);
    this.playCinematicCue("playWhoosh", .38, 1.25);
    await wait(timing.arrival);

    finale.classList.add("is-fusing");
    this.ambientField?.setBlackHoleTransitionStage?.("fusion", timing.fusion);
    this.playCinematicCue("playThud", .35);
    this.playCinematicCue("playWhoosh", .42, 1.35);
    await wait(timing.fusion);

    finale.classList.add("is-charging");
    this.ambientField?.setBlackHoleTransitionStage?.("charge", timing.charge);
    this.playCinematicCue("playWhoosh", .52, 1.55);
    await wait(timing.charge);

    // The musical bed and any song are cut synchronously on the exact frame
    // that starts the white impact. This intentionally does not use a fade.
    try { this.audio.cutForFinale(); } catch {}
    try { this.sequenceAudio?.enterPhase?.("explosion"); } catch {}
    finale.classList.add("is-exploding");
    this.ambientField?.setBlackHoleTransitionStage?.("explosion", timing.hole);
    this.playCinematicCue("playThud", 1.42);
    this.playCinematicCue("playWhoosh", 1.35, 1.6);
    await wait(timing.hole);

    finale.classList.add("is-hole-born");
    this.ambientField?.setBlackHoleTransitionStage?.("hole-born", timing.hole);
    this.playCinematicCue("playThud", .62);
    await wait(timing.cardLead);

    finale.classList.add("is-absorbing-cards");
    this.ambientField?.setBlackHoleTransitionStage?.("absorbing-cards", timing.cards);
    this.playCinematicCue("playWhoosh", .78, 1.55);
    const imageTimeScale = this.reducedMotion ? .42 : 1;
    const imageWhooshDuration = this.reducedMotion ? .34 : .48;
    for (const [index, path] of FINALE_IMAGE_PATHS.entries()) {
      const delay = Math.round(path.delay * imageTimeScale);
      const flight = Math.round(path.flight * imageTimeScale);
      window.setTimeout(() => this.playCinematicCue("playWhoosh", .18 + (index % 3) * .045, imageWhooshDuration), delay);
      window.setTimeout(() => this.playCinematicCue("playWhoosh", .2 + (index % 3) * .04, imageWhooshDuration), delay + Math.round(flight * .88));
    }
    await wait(timing.cards + 160);
    // Release the temporary compositor hints as soon as the last image has
    // vanished; the empty layer remains hidden until the camera is consumed.
    finale.classList.remove("is-absorbing-cards");

    finale.classList.add("is-absorbing-universe");
    this.ambientField?.setBlackHoleTransitionStage?.("absorbing-universe", timing.universe);
    this.playCinematicCue("playWhoosh", .88, 1.6);
    await wait(timing.universe);

    finale.classList.add("is-consuming-view");
    const imageLayer = finale.querySelector(".finale-suction-cards");
    if (imageLayer) { imageLayer.hidden = true; imageLayer.inert = true; }
    outgoing?.remove();
    this.screen.querySelectorAll(".phase-two-memory").forEach(memory => { memory.hidden = true; memory.inert = true; });
    this.ambientField?.setBlackHoleTransitionStage?.("consuming-view", timing.camera);
    this.playCinematicCue("playThud", .78);
    this.playCinematicCue("playWhoosh", 1.08, 1.65);
    await wait(timing.camera);

    finale.classList.add("is-black-screen");
    this.ambientField?.setBlackHoleTransitionStage?.("black", 3000);
    try { this.sequenceAudio?.enterPhase?.("white"); } catch {}
    await wait(3000);
    const entryTitle = finale.querySelector(".finale-entry-title");
    entryTitle?.setAttribute("aria-hidden", "false");
    finale.classList.add("is-entry");
    await hideNavigation;
    await removeOutgoing;
    await wait(this.reducedMotion ? 200 : 1200);
    this.step = "phase-three-entry";
    this.current = MEMORIES.length - 1;
    this.busy = false;
    return true;
  }

  populateFinaleMemoryCards(finale) {
    const layer = finale.querySelector(".finale-suction-cards");
    if (!layer) return;
    const memories = MEMORIES.filter(memory => memory.kind === "song" || memory.kind === "character");
    memories.forEach((memory, index) => {
      const path = FINALE_IMAGE_PATHS[index];
      if (!path) return;
      const image = node("img", `finale-memory-image finale-memory-image--${memory.kind}`);
      image.style.setProperty("--sx", `${path.x}vw`);
      image.style.setProperty("--sy", `${path.y}vh`);
      image.style.setProperty("--mx", `${path.mx}vw`);
      image.style.setProperty("--my", `${path.my}vh`);
      const curveDirection = index % 2 ? -1 : 1;
      image.style.setProperty("--hx", `${path.mx * .54 + curveDirection * (7 + index % 3 * 3)}vw`);
      image.style.setProperty("--hy", `${path.my * .48 - curveDirection * (5 + index % 4 * 2)}vh`);
      image.style.setProperty("--nx", `${path.mx * .12 + curveDirection * 3}vw`);
      image.style.setProperty("--ny", `${path.my * .12 - curveDirection * 2}vh`);
      image.style.setProperty("--ox", `${path.mx * .08 - curveDirection * 5}vw`);
      image.style.setProperty("--oy", `${path.my * .08 + curveDirection * 4}vh`);
      image.style.setProperty("--turn", `${path.turn}deg`);
      image.style.setProperty("--turn-a", `${path.turn * 1.15}deg`);
      image.style.setProperty("--turn-b", `${path.turn * -1.35}deg`);
      image.style.setProperty("--turn-c", `${path.turn * 1.7}deg`);
      image.style.setProperty("--turn-d", `${path.turn * 2.4}deg`);
      image.style.setProperty("--turn-e", `${path.turn * 3}deg`);
      image.style.setProperty("--infall-duration", `${Math.round(path.flight * (this.reducedMotion ? .42 : 1))}ms`);
      image.style.setProperty("--infall-delay", `${Math.round(path.delay * (this.reducedMotion ? .42 : 1))}ms`);
      const track = memory.trackId ? this.audio?.getTrack?.(memory.trackId) : null;
      image.src = track?.cover || memory.image || "";
      image.alt = track ? `Portada de ${memory.title}` : (memory.alt || memory.title);
      image.loading = "eager";
      image.decoding = "async";
      image.draggable = false;
      layer.append(image);
    });
  }

  playCinematicCue(method, intensity, duration) {
    try {
      const context = this.sequenceAudio?.context;
      if (context?.state === "suspended") void context.resume().catch(() => {});
      const cue = this.sequenceAudio?.[method];
      if (typeof cue === "function") cue.call(this.sequenceAudio, intensity, duration);
    } catch {}
  }

  start() {
    if (this.started) return false;
    this.started = true;
    this.step = "title";
    this.current = -1;
    this.title.hidden = false;
    this.announcement.hidden = true;
    this.memory.hidden = true;
    this.navigation.hidden = true;
    // Build the memory cards before the first one is requested. This keeps DOM
    // creation and player setup out of the announcement-to-card transition.
    for (let index = 0; index < MEMORIES.length; index++) this.prepareMemory(index);
    this.preloadCover(MEMORIES[0]?.trackId);
    this.preloadMemoryImage(6);
    this.title.classList.add("is-entering");
    void this.title.offsetWidth;
    window.setTimeout(() => this.title.classList.remove("is-entering"), this.reducedMotion ? 0 : 40);
    return true;
  }

  prepareMemory(index) {
    if (!this.memoryCache.has(index) && MEMORIES[index]) {
      this.memoryCache.set(index, this.createMemory(MEMORIES[index], index));
    }
    return this.memoryCache.get(index) ?? null;
  }

  preloadCover(trackId) {
    const cover = this.audio.getTrack?.(trackId)?.cover;
    if (!cover || typeof window.Image !== "function") return;
    const image = new window.Image();
    image.decoding = "async";
    image.src = cover;
    if (typeof image.decode === "function") void image.decode().catch(() => {});
  }

  preloadMemoryImage(index) {
    const memory = MEMORIES[index];
    if (!memory?.image || this.preloadedImages.has(memory.image) || typeof window.Image !== "function") return;
    this.preloadedImages.add(memory.image);
    const image = new window.Image();
    image.decoding = "async";
    image.src = memory.image;
    if (typeof image.decode === "function") void image.decode().catch(() => {});
  }

  async stopAudioSafely(duration = 2000) {
    try { await this.audio.stop({ duration }); return true; }
    catch {
      try { await this.audio.stop({ duration: 0 }); return true; }
      catch {
        const element = this.audio.trackElement;
        try { element?.pause(); } catch {}
        try { if (element) element.volume = 0; } catch {}
        return false;
      }
    }
  }

  async showAnnouncement() {
    if (!this.started || this.busy || this.step !== "title") return false;
    return this.transitionTo("announcement");
  }

  async goTo(index) {
    if (!this.started || this.busy || this.step === "title") return false;
    if (index < -1 || index >= MEMORIES.length) return false;
    if (index === -1 && this.step !== "memory") return false;
    if (index >= 0 && this.step === "announcement" && index !== 0) return false;
    return this.transitionTo(index < 0 ? "announcement" : "memory", index);
  }

  async transitionTo(nextStep, index = this.current) {
    const previousStep = this.step;
    const previousIndex = this.current;
    const direction = index >= previousIndex ? "forward" : "backward";
    this.busy = true;
    this.screen.querySelectorAll("button").forEach(button => { button.disabled = true; });
    const active = previousStep === "title" ? this.title : previousStep === "announcement" ? this.announcement : this.memory;

    if (nextStep === "memory") {
      this.navigation.hidden = false;
      const incoming = this.prepareMemory(index);
      const outgoing = previousStep === "memory" ? this.memory : null;
      const songSwap = previousStep === "memory"
        && MEMORIES[previousIndex]?.kind === "song"
        && MEMORIES[index]?.kind === "song";
      const enteringSongSection = MEMORIES[index]?.kind === "song" && !this.audio.ambientSuppressed;
      const enteringCharacterSection = index === 6 && MEMORIES[index]?.kind === "character";
      const slideDuration = this.reducedMotion ? 450 : songSwap ? 4000 : 2400;
      const stopAudio = previousStep === "memory"
        ? this.stopAudioSafely(2000)
        : Promise.resolve(true);
      const ambientFadeOut = enteringSongSection ? this.audio.enterMusicSection(3000) : Promise.resolve(true);
      const ambientFadeIn = enteringCharacterSection
        ? stopAudio.then(() => this.audio.startAmbientFromBeginning(3000))
        : Promise.resolve(true);

      this.title.hidden = true;
      this.announcement.hidden = true;
      if (previousStep !== "memory") this.memory.hidden = true;
      this.memory.removeAttribute("id");
      if (outgoing) {
        outgoing.inert = true;
        if (songSwap) outgoing.classList.add("is-song-change");
        outgoing.classList.add(direction === "forward" ? "is-leaving-forward" : "is-leaving-backward");
      } else if (active && !active.hidden) {
        active.classList.add("is-leaving");
      }

      incoming.id = "phase-two-memory";
      incoming.hidden = false;
      incoming.inert = true;
      incoming.classList.remove("is-leaving-forward", "is-leaving-backward", "is-entering-from-left", "is-entering-from-right", "is-song-change");
      if (songSwap) incoming.classList.add("is-song-change");
      incoming.classList.add(direction === "forward" ? "is-entering-from-right" : "is-entering-from-left");
      this.world.append(incoming);
      this.memory = incoming;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      incoming.classList.remove("is-entering-from-left", "is-entering-from-right");

      this.previousButton.textContent = "Anterior";
      this.previousButton.hidden = index === 0;
      this.nextButton.textContent = index === MEMORIES.length - 1 ? "Continuar" : "Continuar";
      this.counter.textContent = `Recuerdo ${index + 1} de ${MEMORIES.length}`;
      if (MEMORIES[index]?.kind === "song") {
        // The next source starts only after the current one is fully stopped.
        // On a song change, that happens at the end of the outgoing fade while
        // the incoming card is completing its lateral movement.
        void Promise.all([stopAudio, ambientFadeOut]).then(() => this.audio.startTrack(MEMORIES[index].trackId)).catch(() => {});
      }

      await Promise.all([wait(slideDuration), stopAudio, ambientFadeOut, ambientFadeIn]);
      outgoing?.remove();
      incoming.classList.remove("is-song-change");
      incoming.inert = false;
      incoming.scrollTop = 0;
      this.step = "memory";
      this.current = index;
      this.preloadCover(MEMORIES[index + 1]?.trackId);
      this.preloadMemoryImage(index + 1);
    } else {
      this.navigation.hidden = true;
      if (previousStep === "memory") {
        this.memory.classList.add("is-leaving-backward");
        this.memory.inert = true;
      } else if (active && !active.hidden) active.classList.add("is-leaving");
      const stopAudio = previousStep === "memory" ? this.stopAudioSafely(2000) : Promise.resolve(true);
      const target = nextStep === "title" ? this.title : this.announcement;
      target.hidden = false;
      target.classList.remove("is-leaving");
      target.classList.add("is-entering");
      void target.offsetWidth;
      target.classList.remove("is-entering");
      await Promise.all([wait(this.reducedMotion ? 450 : previousStep === "memory" ? 2000 : 850), stopAudio]);
      if (previousStep === "memory") {
        this.memory.remove();
        this.memory = this.screen.querySelector("#phase-two-memory") ?? this.memory;
      }
      this.title.hidden = nextStep !== "title";
      this.announcement.hidden = nextStep !== "announcement";
      this.current = -1;
      this.step = nextStep;
    }
    if (nextStep !== "memory") this.previousButton.hidden = false;
    this.screen.querySelectorAll("button").forEach(button => { button.disabled = false; });
    this.screen.querySelectorAll(".memory-player").forEach(player => this.audio.refreshPlayer(player));
    this.busy = false;
    return true;
  }

  createMemory(memory, index) {
    const card = node("article", `phase-two-memory layout-${memory.layout}`);
    card.dataset.memoryIndex = String(index);
    card.setAttribute("aria-live", "polite");
    card.setAttribute("aria-atomic", "true");
    const content = node("div", `phase-two-memory-content memory-${memory.kind}`);
    const header = node("header", "phase-two-memory-header");
    if (memory.kind === "song") {
      header.append(node("p", "phase-two-category", "LISTA DE CANCIONES"));
      header.append(node("h2", "phase-two-memory-title", memory.title));
      header.append(node("p", "phase-two-memory-subtitle", memory.artist));
    } else if (memory.kind === "character") {
      header.append(node("p", "phase-two-category", "PERSONAJES"));
      header.append(node("h2", "phase-two-memory-title", memory.title));
      header.append(node("p", "phase-two-memory-subtitle", memory.subtitle));
    } else {
      header.append(node("h2", "phase-two-memory-title", memory.title));
    }
    content.append(header);
    if (memory.image) {
      const figure = node("figure", "phase-two-image-wrap");
      const image = node("img", "phase-two-image");
      image.src = memory.image;
      image.alt = memory.alt;
      image.loading = "lazy";
      image.decoding = "async";
      figure.append(image);
      content.append(figure);
    }
    const copy = node("div", "phase-two-memory-copy");
    if (memory.kind === "playlist") {
      const link = node("a", "phase-two-spotify-link", memory.linkText);
      link.href = memory.link;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      copy.append(link);
    } else {
      for (const [paragraphIndex, text] of memory.paragraphs.entries()) {
        copy.append(node("p", "phase-two-paragraph", text));
        if (memory.quote && ((memory.kind === "song" && paragraphIndex === 0) || (memory.kind === "character" && index === 6 && paragraphIndex === 1))) copy.append(node("blockquote", "phase-two-quote", memory.quote));
      }
    }
    content.append(copy);
    if (memory.kind === "song") {
      const player = this.audio.createPlayer(memory.trackId);
      if (player) content.append(player);
    }
    card.append(content);
    return card;
  }
}
