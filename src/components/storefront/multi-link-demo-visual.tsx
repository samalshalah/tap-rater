import Image from "next/image";
import { optimizedUploadSrc } from "@/lib/optimized-upload";
import { multiLinkDemoImage } from "@/lib/marketing-images";
import styles from "./multi-link-demo-visual.module.css";

export function MultiLinkDemoVisual() {
  return <img src={multiLinkDemoImage.src} alt={multiLinkDemoImage.alt} width={960} height={960} style={{ display: "block", width: "100%", height: "auto", objectFit: "contain", borderRadius: 12 }} />;
}

export function HowItWorksHeroVisual() {
  return <div className={styles.scene} role="img" aria-label="Custom Google Review stand beside a phone showing the Google review page">
    <div className={styles.stand}><Image src={optimizedUploadSrc("/uploads/products/taprater-stands/google/google-custom-angled.png",640)} alt="" fill unoptimized loading="eager" fetchPriority="high" sizes="(max-width: 767px) 50vw, 300px" /></div>
    <div className={styles.reviewPhone}><Image src="/assets/google-review-phone-w600.webp" alt="" fill unoptimized loading="eager" sizes="(max-width: 767px) 40vw, 220px" /></div>
  </div>;
}
