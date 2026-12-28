import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { getBusinessUseImagePosition } from "@/lib/storefront-visuals";
import { ResponsiveUpload } from "./responsive-upload";
import { SectionShell } from "./section";
import styles from "./business-pages.module.css";

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

/** The photo hero kept for category pages. Every other page uses PageHero. */
export function CategoryHero({
  backLink,
  body,
  cta,
  eyebrow,
  image,
  media,
  title
}: {
  backLink?: { href: string; label: string };
  body?: ReactNode;
  cta?: { href: string; label: string };
  eyebrow?: string;
  media?: ReactNode;
  image?: {
    alt: string;
    caption?: string;
    fit?: "contain" | "cover";
    placement?: "right";
    priority?: boolean;
    src: string;
  };
  title: ReactNode;
}) {
  const hasMedia = Boolean(image || media);
  const fullPhoto = !media && image?.fit === "cover";

  return (
    <SectionShell spacing="compact" className={styles.hero}>
      <div className={cx(
        "tr-container tr-page-hero",
        styles.banner,
        !hasMedia && "tr-page-hero-text-only",
        styles.frame,
        fullPhoto ? styles.photo : hasMedia ? styles.split : styles.textOnly,
        fullPhoto && image?.placement === "right" && styles.photoOnRight
      )}>
        <div className={cx("tr-page-hero-copy", styles.copy)}>
          {eyebrow ? <p className="tr-eyebrow">{eyebrow}</p> : null}
          <h1 className={cx("mt-4 max-w-3xl", styles.title)}>{title}</h1>
          {body ? <div className="tr-page-hero-body mt-5 max-w-2xl">{body}</div> : null}
          {cta || backLink ? (
            <div className={styles.actions}>
              {cta ? (
                <Link href={cta.href} className={cx("tr-editorial-link", styles.cta)}>
                  {cta.label}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : null}
              {backLink ? (
                <Link href={backLink.href} className={cx("tr-editorial-link", styles.back)}>
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  {backLink.label}
                </Link>
              ) : null}
            </div>
          ) : null}
        </div>
        {hasMedia ? (
          <figure className={cx("w-full min-w-0 max-w-[520px] justify-self-center lg:justify-self-end", styles.visual)}>
            {media ?? (image && (
              <div className={cx("tr-page-hero-media relative aspect-[4/3]", styles.image)}>
                <ResponsiveUpload
                  src={image.src}
                  alt={image.alt}
                  sizes={fullPhoto && !image.placement ? "(min-width: 1440px) 1296px, (min-width: 768px) calc(100vw - 96px), calc(100vw - 40px)" : "(min-width: 1024px) 55vw, calc(100vw - 40px)"}
                  fallbackWidth={1200}
                  loading={image.priority ? "eager" : "lazy"}
                  fetchPriority={image.priority ? "high" : undefined}
                  style={fullPhoto ? { objectPosition: getBusinessUseImagePosition(image.src) } : undefined}
                  className={fullPhoto ? "object-cover" : "object-contain p-7 sm:p-10"}
                />
              </div>
            ))}
            {!media && image?.caption ? <figcaption className="px-4 py-2 text-center text-xs text-muted">{image.caption}</figcaption> : null}
          </figure>
        ) : null}
      </div>
    </SectionShell>
  );
}
