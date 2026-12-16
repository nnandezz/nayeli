const MOMENTS = [
  { title: "El universo desconocido", body: "Después de todo lo recorrido, existe un mundo que todavía no conocemos. No llegó terminado: está despertando alrededor de una luz que solo aparece cuando alguien se acerca.", kind: "wake" },
  { title: "Un mapa que no existía", body: "No hay fechas ni coordenadas para este mapa. Solo caminos posibles, puntos que brillan por separado y la posibilidad de tender un puente entre ellos.", kind: "map" },
  { title: "Las pequeñas cosas", body: "Lo que importa no siempre ocupa el centro. A veces vive en la atención, en una risa que encuentra sitio o en la calma de saber que alguien está ahí.", kind: "small" },
  { title: "Dos órbitas, una misma dirección", body: "Cada luz conserva su ritmo. El núcleo no pide que sean iguales: solo que, por un instante, encuentren una vuelta compartida.", kind: "orbit" },
  { title: "Todo lo que todavía está por venir", body: "El cielo no promete qué ocurrirá. Guarda espacio para lo que aún no tiene nombre y para todo lo que podrá elegirse cuando llegue el momento.", kind: "future" },
  { title: "El principio de algo más grande", body: "He preparado este universo para celebrar algo que no quiero dar por terminado. No pretende contar una historia completa: quería regalarte un lugar desde el que seguir empezándola.", kind: "final" },
];
const SMALL = ["La atención", "La risa", "La paciencia", "La curiosidad"];
const SMALL_LINES = ["Mirar de verdad también es una forma de estar.", "A veces basta un poco de ligereza para abrir espacio.", "Cuidar puede ser respetar el ritmo de la otra persona.", "Siempre queda algo nuevo por descubrir."];
const FUTURE = ["Lo que aún no tiene nombre", "Una posibilidad", "Un día cualquiera", "Lo que decidamos cuidar"];
const FUTURE_LINES = ["No hace falta conocerlo todavía.", "Puede aparecer de una forma inesperada.", "Lo cotidiano también puede sorprender.", "El futuro se construye cuando llega."];
const wait = ms => new Promise(resolve => window.setTimeout(resolve, ms));

export class PhaseThreeDirector {
  constructor({ screen, progressStore, music, reducedMotion = false }) {
    this.screen = screen; this.scene = screen.querySelector("#phase-three-scene"); this.progressStore = progressStore;
    this.music = music; this.music.volume = 0; this.musicStarted = false; this.musicFade = 0;
    this.reducedMotion = reducedMotion; this.index = 0; this.busy = false; this.finished = false;
    this.mapCount = 0; this.mapRevealed = new Set(); this.smallFound = new Set(); this.futureFound = new Set(); this.orbitCount = 0; this.orbitTouched = new Set(); this.woken = false;
    this.screen.addEventListener("click", event => { const control = event.target.closest("[data-action]"); if (!control || this.busy || this.finished) return; void this.startMusic(); void this.interact(control); });
    this.onVisibility = () => {
      if (!this.musicStarted || !this.music) return;
      if (document.hidden) this.music.pause();
      else void this.music.play().catch(() => {});
    };
    document.addEventListener("visibilitychange", this.onVisibility);
  }
  start({ completed = false } = {}) {
    this.index = 0; this.finished = completed; this.screen.dataset.ending = String(completed);
    this.screen.classList.remove("is-complete");
    if (completed) { this.scene.replaceChildren(); this.screen.classList.add("is-complete"); return; }
    this.render(); void this.startMusic();
  }
  async startMusic() {
    if (this.musicStarted || !this.music) return;
    try { await this.music.play(); this.musicStarted = true; this.fadeMusic(.3, this.reducedMotion ? 500 : 2800); }
    catch { /* Autoplay policy: first scene interaction retries from the user's gesture. */ }
  }
  fadeMusic(target, duration) {
    if (!this.music) return;
    const token=++this.musicFade, initial=this.music.volume, start=performance.now();
    const step=now=>{ if(token!==this.musicFade)return; const p=Math.min(1,(now-start)/duration); this.music.volume=initial+(target-initial)*p; if(p<1)requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  sceneArt(kind) {
    if (kind === "wake") return '<div class="p3-vista wake-vista"><svg viewBox="0 0 800 360" aria-hidden="true"><defs><radialGradient id="p3neb"><stop stop-color="#b5aaff" stop-opacity=".5"/><stop offset="1" stop-color="#4569a8" stop-opacity="0"/></radialGradient></defs><ellipse cx="400" cy="180" rx="330" ry="150" fill="url(#p3neb)"/><path class="p3-ribbon ribbon-a" d="M80 240 C220 20 430 330 720 85"/><path class="p3-ribbon ribbon-b" d="M90 90 C270 330 450 20 710 265"/><circle class="p3-core" cx="400" cy="180" r="10"/></svg><button class="p3-hotspot" data-action="wake" aria-label="Despertar el universo">✦</button><span class="p3-hint">Toca la luz que acaba de aparecer</span></div>';
    if (kind === "map") return `<div class="p3-map" aria-label="Constelación interactiva">${Array.from({length:5},(_,i)=>`<button data-action="map" data-point="${i}" class="p3-point" style="--i:${i}" aria-label="Conectar punto ${i+1}"><span>${this.mapRevealed?.has(i)?["Dos caminos pueden avanzar sin conocerse.","A veces basta una posibilidad para cambiar la dirección.","Encontrarse no exige ser iguales.","Una conexión puede abrir un lugar nuevo.","Lo compartido también deja espacio para cada luz."][i]:"Luz sin descubrir"}</span></button>`).join("")}<svg viewBox="0 0 700 280" aria-hidden="true"><path class="p3-map-line" d="M70 180 L205 75 L330 205 L480 65 L630 170"/></svg></div><p class="p3-hint">Conecta los cinco puntos en el orden que prefieras (${this.mapCount}/5)</p>`;
    if (kind === "small") return `<div class="p3-orbitals">${SMALL.map((x,i)=>`<button data-action="small" data-point="${i}" class="p3-token token-${i}" aria-pressed="${this.smallFound.has(i)}"><i></i><span>${x}</span></button>`).join("")}</div><p class="p3-reveal" aria-live="polite">${this.smallFound.size ? SMALL_LINES[[...this.smallFound].at(-1)] : "Elige una luz suspendida"}</p>`;
    if (kind === "orbit") return `<div class="p3-dual-orbit ${this.orbitCount>=3?"is-synced":""}"><div class="p3-orbit-track"></div><button data-action="orbit" data-soul="green" class="p3-soul soul-one ${this.orbitTouched.has("green")?"is-touched":""}" aria-label="Acompañar la luz verde">●</button><button data-action="orbit" data-soul="rose" class="p3-soul soul-two ${this.orbitTouched.has("rose")?"is-touched":""}" aria-label="Acompañar la luz rosa">●</button><div class="p3-nucleus">${this.orbitCount>=3?"✦":"·"}</div></div><p class="p3-hint">Acompaña las dos luces, una después de la otra (${Math.min(this.orbitCount,3)}/3 vueltas)</p>`;
    if (kind === "future") return `<div class="p3-starscape">${FUTURE.map((x,i)=>`<button data-action="future" data-point="${i}" class="p3-future-star" style="--i:${i}" aria-pressed="${this.futureFound.has(i)}">✦<span>${this.futureFound.has(i)?FUTURE_LINES[i]:x}</span></button>`).join("")}</div><p class="p3-hint">Descubre las cuatro estrellas (${this.futureFound.size}/4)</p>`;
    return `<div class="p3-recap"><svg viewBox="0 0 600 300" aria-hidden="true"><path d="M80 210 Q180 40 300 150 T520 85 M80 90 Q210 260 300 150 T520 210 M90 150 L190 90 L300 150 L410 100 L510 170"/><circle cx="300" cy="150" r="15"/><circle class="recap-star" cx="190" cy="90" r="4"/><circle class="recap-star" cx="410" cy="100" r="4"/><circle class="recap-star" cx="90" cy="150" r="4"/></svg><div class="recap-lights"><i></i><i></i></div><p>Dos luces, sin dejar de ser distintas, dieron forma a un lugar que antes no existía.</p></div>`;
  }
  render() {
    const m=MOMENTS[this.index]; this.screen.dataset.moment=String(this.index+1); this.scene.className=`phase-three-scene moment-${m.kind}`;
    this.scene.innerHTML=`${this.sceneArt(m.kind)}<div class="p3-copy"><p class="phase-three-overline">UN UNIVERSO PARA DOS · 0${this.index+1}</p><h1>${m.title}</h1><p class="phase-three-copy">${m.body}</p>${m.kind==="final"?'<button class="phase-three-next" data-action="final">Dejar que el universo descanse</button>':''}</div>`;
    requestAnimationFrame(()=>this.scene.classList.add("is-revealing"));
  }
  async interact(control) {
    const action=control.dataset.action, point=Number(control.dataset.point);
    if(action==="wake"){ if(this.woken)return; this.woken=true; this.scene.classList.add("is-awake"); await wait(this.reducedMotion?250:1100); return this.next(); }
    if(action==="map"){ if(control.disabled)return; control.disabled=true; control.classList.add("is-connected"); this.mapRevealed.add(point); this.mapCount++; control.querySelector("span").textContent=["Dos caminos pueden avanzar sin conocerse.","A veces basta una posibilidad para cambiar la dirección.","Encontrarse no exige ser iguales.","Una conexión puede abrir un lugar nuevo.","Lo compartido también deja espacio para cada luz."][point]; if(this.mapCount===5){this.scene.classList.add("map-complete"); await wait(this.reducedMotion?200:850); await this.next();} return; }
    if(action==="small"){this.smallFound.add(point); control.setAttribute("aria-pressed","true"); control.classList.add("is-selected"); this.render(); if(this.smallFound.size===4){await wait(this.reducedMotion?200:900);this.next();}return;}
    if(action==="orbit"){
      const soul=control.dataset.soul;
      this.orbitTouched.add(soul); control.classList.add("is-touched");
      if(this.orbitTouched.size===2){
        this.orbitTouched.clear(); this.orbitCount++;
        const orbit=this.scene.querySelector(".p3-dual-orbit");
        orbit.classList.add("is-pulse");
        if(this.orbitCount>=3) orbit.classList.add("is-synced");
        if(this.orbitCount>=3){await wait(this.reducedMotion?200:1100);await this.next();}
        else { await wait(this.reducedMotion?100:500); this.render(); }
      }
      return;
    }
    if(action==="future"){this.futureFound.add(point);control.setAttribute("aria-pressed","true");control.classList.add("is-revealed");control.querySelector("span").textContent=FUTURE_LINES[point];if(this.futureFound.size===4){this.scene.classList.add("stars-complete");await wait(this.reducedMotion?200:1100);this.next();}return;}
    if(action==="final") await this.finish();
  }
  async next(){ if(this.busy)return;this.busy=true;this.scene.classList.add("is-departing");await wait(this.reducedMotion?100:500);this.index++;this.busy=false;this.render(); }
  async finish(){if(this.busy||this.finished)return;this.busy=true;this.finished=true;this.fadeMusic(0,this.reducedMotion?300:3600);await wait(this.reducedMotion?300:4200);this.music?.pause();this.progressStore.completePhaseThree();this.scene.replaceChildren();this.screen.classList.add("is-complete");}
}
