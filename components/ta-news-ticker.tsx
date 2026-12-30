import { Newspaper } from "lucide-react";
import type { NewsletterNewsItem } from "@/lib/newsletter-news-items";

// Pure-CSS infinite marquee (reuses the same .animate-marquee keyframe as
// the landing page's logo ticker) so there's no client JS involved; the
// track is the item list duplicated once, looping seamlessly at -50%.
// When ctaHref is set (e.g. on the public landing page), every card links
// there instead of out to the source article — used to turn the news feed
// into a signup prompt for signed-out visitors.
export default function TaNewsTicker({ items, ctaHref }: { items: NewsletterNewsItem[]; ctaHref?: string }) {
  if (items.length === 0) return null;
  const track = [...items, ...items];

  return (
    <div className="rounded-2xl bg-card border border-border shadow-sm overflow-hidden">
      <div className="flex items-center gap-2.5 px-5 py-4 border-b border-border">
        <div className="size-7 rounded-lg bg-[#2563EB]/15 flex items-center justify-center">
          <Newspaper className="size-3.5 text-[#2563EB]" />
        </div>
        <span className="text-sm font-semibold text-foreground">TA News</span>
        <span className="text-xs text-muted-foreground">from recent TALK newsletters</span>
      </div>
      <div className="py-4 overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_4%,black_96%,transparent)]">
        <div
          className="flex w-max gap-4 px-5 animate-marquee hover:[animation-play-state:paused]"
          style={{ "--marquee-duration": `${Math.max(60, items.length * 14)}s` } as React.CSSProperties}
        >
          {track.map((item, i) => {
            const href = ctaHref ?? item.url ?? undefined;
            const external = !ctaHref && !!item.url;
            return (
              <a
                key={i}
                href={href}
                target={external ? "_blank" : undefined}
                rel={external ? "noopener noreferrer" : undefined}
                className={`shrink-0 w-80 rounded-xl border border-border bg-muted/40 p-4 flex flex-col transition-colors ${
                  href ? "hover:bg-muted/70" : "cursor-default"
                }`}
              >
                {(item.source || item.date) && (
                  <p className="text-[10px] font-semibold text-[#2563EB] uppercase tracking-wide mb-1">
                    {[item.source, item.date].filter(Boolean).join(" · ")}
                  </p>
                )}
                <p className="text-sm font-semibold text-foreground line-clamp-2">{item.title}</p>
                {item.summary && (
                  <p className="text-xs text-muted-foreground mt-1.5 line-clamp-3">{item.summary}</p>
                )}
              </a>
            );
          })}
        </div>
      </div>
    </div>
  );
}
