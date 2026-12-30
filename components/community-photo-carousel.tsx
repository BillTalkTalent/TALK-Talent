"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Images } from "lucide-react";

export interface CommunityPhoto {
  id: string;
  image_url: string;
  caption: string | null;
  uploader_name: string | null;
  event_title: string | null;
  media_type: "image" | "video";
}

export default function CommunityPhotoCarousel({ photos }: { photos: CommunityPhoto[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (photos.length < 2 || paused) return;
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % photos.length);
    }, 5000);
    return () => clearInterval(id);
  }, [photos.length, paused]);

  if (photos.length === 0) return null;

  const photo = photos[index];

  function goTo(i: number) {
    setIndex((i + photos.length) % photos.length);
  }

  return (
    <div
      className="relative overflow-hidden rounded-2xl bg-card border border-border shadow-sm h-40 sm:h-48 group"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {photo.media_type === "video" ? (
        <video
          key={photo.id}
          src={photo.image_url}
          className="absolute inset-0 size-full object-cover"
          autoPlay
          muted
          loop
          playsInline
          controls
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={photo.id}
          src={photo.image_url}
          alt={photo.caption ?? "Community photo"}
          className="absolute inset-0 size-full object-cover"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/0 to-black/0" />

      {(photo.caption || photo.uploader_name) && (
        <div className="absolute bottom-0 left-0 right-0 p-2.5 text-white">
          {photo.caption && <p className="text-xs font-medium line-clamp-1">{photo.caption}</p>}
          <p className="text-[10px] text-white/70 mt-0.5 flex items-center gap-1">
            <Images className="size-2.5" />
            {[photo.uploader_name, photo.event_title].filter(Boolean).join(" · ")}
          </p>
        </div>
      )}

      {photos.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous photo"
            onClick={() => goTo(index - 1)}
            className="absolute left-1.5 top-1/2 -translate-y-1/2 size-6 rounded-full bg-black/40 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/60"
          >
            <ChevronLeft className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label="Next photo"
            onClick={() => goTo(index + 1)}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 size-6 rounded-full bg-black/40 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/60"
          >
            <ChevronRight className="size-3.5" />
          </button>
          <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 flex items-center gap-1">
            {photos.map((p, i) => (
              <button
                key={p.id}
                type="button"
                aria-label={`Go to photo ${i + 1}`}
                onClick={() => goTo(i)}
                className={`size-1 rounded-full transition-all ${
                  i === index ? "bg-white w-3" : "bg-white/50"
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
