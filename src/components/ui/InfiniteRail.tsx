"use client";

import { Fragment, useEffect, useRef, type ReactNode } from "react";

type Props = {
  /** One set of items; it is rendered three times for a seamless loop. */
  items: ReactNode[];
  /** Seconds the auto-drift takes to travel one full set. */
  seconds: number;
  /** "left": content drifts leftwards (right→left). "right": the reverse. */
  direction?: "left" | "right";
  label: string;
  /** Classes for the inner row (gap, padding). */
  trackClassName?: string;
  className?: string;
};

/** Pause auto-drift for this long after the visitor last scrolled/swiped/dragged. */
const RESUME_AFTER_MS = 1500;

/**
 * An endless strip that drifts on its own and can also be scrolled sideways
 * (swipe, trackpad, shift+wheel, or mouse drag) — infinitely in both
 * directions. Three copies of the set sit in a native horizontal scroller;
 * whenever the position drifts outside the middle copy it jumps back by
 * exactly one set, which is invisible because the copies are identical.
 */
export function InfiniteRail({ items, seconds, direction = "left", label, trackClassName = "", className = "" }: Props) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const n = items.length;

  useEffect(() => {
    const el = scrollerRef.current;
    const track = trackRef.current;
    if (!el || !track || n === 0) return;

    let setW = 0; // width of one set, including the gap to the next copy
    let pos = 0; // float position for sub-pixel drift
    const measure = () => {
      const kids = track.children as HTMLCollectionOf<HTMLElement>;
      const w = kids.length > n ? kids[n].offsetLeft - kids[0].offsetLeft : 0;
      if (!w) return;
      const offset = setW ? el.scrollLeft - setW : 0; // keep place on resize
      setW = w;
      pos = setW + (((offset % setW) + setW) % setW);
      el.scrollLeft = pos;
    };
    const wrap = (x: number) => (x < setW * 0.5 ? x + setW : x >= setW * 1.5 ? x - setW : x);

    let userUntil = 0;
    let hovering = false;
    let visible = true;
    const markUser = () => {
      userUntil = performance.now() + RESUME_AFTER_MS;
    };

    // Auto-drift.
    let last = performance.now();
    let raf = 0;
    const speed = () => (setW / seconds) * (direction === "left" ? 1 : -1); // px per second
    const tick = (t: number) => {
      const dt = Math.min(64, t - last);
      last = t;
      if (setW && visible && !hovering && t > userUntil) {
        pos = wrap(pos + (speed() * dt) / 1000);
        el.scrollLeft = pos;
      } else {
        pos = el.scrollLeft;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    // Visitor scrolling (incl. touch momentum): keep it endless both ways.
    const onScroll = () => {
      if (!setW || performance.now() > userUntil) return;
      markUser();
      const x = wrap(el.scrollLeft);
      if (x !== el.scrollLeft) el.scrollLeft = x;
      pos = el.scrollLeft;
    };

    // Mouse drag to scroll (touch and trackpads scroll natively).
    let dragX: number | null = null;
    let dragged = false;
    const onDown = (e: PointerEvent) => {
      markUser();
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      dragX = e.clientX;
      dragged = false;
    };
    const onMove = (e: PointerEvent) => {
      if (dragX === null) return;
      const dx = e.clientX - dragX;
      if (!dragged && Math.abs(dx) < 4) return;
      dragged = true;
      el.classList.add("is-dragging");
      dragX = e.clientX;
      markUser();
      el.scrollLeft = wrap(el.scrollLeft - dx);
      pos = el.scrollLeft;
    };
    const onUp = () => {
      dragX = null;
      el.classList.remove("is-dragging");
    };
    // Don't treat the end of a drag as a click on whatever is underneath.
    const onClick = (e: MouseEvent) => {
      if (dragged) {
        e.preventDefault();
        e.stopPropagation();
        dragged = false;
      }
    };
    const onEnter = (e: PointerEvent) => {
      if (e.pointerType === "mouse") hovering = true;
    };
    const onLeave = () => {
      hovering = false;
      onUp();
    };

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    const ro = new ResizeObserver(measure);

    measure();
    io.observe(el);
    ro.observe(track);
    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("wheel", markUser, { passive: true });
    el.addEventListener("touchstart", markUser, { passive: true });
    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    el.addEventListener("click", onClick, true);
    el.addEventListener("pointerenter", onEnter);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("wheel", markUser);
      el.removeEventListener("touchstart", markUser);
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      el.removeEventListener("click", onClick, true);
      el.removeEventListener("pointerenter", onEnter);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, [n, seconds, direction]);

  return (
    <div ref={scrollerRef} className={`dz-rail ${className}`} role="region" aria-label={label} tabIndex={0}>
      <div ref={trackRef} className={`flex w-max ${trackClassName}`}>
        {[0, 1, 2].map((copy) =>
          items.map((item, i) => (
            <Fragment key={`${copy}-${i}`}>{item}</Fragment>
          )),
        )}
      </div>
    </div>
  );
}
