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
import { Plus, Loader2 } from "lucide-react";

interface EventOption {
  id: string;
  title: string;
}

const MAX_FILE_BYTES = 50 * 1024 * 1024;

export default function AddMediaDialog({
  adminId,
  events,
}: {
  adminId: string;
  events: EventOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [eventId, setEventId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function reset() {
    setFile(null);
    setCaption("");
    setEventId("");
    setError(null);
  }

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) reset();
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null;
    if (f && f.size > MAX_FILE_BYTES) {
      setError("That file is larger than 50MB — please pick a smaller one.");
      setFile(null);
      return;
    }
    setError(null);
    setFile(f);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Please choose a photo or video to upload.");
      return;
    }
    setError(null);

    startTransition(async () => {
      const supabase = createClient();
      const mediaType = file.type.startsWith("video/") ? "video" : "image";
      const ext = file.name.split(".").pop() || (mediaType === "video" ? "mp4" : "jpg");
      const path = `admin/${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("community-photos")
        .upload(path, file);

      if (uploadError) {
        setError(uploadError.message);
        return;
      }

      const now = new Date().toISOString();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error: insertError } = await (supabase as any)
        .from("community_photos")
        .insert({
          user_id: adminId,
          event_id: eventId || null,
          image_path: path,
          caption: caption.trim() || null,
          media_type: mediaType,
          status: "approved",
          reviewed_at: now,
          reviewed_by: adminId,
        });

      if (insertError) {
        setError(insertError.message);
        return;
      }

      setOpen(false);
      reset();
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button size="sm" className="gap-1.5">
            <Plus className="size-3.5" />
            Add photo/video
          </Button>
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add media to the carousel</DialogTitle>
          <DialogDescription>
            Uploaded here goes straight into the dashboard carousel — no review queue, since
            you&apos;re the one adding it.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="media-file">Photo or video *</Label>
            <input
              id="media-file"
              type="file"
              accept="image/*,video/*"
              required
              onChange={handleFileChange}
              className="flex w-full rounded-xl border border-border bg-transparent px-3.5 py-2.5 text-sm text-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-primary/10 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-primary"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="media-caption">Caption</Label>
            <textarea
              id="media-caption"
              rows={2}
              maxLength={200}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="What's happening here?"
              className="flex w-full rounded-xl border border-border bg-transparent px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary resize-none"
            />
          </div>

          {events.length > 0 && (
            <div className="space-y-2">
              <Label htmlFor="media-event">Event (optional)</Label>
              <select
                id="media-event"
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
                "Add to carousel"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
