import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { getBusinessUseImagePosition } from "@/lib/storefront-visuals";
import { PrismaticWave } from "@/components/prismatic/motion";
import { ResponsiveUpload } from "./responsive-upload";
import styles from "./page-hero.module.css";

type SectionTone = "white" | "soft";
type SectionSpacing = "hero" | "default" | "compact";

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function SectionShell({
  children,
  className,
  id,
  spacing = "default",
  tone = "white"
}: {
  children: ReactNode;
  className?: string;
  id?: string;
  spacing?: SectionSpacing;
  tone?: SectionTone;
}) {
  return (
    <section
      id={id}
      className={cx(
        tone === "soft" ? "tr-section-shell-soft" : "tr-section-shell",
        spacing === "hero" && "tr-section-hero",
        spacing === "default" && "tr-section-default",
        spacing === "compact" && "tr-section-compact",
        className
      )}
    >
      {children}
    </section>
  );
}

export function SectionHeader({
  align = "split",
  body,
  cta,
  eyebrow,
  title
}: {
  align?: "center" | "split" | "left";
  body?: string;
  cta?: { href: string; label: string };
  eyebrow?: string;
  title: string;
}) {
  const content = (
    <div className={cx(align === "center" ? "mx-auto max-w-3xl text-center" : "max-w-[820px]")}>
      {eyebrow ? <p className="tr-eyebrow">{eyebrow}</p> : null}
      <h2 className="tr-section-title mt-4">{title}</h2>
      {body ? <p className="tr-body mt-4 max-w-2xl">{body}</p> : null}
    </div>
  );

  if (align === "center" || !cta) {
    return content;
  }

  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      {content}
      <Link href={cta.href} className="tr-editorial-link shrink-0">
        {cta.label}
        <ArrowRight className="h-5 w-5" aria-hidden="true" />
      </Link>
    </div>
  );
}

type HeroLink = { href: string; label: string };

/** The one hero for public pages. Category pages keep CategoryHero; home, shop and products have their own. */
export function PageHero({
  backLink,
  body,
  cta,
  eyebrow,
  image,
  media,
  note,
  price,
  secondary,
  spacing = "hero",
  tall = false,
  title
}: {
  backLink?: HeroLink;
  body?: ReactNode;
  cta?: HeroLink;
  eyebrow?: string;
  image?: {
    alt: string;
    caption?: string;
    fit?: "contain" | "cover";
    priority?: boolean;
    src: string;
  };
  media?: ReactNode;
  note?: string;
  price?: string;
  secondary?: HeroLink;
  spacing?: SectionSpacing;
  /** For square art, which needs a taller picture area. */
  tall?: boolean;
  title: ReactNode;
}) {
  const hasMedia = Boolean(image || media);
  const cover = image?.fit === "cover";

  return (
    <SectionShell spacing={spacing} className={styles.section}>
      <div className={cx(styles.card, hasMedia ? styles.withMedia : styles.textOnly, tall && styles.tall)}>
        <PrismaticWave variant="card" priority={!hasMedia} />
        <div className={styles.copy}>
          {eyebrow ? <p className="tr-eyebrow">{eyebrow}</p> : null}
          <h1 className={styles.title}>{title}</h1>
          {body ? <div className={styles.body}>{body}</div> : null}
          {price ? <p className={styles.price}>{price}</p> : null}
          {note ? <p className={styles.note}>{note}</p> : null}
          {cta || secondary || backLink ? (
            <div className={styles.actions}>
              {cta ? (
                <Link href={cta.href} className="tr-button-secondary">
                  {cta.label}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : null}
              {secondary ? <Link href={secondary.href} className="tr-button-outline">{secondary.label}</Link> : null}
              {backLink ? (
                <Link href={backLink.href} className={styles.back}>
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  {backLink.label}
                </Link>
              ) : null}
            </div>
          ) : null}
        </div>
        {hasMedia ? (
          <figure className={styles.visual}>
            <div className={styles.media}>
              {media ?? (image && (
                <ResponsiveUpload
                  src={image.src}
                  alt={image.alt}
                  sizes="(min-width: 768px) 420px, calc(100vw - 72px)"
                  fallbackWidth={1200}
                  loading={image.priority ? "eager" : "lazy"}
                  fetchPriority={image.priority ? "high" : undefined}
                  style={cover ? { objectPosition: getBusinessUseImagePosition(image.src) } : undefined}
                  className={cover ? undefined : styles.contain}
                />
              ))}
            </div>
            {!media && image?.caption ? <figcaption className={styles.caption}>{image.caption}</figcaption> : null}
          </figure>
        ) : null}
      </div>
    </SectionShell>
  );
}
