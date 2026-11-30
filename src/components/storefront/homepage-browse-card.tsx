import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import styles from "./homepage-browse-card.module.css";
import { VisualCard } from "@/components/storefront/visual-card";
import { optimizedUploadSrc } from "@/lib/optimized-upload";
import { getBusinessUseImagePosition, type StorefrontVisual } from "@/lib/storefront-visuals";

type HomepageBrowseCardProps = {
  href: string;
  title: string;
  description: string;
  image: StorefrontVisual;
  variant: "type" | "use-case";
};

export function HomepageBrowseCard(props: HomepageBrowseCardProps) {
  if (props.variant === "type") {
    const labels: Record<string, string> = { "Leave a review": "Get Reviews", "View a menu": "Show Your Menu", "Get more reviews": "Get Reviews", "Get reviews": "Get Reviews", "Show a menu": "Show Your Menu", "Book an appointment": "Book Appointments", "Follow on social": "Follow on Social", "Share feedback": "Collect Feedback" };
    return <Link href={props.href} prefetch={false} className={styles.card}>
      <div className={styles.photo}><Image src={optimizedUploadSrc(props.image.src, 320)} alt={props.image.alt} fill unoptimized sizes="(max-width: 767px) 120px, 180px" className="object-contain" /></div>
      <span className={styles.label}>{labels[props.title] || props.title}<ChevronRight size={17} aria-hidden="true" /></span>
    </Link>;
  }
  return (
    <div className="min-w-0">
      <Link href={props.href} prefetch={false} className="group flex min-h-20 items-center gap-4 py-3 text-ink transition hover:text-brand lg:hidden">
        <div className="relative h-14 w-16 shrink-0 overflow-hidden rounded-md bg-white">
          <Image
            src={optimizedUploadSrc(props.image.src, 160)}
            alt=""
            fill
            unoptimized
            sizes="64px"
            className="object-cover"
            style={props.variant === "use-case" ? { objectPosition: getBusinessUseImagePosition(props.image.src) } : undefined}
          />
        </div>
        <span className="min-w-0 flex-1 text-base font-semibold [overflow-wrap:anywhere]">{props.title}</span>
        <ChevronRight size={18} className="shrink-0" aria-hidden="true" />
      </Link>
      <div className="hidden h-full lg:block">
        <VisualCard {...props} cta="Learn more" />
      </div>
    </div>
  );
}
