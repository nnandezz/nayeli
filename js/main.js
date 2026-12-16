import { AmbientField } from "./ambient-field.js";
import { ExperienceController } from "./experience-controller.js";
import { runInitialLoading } from "./loading-sequence.js";
import { PhaseOneDirector } from "./phase-one-director.js";
import { PhaseTwoAudio } from "./phase-two-audio.js";
import { PhaseTwoDirector } from "./phase-two-director.js";
import { PhaseThreeDirector } from "./phase-three-director.js";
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
const phaseThreeScreen = document.querySelector("#phase-three-screen");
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
window.addEventListener("click", event => {
  const button = event.composedPath().find(node => node?.tagName === "BUTTON" && typeof node.matches === "function") || null;
  if (!button || button.matches(":disabled") || button.getAttribute("aria-disabled") === "true") return;
  if (musicEligible && !phaseTwoMusicMode) startUniverseMusic();
  ambience.playUiPop();
}, true);
const phaseTwoAudio = new PhaseTwoAudio({ trackElement: phaseTwoTrack, ambientMusic: universeMusic, reducedMotion });
void phaseTwoAudio.prepare();
const progressStore = new ProgressStore();
const phaseThree = new PhaseThreeDirector({ screen: phaseThreeScreen, progressStore, reducedMotion });
const phaseTwo = new PhaseTwoDirector({ screen: phaseTwoScreen, reducedMotion, audio: phaseTwoAudio, onPhaseThree: async () => {
  progressStore.markPhaseThreeReached();
  phaseTwoScreen.hidden = true;
  phaseTwoScreen.inert = true;
  phaseThreeScreen.hidden = false;
  phaseThreeScreen.inert = false;
  phaseThreeScreen.setAttribute("aria-hidden", "false");
  root.dataset.state = "phase-three";
  phaseThree.start();
} });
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
  onWelcomeTransitionStart: () => ambience.startWelcomeTransition(),
  onPhaseOneStart: () => { void phaseOne.start(); },
  onPhaseTwoStart: () => {
    phaseTwo.start();
  },
  onPhaseTwoTransitionStart: () => {
    phaseTwoMusicMode = true;
    return Promise.all([
      phaseTwoAudio.enterMusicSection(),
      ambience.startPhaseTwoChapterTransition(),
    ]);
  },
  onPhaseTwoResumeStart: () => {
    phaseTwoMusicMode = true;
    ambience.setLavaPalette("blue", 0);
    ambience.paint(performance.now());
    void phaseTwoAudio.enterMusicSection();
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
if (entryRoute === "phase-three") {
  loadingScreen.remove();
  await controller.presentAfterLoad("phase-two");
  phaseTwoScreen.hidden = true;
  phaseTwoScreen.inert = true;
  phaseThreeScreen.hidden = false;
  phaseThreeScreen.inert = false;
  phaseThreeScreen.setAttribute("aria-hidden", "false");
  root.dataset.state = "phase-three";
  phaseThree.start({ completed: progressStore.getProgress().phaseThreeCompleted });
} else if (entryRoute !== "welcome") {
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
