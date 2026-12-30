"use client";

import { useEffect, useState } from "react";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { X, ZoomIn } from "lucide-react";

export interface CommunityPhoto {
  id: string;
  image_url: string;
  caption: string | null;
  uploader_name: string | null;
  event_title: string | null;
  media_type: "image" | "video";
}

const ROTATE_MS = 6000;

// Full-bleed, cross-fading backdrop for the dashboard hero banner. Renders
// every approved photo stacked and absolutely positioned so transitions are
// a pure opacity cross-fade with no load flash; only the active slide's
// video actually plays, to avoid N videos running at once. Clicking the
// banner opens whichever photo was showing at that moment, full-size.
export default function CommunityPhotoCarousel({ photos }: { photos: CommunityPhoto[] }) {
  const [index, setIndex] = useState(0);
  const [lightboxPhoto, setLightboxPhoto] = useState<CommunityPhoto | null>(null);

  useEffect(() => {
    if (photos.length < 2) return;
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % photos.length);
    }, ROTATE_MS);
    return () => clearInterval(id);
  }, [photos.length]);

  if (photos.length === 0) return null;

  const active = photos[index];
  const captionTitle = [active.caption, active.uploader_name, active.event_title]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <div
        className="absolute inset-0 overflow-hidden cursor-pointer"
        role="button"
        tabIndex={0}
        aria-label="View this community photo full-size"
        onClick={() => setLightboxPhoto(active)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") setLightboxPhoto(active);
        }}
      >
        {photos.map((photo, i) => {
          const isActive = i === index;
          return (
            <div
              key={photo.id}
              className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
                isActive ? "opacity-100" : "opacity-0"
              }`}
            >
              {photo.media_type === "video" ? (
                isActive && (
                  <video
                    src={photo.image_url}
                    className="size-full object-contain"
                    autoPlay
                    muted
                    loop
                    playsInline
                  />
                )
              ) : (
                // object-contain, not object-cover: this banner is much
                // wider than tall, and cover-cropping a normal group photo
                // into that shape was slicing off heads and legs, sometimes
                // leaving only torsos on screen — not acceptable for photos
                // of people. Showing the whole photo, letterboxed against
                // the banner's own navy background, guarantees nothing gets
                // cropped out unexpectedly.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={photo.image_url}
                  alt=""
                  className={`size-full object-contain transition-transform ease-out ${
                    isActive ? "scale-105 duration-[6500ms]" : "scale-100 duration-0"
                  }`}
                />
              )}
            </div>
          );
        })}

        {/* Hint that the banner itself is clickable, since nothing else
            signals that besides the cursor on hover. z-10 because the
            dashboard's navy scrim/dot-grid/glow-orb overlays are siblings
            rendered after this whole component, so without it they'd
            paint on top and wash the hint out. */}
        <div
          className="absolute top-3 left-4 z-10 flex items-center gap-1 text-white text-[11px] font-medium"
          style={{ textShadow: "0 1px 4px rgba(0,0,0,0.6)" }}
        >
          <ZoomIn className="size-3" />
          Click to view
        </div>

        {/* Current photo's attribution, tucked in the corner */}
        {captionTitle && (
          <div className="hidden sm:block absolute bottom-3 right-4 text-right text-white/60 text-[11px] max-w-[40%]">
            {captionTitle}
          </div>
        )}

        {photos.length > 1 && (
          <div className="absolute bottom-3 right-4 sm:bottom-auto sm:top-4 flex items-center gap-1">
            {photos.map((p, i) => (
              <span
                key={p.id}
                className={`size-1.5 rounded-full transition-all ${
                  i === index ? "bg-white w-3" : "bg-white/40"
                }`}
              />
            ))}
          </div>
        )}
      </div>

      <Dialog open={!!lightboxPhoto} onOpenChange={(open) => !open && setLightboxPhoto(null)}>
        <DialogContent className="sm:max-w-2xl p-0 overflow-hidden bg-black" showCloseButton={false}>
          <DialogClose
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                className="absolute top-2 right-2 z-10 text-white hover:bg-white/15 hover:text-white"
              />
            }
          >
            <X />
            <span className="sr-only">Close</span>
          </DialogClose>
          {lightboxPhoto &&
            (lightboxPhoto.media_type === "video" ? (
              <video
                src={lightboxPhoto.image_url}
                className="w-full max-h-[75vh] object-contain"
                controls
                autoPlay
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={lightboxPhoto.image_url}
                alt={
                  [lightboxPhoto.caption, lightboxPhoto.uploader_name, lightboxPhoto.event_title]
                    .filter(Boolean)
                    .join(" · ") || "Community photo"
                }
                className="w-full max-h-[75vh] object-contain"
              />
            ))}
          {lightboxPhoto &&
            (lightboxPhoto.caption || lightboxPhoto.uploader_name || lightboxPhoto.event_title) && (
              <div className="px-4 py-3 bg-zinc-900 text-white">
                {lightboxPhoto.caption && (
                  <p className="text-sm font-medium">{lightboxPhoto.caption}</p>
                )}
                <p className="text-xs text-white/60 mt-0.5">
                  {[lightboxPhoto.uploader_name, lightboxPhoto.event_title]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            )}
        </DialogContent>
      </Dialog>
    </>
  );
}
