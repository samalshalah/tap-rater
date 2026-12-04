"use client";
import { Send } from "lucide-react";

type Status = "live" | "waiting" | "setup" | "soon";
const when = (value?: string) => value ? new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "";

/** Where the details on this page are published, one row per place. */
export function ListingChannels({ publishState, submittedAt, syncedAt, dirty, hasDraft }: { publishState?: string; submittedAt?: string; syncedAt: string; dirty: boolean; hasDraft: boolean }) {
  const sending = publishState === "publishing" || publishState === "uncertain";
  const google: [Status, string, string] = sending ? ["waiting", "Sending", "Sending to Google. Press Check submission if this stays."]
    : dirty ? ["waiting", "Not published", "You have unsaved changes. Publish them to update Google."]
    : hasDraft ? ["waiting", "Not published", "Saved changes are waiting. Press Publish to Google to send them."]
    : submittedAt ? ["live", "Published", `Last sent ${when(submittedAt)}. Google may review changes before they show.`]
    : ["live", "Up to date", `Matches your Google profile, checked ${when(syncedAt)}.`];
  const rows: { name: string; status: Status; pill: string; text: string; link?: { href: string; label: string } }[] = [
    { name: "Google Search & Maps", status: google[0], pill: google[1], text: google[2] },
    { name: "Bing Places", status: "setup", pill: "Link once", text: "Import your Google profile once in Bing Places and turn on sync. Bing then picks up the changes you publish here.", link: { href: "https://www.bingplaces.com/", label: "Open Bing Places" } },
    { name: "Facebook", status: "soon", pill: "Coming soon", text: "Hours, website and description will publish to your Facebook page from here." },
    { name: "Apple Maps", status: "soon", pill: "Coming soon", text: "Your details will publish to Apple Maps from here." },
  ];
  return <section className="tr-grow-card tr-channels" aria-labelledby="listing-channels-title">
    <header><h2 id="listing-channels-title"><Send size={16} aria-hidden="true" />Where your details go</h2><span>Edit once above, publish everywhere connected</span></header>
    <ul>{rows.map((row) => <li key={row.name}>
      <div><strong>{row.name}</strong><p>{row.text}{row.link && <> <a href={row.link.href} target="_blank" rel="noopener noreferrer">{row.link.label}</a></>}</p></div>
      <span className={"tr-channel-pill is-" + row.status}>{row.pill}</span>
    </li>)}</ul>
  </section>;
}
