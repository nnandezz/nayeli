const easeInOutSine = value => (1 - Math.cos(Math.PI * value)) / 2;

/** Runs an explicitly time-based, simulated entrance progress. */
export function runLoadingSequence({ duration = 5500, screen, fill, value, progress, onProgress }) {
  return new Promise(resolve => {
    let start = 0;
    let lastPercent = -1;

    const update = timestamp => {
      if (!start) start = timestamp;
      const elapsed = timestamp - start;
      const linear = Math.min(1, elapsed / duration);
      const percent = Math.min(100, Math.round(easeInOutSine(linear) * 100));

      fill.style.transform = `scaleX(${percent / 100})`;
      value.textContent = `${percent}%`;
      progress.setAttribute("aria-valuenow", String(percent));

      if (percent !== lastPercent) {
        lastPercent = percent;
        screen.setAttribute("aria-label", `Preparando la experiencia: ${percent}%`);
        onProgress?.(percent / 100);
      }

      if (linear < 1) {
        requestAnimationFrame(update);
        return;
      }

      // Keep 100% visible briefly so completion reads clearly before the dissolve.
      window.setTimeout(() => {
        screen.classList.add("is-releasing");
        window.setTimeout(resolve, 1300);
      }, 180);
    };

    requestAnimationFrame(update);
  });
}
