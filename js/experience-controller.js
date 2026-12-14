const NEXT_STATE = new Map([
  ["loading", "invitation-transition"],
  ["invitation-transition", "invitation"],
  ["invitation", "letter-transition"],
  ["letter-transition", "letter"],
  ["letter", "experience-transition"],
  ["experience-transition", "experience"],
]);

const VISIBLE_SCREENS = {
  loading: ["loading"],
  "invitation-transition": ["invitation"],
  invitation: ["invitation"],
  "letter-transition": ["invitation", "letter"],
  letter: ["letter"],
  "experience-transition": ["letter"],
  experience: [],
};

const INTERACTIVE_STATE = new Map([
  ["invitation", "invitation"],
  ["letter", "letter"],
]);

const wait = milliseconds => new Promise(resolve => window.setTimeout(resolve, milliseconds));

export class ExperienceController {
  constructor({ root, loadingScreen, invitationScreen, letterScreen, experienceStage, letterScroll, openButton, continueButton, onLetterStart, reducedMotion = false }) {
    this.root = root;
    this.screens = { loading: loadingScreen, invitation: invitationScreen, letter: letterScreen };
    this.experienceStage = experienceStage;
    this.letterScroll = letterScroll;
    this.openButton = openButton;
    this.continueButton = continueButton;
    this.onLetterStart = onLetterStart;
    this.duration = reducedMotion ? 450 : 1000;
    this.state = "loading";
    this.busy = false;
    this.render();
  }

  render() {
    this.root.dataset.state = this.state;
    const visible = new Set(VISIBLE_SCREENS[this.state]);
    const interactive = INTERACTIVE_STATE.get(this.state);

    for (const [name, screen] of Object.entries(this.screens)) {
      const isVisible = visible.has(name);
      screen.inert = !isVisible || interactive !== name;
      screen.setAttribute("aria-hidden", String(!isVisible));
    }

    const invitationEnabled = interactive === "invitation";
    const letterEnabled = interactive === "letter";
    this.openButton.disabled = !invitationEnabled;
    this.continueButton.disabled = !letterEnabled;
    this.letterScroll.tabIndex = letterEnabled ? 0 : -1;
    this.experienceStage.inert = this.state !== "experience";
    this.experienceStage.setAttribute("aria-hidden", String(this.state !== "experience"));
  }

  async advance(expectedState) {
    if (this.busy || this.state !== expectedState) return;
    const transitionalState = NEXT_STATE.get(this.state);
    if (!transitionalState) return;

    this.busy = true;
    this.state = transitionalState;
    if (transitionalState === "letter-transition") this.onLetterStart?.();
    this.render();
    await wait(this.duration);

    const settledState = NEXT_STATE.get(this.state);
    if (settledState) this.state = settledState;
    this.render();
    this.busy = false;

    if (this.state === "letter") this.letterScroll.focus({ preventScroll: true });
    if (this.state === "experience") this.experienceStage.focus({ preventScroll: true });
  }

  presentInvitation() { return this.advance("loading"); }
  openGift() { return this.advance("invitation"); }
  continueExperience() { return this.advance("letter"); }
}
