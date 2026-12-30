import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { format, formatDistanceToNow } from "date-fns";
import { formatInZone } from "@/lib/timezone";
import {
  Users,
  CalendarDays,
  MessageSquare,
  Briefcase,
  MapPin,
  Monitor,
  ArrowRight,
  BarChart2,
  Clock,
  Bell,
} from "lucide-react";
import GettingStartedCard from "@/components/getting-started-card";
import ForumFeed, { type FeedTopic } from "@/components/forum-feed";
import AnnouncementBanner, { type Announcement } from "@/components/announcement-banner";
import CommunityPhotoCarousel, { type CommunityPhoto } from "@/components/community-photo-carousel";
import SubmitPhotoDialog from "@/components/submit-photo-dialog";
import TaNewsTicker from "@/components/ta-news-ticker";
import { parseIndustryNewsItems } from "@/lib/newsletter-news-items";

export default async function DashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  // Use 90-day window for trending so imported legacy content surfaces
  const ninetyDaysAgo = new Date();
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

  // Fetched ahead of the main batch below so the vote-count query can be
  // scoped to just these polls' ids — selecting poll_votes unfiltered hit
  // PostgREST's default 1000-row cap (poll_votes has 17k+ rows across every
  // poll ever run) and silently dropped whichever polls' votes didn't fall
  // in that arbitrary slice, showing 0 for real, currently-active polls.
  const { data: activePollsRaw } = await supabase
    .from("polls")
    .select("id, question, closes_at, status")
    .neq("status", "closed")
    .order("created_at", { ascending: false })
    .limit(5);
  const activePollIds = (activePollsRaw ?? []).map((p) => p.id);
  // .in() with an empty array errors client-side — fall back to a value
  // that matches nothing rather than skipping the filter (which would
  // reintroduce the unfiltered-table-scan bug this is fixing).
  const pollIdsFilter = activePollIds.length > 0 ? activePollIds : ["00000000-0000-0000-0000-000000000000"];

  const [
    profileResult,
    eventsResult,
    jobsResult,
    memberCountResult,
    eventCountResult,
    activeTopicsCountResult,
    jobCountResult,
    rsvpResults,
    guestRsvpResults,
    myForumPostsResult,
    myRsvpResult,
    myChapterMembershipsResult,
    trendingTopicsResult,
    recentRepliesResult,
    allPollVotesResult,
    myPollVotesResult,
    unreadNotificationsResult,
    announcementsResult,
    myDismissalsResult,
    communityPhotosResult,
    eventOptionsResult,
    recentNewslettersResult,
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user?.id ?? "").single(),
    supabase
      .from("events")
      .select("*")
      .eq("status", "published")
      .gte("event_date", new Date().toISOString())
      .order("event_date", { ascending: true })
      .limit(4),
    supabase
      .from("job_posts")
      .select("*")
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(3),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("status", "approved"),
    supabase
      .from("events")
      .select("id", { count: "exact", head: true })
      .eq("status", "published")
      .gte("event_date", new Date().toISOString()),
    supabase
      .from("forum_topics")
      .select("id", { count: "exact", head: true })
      .gte("created_at", thirtyDaysAgo.toISOString()),
    supabase
      .from("job_posts")
      .select("id", { count: "exact", head: true })
      .eq("status", "active"),
    supabase
      .from("event_rsvps")
      .select("event_id")
      .eq("status", "going"),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (supabase as any)
      .from("event_guest_rsvps")
      .select("event_id")
      .eq("status", "going"),
    supabase
      .from("forum_topics")
      .select("id", { count: "exact", head: true })
      .eq("author_id", user?.id ?? ""),
    supabase
      .from("event_rsvps")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user?.id ?? ""),
    // User's chapter memberships
    supabase
      .from("chapter_memberships")
      .select("chapter_id")
      .eq("user_id", user?.id ?? ""),
    // Trending topics: last 90 days, we'll hot-rank client-side
    supabase
      .from("forum_topics")
      .select("id, title, created_at, views, author_id, profiles(full_name, avatar_url), forum_categories(name, slug)")
      .gte("created_at", ninetyDaysAgo.toISOString())
      .order("views", { ascending: false })
      .limit(50),
    // Reply counts for trending candidates
    supabase
      .from("forum_replies")
      .select("topic_id")
      .gte("created_at", ninetyDaysAgo.toISOString()),
    // Total vote counts per poll (all users) — scoped to the active polls
    // fetched above, not the whole table (see comment above).
    supabase
      .from("poll_votes")
      .select("poll_id")
      .in("poll_id", pollIdsFilter),
    // Which polls the current user has voted on
    supabase
      .from("poll_votes")
      .select("poll_id")
      .eq("user_id", user?.id ?? "")
      .in("poll_id", pollIdsFilter),
    // Unread notifications count
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user?.id ?? "")
      .eq("is_read", false),
    // Active announcements (newest first); we filter expired + dismissed below
    supabase
      .from("announcements")
      .select("id, title, body, variant, cta_label, cta_href, expires_at")
      .eq("is_active", true)
      .order("created_at", { ascending: false }),
    // Which announcements the current user has already dismissed
    supabase
      .from("announcement_dismissals")
      .select("announcement_id")
      .eq("user_id", user?.id ?? ""),
    // Approved community photos for the dashboard carousel
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (supabase as any)
      .from("community_photos")
      .select("id, image_path, caption, media_type, profiles!community_photos_user_id_fkey(full_name), events(title)")
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(12),
    // Events to tag in the photo-submission form
    supabase
      .from("events")
      .select("id, title")
      .order("event_date", { ascending: false })
      .limit(30),
    // Recent sent newsletters — their Industry News sections are parsed
    // below into individual article cards for the TA News ticker.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (supabase as any)
      .from("newsletters")
      .select("sections_json")
      .eq("status", "sent")
      .order("sent_at", { ascending: false })
      .limit(8),
  ]);

  const unreadCount = unreadNotificationsResult.count ?? 0;

  // Announcements: drop expired and anything this member dismissed
  const dismissedIds = new Set(
    (myDismissalsResult.data ?? []).map((d) => d.announcement_id)
  );
  const now = Date.now();
  const announcements: Announcement[] = (announcementsResult.data ?? [])
    .filter((a) => !dismissedIds.has(a.id))
    .filter((a) => !a.expires_at || new Date(a.expires_at).getTime() > now)
    .map((a) => ({
      id: a.id,
      title: a.title,
      body: a.body,
      variant: a.variant,
      cta_label: a.cta_label,
      cta_href: a.cta_href,
    }));

  // Build reply count map
  const replyCounts: Record<string, number> = {};
  for (const r of recentRepliesResult.data ?? []) {
    replyCounts[r.topic_id] = (replyCounts[r.topic_id] ?? 0) + 1;
  }

  // "My Chapters" feed: get chapter-mates then their recent posts
  const myChapterIds = (myChapterMembershipsResult.data ?? []).map(m => m.chapter_id);
  const hasChapters = myChapterIds.length > 0;
  let chapterTopics: FeedTopic[] = [];

  if (hasChapters) {
    const { data: chapterMates } = await supabase
      .from("chapter_memberships")
      .select("user_id")
      .in("chapter_id", myChapterIds)
      .neq("user_id", user?.id ?? "");

    const chapterMateIds = [...new Set((chapterMates ?? []).map(m => m.user_id))];

    if (chapterMateIds.length > 0) {
      const { data: feed } = await supabase
        .from("forum_topics")
        .select("id, title, created_at, views, author_id, profiles(full_name, avatar_url), forum_categories(name, slug)")
        .in("author_id", chapterMateIds)
        .order("created_at", { ascending: false })
        .limit(8);

      chapterTopics = (feed ?? []).map(t => ({
        id: t.id,
        title: t.title,
        category: t.forum_categories as { name: string; slug: string } | null,
        author: t.profiles as { full_name: string | null; avatar_url: string | null } | null,
        created_at: t.created_at,
        views: t.views ?? 0,
        replyCount: replyCounts[t.id] ?? 0,
      }));
    }
  }

  // Hot score: engagement / age decay (HN-style)
  // score = (replies*4 + views) / (hours_old + 2)^1.2
  function hotScore(replies: number, views: number, createdAt: string): number {
    const hoursOld = (Date.now() - new Date(createdAt).getTime()) / 3_600_000;
    return (replies * 4 + views) / Math.pow(hoursOld + 2, 1.2);
  }

  const trendingTopics: FeedTopic[] = (trendingTopicsResult.data ?? [])
    .map(t => ({
      id: t.id,
      title: t.title,
      category: t.forum_categories as { name: string; slug: string } | null,
      author: t.profiles as { full_name: string | null; avatar_url: string | null } | null,
      created_at: t.created_at,
      views: t.views ?? 0,
      replyCount: replyCounts[t.id] ?? 0,
    }))
    .sort((a, b) => hotScore(b.replyCount, b.views, b.created_at) - hotScore(a.replyCount, a.views, a.created_at))
    .slice(0, 5);

  const profile = profileResult.data;
  const upcomingEvents = eventsResult.data ?? [];
  const recentJobs = jobsResult.data ?? [];
  const memberCount = memberCountResult.count ?? 0;
  const upcomingEventCount = eventCountResult.count ?? 0;
  const activeDiscussionsCount = activeTopicsCountResult.count ?? 0;
  const jobsPostedCount = jobCountResult.count ?? 0;
  const allRsvps = rsvpResults.data ?? [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const allGuestRsvps = (guestRsvpResults.data ?? []) as any[];

  // Active polls — exclude any past closes_at even if status is still "open"
  type PollEntry = { id: string; question: string; closes_at: string | null; status: string };
  const activePolls = ((activePollsRaw ?? []) as PollEntry[]).filter(
    (p) => !p.closes_at || new Date(p.closes_at) > new Date()
  );
  // Vote counts per poll (all users)
  const pollVoteCountMap: Record<string, number> = {};
  for (const v of allPollVotesResult.data ?? []) {
    pollVoteCountMap[v.poll_id] = (pollVoteCountMap[v.poll_id] ?? 0) + 1;
  }
  // Which polls the current user has voted on
  const myVotedPollIds = new Set((myPollVotesResult.data ?? []).map((v) => v.poll_id));
  const unvotedCount = activePolls.filter((p) => !myVotedPollIds.has(p.id)).length;

  // Getting-started checklist
  const hasPhoto = !!profile?.avatar_url;
  const hasBio = !!profile?.bio;
  const hasPosted = (myForumPostsResult.count ?? 0) > 0;
  const hasRsvpd = (myRsvpResult.count ?? 0) > 0;
  const hasJoinedChapter = hasChapters;

  const gettingStartedItems = [
    {
      key: 'photo',
      label: 'Add a profile photo',
      desc: 'Put a face to your name so members recognise you.',
      href: '/profile',
      done: hasPhoto,
    },
    {
      key: 'bio',
      label: 'Write a short bio',
      desc: 'Tell the community what you do and what you care about.',
      href: '/profile',
      done: hasBio,
    },
    {
      key: 'chapter',
      label: 'Join a chapter',
      desc: 'Connect with members who share your focus area.',
      href: '/chapters',
      done: hasJoinedChapter,
    },
    {
      key: 'forum',
      label: 'Introduce yourself in the forum',
      desc: 'Start a post — say hi and share what you\'re working on.',
      href: '/forum',
      done: hasPosted,
    },
    {
      key: 'rsvp',
      label: 'RSVP to your first event',
      desc: 'Browse upcoming events and reserve your spot.',
      href: '/events',
      done: hasRsvpd,
    },
  ];

  const rsvpCountMap: Record<string, number> = {};
  for (const rsvp of allRsvps) {
    rsvpCountMap[rsvp.event_id] = (rsvpCountMap[rsvp.event_id] ?? 0) + 1;
  }
  for (const guestRsvp of allGuestRsvps) {
    rsvpCountMap[guestRsvp.event_id] = (rsvpCountMap[guestRsvp.event_id] ?? 0) + 1;
  }

  // Community photo carousel: resolve storage paths to public URLs
  type CommunityPhotoRow = {
    id: string;
    image_path: string;
    caption: string | null;
    media_type: "image" | "video";
    profiles: { full_name: string | null } | null;
    events: { title: string | null } | null;
  };
  const communityPhotos: CommunityPhoto[] = (
    (communityPhotosResult.data ?? []) as CommunityPhotoRow[]
  ).map((p) => ({
    id: p.id,
    image_url: supabase.storage.from("community-photos").getPublicUrl(p.image_path).data.publicUrl,
    caption: p.caption,
    uploader_name: p.profiles?.full_name ?? null,
    event_title: p.events?.title ?? null,
    media_type: p.media_type,
  }));
  const eventOptions = (eventOptionsResult.data ?? []).map((e) => ({ id: e.id, title: e.title }));

  // TA News ticker: flatten each recent newsletter's Industry News section
  // into individual article cards, newest newsletter first.
  const taNewsItems = (
    (recentNewslettersResult.data ?? []) as { sections_json: { industry_news?: string } | null }[]
  )
    .flatMap((nl) => parseIndustryNewsItems(nl.sections_json?.industry_news))
    .slice(0, 24);

  const firstName = profile?.full_name?.split(" ")[0] ?? "there";
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const stats = [
    {
      label: "Total Members",
      value: memberCount,
      icon: Users,
      style: { background: "linear-gradient(135deg, #E8503A, #F07058)" },
      href: "/members",
    },
    {
      label: "Upcoming Events & Classes",
      value: upcomingEventCount,
      icon: CalendarDays,
      style: { background: "linear-gradient(135deg, #ea580c, #f97316)" },
      href: "/events",
    },
    {
      label: "Active Discussions",
      value: activeDiscussionsCount,
      icon: MessageSquare,
      style: { background: "linear-gradient(135deg, #7c3aed, #8b5cf6)" },
      href: "/forum",
    },
    {
      label: "Jobs Posted",
      value: jobsPostedCount,
      icon: Briefcase,
      style: { background: "linear-gradient(135deg, #1d4ed8, #3b82f6)" },
      href: "/jobs",
    },
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 animate-in fade-in duration-700">

      {/* Stat cards */}
      <div className="grid grid-cols-4 gap-2 sm:gap-4">
        {stats.map((stat) => { const { label, value, icon: Icon, href } = stat; return (
          <Link key={label} href={href}>
            <div className="relative overflow-hidden rounded-xl sm:rounded-2xl p-2.5 sm:p-3.5 text-white cursor-pointer hover:scale-[1.02] transition-transform duration-150" style={stat.style}>
              <Icon className="absolute right-2 top-2 sm:right-3 sm:top-3 size-4 sm:size-6 text-white/20" />
              <p className="text-base sm:text-2xl font-black leading-none">{value.toLocaleString()}</p>
              <p className="mt-1 text-[10px] sm:text-xs leading-tight text-white/75 font-medium line-clamp-2">{label}</p>
            </div>
          </Link>
        )})}
      </div>

      {/* Admin-posted announcements */}
      {announcements.map((a) => (
        <AnnouncementBanner key={a.id} announcement={a} />
      ))}

      {unreadCount > 0 && (
        <Link
          href="/notifications"
          className="flex items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/10 px-5 py-3 hover:bg-primary/15 transition-colors"
        >
          <div className="flex items-center gap-3">
            <Bell className="size-5 text-primary" />
            <p className="text-sm font-semibold text-foreground">
              You have {unreadCount} unread notification{unreadCount === 1 ? '' : 's'}
            </p>
          </div>
          <ArrowRight className="size-4 text-primary" />
        </Link>
      )}

      {/* Hero banner */}
      <div
        className="relative overflow-hidden rounded-2xl p-8 text-white"
        style={{ background: "linear-gradient(135deg, #0F1F35 0%, #162D4A 55%, #1A3A5C 100%)" }}
      >
        {/* Full-bleed rotating community photo/video backdrop */}
        {communityPhotos.length > 0 && <CommunityPhotoCarousel photos={communityPhotos} />}

        {/* Navy scrim — dark over the text on the left so it stays legible,
            fading out toward the right so the photo itself is actually visible.
            pointer-events-none so clicks pass through to the photo backdrop below. */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: communityPhotos.length > 0
              ? "linear-gradient(100deg, rgba(10,22,40,0.88) 0%, rgba(13,28,48,0.68) 30%, rgba(16,34,56,0.35) 60%, rgba(16,34,56,0.12) 100%)"
              : "linear-gradient(135deg, #0F1F35 0%, #162D4A 55%, #1A3A5C 100%)",
          }}
        />
        {/* Subtle dot grid */}
        <div
          className="absolute inset-0 opacity-[0.06] pointer-events-none"
          style={{
            backgroundImage: "radial-gradient(circle, white 1px, transparent 1px)",
            backgroundSize: "20px 20px",
          }}
        />
        {/* Blue glow orb */}
        <div className="absolute -top-10 -right-10 size-48 rounded-full opacity-20 blur-3xl pointer-events-none" style={{ background: "radial-gradient(circle, #3B82F6, transparent)" }} />

        {user && (
          <div className="absolute top-4 right-4">
            <SubmitPhotoDialog userId={user.id} events={eventOptions} compact />
          </div>
        )}

        <div
          className="relative max-w-md"
          style={communityPhotos.length > 0 ? { textShadow: "0 1px 6px rgba(0,0,0,0.5)" } : undefined}
        >
          <p className="text-sm font-medium text-blue-300/70 mb-1">
            {new Date().toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </p>
          <h1 className="text-3xl font-bold tracking-tight">
            {greeting}, {firstName}! 👋
          </h1>
          <p className="text-white/60 mt-1.5 text-sm">
            Here&apos;s what&apos;s happening in the TALK community today.
          </p>
          {/* Spacer matching the removed "Ask TALK" bar's height, so the
              banner keeps its original size without reintroducing it. */}
          <div className="mt-5 h-11" aria-hidden="true" />
        </div>
      </div>

      {/* TA News — scrolling headlines pulled from recent newsletters */}
      <TaNewsTicker items={taNewsItems} />

      {/* Getting started checklist — shown until all items done + dismissed */}
      <GettingStartedCard items={gettingStartedItems} />

      {/* Main two-column grid: Forum (left) + Events (right) */}
      <div className="grid gap-5 lg:grid-cols-2">

        {/* Forum feed — compact, in the grid */}
        <ForumFeed
          chapterTopics={chapterTopics.slice(0, 5)}
          trendingTopics={trendingTopics}
          hasChapters={hasChapters}
          compact
        />

        {/* Upcoming Events */}
        <div className="rounded-2xl bg-card border border-border shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <div className="flex items-center gap-2.5">
              <div className="size-7 rounded-lg bg-[#f97316]/15 flex items-center justify-center">
                <CalendarDays className="size-3.5 text-[#f97316]" />
              </div>
              <span className="text-sm font-semibold text-foreground">Upcoming Events &amp; Classes</span>
            </div>
            <Button variant="ghost" size="sm" className="text-xs text-primary hover:text-primary/80 hover:bg-primary/10 -mr-1" render={<Link href="/events" />}>
              View all <ArrowRight className="size-3 ml-1" />
            </Button>
          </div>
          <div className="divide-y divide-border/60">
            {upcomingEvents.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <CalendarDays className="size-8 text-muted-foreground/40 mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">No upcoming events.</p>
              </div>
            ) : (
              upcomingEvents.map((event) => {
                const tz = (event as unknown as { timezone?: string }).timezone || "America/New_York";
                const moLabel = formatInZone(event.event_date, tz, { weekday: undefined, year: undefined, month: "short", day: undefined, hour: undefined, minute: undefined, timeZoneName: undefined });
                const dayLabel = formatInZone(event.event_date, tz, { weekday: undefined, year: undefined, month: undefined, day: "numeric", hour: undefined, minute: undefined, timeZoneName: undefined });
                const timeLabel = formatInZone(event.event_date, tz, { weekday: undefined, year: undefined, month: undefined, day: undefined, hour: "numeric", minute: "2-digit" });
                const rsvpCount = (rsvpCountMap[event.id] ?? 0) + ((event as unknown as { external_attendee_count?: number }).external_attendee_count ?? 0);
                return (
                  <Link
                    key={event.id}
                    href={`/events/${event.id}`}
                    className="flex items-center gap-4 px-5 py-3.5 hover:bg-muted/60 transition-colors group"
                  >
                    <div className="flex w-11 shrink-0 flex-col items-center justify-center rounded-xl py-2 text-indigo-700"
                      style={{background: "linear-gradient(135deg, #eef2ff, #e0e7ff)"}}>
                      <span className="text-[10px] font-bold uppercase tracking-wide leading-none text-[#f97316]">
                        {moLabel}
                      </span>
                      <span className="text-xl font-black leading-tight">
                        {dayLabel}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        {(event as unknown as { is_paid: boolean }).is_paid ? (
                          <span className="text-[9px] font-black uppercase tracking-wide text-primary-foreground bg-primary px-1.5 py-0.5 rounded-full shrink-0">Class</span>
                        ) : (
                          <span className="text-[9px] font-black uppercase tracking-wide text-[#f97316] bg-[#f97316]/10 px-1.5 py-0.5 rounded-full shrink-0">Event</span>
                        )}
                        <p className="font-medium text-sm text-foreground truncate group-hover:text-primary transition-colors">
                          {event.title}
                        </p>
                      </div>
                      {(event as unknown as { tagline: string | null }).tagline && (
                        <p className="text-xs text-muted-foreground truncate">
                          {(event as unknown as { tagline: string | null }).tagline}
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        {event.is_virtual ? (
                          <><Monitor className="size-3" /> Virtual</>
                        ) : (
                          <><MapPin className="size-3" /> {event.venue_name ?? event.location ?? "TBD"}</>
                        )}
                        <span className="mx-1">·</span>
                        {timeLabel}
                      </p>
                    </div>
                    {rsvpCount > 0 && (
                      <span className="shrink-0 text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                        {rsvpCount} going
                      </span>
                    )}
                  </Link>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Active Polls — shown only when polls exist */}
      {activePolls.length > 0 && (
        <div className="rounded-2xl bg-card border border-border shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <div className="flex items-center gap-2.5">
              <div className="size-7 rounded-lg bg-[#8b5cf6]/15 flex items-center justify-center">
                <BarChart2 className="size-3.5 text-[#8b5cf6]" />
              </div>
              <span className="text-sm font-semibold text-foreground">Active Polls</span>
              {unvotedCount > 0 && (
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-full">
                  {unvotedCount} need{unvotedCount === 1 ? "s" : ""} your vote
                </span>
              )}
            </div>
            <Button variant="ghost" size="sm" className="text-xs text-muted-foreground hover:text-foreground -mr-1" render={<Link href="/polls" />}>
              View all <ArrowRight className="size-3 ml-1" />
            </Button>
          </div>
          <div className="divide-y divide-border/60">
            {activePolls.map((poll) => {
              const hasVoted = myVotedPollIds.has(poll.id);
              const totalVotes = pollVoteCountMap[poll.id] ?? 0;
              return (
                <Link
                  key={poll.id}
                  href={`/polls/${poll.id}`}
                  className="flex items-center gap-4 px-5 py-3 hover:bg-muted/60 transition-colors group"
                >
                  <div className={`size-2 rounded-full shrink-0 ${hasVoted ? "bg-muted" : "bg-[#8b5cf6]"}`} />
                  <div className="min-w-0 flex-1">
                    <p className={`font-medium text-sm truncate transition-colors ${hasVoted ? "text-muted-foreground group-hover:text-foreground" : "text-foreground group-hover:text-[#8b5cf6]"}`}>
                      {poll.question}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2">
                      <span className="flex items-center gap-1"><Users className="size-3" />{totalVotes} vote{totalVotes !== 1 ? "s" : ""}</span>
                      {poll.closes_at && (<><span>·</span><span className="flex items-center gap-1"><Clock className="size-3" />Closes {format(new Date(poll.closes_at), "MMM d")}</span></>)}
                    </p>
                  </div>
                  {hasVoted ? (
                    <span className="shrink-0 text-xs font-semibold text-muted-foreground bg-muted border border-border px-2.5 py-1 rounded-full">Voted ✓</span>
                  ) : (
                    <span className="shrink-0 text-xs font-bold text-white bg-[#8b5cf6] px-3 py-1.5 rounded-full">Vote →</span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent Job Posts */}
      <div className="rounded-2xl bg-card border border-border shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2.5">
            <div className="size-7 rounded-lg bg-[#3b82f6]/15 flex items-center justify-center">
              <Briefcase className="size-3.5 text-[#3b82f6]" />
            </div>
            <span className="text-sm font-semibold text-foreground">Recent Job Posts</span>
          </div>
          <Button variant="ghost" size="sm" className="text-xs text-primary hover:text-primary/80 hover:bg-primary/10 -mr-1" render={<Link href="/jobs" />}>
            View all <ArrowRight className="size-3 ml-1" />
          </Button>
        </div>
        {recentJobs.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <Briefcase className="size-8 text-muted-foreground/40 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">No active jobs posted.</p>
          </div>
        ) : (
          <div className="divide-y divide-border/60">
            {recentJobs.map((job) => (
              <Link
                key={job.id}
                href={`/jobs/${job.id}`}
                className="flex items-center gap-4 px-5 py-3.5 hover:bg-muted/60 transition-colors group"
              >
                <div className="size-9 rounded-xl bg-[#3b82f6]/10 flex items-center justify-center flex-shrink-0">
                  <Briefcase className="size-4 text-[#3b82f6]" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-medium text-sm text-foreground group-hover:text-primary transition-colors">
                      {job.title}
                    </p>
                    <span className="text-[10px] font-semibold text-violet-700 bg-violet-50 border border-violet-100 px-1.5 py-0.5 rounded-full">
                      {job.job_type}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                    {job.company}
                    {(job.location || job.is_remote) && (
                      <>
                        <span className="mx-1">·</span>
                        <MapPin className="size-3" />
                        {job.is_remote ? "Remote" : job.location}
                      </>
                    )}
                  </p>
                </div>
                <ArrowRight className="size-4 text-muted-foreground/50 group-hover:text-[#3b82f6] transition-colors shrink-0" />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
