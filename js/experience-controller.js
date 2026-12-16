import { FULL_TRANSITION_DURATION_MS } from "./ambient-field.js";
import { PHASE_TWO } from "./phase-registry.js";

const ALLOWED_TRANSITIONS = {
  boot: ["invitation-transition", "guided-start-transition", "free-home-transition"],
  invitation: ["letter-transition"],
  letter: ["welcome-guided-transition"],
  "origin-story": ["phase-one-transition"],
  "phase-one": ["phase-two-transition"],
  "phase-two": ["phase-three-transition"],
  guided: ["guided-phase-transition", "free-home-transition"],
  "world-welcome": ["world-descent-transition"],
  "free-home": ["free-letter-transition", "free-phase-transition"],
  "free-phase": ["free-letter-transition", "free-phase-transition"],
  "free-letter": ["free-letter-closing"],
};

const SETTLED_STATE = {
  "invitation-transition": "invitation",
  "letter-transition": "letter",
  "welcome-guided-transition": "world-welcome",
  "guided-start-transition": "world-welcome",
  "world-descent-transition": "origin-story",
  "phase-one-transition": "phase-one",
  "phase-two-transition": "phase-two",
  "phase-three-transition": "phase-three",
  "guided-phase-transition": "guided",
  "free-home-transition": "free-home",
  "free-phase-transition": "free-phase",
  "free-letter-transition": "free-letter",
};

const VISIBLE = {
  boot: [],
  "invitation-transition": ["invitation"],
  invitation: ["invitation"],
  "letter-transition": ["invitation", "letter"],
  letter: ["letter"],
  "welcome-guided-transition": ["letter", "stage"],
  "guided-start-transition": ["welcome"],
  "world-welcome": ["welcome"],
  "world-descent-transition": ["welcome", "stage"],
  "origin-story": ["originStory"],
  "phase-one-transition": ["originStory", "phaseOne"],
  "phase-one": ["phaseOne"],
  "phase-two-transition": ["phaseOne", "phaseTwo"],
  "phase-two": ["phaseTwo"],
  "phase-three-transition": ["phaseTwo", "phaseThree"],
  "phase-three": ["phaseThree"],
  guided: ["stage"],
  "guided-phase-transition": ["stage"],
  "free-home-transition": ["stage", "index"],
  "free-home": ["stage", "index"],
  "free-phase-transition": ["stage", "index"],
  "free-phase": ["stage", "index"],
  "free-letter-transition": ["stage", "index", "letter"],
  "free-letter": ["stage", "index", "letter"],
  "free-letter-closing": ["stage", "index", "letter"],
};

const wait = milliseconds => new Promise(resolve => window.setTimeout(resolve, milliseconds));

export class ExperienceController {
  constructor({ root, invitationScreen, letterScreen, welcomeScreen, originStoryScreen, phaseOneScreen, phaseTwoScreen, phaseThreeScreen, experienceStage, freeIndex, phaseIndex, reopenLetterButton, letterScroll, openButton, letterActionButton, welcomeActionButton, progressStore, phases = [], onEnvironmentStart, onExperienceStart, onWelcomeTransitionStart, onWorldEntryStart, onPhaseOneStart, onPhaseTwoTransitionStart, onPhaseTwoResumeStart, onPhaseTwoStart, onPhaseThreeStart, onPhaseChange, reducedMotion = false }) {
    this.root = root;
    this.screens = { invitation: invitationScreen, letter: letterScreen, welcome: welcomeScreen, originStory: originStoryScreen, phaseOne: phaseOneScreen, phaseTwo: phaseTwoScreen, phaseThree: phaseThreeScreen, stage: experienceStage, index: freeIndex };
    this.experienceStage = experienceStage;
    this.freeIndex = freeIndex;
    this.phaseIndex = phaseIndex;
    this.reopenLetterButton = reopenLetterButton;
    this.letterScroll = letterScroll;
    this.openButton = openButton;
    this.letterActionButton = letterActionButton;
    this.welcomeActionButton = welcomeActionButton;
    this.progressStore = progressStore;
    this.phases = [...phases];
    this.onEnvironmentStart = onEnvironmentStart;
    this.onExperienceStart = onExperienceStart;
    this.onWelcomeTransitionStart = onWelcomeTransitionStart;
    this.onWorldEntryStart = onWorldEntryStart;
    this.onPhaseOneStart = onPhaseOneStart;
    this.onPhaseTwoTransitionStart = onPhaseTwoTransitionStart;
    this.onPhaseTwoResumeStart = onPhaseTwoResumeStart;
    this.onPhaseTwoStart = onPhaseTwoStart;
    this.onPhaseThreeStart = onPhaseThreeStart;
    this.onPhaseChange = onPhaseChange;
    this.duration = reducedMotion ? 450 : 1000;
    this.worldDescentDuration = reducedMotion ? 450 : 1650;
    this.welcomeTransitionDuration = reducedMotion ? 2250 : FULL_TRANSITION_DURATION_MS;
    this.state = "boot";
    this.mode = null;
    this.busy = false;
    this.currentPhaseId = null;
    this.letterReturnState = null;
    this.phaseButtons = [];
    this.buildPhaseIndex();
    this.render();
  }

  buildPhaseIndex() {
    this.phaseIndex.replaceChildren();
    this.phaseButtons = this.phases.map(phase => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.className = "phase-index-link";
      button.type = "button";
      button.textContent = phase.title;
      button.addEventListener("click", () => { void this.selectPhase(phase.id); });
      item.append(button);
      this.phaseIndex.append(item);
      return button;
    });
  }

  render() {
    this.root.dataset.state = this.state;
    this.root.dataset.mode = this.mode || "none";
    const visible = new Set(VISIBLE[this.state] || []);
    const interactiveScreen = this.state === "invitation" ? "invitation"
      : this.state === "letter" || this.state === "free-letter" ? "letter"
        : this.state === "world-welcome" ? "welcome"
        : this.state === "origin-story" ? "originStory"
        : this.state === "phase-one" ? "phaseOne"
        : this.state === "phase-two" ? "phaseTwo"
        : this.state === "phase-three" ? "phaseThree"
        : this.state === "free-home" || this.state === "free-phase" ? "index" : null;

    for (const [name, screen] of Object.entries(this.screens)) {
      const isVisible = visible.has(name);
      screen.inert = !isVisible || (name !== "stage" && name !== interactiveScreen);
      screen.setAttribute("aria-hidden", String(!isVisible));
    }

    const invitationEnabled = interactiveScreen === "invitation";
    const letterEnabled = interactiveScreen === "letter";
    const indexEnabled = interactiveScreen === "index";
    this.openButton.disabled = !invitationEnabled;
    this.letterActionButton.disabled = !letterEnabled;
    this.welcomeActionButton.disabled = interactiveScreen !== "welcome";
    this.letterScroll.tabIndex = letterEnabled ? 0 : -1;
    this.letterActionButton.querySelector("span").textContent = ["free-letter", "free-letter-closing"].includes(this.state) ? "Cerrar" : "Continuar";
    this.reopenLetterButton.disabled = !indexEnabled;
    for (const button of this.phaseButtons) button.disabled = !indexEnabled;

    const stageEnabled = this.state === "guided" || this.state === "free-phase";
    this.experienceStage.inert = !stageEnabled;
    this.experienceStage.setAttribute("aria-hidden", String(!visible.has("stage")));
  }

  async transition(from, transitionalState, settledState, { before, after, duration = this.duration } = {}) {
    if (this.busy || this.state !== from) return false;
    if (!ALLOWED_TRANSITIONS[from]?.includes(transitionalState)) return false;
    const expectedSettledState = SETTLED_STATE[transitionalState];
    if (expectedSettledState && expectedSettledState !== settledState) return false;

    this.busy = true;
    this.state = transitionalState;
    const completion = before?.();
    this.render();
    if (completion && typeof completion.then === "function") await completion;
    else await wait(duration);
    this.state = settledState;
    if (this.state === "world-welcome") {
      this.progressStore.markWelcomeLetterClosed();
      this.root.dataset.universeActive = "true";
      this.onWelcomeReached?.();
    }
    if (this.state === "phase-one") this.progressStore.markPhaseOneReached();
    if (this.state === "phase-two") this.progressStore.markPhaseTwoReached();
    if (this.state === "phase-three") this.progressStore.markPhaseThreeReached();
    this.render();
    this.busy = false;

    if (this.state === "letter" || this.state === "free-letter") this.letterScroll.focus({ preventScroll: true });
    if (this.state === "world-welcome") this.welcomeActionButton.focus({ preventScroll: true });
    if (this.state === "origin-story") this.screens.originStory.focus({ preventScroll: true });
    if (this.state === "phase-one") this.screens.phaseOne.focus({ preventScroll: true });
    if (this.state === "phase-two") this.screens.phaseTwo.focus({ preventScroll: true });
    if (this.state === "phase-three") this.screens.phaseThree.focus({ preventScroll: true });
    after?.();
    return true;
  }

  startGuidedMode() {
    this.mode = "guided";
    this.currentPhaseId = this.phases[0]?.id ?? null;
    this.experienceStage.dataset.phase = this.currentPhaseId || "";
    if (this.currentPhaseId) this.onPhaseChange?.(this.phases[0], "guided");
  }

  async presentAfterLoad(route) {
    if (route === "phase-one") {
      this.mode = "guided";
      this.currentPhaseId = "phase-one";
      this.root.dataset.phase = "phase-one";
      this.root.dataset.universeActive = "true";
      this.root.dataset.worldEntered = "true";
      this.onWelcomeReached?.();
      this.onExperienceStart?.();
      this.state = "phase-one";
      this.render();
      this.onPhaseOneStart?.();
      const continueButton = this.screens.phaseOne.querySelector("#phase-continue");
      if (continueButton) continueButton.disabled = false;
      this.screens.phaseOne.focus({ preventScroll: true });
      return true;
    }
    if (route === "phase-two") {
      this.mode = "guided";
      this.currentPhaseId = PHASE_TWO.id;
      this.root.dataset.phase = PHASE_TWO.id;
      this.root.dataset.universeActive = "true";
      this.root.dataset.worldEntered = "true";
      this.experienceStage.dataset.phase = PHASE_TWO.id;
      this.onPhaseChange?.(PHASE_TWO, "guided");
      this.onExperienceStart?.();
      this.state = "phase-two";
      this.render();
      await this.onPhaseTwoResumeStart?.();
      this.onPhaseTwoStart?.();
      this.screens.phaseTwo.focus({ preventScroll: true });
      return true;
    }
    if (route === "phase-three") {
      this.mode = "guided";
      this.currentPhaseId = "phase-three";
      this.root.dataset.phase = "phase-three";
      this.root.dataset.universeActive = "true";
      this.root.dataset.worldEntered = "true";
      this.experienceStage.dataset.phase = "phase-three";
      this.onExperienceStart?.();
      this.screens.phaseThree.hidden = false;
      this.state = "phase-three";
      this.render();
      this.onPhaseThreeStart?.({ completed: Boolean(this.progressStore.getProgress().phaseThreeCompleted) });
      this.screens.phaseThree.focus({ preventScroll: true });
      return true;
    }
    if (route === "free") {
      this.mode = "free";
      this.currentPhaseId = null;
      this.onExperienceStart?.();
      return this.transition("boot", "free-home-transition", "free-home");
    }
    if (route === "guided") {
      this.mode = "guided";
      this.onExperienceStart?.();
      return this.transition("boot", "guided-start-transition", "world-welcome");
    }
    return this.transition("boot", "invitation-transition", "invitation");
  }

  openGift() {
    return this.transition("invitation", "letter-transition", "letter", { before: () => this.onEnvironmentStart?.() });
  }

  continueWelcome() {
    if (this.state !== "letter") return Promise.resolve(false);
    this.mode = "guided";
    return this.transition("letter", "welcome-guided-transition", "world-welcome", {
      duration: this.welcomeTransitionDuration,
      before: () => this.onWelcomeTransitionStart?.(),
    });
  }

  beginWorld() {
    if (this.busy || this.state !== "world-welcome") return Promise.resolve(false);
    this.startGuidedMode();
    this.onWorldEntryStart?.();
    return this.transition("world-welcome", "world-descent-transition", "origin-story", {
      duration: this.worldDescentDuration,
      before: () => { this.root.dataset.worldEntered = "true"; },
    });
  }

  async beginPhaseOne() {
    if (this.busy || this.state !== "origin-story") return false;
    return this.transition("origin-story", "phase-one-transition", "phase-one", {
      duration: this.duration,
      before: () => { this.onPhaseOneStart?.(); },
      after: () => {
        const continueButton = this.screens.phaseOne.querySelector("#phase-continue");
        if (continueButton) continueButton.disabled = false;
      },
    });
  }

  beginPhaseTwo() {
    if (this.busy || this.state !== "phase-one") return Promise.resolve(false);
    this.currentPhaseId = PHASE_TWO.id;
    this.root.dataset.phase = PHASE_TWO.id;
    return this.transition("phase-one", "phase-two-transition", "phase-two", {
      duration: this.duration * 2,
      before: () => {
        this.onPhaseChange?.(PHASE_TWO, "guided");
        return this.onPhaseTwoTransitionStart?.();
      },
      after: () => this.onPhaseTwoStart?.(),
    });
  }

  beginPhaseThree() {
    if (this.busy || this.state !== "phase-two") return Promise.resolve(false);
    return this.transition("phase-two", "phase-three-transition", "phase-three", {
      duration: this.duration,
      before: () => { this.screens.phaseThree.hidden = false; },
      after: () => this.onPhaseThreeStart?.(),
    });
  }

  openLetterFromIndex() {
    if (this.state !== "free-home" && this.state !== "free-phase") return Promise.resolve(false);
    this.letterReturnState = this.state;
    this.letterReturnFocus = document.activeElement;
    return this.transition(this.state, "free-letter-transition", "free-letter");
  }

  closeFreeLetter() {
    if (this.state !== "free-letter" || !["free-home", "free-phase"].includes(this.letterReturnState)) return Promise.resolve(false);
    return this.transition("free-letter", "free-letter-closing", this.letterReturnState, {
      after: () => this.letterReturnFocus?.focus({ preventScroll: true }),
    });
  }

  selectPhase(phaseId) {
    if (!["free-home", "free-phase"].includes(this.state)) return Promise.resolve(false);
    const phase = this.phases.find(item => item.id === phaseId);
    if (!phase || !this.progressStore.getProgress().freeModeUnlocked) return Promise.resolve(false);
    const from = this.state;
    this.currentPhaseId = phase.id;
    this.experienceStage.dataset.phase = phase.id;
    this.mode = "free";
    return this.transition(from, "free-phase-transition", "free-phase", { before: () => this.onPhaseChange?.(phase, "free") });
  }

  advanceGuidedPhase() {
    if (this.state !== "guided" || this.busy || !this.currentPhaseId) return Promise.resolve(false);
    const index = this.phases.findIndex(item => item.id === this.currentPhaseId);
    if (index < 0) return Promise.resolve(false);
    const nextPhase = this.phases[index + 1];
    if (nextPhase) {
      this.currentPhaseId = nextPhase.id;
      this.experienceStage.dataset.phase = nextPhase.id;
      return this.transition("guided", "guided-phase-transition", "guided", { before: () => this.onPhaseChange?.(nextPhase, "guided") });
    }

    this.progressStore.completeGuidedStory();
    this.mode = "free";
    return this.transition("guided", "free-home-transition", "free-home");
  }
}
