import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { format } from "date-fns";
import { Images, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import AddMediaDialog from "./add-media-dialog";

async function updatePhotoStatus(id: string, status: "approved" | "rejected", reviewerId: string) {
  "use server";
  const adminDb = createAdminClient() as any; // eslint-disable-line @typescript-eslint/no-explicit-any
  await adminDb
    .from("community_photos")
    .update({ status, reviewed_at: new Date().toISOString(), reviewed_by: reviewerId })
    .eq("id", id);
  revalidatePath("/admin/community-photos");
}

type CommunityPhoto = {
  id: string;
  image_path: string;
  caption: string | null;
  media_type: "image" | "video";
  status: string;
  created_at: string;
  profiles: { full_name: string | null; email: string } | null;
  events: { title: string | null } | null;
};

function statusBadge(status: string) {
  const map: Record<string, { label: string; cls: string }> = {
    pending: { label: "Pending", cls: "bg-amber-50 text-amber-700 border-amber-200" },
    approved: { label: "Approved ✓", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    rejected: { label: "Rejected", cls: "bg-zinc-100 text-zinc-500 border-zinc-200" },
  };
  const s = map[status] ?? map.pending;
  return (
    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${s.cls}`}>
      {s.label}
    </span>
  );
}

export default async function AdminCommunityPhotosPage() {
  const adminDb = createAdminClient() as any; // eslint-disable-line @typescript-eslint/no-explicit-any
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data }, { data: eventRows }] = await Promise.all([
    adminDb
      .from("community_photos")
      .select("id, image_path, caption, media_type, status, created_at, profiles!community_photos_user_id_fkey(full_name, email), events(title)")
      .order("created_at", { ascending: false }),
    adminDb.from("events").select("id, title").order("event_date", { ascending: false }).limit(30),
  ]);

  const photos: CommunityPhoto[] = data ?? [];
  const eventOptions = (eventRows ?? []).map((e: { id: string; title: string }) => ({ id: e.id, title: e.title }));
  const pending = photos.filter((p) => p.status === "pending");
  const reviewed = photos.filter((p) => p.status !== "pending");

  function photoUrl(path: string) {
    return adminDb.storage.from("community-photos").getPublicUrl(path).data.publicUrl as string;
  }

  function PhotoCard({ photo }: { photo: CommunityPhoto }) {
    return (
      <div className="rounded-xl border border-zinc-100 bg-white shadow-sm overflow-hidden flex gap-4 p-4">
        {photo.media_type === "video" ? (
          <video
            src={photoUrl(photo.image_path)}
            muted
            className="size-24 rounded-lg object-cover shrink-0 bg-zinc-100"
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photoUrl(photo.image_path)}
            alt={photo.caption ?? "Submitted photo"}
            className="size-24 rounded-lg object-cover shrink-0 bg-zinc-100"
          />
        )}
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-bold text-sm text-zinc-900">
                  {photo.profiles?.full_name ?? photo.profiles?.email ?? "Unknown member"}
                </p>
                {statusBadge(photo.status)}
              </div>
              {photo.events?.title && (
                <p className="text-xs text-zinc-500">Tagged: {photo.events.title}</p>
              )}
            </div>
            <p className="text-xs text-zinc-400 shrink-0">
              {format(new Date(photo.created_at), "MMM d, yyyy")}
            </p>
          </div>

          {photo.caption && <p className="text-sm text-zinc-600 leading-relaxed">{photo.caption}</p>}

          {photo.status === "pending" && (
            <div className="flex items-center gap-2 pt-1">
              <form action={updatePhotoStatus.bind(null, photo.id, "approved", user?.id ?? "")}>
                <Button size="sm" type="submit" className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white">
                  <CheckCircle2 className="size-3.5" /> Approve
                </Button>
              </form>
              <form action={updatePhotoStatus.bind(null, photo.id, "rejected", user?.id ?? "")}>
                <Button size="sm" type="submit" variant="ghost" className="gap-1.5 text-zinc-400 hover:text-red-500">
                  <XCircle className="size-3.5" /> Reject
                </Button>
              </form>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-8">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Images className="size-5 text-zinc-700" />
          <h1 className="text-xl font-bold text-zinc-900">Community Photos</h1>
        </div>
        <AddMediaDialog adminId={user?.id ?? ""} events={eventOptions} />
      </div>
      <p className="text-sm text-zinc-500 -mt-6">
        Review member-submitted photos, or add your own photos and videos directly.
      </p>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-zinc-900">
          Pending Review
          {pending.length > 0 && (
            <span className="ml-2 text-xs font-bold text-white bg-amber-500 px-2 py-0.5 rounded-full">
              {pending.length}
            </span>
          )}
        </h2>
        {pending.length === 0 ? (
          <p className="text-sm text-zinc-400 italic">Nothing waiting on review.</p>
        ) : (
          <div className="space-y-3">
            {pending.map((p) => (
              <PhotoCard key={p.id} photo={p} />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-zinc-900">Reviewed</h2>
        {reviewed.length === 0 ? (
          <p className="text-sm text-zinc-400 italic">No reviewed photos yet.</p>
        ) : (
          <div className="space-y-3">
            {reviewed.map((p) => (
              <PhotoCard key={p.id} photo={p} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
