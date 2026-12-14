import { AmbientField } from "./ambient-field.js";
import { runLoadingSequence } from "./loading-sequence.js";

const loadingScreen = document.querySelector("#loading-screen");
const ambientCanvas = document.querySelector("#ambient-field");
const fill = document.querySelector("#progress-fill");
const value = document.querySelector("#progress-value");
const progress = document.querySelector("#progress-track");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const ambience = new AmbientField(ambientCanvas, { reducedMotion });

await ambience.prepare();
ambience.start();
await runLoadingSequence({
  duration: 5500, // Duración configurable de la simulación, en milisegundos.
  screen: loadingScreen,
  fill,
  value,
  progress,
});

document.documentElement.dataset.entry = "ready";
