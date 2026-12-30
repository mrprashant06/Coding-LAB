import React, { useEffect, useRef } from "react";

const INTERACTIVE_SEL =
  'a, button, [role="button"], [role="tab"], [role="radio"], summary, label.check-label, .nav-item, .option-item, .pal-btn, .chip-toggle, .problem-title-link, .sec-tab, .ide-tab, .auth-tab, .link-btn';
const TEXT_INPUT_SEL =
  'input:not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]), textarea, select, [contenteditable="true"], .cm-editor, .cm-content';

/**
 * Minimal trailing dot + ring custom cursor (fine-pointer desktop only).
 * Uses refs + requestAnimationFrame with frame-rate-independent exponential smoothing
 * for zero React re-renders and crisp 60–144Hz responsiveness.
 */
export default function CustomCursor() {
  const dotRef = useRef(null);
  const ringRef = useRef(null);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const finePointer = window.matchMedia?.("(hover: hover) and (pointer: fine)").matches;
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!finePointer || reducedMotion) return undefined;

    const dot = dotRef.current;
    const ring = ringRef.current;
    if (!dot || !ring) return undefined;

    document.documentElement.classList.add("has-custom-cursor");

    let targetX = -100;
    let targetY = -100;
    let ringX = -100;
    let ringY = -100;
    let visible = false;
    let overText = false;
    let hovered = false;
    let pressed = false;
    let rafId = 0;
    let lastTime = performance.now();

    const setVisibility = (show) => {
      const active = show && !overText;
      dot.classList.toggle("visible", active);
      ring.classList.toggle("visible", active);
      document.documentElement.classList.toggle("custom-cursor-text", overText);
    };

    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Frame-rate-independent smooth trail (~0.14 per 16.6ms frame)
      const factor = 1 - Math.exp(-9.5 * dt);
      ringX += (targetX - ringX) * factor;
      ringY += (targetY - ringY) * factor;

      dot.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%) scale(${pressed ? 0.72 : 1})`;
      const ringScale = pressed ? 0.84 : hovered ? 1.28 : 1;
      ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%) scale(${ringScale})`;

      rafId = requestAnimationFrame(tick);
    };

    const onMove = (e) => {
      const firstShow = !visible;
      targetX = e.clientX;
      targetY = e.clientY;
      if (firstShow) {
        ringX = targetX;
        ringY = targetY;
      }
      visible = true;

      const el = e.target instanceof Element ? e.target : null;
      const nextText = Boolean(el && el.closest(TEXT_INPUT_SEL));
      const nextHover = !nextText && Boolean(el && el.closest(INTERACTIVE_SEL));

      if (nextText !== overText) {
        overText = nextText;
      }
      if (nextHover !== hovered) {
        hovered = nextHover;
        dot.classList.toggle("hovered", hovered);
        ring.classList.toggle("hovered", hovered);
      }
      setVisibility(true);
    };

    const onDown = () => {
      pressed = true;
      ring.classList.add("pressed");
    };

    const onUp = () => {
      pressed = false;
      ring.classList.remove("pressed");
    };

    const onLeave = () => {
      visible = false;
      setVisibility(false);
    };

    const onEnter = () => {
      if (targetX >= 0 && targetY >= 0) {
        visible = true;
        setVisibility(true);
      }
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("mousedown", onDown, { passive: true });
    window.addEventListener("mouseup", onUp, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    document.addEventListener("mouseenter", onEnter);
    window.addEventListener("blur", onLeave);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      document.documentElement.classList.remove("has-custom-cursor", "custom-cursor-text");
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("mouseup", onUp);
      document.removeEventListener("mouseleave", onLeave);
      document.removeEventListener("mouseenter", onEnter);
      window.removeEventListener("blur", onLeave);
    };
  }, []);

  return (
    <div className="custom-cursor-layer" aria-hidden="true">
      <div ref={ringRef} className="cursor-ring" />
      <div ref={dotRef} className="cursor-dot" />
    </div>
  );
}
