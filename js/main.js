import { AmbientField } from "./ambient-field.js";
import { ExperienceController } from "./experience-controller.js";
import { runLoadingSequence } from "./loading-sequence.js";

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
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const ambience = new AmbientField(ambientCanvas, { reducedMotion });
const controller = new ExperienceController({
  root,
  loadingScreen,
  invitationScreen,
  letterScreen,
  experienceStage,
  letterScroll,
  openButton,
  continueButton,
  onLetterStart: () => ambience.start(),
  reducedMotion,
});

openButton.addEventListener("click", () => { void controller.openGift(); });
continueButton.addEventListener("click", () => { void controller.continueExperience(); });

await ambience.prepare();
await runLoadingSequence({
  duration: 5500, // Duración configurable de la simulación, en milisegundos.
  screen: loadingScreen,
  fill,
  value,
  progress,
});
await controller.presentInvitation();
