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
  let isHover = false;
  let isDown = false;
  let lastTarget: EventTarget | null = null;
  let rafId = 0;

  const applyTransforms = (): void => {
    const dotScale = isDown ? 0.75 : isHover ? 0.75 : 1;
    const ringScale = isDown ? 0.8 : isHover ? 1.38 : 1;
    dot.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) scale(${dotScale})`;
    ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) scale(${ringScale})`;
  };

  const tick = (): void => {
    const dx = targetX - ringX;
    const dy = targetY - ringY;
    if (Math.abs(dx) < 0.25 && Math.abs(dy) < 0.25) {
      ringX = targetX;
      ringY = targetY;
      applyTransforms();
      rafId = 0;
      return;
    }
    ringX += dx * 0.32;
    ringY += dy * 0.32;
    applyTransforms();
    rafId = window.requestAnimationFrame(tick);
  };

  const scheduleTick = (): void => {
    if (!rafId && visible) {
      rafId = window.requestAnimationFrame(tick);
    }
  };

  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse") return;
      targetX = e.clientX;
      targetY = e.clientY;

      if (!visible) {
        visible = true;
        ringX = targetX;
        ringY = targetY;
        dot.classList.add("is-visible");
        ring.classList.add("is-visible");
      }

      if (e.target !== lastTarget) {
        lastTarget = e.target;
        const el = e.target as Element | null;
        const nextHover = Boolean(el?.closest(INTERACTIVE_SELECTOR));
        if (nextHover !== isHover) {
          isHover = nextHover;
          ring.classList.toggle("is-hover", isHover);
        }
      }

      applyTransforms();
      scheduleTick();
    },
    { passive: true },
  );

  window.addEventListener(
    "pointerdown",
    () => {
      isDown = true;
      applyTransforms();
    },
    { passive: true },
  );

  window.addEventListener(
    "pointerup",
    () => {
      isDown = false;
      applyTransforms();
    },
    { passive: true },
  );

  document.addEventListener("mouseleave", () => {
    visible = false;
    lastTarget = null;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    dot.classList.remove("is-visible");
    ring.classList.remove("is-visible");
  });
}
