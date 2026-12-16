const STORAGE_KEY = "nayeli-experience-progress-v1";

const DEFAULT_PROGRESS = Object.freeze({
  welcomeLetterClosed: false,
  phaseOneReached: false,
  phaseTwoReached: false,
  phaseThreeReached: false,
  phaseThreeCompleted: false,
  guidedStoryCompleted: false,
  freeModeUnlocked: false,
});

/** Versioned, durable progress flags. Intermediate scene positions are never stored. */
export class ProgressStore {
  constructor(storage = null) {
    this.injectedStorage = storage;
    this.memory = { ...DEFAULT_PROGRESS };
    this.memory = this.read();
  }

  get storage() {
    if (this.injectedStorage) return this.injectedStorage;
    try { return window.localStorage; }
    catch { return null; }
  }

  read() {
    const storage = this.storage;
    if (!storage) return { ...(this.memory || DEFAULT_PROGRESS) };
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_PROGRESS };
      const stored = JSON.parse(raw);
      return {
        welcomeLetterClosed: stored.welcomeLetterClosed === true,
        phaseOneReached: stored.phaseOneReached === true,
        phaseTwoReached: stored.phaseTwoReached === true,
        phaseThreeReached: stored.phaseThreeReached === true,
        phaseThreeCompleted: stored.phaseThreeCompleted === true,
        guidedStoryCompleted: stored.guidedStoryCompleted === true,
        freeModeUnlocked: stored.freeModeUnlocked === true && stored.guidedStoryCompleted === true,
      };
    } catch {
      return { ...DEFAULT_PROGRESS };
    }
  }

  getProgress() {
    this.memory = this.read();
    return { ...this.memory };
  }

  getEntryRoute() {
    const progress = this.getProgress();
    if (progress.freeModeUnlocked && progress.guidedStoryCompleted) return "free";
    if (progress.phaseThreeReached) return "phase-three";
    if (progress.phaseTwoReached) return "phase-two";
    if (progress.phaseOneReached) return "phase-one";
    if (progress.welcomeLetterClosed) return "guided";
    return "welcome";
  }

  markWelcomeLetterClosed() {
    return this.save({ ...this.getProgress(), welcomeLetterClosed: true });
  }

  markPhaseOneReached() {
    return this.save({ ...this.getProgress(), welcomeLetterClosed: true, phaseOneReached: true });
  }

  markPhaseTwoReached() {
    return this.save({ ...this.getProgress(), welcomeLetterClosed: true, phaseOneReached: true, phaseTwoReached: true });
  }

  markPhaseThreeReached() {
    return this.save({ ...this.getProgress(), welcomeLetterClosed: true, phaseOneReached: true, phaseTwoReached: true, phaseThreeReached: true });
  }

  completePhaseThree() {
    return this.save({ ...this.getProgress(), welcomeLetterClosed: true, phaseOneReached: true, phaseTwoReached: true, phaseThreeReached: true, phaseThreeCompleted: true });
  }

  completeGuidedStory() {
    return this.save({
      ...this.getProgress(),
      welcomeLetterClosed: true,
      phaseOneReached: true,
      phaseTwoReached: true,
      guidedStoryCompleted: true,
      freeModeUnlocked: true,
    });
  }

  save(progress) {
    this.memory = {
      welcomeLetterClosed: progress.welcomeLetterClosed === true,
      phaseOneReached: progress.phaseOneReached === true,
      phaseTwoReached: progress.phaseTwoReached === true,
      phaseThreeReached: progress.phaseThreeReached === true,
      phaseThreeCompleted: progress.phaseThreeCompleted === true,
      guidedStoryCompleted: progress.guidedStoryCompleted === true,
      freeModeUnlocked: progress.freeModeUnlocked === true && progress.guidedStoryCompleted === true,
    };
    try { this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.memory)); }
    catch { /* Continue in memory if browser storage is unavailable or full. */ }
    return { ...this.memory };
  }
}
