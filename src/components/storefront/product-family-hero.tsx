import Link from "next/link";
import { PrismaticWave } from "@/components/prismatic/motion";
import styles from "./product-family-hero.module.css";

export function ProductFamilyHero({ title, body, price, note, image, alt, href, cta }: {
  title: string; body: string; price: string; note?: string; image: string; alt: string; href: string; cta: string;
}) {
  return <section className={styles.hero}>
    <PrismaticWave variant="banner" />
    <div className={`tr-container ${styles.card}`}>
      <div className={styles.copy}>
        <p className="tr-eyebrow">Tap Rater products</p>
        <h1 className="tr-page-title">{title}</h1>
        <p className={styles.body}>{body}</p>
        <p className={styles.price}>{price}</p>
        {note ? <p className={styles.note}>{note}</p> : null}
        <Link href={href} className="tr-button-primary">{cta}</Link>
      </div>
      <div className={styles.image}>
        <img src={`/product-families/${image}-w960.webp`} srcSet={`/product-families/${image}-w480.webp 480w, /product-families/${image}-w640.webp 640w, /product-families/${image}-w960.webp 960w`} sizes="(max-width: 767px) 90vw, 420px" width={960} height={960} alt={alt} fetchPriority="high" />
      </div>
    </div>
  </section>;
}
