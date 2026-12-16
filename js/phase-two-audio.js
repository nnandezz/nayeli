export const MEMORY_TRACKS = Object.freeze([
  { id: "acelera", title: "ACELERÁ", artist: "Lucho RK", src: "assets/audio/spotify/acelera.mp3", cover: "assets/images/recuerdos/acelera.jpg" },
  { id: "aire", title: "AIRE", artist: "Lucho RK", src: "assets/audio/spotify/aire.mp3", cover: "assets/images/recuerdos/aire.jpg" },
  { id: "porque-sera", title: "POR QUÉ SERÁ", artist: "Lucho RK", src: "assets/audio/spotify/porquesera.mp3", cover: "assets/images/recuerdos/porquesera.jpg" },
  { id: "galdar", title: "GÁLDAR", artist: "Quevedo", src: "assets/audio/spotify/galdar.mp3", cover: "assets/images/recuerdos/galdar.jpg" },
  { id: "columbia", title: "COLUMBIA", artist: "Quevedo", src: "assets/audio/spotify/columbia.mp3", cover: "assets/images/recuerdos/columbia.jpg" },
]);

const TRACK_FADE_MS = 2000;
const AMBIENT_FADE_MS = 3000;

const makeNode = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

export class PhaseTwoAudio {
  constructor({ trackElement, ambientMusic, reducedMotion = false }) {
    this.trackElement = trackElement;
    this.ambientMusic = ambientMusic;
    this.reducedMotion = reducedMotion;
    this.ambientVolume = .36;
    this.trackVolume = .28;
    this.duckedAmbientVolume = 0;
    this.ambientSuppressed = false;
    this.ambientStartPromise = null;
    this.ambientFadePromise = null;
    this.currentTrackId = null;
    this.availability = new Map(MEMORY_TRACKS.map(track => [track.id, "checking"]));
    this.preparation = null;
    this.fadeFrame = 0;
    this.fadeVersion = 0;
    this.fadeResolve = null;
    this.desiredPlaying = false;
    this.loopEnabled = true;
    this.playbackVersion = 0;
    this.onUpdate = null;
    this.trackElement.preload = "none";
    this.trackElement.volume = 0;
    this.trackElement.addEventListener("timeupdate", () => this.updateUi());
    this.trackElement.addEventListener("loadedmetadata", () => this.updateUi());
    this.trackElement.addEventListener("play", () => this.updateUi());
    this.trackElement.addEventListener("pause", () => this.updateUi());
    this.trackElement.addEventListener("ended", () => { void this.finishTrack(); });
    this.trackElement.addEventListener("error", () => this.handleTrackError());
  }

  prepare() {
    if (this.preparation) return this.preparation;
    this.preparation = Promise.all(MEMORY_TRACKS.map(async track => {
      try {
        const response = await fetch(track.src, { method: "HEAD", cache: "no-store" });
        this.availability.set(track.id, response.ok ? "ready" : "unavailable");
      } catch {
        this.availability.set(track.id, "unavailable");
      }
    })).then(() => {
      this.updateUi();
      return true;
    });
    return this.preparation;
  }

  getTrack(trackId) { return MEMORY_TRACKS.find(track => track.id === trackId) ?? null; }
  isReady(trackId) { return this.availability.get(trackId) === "ready"; }

  startAmbientFromBeginning(duration = AMBIENT_FADE_MS) {
    this.ambientSuppressed = false;
    this.ambientFadePromise = null;
    this.cancelFade();
    this.trackElement.pause();
    this.trackElement.volume = 0;
    try { this.trackElement.currentTime = 0; } catch {}
    this.currentTrackId = null;
    this.desiredPlaying = false;
    this.ambientMusic.pause();
    this.ambientMusic.volume = 0;
    try { this.ambientMusic.currentTime = 0; } catch {}
    this.ambientStartPromise = null;
    return this.ensureAmbientPlaying(duration);
  }

  ensureAmbientPlaying(duration = AMBIENT_FADE_MS) {
    if (this.ambientSuppressed) return Promise.resolve(false);
    if (this.ambientStartPromise) return this.ambientStartPromise;
    if (!this.ambientMusic.paused) return Promise.resolve(true);
    let attempt;
    try { attempt = this.ambientMusic.play(); }
    catch { return Promise.resolve(false); }
    const operation = Promise.resolve(attempt)
      .then(() => {
        if (this.ambientSuppressed) { this.ambientMusic.pause(); return false; }
        return this.fadeVolumes(0, this.ambientVolume, duration);
      })
      .catch(() => false)
      .finally(() => { if (this.ambientStartPromise === operation) this.ambientStartPromise = null; });
    this.ambientStartPromise = operation;
    return operation;
  }

  enterMusicSection(duration = AMBIENT_FADE_MS) {
    if (this.ambientSuppressed) return this.ambientFadePromise ?? Promise.resolve(true);
    this.ambientSuppressed = true;
    const operation = this.fadeVolumes(0, 0, duration).then(() => {
      this.ambientMusic.pause();
      try { this.ambientMusic.currentTime = 0; } catch {}
      return true;
    }).finally(() => { if (this.ambientFadePromise === operation) this.ambientFadePromise = null; });
    this.ambientFadePromise = operation;
    return operation;
  }

  getAmbientTarget() { return this.ambientSuppressed ? 0 : this.ambientVolume; }

  createPlayer(trackId) {
    const track = this.getTrack(trackId);
    if (!track) return null;
    if (this.currentTrackId !== track.id) {
      this.loopEnabled = true;
      this.trackElement.loop = true;
    }
    const player = makeNode("section", "memory-player");
    player.dataset.trackId = track.id;

    const cover = makeNode("div", "memory-player-cover");
    cover.dataset.track = track.id;
    const coverImage = makeNode("img", "memory-player-cover-image");
    coverImage.src = track.cover;
    coverImage.alt = `Portada de ${track.title}`;
    coverImage.loading = "lazy";
    coverImage.decoding = "async";
    cover.append(coverImage);
    player.append(cover);

    const details = makeNode("div", "memory-player-details");
    details.append(makeNode("p", "memory-player-kicker", "RECUERDO MUSICAL"));
    details.append(makeNode("h3", "memory-player-title", track.title));
    details.append(makeNode("p", "memory-player-artist", track.artist));
    const controls = makeNode("div", "memory-player-controls");
    const playButton = makeNode("button", "memory-player-button");
    playButton.type = "button";
    playButton.dataset.phaseTwoAction = "track-toggle";
    playButton.dataset.trackId = track.id;
    playButton.disabled = true;
    playButton.append(makeNode("span", "memory-player-play-icon", "▶"));
    playButton.append(makeNode("span", "memory-player-button-label", "Comprobando audio…"));
    controls.append(playButton);

    const progress = makeNode("input", "memory-player-progress");
    progress.type = "range";
    progress.min = "0";
    progress.max = "1000";
    progress.value = "0";
    progress.step = "1";
    progress.setAttribute("aria-label", `Posición de ${track.title}`);
    progress.disabled = true;
    progress.dataset.phaseTwoAction = "track-seek";
    progress.dataset.trackId = track.id;
    progress.addEventListener("input", () => { progress.dataset.seeking = "true"; this.previewSeek(player, progress.value); });
    progress.addEventListener("change", () => { delete progress.dataset.seeking; this.seek(track.id, progress.value); });
    controls.append(progress);
    const loopButton = makeNode("button", "memory-player-loop is-active", "Bucle activado");
    loopButton.type = "button";
    loopButton.dataset.phaseTwoAction = "loop-toggle";
    loopButton.dataset.trackId = track.id;
    loopButton.setAttribute("aria-pressed", "true");
    controls.append(loopButton);
    const times = makeNode("div", "memory-player-times");
    times.append(makeNode("span", "memory-player-current-time", "0:00"));
    times.append(makeNode("span", "memory-player-duration", "--:--"));
    controls.append(times);
    controls.append(makeNode("p", "memory-player-status", "Comprobando si el instrumental está disponible…"));

    details.append(controls);
    player.append(details);
    this.refreshPlayer(player);
    return player;
  }

  refreshPlayer(player) {
    const trackId = player?.dataset.trackId;
    const track = this.getTrack(trackId);
    if (!track) return;
    const button = player.querySelector("[data-phase-two-action='track-toggle']");
    const label = player.querySelector(".memory-player-button-label");
    const icon = player.querySelector(".memory-player-play-icon");
    const status = player.querySelector(".memory-player-status");
    const ready = this.isReady(trackId);
    const playing = this.currentTrackId === trackId && !this.trackElement.paused;
    button.disabled = !ready;
    button.classList.toggle("is-playing", playing);
    label.textContent = !ready
      ? this.availability.get(trackId) === "checking" ? "Comprobando audio…" : "Instrumental no disponible"
      : playing ? "Pausar instrumental" : "Reproducir instrumental";
    icon.textContent = playing ? "Ⅱ" : "▶";
    status.textContent = this.availability.get(trackId) === "checking"
      ? "Comprobando si el instrumental está disponible…"
      : ready ? playing ? "Reproducción en curso" : "Instrumental disponible"
        : "El MP3 se añadirá en assets/audio/spotify/.";
    const seek = player.querySelector(".memory-player-progress");
    const loop = player.querySelector(".memory-player-loop");
    seek.disabled = !ready || !(Number.isFinite(this.trackElement.duration) && this.trackElement.duration > 0);
    loop.classList.toggle("is-active", this.loopEnabled);
    loop.setAttribute("aria-pressed", String(this.loopEnabled));
    loop.textContent = this.loopEnabled ? "Bucle activado" : "Bucle desactivado";
    this.updateProgress(player);
  }

  updateUi() {
    this.onUpdate?.();
  }

  updateProgress(player) {
    const duration = Number.isFinite(this.trackElement.duration) ? this.trackElement.duration : 0;
    const currentTime = Number.isFinite(this.trackElement.currentTime) ? this.trackElement.currentTime : 0;
    const percentage = duration > 0 ? Math.max(0, Math.min(100, currentTime / duration * 100)) : 0;
    const progress = player.querySelector(".memory-player-progress");
    const current = player.querySelector(".memory-player-current-time");
    const total = player.querySelector(".memory-player-duration");
    if (progress.dataset.seeking !== "true") progress.value = String(Math.round(percentage * 10));
    current.textContent = this.formatTime(currentTime);
    total.textContent = duration > 0 ? this.formatTime(duration) : "--:--";
  }

  formatTime(seconds) {
    const safeSeconds = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
    return `${Math.floor(safeSeconds / 60)}:${String(safeSeconds % 60).padStart(2, "0")}`;
  }

  async toggle(trackId) {
    const track = this.getTrack(trackId);
    if (!track || !this.isReady(trackId)) return false;
    if (this.currentTrackId !== trackId) return this.startTrack(trackId);
    this.desiredPlaying = !this.desiredPlaying;
    return this.syncPlayback(trackId);
  }

  async startTrack(trackId) {
    const track = this.getTrack(trackId);
    if (!track || !this.isReady(trackId)) return false;
    if (this.currentTrackId && this.currentTrackId !== trackId) await this.stop();
    const version = ++this.playbackVersion;
    this.cancelFade();
    this.trackElement.pause();
    this.trackElement.src = track.src;
    this.trackElement.loop = true;
    this.loopEnabled = true;
    this.trackElement.load();
    try { this.trackElement.currentTime = 0; } catch {}
    this.currentTrackId = trackId;
    this.desiredPlaying = true;
    this.trackElement.volume = 0;
    this.updateUi();
    try { await this.trackElement.play(); }
    catch { if (version === this.playbackVersion) this.clearRejectedPlayback(trackId); return false; }
    if (version !== this.playbackVersion) return false;
    const faded = await this.fadeVolumes(this.trackVolume, this.getAmbientTarget(), TRACK_FADE_MS);
    this.updateUi();
    return faded;
  }

  async syncPlayback(trackId) {
    const version = ++this.playbackVersion;
    this.cancelFade();
    if (this.desiredPlaying) {
      // This branch is a user resume of the same source, so restore its normal
      // level immediately and leave currentTime untouched.
      this.trackElement.volume = this.trackVolume;
      try { await this.trackElement.play(); }
      catch { if (version === this.playbackVersion) this.desiredPlaying = false; this.updateUi(); return false; }
      if (version !== this.playbackVersion) return false;
      this.updateUi();
      return true;
    }
    // Pausing is immediate and preserves currentTime. Resume always starts from
    // this same position, without a fade on a normal resume.
    if (version === this.playbackVersion && this.currentTrackId === trackId) {
      this.trackElement.pause();
      this.trackElement.volume = 0;
      this.updateUi();
      return true;
    }
    this.updateUi();
    return false;
  }

  toggleLoop(trackId) {
    if (trackId !== this.currentTrackId) return false;
    this.loopEnabled = !this.loopEnabled;
    this.trackElement.loop = this.loopEnabled;
    this.updateUi();
    return true;
  }

  seek(trackId, value) {
    if (trackId !== this.currentTrackId) return false;
    const duration = this.trackElement.duration;
    if (!(Number.isFinite(duration) && duration > 0)) return false;
    const fraction = Math.max(0, Math.min(1, Number(value) / 1000));
    try { this.trackElement.currentTime = fraction * duration; }
    catch { return false; }
    this.updateUi();
    return true;
  }

  previewSeek(player, value) {
    const duration = Number.isFinite(this.trackElement.duration) ? this.trackElement.duration : 0;
    player.querySelector(".memory-player-current-time").textContent = this.formatTime((Number(value) / 1000) * duration);
  }

  clearRejectedPlayback(trackId) {
    if (this.currentTrackId !== trackId) return;
    this.cancelFade();
    this.trackElement.pause();
    this.trackElement.volume = 0;
    this.currentTrackId = null;
    this.desiredPlaying = false;
    this.updateUi();
  }

  stop({ duration = TRACK_FADE_MS } = {}) {
    const version = ++this.playbackVersion;
    this.desiredPlaying = false;
    const hasTrack = this.currentTrackId !== null;
    const completion = this.fadeVolumes(0, this.getAmbientTarget(), hasTrack ? duration : 0);
    return completion.then(() => {
      if (version !== this.playbackVersion) return false;
      this.trackElement.pause();
      try { this.trackElement.currentTime = 0; } catch {}
      this.currentTrackId = null;
      this.updateUi();
      return true;
    });
  }

  cutForFinale() {
    // The Fase 2 finale has a deliberate hard-cut beat at the white impact.
    // Cancel any in-flight fade first so it cannot restore either volume.
    this.playbackVersion++;
    this.desiredPlaying = false;
    this.ambientSuppressed = true;
    this.cancelFade();
    this.ambientStartPromise = null;
    this.ambientFadePromise = null;

    for (const element of [this.trackElement, this.ambientMusic]) {
      try { element?.pause(); } catch {}
      try { if (element) element.volume = 0; } catch {}
      try { if (element) element.currentTime = 0; } catch {}
    }
    this.currentTrackId = null;
    this.updateUi();
    return true;
  }

  async finishTrack() {
    if (this.loopEnabled) return;
    this.desiredPlaying = false;
    this.trackElement.volume = 0;
    this.updateUi();
  }

  handleTrackError() {
    const trackId = this.currentTrackId;
    if (trackId) this.availability.set(trackId, "unavailable");
    this.cancelFade();
    this.trackElement.pause();
    this.trackElement.volume = 0;
    this.currentTrackId = null;
    this.desiredPlaying = false;
    void this.fadeVolumes(0, this.getAmbientTarget(), this.reducedMotion ? 250 : 5000);
    this.updateUi();
  }

  cancelFade() {
    this.fadeVersion++;
    if (this.fadeFrame) cancelAnimationFrame(this.fadeFrame);
    this.fadeFrame = 0;
    const resolve = this.fadeResolve;
    this.fadeResolve = null;
    resolve?.(false);
  }

  fadeVolumes(trackTarget, ambientTarget, duration) {
    this.cancelFade();
    const version = this.fadeVersion;
    const start = performance.now();
    const fromTrack = Number.isFinite(this.trackElement.volume) ? this.trackElement.volume : 0;
    const fromAmbient = Number.isFinite(this.ambientMusic.volume) ? this.ambientMusic.volume : this.ambientVolume;
    return new Promise(resolve => {
      this.fadeResolve = resolve;
      const finish = result => {
        if (this.fadeResolve === resolve) this.fadeResolve = null;
        resolve(result);
      };
      const step = timestamp => {
        if (version !== this.fadeVersion) { finish(false); return; }
        const amount = duration <= 0 ? 1 : Math.max(0, Math.min(1, (timestamp - start) / duration));
        const eased = amount * amount * (3 - 2 * amount);
        this.trackElement.volume = fromTrack + (trackTarget - fromTrack) * eased;
        this.ambientMusic.volume = fromAmbient + (ambientTarget - fromAmbient) * eased;
        if (amount < 1) this.fadeFrame = requestAnimationFrame(step);
        else { this.fadeFrame = 0; finish(true); }
      };
      if (duration <= 0) step(start);
      else this.fadeFrame = requestAnimationFrame(step);
    });
  }
}
