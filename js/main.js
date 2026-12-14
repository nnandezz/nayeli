import { AmbientField } from "./ambient-field.js";
import { ExperienceController } from "./experience-controller.js";
import { runLoadingSequence } from "./loading-sequence.js";
import { ProgressStore } from "./progress-store.js";
import { STORY_PHASES } from "./phase-registry.js";

const root = document.querySelector("#experience");
const loadingScreen = document.querySelector("#loading-screen");
const invitationScreen = document.querySelector("#invitation-screen");
const letterScreen = document.querySelector("#letter-screen");
const experienceStage = document.querySelector("#experience-stage");
const ambientCanvas = document.querySelector("#ambient-field");
const fill = document.querySelector("#progress-fill");
const value = document.querySelector("#progress-value");
const progress = document.querySelector("#progress-track");
const openButton = document.querySelector("#open-gift");
const continueButton = document.querySelector("#continue-button");
const letterScroll = document.querySelector("#letter-scroll");
const freeIndex = document.querySelector("#free-index");
const phaseIndex = document.querySelector("#phase-index");
const reopenLetterButton = document.querySelector("#reopen-letter");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const ambience = new AmbientField(ambientCanvas, { reducedMotion });
const progressStore = new ProgressStore();
const LOAD_AMBIENT_INTENSITY = 0.075;
const controller = new ExperienceController({
  root,
  loadingScreen,
  invitationScreen,
  letterScreen,
  experienceStage,
  freeIndex,
  phaseIndex,
  reopenLetterButton,
  letterScroll,
  openButton,
  letterActionButton: continueButton,
  progressStore,
  phases: STORY_PHASES,
  onEnvironmentStart: () => ambience.reveal(),
  onExperienceStart: () => ambience.startLavaField(),
  onWelcomeTransitionStart: () => ambience.startWelcomeTransition(),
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
reopenLetterButton.addEventListener("click", () => { void controller.openLetterFromIndex(); });

await ambience.prepare();
await runLoadingSequence({
  duration: 5500, // Duración configurable de la simulación, en milisegundos.
  screen: loadingScreen,
  fill,
  value,
  progress,
  onProgress: progressRatio => ambience.setIntensity(progressRatio * LOAD_AMBIENT_INTENSITY),
});
await controller.presentAfterLoad(progressStore.getEntryRoute());
