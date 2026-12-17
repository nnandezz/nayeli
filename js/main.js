import { AmbientField } from "./ambient-field.js";
import { ExperienceController } from "./experience-controller.js";
import { runInitialLoading } from "./loading-sequence.js";
import { PhaseOneDirector } from "./phase-one-director.js";
import { PhaseTwoAudio } from "./phase-two-audio.js";
import { PhaseTwoDirector } from "./phase-two-director.js";
import { ProgressStore } from "./progress-store.js";
import { STORY_PHASES } from "./phase-registry.js";

const root = document.querySelector("#experience");
const loadingScreen = document.querySelector("#loading-screen");
const invitationScreen = document.querySelector("#invitation-screen");
const letterScreen = document.querySelector("#letter-screen");
const welcomeScreen = document.querySelector("#world-welcome-screen");
const originStoryScreen = document.querySelector("#world-origin-screen");
const phaseOneScreen = document.querySelector("#phase-one-screen");
const phaseTwoScreen = document.querySelector("#phase-two-screen");
const experienceStage = document.querySelector("#experience-stage");
const ambientCanvas = document.querySelector("#ambient-field");
const fill = document.querySelector("#progress-fill");
const value = document.querySelector("#progress-value");
const progress = document.querySelector("#progress-track");
const openButton = document.querySelector("#open-gift");
const continueButton = document.querySelector("#continue-button");
const startButton = document.querySelector("#start-experience");
const originContinue = document.querySelector("#origin-continue");
const universeMusic = document.querySelector("#universe-music");
const introAmbientMusic = document.querySelector("#intro-ambient-music");
const phaseTwoTrack = document.querySelector("#phase-two-track");
const letterScroll = document.querySelector("#letter-scroll");
const freeIndex = document.querySelector("#free-index");
const phaseIndex = document.querySelector("#phase-index");
const reopenLetterButton = document.querySelector("#reopen-letter");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const ambience = new AmbientField(ambientCanvas, { reducedMotion });
// Prepare once before any screen can be used. The existing AudioContext stays
// suspended until a user gesture, so the first button can play its POP.
ambience.prepareAudio();
let musicEligible = false;
let musicStarted = false;
let musicStarting = false;
let phaseTwoMusicMode = false;
let introMusicEligible = false;
let introMusicStarted = false;
let introMusicStarting = null;
let introFadeFrame = 0;
let introFadeVersion = 0;
const INTRO_MUSIC_VOLUME = .3;
const INTRO_FADE_IN_MS = 4500;
const INTRO_FADE_OUT_MS = 3000;

function fadeIntroMusic(target, duration) {
  if (introFadeFrame) cancelAnimationFrame(introFadeFrame);
  introFadeFrame = 0;
  const version = ++introFadeVersion;
  const from = Number.isFinite(introAmbientMusic.volume) ? introAmbientMusic.volume : 0;
  const startedAt = performance.now();
  return new Promise(resolve => {
    const step = now => {
      if (version !== introFadeVersion) { resolve(false); return; }
      const progress = duration <= 0 ? 1 : Math.min(1, Math.max(0, (now - startedAt) / duration));
      const eased = progress * progress * (3 - 2 * progress);
      introAmbientMusic.volume = from + (target - from) * eased;
      if (progress < 1) introFadeFrame = requestAnimationFrame(step);
      else { introFadeFrame = 0; resolve(true); }
    };
    introFadeFrame = requestAnimationFrame(step);
  });
}

function startIntroMusic() {
  if (!introMusicEligible || introMusicStarted) return introMusicStarting || Promise.resolve(false);
  if (introMusicStarting) return introMusicStarting;
  introAmbientMusic.volume = 0;
  const attempt = (async () => {
    try { await introAmbientMusic.play(); }
    catch { return false; }
    if (!introMusicEligible) { introAmbientMusic.pause(); return false; }
    introMusicStarted = true;
    void fadeIntroMusic(INTRO_MUSIC_VOLUME, INTRO_FADE_IN_MS);
    return true;
  })();
  introMusicStarting = attempt.finally(() => {
    if (!introMusicStarted) introMusicStarting = null;
  });
  return introMusicStarting;
}

async function stopIntroMusicForBattle() {
  introMusicEligible = false;
  await introMusicStarting;
  if (!introMusicStarted || introAmbientMusic.paused) {
    introAmbientMusic.pause();
    introAmbientMusic.volume = 0;
    return true;
  }
  // The unabridged intro starts the soul battle after the initial blackout
  // and hold (1.4s), followed by the pink and green arrivals (3.72s).
  // Keep the approved visual timing intact and begin the 3s fade at that beat.
  await new Promise(resolve => window.setTimeout(resolve, reducedMotion ? 0 : 5120));
  await fadeIntroMusic(0, INTRO_FADE_OUT_MS);
  introAmbientMusic.pause();
  return true;
}

window.addEventListener("click", event => {
  const button = event.composedPath().find(node => node?.tagName === "BUTTON" && typeof node.matches === "function") || null;
  if (!button || button.matches(":disabled") || button.getAttribute("aria-disabled") === "true") return;
  if (introMusicEligible) void startIntroMusic();
  if (phaseTwoMusicMode) void phaseTwoAudio.ensureAmbientPlaying();
  if (musicEligible && !phaseTwoMusicMode) startUniverseMusic();
  if (phaseTwo?.shouldSuppressUiPop(button)) return;
  ambience.playUiPop();
}, true);
const phaseTwoAudio = new PhaseTwoAudio({ trackElement: phaseTwoTrack, ambientMusic: universeMusic, reducedMotion });
void phaseTwoAudio.prepare();
const progressStore = new ProgressStore();
const phaseTwo = new PhaseTwoDirector({ screen: phaseTwoScreen, reducedMotion, audio: phaseTwoAudio, sequenceAudio: ambience.sequenceAudio, ambientField: ambience });
const phaseOne = new PhaseOneDirector({ screen: phaseOneScreen, ambientField: ambience, onPhaseTwoStart: () => controller.beginPhaseTwo() });
const controller = new ExperienceController({
  root,
  invitationScreen,
  letterScreen,
  welcomeScreen,
  originStoryScreen,
  phaseOneScreen,
  phaseTwoScreen,
  experienceStage,
  freeIndex,
  phaseIndex,
  reopenLetterButton,
  letterScroll,
  openButton,
  letterActionButton: continueButton,
  welcomeActionButton: startButton,
  progressStore,
  phases: STORY_PHASES,
  onEnvironmentStart: () => ambience.setIntensity(0),
  onExperienceStart: () => ambience.startLavaField(),
  onWelcomeTransitionStart: () => Promise.all([ambience.startWelcomeTransition(), stopIntroMusicForBattle()]),
  onPhaseOneStart: () => { void phaseOne.start(); },
  onPhaseTwoStart: () => {
    phaseTwo.start();
  },
  onPhaseTwoTransitionStart: () => {
    phaseTwoMusicMode = true;
    return Promise.all([
      phaseTwoAudio.startAmbientFromBeginning(3000),
      ambience.startPhaseTwoChapterTransition(),
    ]);
  },
  onPhaseTwoResumeStart: () => {
    phaseTwoMusicMode = true;
    ambience.setLavaPalette("blue", 0);
    ambience.paint(performance.now());
    return phaseTwoAudio.startAmbientFromBeginning(3000);
  },
  onPhaseChange: (phase, mode) => {
    experienceStage.dataset.mode = mode;
    experienceStage.dataset.phase = phase.id;
  },
  reducedMotion,
});

openButton.addEventListener("click", () => { void controller.openGift(); });
continueButton.addEventListener("click", () => {
  if (controller.state === "letter") void controller.continueWelcome();
  else if (controller.state === "free-letter") void controller.closeFreeLetter();
});
startButton.addEventListener("click", async () => {
  const descended = await controller.beginWorld();
  if (descended) originContinue.focus({ preventScroll: true });
});
originContinue.addEventListener("click", () => { void controller.beginPhaseOne(); });
reopenLetterButton.addEventListener("click", () => { void controller.openLetterFromIndex(); });

const entryRoute = progressStore.getEntryRoute();
function startUniverseMusic() {
  if (!musicEligible || musicStarted || musicStarting) return;
  musicStarting = true;
  universeMusic.volume = 0;
  let attempt;
  try { attempt = universeMusic.play(); }
  catch { musicStarting = false; return; }
  Promise.resolve(attempt).then(() => {
    musicStarted = true;
    musicStarting = false;
    const startedAt = performance.now();
    const fade = now => {
      const progress = Math.min(1, (now - startedAt) / 5000);
      universeMusic.volume = .36 * progress;
      if (progress < 1) requestAnimationFrame(fade);
    };
    requestAnimationFrame(fade);
  }).catch(() => { musicStarting = false; });
}
controller.onWelcomeReached = () => {
  musicEligible = true;
  startUniverseMusic();
};
introMusicEligible = entryRoute === "welcome";
if (introMusicEligible) void startIntroMusic();
if (entryRoute !== "welcome") {
  loadingScreen.remove();
  await controller.presentAfterLoad(entryRoute);
} else {
  await ambience.prepare();
  await runInitialLoading({
    duration: 5500, // Duración configurable de la simulación, en milisegundos.
    screen: loadingScreen,
    fill,
    value,
    progress,
  });
  loadingScreen.remove();
  await controller.presentAfterLoad(entryRoute);
}
