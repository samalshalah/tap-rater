const buttonLabels: Record<string, string> = { LEARN_MORE: "Learn more", BOOK: "Book", ORDER: "Order online", SHOP: "Buy", SIGN_UP: "Sign up", CALL: "Call now" };
export type PreviewEvent = { title: string; startsOn: string; endsOn?: string; startTime?: string; endTime?: string; code?: string; terms?: string; url?: string };
export type PreviewPost = { summary: string; photoUrl?: string | null; ctaType?: string | null; postType?: string | null; event?: PreviewEvent | null; date?: string | null };

const day = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const time = (value?: string) => { if (!value) return ""; const [h, m] = value.split(":").map(Number); return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`; };
/** "Dec 20, 10 AM – 2 PM" or "Dec 1 – Dec 31", as Google prints event and offer dates. */
export function eventRange(event: PreviewEvent) {
  const end = event.endsOn || event.startsOn, start = `${day(event.startsOn)}${event.startTime ? `, ${time(event.startTime)}` : ""}`;
  if (end === event.startsOn) return event.endTime ? `${start} – ${time(event.endTime)}` : start;
  return `${start} – ${day(end)}${event.endTime ? `, ${time(event.endTime)}` : ""}`;
}

/** Roughly how a post looks in the Updates section of a Google profile. Google has the final say on cropping and length. */
export function GooglePostPreview({ businessName, post }: { businessName: string; post: PreviewPost }) {
  const special = post.postType && post.postType !== "STANDARD" && post.event?.title ? post.event : null;
  const button = post.postType === "OFFER" ? (post.event?.url ? "Redeem online" : "") : post.ctaType ? buttonLabels[post.ctaType] ?? "" : "";
  const posted = post.date ? new Date(post.date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "Not posted yet";
  return <figure className="m-0 space-y-2">
    <div className="mx-auto max-w-sm overflow-hidden rounded-xl border border-line bg-white text-sm text-[#202124] shadow-sm" style={{ fontFamily: "Roboto, Arial, sans-serif" }}>
      <div className="flex items-center gap-2 p-3"><span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1a73e8] font-medium text-white">{(businessName.trim()[0] || "G").toUpperCase()}</span>
        <div className="min-w-0"><p className="truncate font-medium">{businessName || "Your business"}</p><p className="text-xs text-[#70757a]">{posted}</p></div></div>
      {post.photoUrl && <img src={post.photoUrl} alt="" className="aspect-[4/3] w-full object-cover" />}
      <div className="space-y-2 p-3">
        {special && <div><p className="text-base font-medium">{special.title}</p><p className="text-xs text-[#70757a]">{eventRange(special)}</p></div>}
        {post.summary.trim() ? <p className="whitespace-pre-line">{post.summary}</p> : <p className="text-[#70757a]">Your post text shows here.</p>}
        {post.postType === "OFFER" && special?.code && <div className="rounded border border-dashed border-[#dadce0] p-2 text-center"><p className="text-xs text-[#70757a]">Show this code at the store</p><p className="font-medium tracking-wide">{special.code}</p></div>}
        {post.postType === "OFFER" && special?.terms && <p className="text-xs text-[#70757a]">Terms: {special.terms}</p>}
        {button && <p className="pt-1 font-medium text-[#1a73e8]">{button}</p>}
      </div>
    </div>
    <figcaption className="text-center text-xs text-muted">Close to how Google shows it. Google may crop the photo or shorten long text.</figcaption>
  </figure>;
}
