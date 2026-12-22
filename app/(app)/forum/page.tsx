import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { MessageSquare, Search, Plus, Pin, Lock, Clock, Flame, Eye } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import ForumSearchInput from "./forum-search-input";
import type { Profile } from "@/lib/supabase/types";

function getInitials(name: string | null): string {
  if (!name) return "?";
  return name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase();
}

function hotScore(replies: number, views: number, createdAt: string): number {
  const hoursOld = (Date.now() - new Date(createdAt).getTime()) / 3_600_000;
  return (replies * 4 + views) / Math.pow(hoursOld + 2, 1.2);
}

interface SearchResult {
  id: string;
  title: string;
  body: string;
  slug: string | null;
  category_id: string;
  author_id: string | null;
  created_at: string;
  updated_at: string;
  reply_count: number | null;
  views: number;
  categorySlug?: string;
  categoryName?: string;
  authorName?: string;
}

const FEED_SIZE = 40;

export default async function ForumPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; sort?: string }>;
}) {
  const { q, sort = "recent" } = await searchParams;
  const supabase = await createClient();
  const query = q?.trim() ?? "";
  const isHot = sort === "hot";

  const { data: categories } = await supabase
    .from("forum_categories")
    .select("*")
    .order("sort_order", { ascending: true });

  // Build a category lookup map
  const catMap: Record<string, { slug: string; name: string }> = {};
  for (const c of categories ?? []) {
    catMap[c.id] = { slug: c.slug, name: c.name };
  }

  // Search mode: find matching topics
  let searchResults: SearchResult[] = [];
  if (query.length >= 2) {
    const { data: topicHits } = await supabase
      .from("forum_topics")
      .select("*, profiles(full_name)")
      .or(`title.ilike.%${query}%,body.ilike.%${query}%`)
      .order("updated_at", { ascending: false })
      .limit(30);

    searchResults = (topicHits ?? []).map((t) => ({
      id: t.id,
      title: t.title,
      body: t.body,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      slug: (t as any).slug ?? null,
      category_id: t.category_id,
      author_id: t.author_id,
      created_at: t.created_at,
      updated_at: t.updated_at,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      reply_count: (t as any).reply_count ?? null,
      views: t.views ?? 0,
      categorySlug: catMap[t.category_id]?.slug,
      categoryName: catMap[t.category_id]?.name,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      authorName: (t as any).profiles?.full_name ?? null,
    }));
  }

  // Merged activity feed across every category (only needed when not searching).
  // "Hot" re-ranks a larger pool by engagement; "Recent" just orders by updated_at.
  let feed: Array<{
    id: string;
    title: string;
    body: string;
    is_pinned: boolean;
    is_locked: boolean;
    views: number;
    created_at: string;
    updated_at: string;
    replyCount: number;
    author: Profile | null;
    categorySlug: string;
    categoryName: string;
  }> = [];

  if (!query) {
    const { data: feedTopics } = await supabase
      .from("forum_topics")
      .select("*, profiles(*), forum_categories(name, slug)")
      .order("updated_at", { ascending: false })
      .limit(isHot ? 200 : FEED_SIZE);

    const feedTopicIds = (feedTopics ?? []).map((t) => t.id);
    const { data: replyRows } =
      feedTopicIds.length > 0
        ? await supabase.from("forum_replies").select("topic_id").in("topic_id", feedTopicIds)
        : { data: [] };

    const replyCountMap: Record<string, number> = {};
    for (const r of replyRows ?? []) {
      replyCountMap[r.topic_id] = (replyCountMap[r.topic_id] ?? 0) + 1;
    }

    feed = (feedTopics ?? []).map((t) => ({
      id: t.id,
      title: t.title,
      body: t.body,
      is_pinned: t.is_pinned ?? false,
      is_locked: t.is_locked ?? false,
      views: t.views ?? 0,
      created_at: t.created_at,
      updated_at: t.updated_at,
      replyCount: replyCountMap[t.id] ?? 0,
      author: t.profiles as Profile | null,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      categorySlug: (t as any).forum_categories?.slug ?? "",
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      categoryName: (t as any).forum_categories?.name ?? "",
    }));

    if (isHot) {
      feed = feed
        .sort((a, b) => hotScore(b.replyCount, b.views, b.created_at) - hotScore(a.replyCount, a.views, a.created_at))
        .slice(0, FEED_SIZE);
    }
  }

  // Highlight matching text
  function highlight(text: string, term: string): string {
    if (!term) return text;
    const safe = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return text.replace(new RegExp(`(${safe})`, "gi"), "<mark>$1</mark>");
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div
          className="size-10 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: "linear-gradient(135deg, #7c3aed, #8b5cf6)" }}
        >
          <MessageSquare className="size-5 text-white" />
        </div>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-foreground">Forum</h1>
          <p className="text-sm text-muted-foreground">Everything, newest first</p>
        </div>
        <Link
          href="/forum/new"
          className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-white hover:opacity-90 transition-opacity shrink-0"
          style={{ background: "linear-gradient(135deg, #E8503A, #F07058)" }}
        >
          <Plus className="size-4" />
          New Topic
        </Link>
      </div>

      {/* Search bar */}
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <ForumSearchInput defaultValue={query} />
        </div>
        <Link
          href="/topics/suggest"
          className="hidden sm:inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold text-muted-foreground border border-border hover:bg-muted transition-colors shrink-0 whitespace-nowrap"
        >
          Suggest a topic
        </Link>
      </div>

      {/* Search results */}
      {query.length >= 2 ? (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {searchResults.length === 0
              ? `No results for "${query}"`
              : `${searchResults.length} result${searchResults.length !== 1 ? "s" : ""} for "${query}"`}
          </p>

          {searchResults.length === 0 ? (
            <div className="rounded-2xl bg-card border border-border shadow-sm p-12 text-center">
              <Search className="size-8 text-muted-foreground/40 mx-auto mb-3" />
              <p className="text-muted-foreground font-medium">No topics found</p>
              <p className="text-muted-foreground/70 text-sm mt-1">Try different keywords</p>
            </div>
          ) : (
            <div className="space-y-2">
              {searchResults.map((topic) => {
                const bodyPreview = topic.body.replace(/[#*`>]/g, "").slice(0, 120);
                return (
                  <Link
                    key={topic.id}
                    href={`/forum/${topic.categorySlug ?? ""}/${topic.id}`}
                    className="group flex flex-col gap-1 rounded-2xl bg-card border border-border p-4 shadow-sm hover:shadow-md hover:border-[#8b5cf6] transition-all"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p
                        className="font-semibold text-foreground group-hover:text-[#8b5cf6] transition-colors leading-snug"
                        dangerouslySetInnerHTML={{ __html: highlight(topic.title, query) }}
                      />
                      {topic.categoryName && (
                        <span className="text-[10px] font-semibold text-[#8b5cf6] bg-[#8b5cf6]/10 px-2 py-0.5 rounded-full shrink-0">
                          {topic.categoryName}
                        </span>
                      )}
                    </div>
                    <p
                      className="text-sm text-muted-foreground line-clamp-2 leading-relaxed"
                      dangerouslySetInnerHTML={{ __html: highlight(bodyPreview + (topic.body.length > 120 ? "…" : ""), query) }}
                    />
                    <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                      {topic.authorName && <span>{topic.authorName}</span>}
                      <span>·</span>
                      <span>{formatDistanceToNow(new Date(topic.updated_at), { addSuffix: true })}</span>
                      <span>·</span>
                      <span>{topic.reply_count ?? 0} repl{(topic.reply_count ?? 0) !== 1 ? "ies" : "y"}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      ) : query.length === 1 ? (
        <p className="text-sm text-muted-foreground text-center py-4">Type at least 2 characters to search…</p>
      ) : (
        /* Merged activity feed — default view */
        <>
          {/* Category pills */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-[#8b5cf6]/10 text-[#6d28d9]">
                All
              </span>
              {(categories ?? []).map((category) => (
                <Link
                  key={category.id}
                  href={`/forum/${category.slug}`}
                  className="text-xs font-semibold px-3 py-1.5 rounded-full bg-muted text-muted-foreground hover:bg-muted/70 hover:text-foreground transition-colors flex items-center gap-1"
                >
                  {category.icon && <span>{category.icon}</span>}
                  {category.name}
                </Link>
              ))}
            </div>

            {/* Sort toggle */}
            <div className="flex items-center gap-1 bg-muted p-1 rounded-xl shrink-0">
              <Link
                href="/forum?sort=recent"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  !isHot ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Clock className="size-3" /> Recent
              </Link>
              <Link
                href="/forum?sort=hot"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  isHot ? "bg-card shadow-sm text-orange-600" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Flame className="size-3" /> Hot
              </Link>
            </div>
          </div>

          {/* Feed */}
          {feed.length === 0 ? (
            <div className="rounded-2xl bg-card border border-border shadow-sm p-16 text-center">
              <MessageSquare className="size-10 text-muted-foreground/40 mx-auto mb-3" />
              <p className="text-muted-foreground font-medium">No topics yet</p>
              <p className="text-muted-foreground/70 text-sm mt-1">Be the first to start a discussion!</p>
            </div>
          ) : (
            <div className="space-y-2">
              {feed.map((topic) => {
                const bodyPreview = topic.body.slice(0, 140);
                return (
                  <Link
                    key={topic.id}
                    href={`/forum/${topic.categorySlug}/${topic.id}`}
                    className="group flex items-start gap-3 rounded-2xl bg-card border border-border p-4 shadow-sm hover:shadow-md hover:border-[#8b5cf6] transition-all"
                  >
                    <Avatar size="sm" className="mt-0.5">
                      {topic.author?.avatar_url && (
                        <AvatarImage src={topic.author.avatar_url} alt={topic.author.full_name ?? ""} />
                      )}
                      <AvatarFallback>{getInitials(topic.author?.full_name ?? null)}</AvatarFallback>
                    </Avatar>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {topic.is_pinned && <Pin className="size-3 text-[#8b5cf6] shrink-0" />}
                          {topic.is_locked && <Lock className="size-3 text-muted-foreground/40 shrink-0" />}
                          <p className="font-semibold text-foreground group-hover:text-[#8b5cf6] transition-colors leading-snug">
                            {topic.title}
                          </p>
                          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                          {(topic.author as any)?.is_bot && (
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 text-muted-foreground border-border">
                              Automated
                            </Badge>
                          )}
                        </div>
                        {topic.categoryName && (
                          <span className="text-[10px] font-semibold text-[#8b5cf6] bg-[#8b5cf6]/10 px-2 py-0.5 rounded-full shrink-0">
                            {topic.categoryName}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed mt-0.5">
                        {bodyPreview}{topic.body.length > 140 ? "…" : ""}
                      </p>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1.5">
                        <span>{topic.author?.full_name ?? "Unknown"}</span>
                        <span>·</span>
                        <span>{formatDistanceToNow(new Date(topic.updated_at), { addSuffix: true })}</span>
                        <span>·</span>
                        <span className="flex items-center gap-1">
                          <MessageSquare className="size-3" /> {topic.replyCount}
                        </span>
                        {topic.views > 0 && (
                          <span className="flex items-center gap-1">
                            <Eye className="size-3" /> {topic.views}
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
