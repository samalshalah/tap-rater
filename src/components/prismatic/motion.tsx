"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";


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

export function PrismaticWave({ variant = "hero" }: { variant?: string }) {
  const { paused } = useContext(MotionContext);
  const [enhance, setEnhance] = useState(false);
  useEffect(() => {
    let idle: number | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const start = () => {
      if ("requestIdleCallback" in window) {
        idle = window.requestIdleCallback(() => setEnhance(true), { timeout: 1500 });
      } else {
        timer = setTimeout(() => setEnhance(true), 250);
      }
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => {
      window.removeEventListener("load", start);
      if (idle !== undefined) window.cancelIdleCallback(idle);
      if (timer !== undefined) clearTimeout(timer);
    };
  }, []);
  return <>
    <div className={`wave wave-${variant} is-paused`} aria-hidden="true">
      <div className="wave-drift"><img src="/assets/wave-fallback.webp" alt="" fetchPriority={variant === "hero" ? "high" : "auto"} /></div>
    </div>
    {enhance ? <div className="wave-enhancement" style={{ display: "contents" }}><Wave paused={paused} variant={variant} /></div> : null}
  </>;
}
