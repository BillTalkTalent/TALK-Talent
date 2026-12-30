"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Camera, CheckCircle2, Loader2 } from "lucide-react";

interface EventOption {
  id: string;
  title: string;
}

const MAX_FILE_BYTES = 8 * 1024 * 1024;

export default function SubmitPhotoDialog({
  userId,
  events,
  compact,
}: {
  userId: string;
  events: EventOption[];
  compact?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [eventId, setEventId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [isPending, startTransition] = useTransition();

  function reset() {
    setFile(null);
    setCaption("");
    setEventId("");
    setError(null);
    setSubmitted(false);
  }

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) reset();
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null;
    if (f && f.size > MAX_FILE_BYTES) {
      setError("That image is larger than 8MB — please pick a smaller one.");
      setFile(null);
      return;
    }
    setError(null);
    setFile(f);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Please choose a photo to upload.");
      return;
    }
    setError(null);

    startTransition(async () => {
      const supabase = createClient();
      const ext = file.name.split(".").pop() || "jpg";
      const path = `${userId}/${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("community-photos")
        .upload(path, file);

      if (uploadError) {
        setError(uploadError.message);
        return;
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error: insertError } = await (supabase as any)
        .from("community_photos")
        .insert({
          user_id: userId,
          event_id: eventId || null,
          image_path: path,
          caption: caption.trim() || null,
          status: "pending",
        });

      if (insertError) {
        setError(insertError.message);
        return;
      }

      setSubmitted(true);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          compact ? (
            <Button
              size="icon-sm"
              aria-label="Submit a photo"
              className="rounded-full size-7 bg-black/50 hover:bg-black/70 text-white border border-white/20"
            >
              <Camera className="size-3.5" />
            </Button>
          ) : (
            <Button variant="outline" size="sm" className="gap-1.5">
              <Camera className="size-3.5" />
              Submit a photo
            </Button>
          )
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Share a community photo</DialogTitle>
          <DialogDescription>
            Got a shot from an event or meetup? Share it here — an admin reviews every
            submission before it shows up in the carousel on the dashboard.
          </DialogDescription>
        </DialogHeader>

        {submitted ? (
          <div className="py-6 text-center space-y-2">
            <CheckCircle2 className="size-10 mx-auto text-primary" />
            <p className="text-sm font-semibold text-foreground">Thanks for sharing!</p>
            <p className="text-xs text-muted-foreground">
              We&apos;ll post it to the carousel once it&apos;s been reviewed.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="photo-file">Photo *</Label>
              <input
                id="photo-file"
                type="file"
                accept="image/*"
                required
                onChange={handleFileChange}
                className="flex w-full rounded-xl border border-border bg-transparent px-3.5 py-2.5 text-sm text-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-primary/10 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-primary"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="photo-caption">Caption</Label>
              <textarea
                id="photo-caption"
                rows={2}
                maxLength={200}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="What's happening in this photo?"
                className="flex w-full rounded-xl border border-border bg-transparent px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary resize-none"
              />
            </div>

            {events.length > 0 && (
              <div className="space-y-2">
                <Label htmlFor="photo-event">Event (optional)</Label>
                <select
                  id="photo-event"
                  value={eventId}
                  onChange={(e) => setEventId(e.target.value)}
                  className="flex w-full rounded-xl border border-border bg-transparent px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
                >
                  <option value="">Not tied to a specific event</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {error && (
              <div className="rounded-xl bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <DialogFooter>
              <Button type="submit" disabled={isPending} className="gap-1.5">
                {isPending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Uploading…
                  </>
                ) : (
                  "Submit photo"
                )}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
