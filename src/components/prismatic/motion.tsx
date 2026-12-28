"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { preload } from "react-dom";
import { hasHardwareWebGL } from "./hardware-webgl";

const wavePoster = "/assets/wave-fallback.webp";


// The imported shader/component is a byte-identical copy of the approved wave.
const Wave = dynamic(() => import("./Wave"), { ssr: false });
const MotionContext = createContext({ paused: true });

export function PrismaticMotionProvider({ children }: { children: ReactNode }) {
  const [paused, setPaused] = useState(true);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPaused(media.matches);
    const change = () => setPaused(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  return <MotionContext.Provider value={{ paused }}>{children}</MotionContext.Provider>;
}

export function PrismaticWave({ variant = "hero", priority = variant === "hero" }: { variant?: string; priority?: boolean }) {
  const { paused } = useContext(MotionContext);
  const [canAnimate, setCanAnimate] = useState(false);
  const [enhance, setEnhance] = useState(false);
  const poster = useRef<HTMLDivElement>(null);
  // The hero wave image is the largest thing on screen on phones. Announce it in <head>
  // so the download starts with the HTML instead of after the page layout is known.
  if (priority) preload(wavePoster, { as: "image", fetchPriority: "high" });
  useEffect(() => {
    // Owner-approved mobile treatment: use the same static wave on phones.
    // Do not fetch Three.js there; desktop retains the approved renderer.
    // Under 1264px the renderer draws further right, outside the narrower page hero card.
    const desktop = window.matchMedia(variant === "card" ? "(min-width: 1264px)" : "(min-width: 768px)");
    const change = () => setCanAnimate(desktop.matches);
    change();
    desktop.addEventListener("change", change);
    return () => desktop.removeEventListener("change", change);
  }, [variant]);
  useEffect(() => {
    if (!canAnimate || paused) {
      setEnhance(false);
      return;
    }
    let idle: number | undefined;
    let paint: number | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let scheduled = false;
    // Without a graphics card WebGL runs on the CPU; keep the static wave there.
    const enable = () => { if (hasHardwareWebGL()) setEnhance(true); };
    const schedule = () => {
      if (scheduled) return;
      scheduled = true;
      // Give the loaded poster a paint opportunity before importing/initializing WebGL.
      paint = requestAnimationFrame(() => {
        paint = requestAnimationFrame(() => {
          if ("requestIdleCallback" in window) {
            idle = window.requestIdleCallback(enable, { timeout: 1500 });
          } else {
            timer = setTimeout(enable, 250);
          }
        });
      });
    };
    const start = () => {
      if (document.readyState === "complete") schedule();
      else window.addEventListener("load", schedule, { once: true });
    };
    // Keep the approved poster visible; initialize each canvas only near the viewport.
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        start();
        observer.disconnect();
      }
    }, { rootMargin: "200px" });
    if (poster.current) observer.observe(poster.current);
    return () => {
      observer.disconnect();
      window.removeEventListener("load", schedule);
      if (paint !== undefined) cancelAnimationFrame(paint);
      if (idle !== undefined) window.cancelIdleCallback(idle);
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [canAnimate, paused]);
  return <>
    <div ref={poster} className={`wave wave-${variant} is-paused`} aria-hidden="true">
      <div className="wave-drift"><img src={wavePoster} alt="" fetchPriority={priority ? "high" : "auto"} /></div>
    </div>
    {enhance ? <div className="wave-enhancement" style={{ display: "contents" }}><Wave paused={paused} variant={variant} /></div> : null}
  </>;
}
