"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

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

  const captionTitle = [photo.caption, photo.uploader_name, photo.event_title]
    .filter(Boolean)
    .join(" · ");

  return (
    <div
      className="relative overflow-hidden rounded-xl border border-white/15 size-32 sm:size-40 shrink-0 group"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      title={captionTitle || undefined}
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
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={photo.id}
          src={photo.image_url}
          alt={captionTitle || "Community photo"}
          className="absolute inset-0 size-full object-cover"
        />
      )}

      {photos.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous photo"
            onClick={() => goTo(index - 1)}
            className="absolute left-1 top-1/2 -translate-y-1/2 size-6 rounded-full bg-black/40 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/60"
          >
            <ChevronLeft className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label="Next photo"
            onClick={() => goTo(index + 1)}
            className="absolute right-1 top-1/2 -translate-y-1/2 size-6 rounded-full bg-black/40 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/60"
          >
            <ChevronRight className="size-3.5" />
          </button>
          <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 flex items-center gap-1">
            {photos.map((p, i) => (
              <span
                key={p.id}
                className={`size-1.5 rounded-full ${i === index ? "bg-white" : "bg-white/40"}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
