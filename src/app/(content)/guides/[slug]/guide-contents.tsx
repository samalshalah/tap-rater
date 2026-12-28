"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import styles from "../guides.module.css";

/** The guide's section links. On phones the list stays closed until tapped, so the text starts higher up. */
export function GuideContents({ items }: { items: { id: string; title: string }[] }) {
  const [open, setOpen] = useState(false);
  return <nav aria-label="On this page">
    <p className={`tr-eyebrow ${styles.contentsTitle}`}>In this guide</p>
    <button type="button" className={styles.contentsToggle} aria-expanded={open} aria-controls="guide-contents" onClick={() => setOpen(!open)}>
      In this guide <ChevronDown size={18} aria-hidden="true" />
    </button>
    <ul id="guide-contents" data-open={open}>
      {items.map((item) => <li key={item.id}><a href={`#${item.id}`}>{item.title}</a></li>)}
    </ul>
  </nav>;
}
