"use client";

import { useEffect, useState } from "react";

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
// video actually plays, to avoid N videos running at once.
export default function CommunityPhotoCarousel({ photos }: { photos: CommunityPhoto[] }) {
  const [index, setIndex] = useState(0);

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
    <div className="absolute inset-0 overflow-hidden">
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
                  className="size-full object-cover"
                  autoPlay
                  muted
                  loop
                  playsInline
                />
              )
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photo.image_url}
                alt=""
                className={`size-full object-cover transition-transform ease-out ${
                  isActive ? "scale-110 duration-[6500ms]" : "scale-100 duration-0"
                }`}
              />
            )}
          </div>
        );
      })}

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
  );
}
