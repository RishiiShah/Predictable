const INTERACTIVE_SELECTOR =
  'button, a, summary, input, select, textarea, [role="button"]';

export function initCustomCursor(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (!finePointer.matches || reducedMotion.matches) return;

  const dot = document.createElement("div");
  dot.className = "custom-cursor-dot";
  dot.setAttribute("aria-hidden", "true");

  const ring = document.createElement("div");
  ring.className = "custom-cursor-ring";
  ring.setAttribute("aria-hidden", "true");

  document.body.append(ring, dot);
  document.documentElement.classList.add("has-custom-cursor");

  let targetX = -100;
  let targetY = -100;
  let ringX = -100;
  let ringY = -100;
  let visible = false;
  let rafId = 0;

  const renderLoop = (): void => {
    ringX += (targetX - ringX) * 0.22;
    ringY += (targetY - ringY) * 0.22;
    ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`;
    if (visible) {
      rafId = window.requestAnimationFrame(renderLoop);
    } else {
      rafId = 0;
    }
  };

  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse") return;
      targetX = e.clientX;
      targetY = e.clientY;
      dot.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;

      if (!visible) {
        visible = true;
        ringX = targetX;
        ringY = targetY;
        dot.classList.add("is-visible");
        ring.classList.add("is-visible");
        if (!rafId) rafId = window.requestAnimationFrame(renderLoop);
      }

      const target = e.target as Element | null;
      const hoveringInteractive = Boolean(target?.closest(INTERACTIVE_SELECTOR));
      ring.classList.toggle("is-hover", hoveringInteractive);
      dot.classList.toggle("is-hover", hoveringInteractive);
    },
    { passive: true },
  );

  window.addEventListener("pointerdown", () => {
    ring.classList.add("is-down");
    dot.classList.add("is-down");
  });

  window.addEventListener("pointerup", () => {
    ring.classList.remove("is-down");
    dot.classList.remove("is-down");
  });

  document.addEventListener("mouseleave", () => {
    visible = false;
    dot.classList.remove("is-visible");
    ring.classList.remove("is-visible");
  });
}
