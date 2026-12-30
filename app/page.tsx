import Link from 'next/link'
import {
  Users, CalendarDays, MessageSquare, Briefcase,
  GraduationCap, Building2, ArrowRight,
  CheckCircle2, Lock, Zap, Globe, MapPin, Monitor, ExternalLink
} from 'lucide-react'
import { createAdminClient } from '@/lib/supabase/admin'
import { formatInZone } from '@/lib/timezone'
import { formatPrice } from '@/lib/format-price'
import ScrollReveal from '@/components/scroll-reveal'
import WorkshopBanner from '@/components/workshop-banner'
import TaNewsTicker from '@/components/ta-news-ticker'
import { parseIndustryNewsItems, type NewsletterNewsItem } from '@/lib/newsletter-news-items'

// Renders per-request rather than being frozen into the static build — the
// events section needs to reflect whatever's actually published right now,
// not just whatever was true at the last deploy.
export const dynamic = 'force-dynamic'

// Navy palette constants
const N = {
  navA:    '#0F1F35',
  navB:    '#162D4A',
  navy:    '#1E4B82',
  navyMid: '#2563EB',
  pageBg:  '#F5F8FC',
  cardBg:  '#ffffff',
  border:  '#DDE6F0',
  red:     '#E8503A',   // logo "TA" only + single primary CTA
  text:    '#0F1F35',
  muted:   '#5A7090',
}

function Wordmark({ size = 32, redColor = N.red }: { size?: number; redColor?: string }) {
  return (
    <span style={{ fontFamily: 'var(--font-poppins), system-ui', fontWeight: 900, fontSize: size, lineHeight: 1, letterSpacing: '-0.03em', display: 'inline-flex', alignItems: 'baseline' }}>
      <span style={{ color: redColor }}>TA</span>
      <span style={{ color: 'white' }}>LK</span>
    </span>
  )
}

// Public, unauthenticated page — RLS would block the regular client from
// reading events at all (its policy requires an already-approved member), so
// this deliberately uses the service-role client with an explicit safe-column
// allowlist, same pattern as the public event teaser route. virtual_url is
// left out on purpose: that only gets shown to people who've actually
// registered.
// Compact large numbers for the fixed-width hero stat tiles (e.g. 13482 -> "13.4k").
function compactNum(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`
  return String(n)
}

async function getHeroStats() {
  const admin = createAdminClient()
  const [members, events, discussions, jobs] = await Promise.all([
    admin.from('profiles').select('id', { count: 'exact', head: true }).eq('status', 'approved').eq('is_bot', false),
    admin.from('events').select('id', { count: 'exact', head: true }).eq('status', 'published').eq('is_test', false).eq('visibility', 'all'),
    admin.from('forum_topics').select('id', { count: 'exact', head: true }),
    admin.from('job_posts').select('id', { count: 'exact', head: true }).eq('status', 'active'),
  ])
  return {
    members: compactNum(members.count ?? 0),
    events: compactNum(events.count ?? 0),
    discussions: compactNum(discussions.count ?? 0),
    jobs: compactNum(jobs.count ?? 0),
  }
}

// Real companies where approved members actually work — powers the
// social-proof ticker instead of a hardcoded/placeholder logo list.
// Case-insensitive dedup, most-common company first, capped to keep the
// ticker a sane length.
async function getMemberCompanies(): Promise<string[]> {
  const admin = createAdminClient()
  const { data } = await admin
    .from('profiles')
    .select('company')
    .eq('status', 'approved')
    .eq('is_bot', false)
    .not('company', 'is', null)
    .limit(5000)

  const counts = new Map<string, { display: string; count: number }>()
  for (const row of data ?? []) {
    const raw = (row.company ?? '').trim()
    if (!raw) continue
    const key = raw.toLowerCase()
    const existing = counts.get(key)
    if (existing) existing.count += 1
    else counts.set(key, { display: raw, count: 1 })
  }

  return [...counts.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 40)
    .map(c => c.display)
}

async function getUpcomingEvents() {
  const admin = createAdminClient()
  const { data } = await admin
    .from('events')
    .select('id, title, event_date, venue_name, location, is_virtual, image_url, is_paid, price, currency, timezone')
    .eq('status', 'published')
    .eq('is_test', false)
    .eq('visibility', 'all')
    .gte('event_date', new Date().toISOString())
    .order('event_date', { ascending: true })
    .limit(3)
  return data ?? []
}

// Industry News items from the last few sent newsletters, reused on the
// landing page as signup bait — same parser as the member dashboard's
// TA News ticker, just pointed at /signup instead of the source article.
async function getTaNewsItems(): Promise<NewsletterNewsItem[]> {
  const admin = createAdminClient()
  const { data } = await admin
    .from('newsletters')
    .select('sections_json')
    .eq('status', 'sent')
    .order('sent_at', { ascending: false })
    .limit(8)
  return (
    (data ?? []) as { sections_json: { industry_news?: string } | null }[]
  )
    .flatMap((nl) => parseIndustryNewsItems(nl.sections_json?.industry_news))
    .slice(0, 24)
}

interface LandingCommunityPhoto {
  id: string
  url: string
  caption: string | null
}

async function getRecentCommunityPhotos(): Promise<LandingCommunityPhoto[]> {
  const admin = createAdminClient()
  const { data } = await admin
    .from('community_photos')
    .select('id, image_path, caption, media_type')
    .eq('status', 'approved')
    .eq('media_type', 'image')
    .order('created_at', { ascending: false })
    .limit(20)
  return ((data ?? []) as { id: string; image_path: string; caption: string | null }[]).map((p) => ({
    id: p.id,
    url: admin.storage.from('community-photos').getPublicUrl(p.image_path).data.publicUrl,
    caption: p.caption,
  }))
}

interface FeaturedMember {
  id: string
  full_name: string | null
  avatar_url: string | null
  linkedin_url: string | null
  title: string | null
  company: string | null
}

// "Meet our members" only shows members with both a photo and a LinkedIn
// link on file — an incomplete profile would look broken in this format.
// Avatars hosted on LinkedIn's own CDN are signed URLs that expire and
// start 404ing, so this only trusts photos we actually have a stored copy
// of (our own Supabase storage) — anything else is treated as "no photo".
async function getFeaturedMembers(): Promise<FeaturedMember[]> {
  const admin = createAdminClient()
  const { data } = await admin
    .from('profiles')
    .select('id, full_name, avatar_url, linkedin_url, title, company')
    .eq('status', 'approved')
    .eq('is_bot', false)
    .like('avatar_url', '%/storage/v1/object/public/avatars/%')
    .not('linkedin_url', 'is', null)
    .neq('linkedin_url', '')
    .order('created_at', { ascending: false })
    .limit(30)
  return data ?? []
}

export default async function LandingPage() {
  const [upcomingEvents, heroStats, memberCompanies, taNewsItems, communityPhotos, featuredMembers] = await Promise.all([
    getUpcomingEvents(),
    getHeroStats(),
    getMemberCompanies(),
    getTaNewsItems(),
    getRecentCommunityPhotos(),
    getFeaturedMembers(),
  ])

  return (
    <div className="min-h-screen font-sans" style={{ background: N.pageBg, color: N.text }}>

      {/* ── Nav ── */}
      <header className="fixed top-0 left-0 right-0 z-50" style={{ background: `linear-gradient(90deg, ${N.navA}, ${N.navB})` }}>
        <WorkshopBanner />
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Wordmark size={26} />
          <div className="flex items-center gap-3">
            <Link href="/about" className="text-sm font-medium text-white/60 hover:text-white transition-colors px-4 py-2 hidden sm:block">
              About
            </Link>
            <Link href="/partners" className="text-sm font-medium text-white/60 hover:text-white transition-colors px-4 py-2 hidden sm:block">
              For Vendors
            </Link>
            <Link href="/login" className="text-sm font-medium text-white/60 hover:text-white transition-colors px-4 py-2">
              Sign in
            </Link>
            <Link
              href="/signup"
              className="text-sm font-bold px-5 py-2 rounded-xl transition-all hover:opacity-90 text-white"
              style={{ background: N.red }}
            >
              Apply to join
            </Link>
          </div>
        </div>
      </header>

      {/* ── Hero ── */}
      <section className="relative overflow-hidden" style={{ background: `linear-gradient(160deg, ${N.navA} 0%, ${N.navB} 55%, #1A3A5C 100%)` }}>
        {/* Subtle glow orbs */}
        <div className="absolute top-20 left-1/2 -translate-x-1/2 w-[600px] h-[300px] rounded-full opacity-10 blur-[120px] pointer-events-none" style={{ background: `radial-gradient(ellipse, ${N.red} 0%, transparent 70%)` }} />
        <div className="absolute top-40 right-0 w-80 h-80 rounded-full opacity-8 blur-[100px] pointer-events-none" style={{ background: 'radial-gradient(ellipse, #3B82F6 0%, transparent 70%)' }} />

        <div className="relative max-w-4xl mx-auto text-center pt-40 pb-28 px-6">

          {/* Hero wordmark */}
          <div className="flex items-center justify-center mb-10">
            <span style={{ fontFamily: 'var(--font-poppins), system-ui', fontWeight: 900, fontSize: '6rem', lineHeight: 1, letterSpacing: '-0.04em', display: 'inline-flex', alignItems: 'baseline', filter: 'drop-shadow(0 0 40px rgba(232,80,58,0.25))' }}>
              <span style={{ color: N.red }}>TA</span>
              <span style={{ color: 'white' }}>LK</span>
            </span>
          </div>

          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border text-xs font-bold mb-8 tracking-wide uppercase" style={{ borderColor: `${N.navyMid}50`, background: `${N.navyMid}20`, color: '#93C5FD' }}>
            <span className="size-1.5 rounded-full bg-blue-400 animate-pulse" />
            Now accepting applications
          </div>

          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-black tracking-tight leading-[1.05] mb-6 text-white">
            The private community<br />
            <span style={{ background: `linear-gradient(90deg, ${N.red}, #F07058)`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              for TA leaders.
            </span>
          </h1>

          <p className="text-lg sm:text-xl text-white/70 max-w-2xl mx-auto mb-8 leading-relaxed">
            TALK is a curated, apply-and-approved network where talent acquisition leaders connect, learn, and grow together — away from the noise.
          </p>

          {/* Membership stats */}
          <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3 mb-10">
            <div className="flex items-center gap-2">
              <Users className="size-4" style={{ color: '#93C5FD' }} />
              <span className="text-sm text-white/80">
                <span className="font-black text-white">13,000+</span> members across North America
              </span>
            </div>
            <span className="hidden sm:inline text-white/20">·</span>
            <div className="flex items-center gap-2">
              <Globe className="size-4" style={{ color: '#93C5FD' }} />
              <span className="text-sm text-white/80">
                <span className="font-black text-white">Growing</span> global chapters
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-2xl text-base font-black transition-all hover:scale-[1.02] hover:shadow-xl text-white"
              style={{ background: N.red, boxShadow: `0 8px 32px ${N.red}40` }}
            >
              Apply for membership <ArrowRight className="size-4" />
            </Link>
            <Link href="/login" className="inline-flex items-center gap-2 px-8 py-4 rounded-2xl text-base font-semibold text-white/60 hover:text-white border border-white/15 hover:border-white/30 transition-all">
              Already a member? Sign in
            </Link>
          </div>

          <p className="mt-6 text-xs text-white/40">Membership is reviewed and approved. No spam, ever.</p>
        </div>

        {/* Hero mockup */}
        <div className="relative max-w-5xl mx-auto px-6 pb-16">
          <div className="absolute -inset-1 rounded-3xl blur-2xl opacity-20 pointer-events-none" style={{ background: `linear-gradient(135deg, ${N.navy}, ${N.navyMid})` }} />
          <div className="relative rounded-2xl overflow-hidden shadow-[0_40px_100px_rgba(0,0,0,0.5)] border border-white/10">

            {/* Mockup nav */}
            <div className="flex items-center gap-2 px-4 h-11" style={{ background: `linear-gradient(90deg, ${N.navA}, ${N.navB})` }}>
              <span style={{ fontFamily: 'system-ui', fontWeight: 900, fontSize: '0.9rem', lineHeight: 1, letterSpacing: '-0.03em', display: 'inline-flex', alignItems: 'baseline', marginRight: 12, flexShrink: 0 }}>
                <span style={{ color: N.red }}>TA</span><span style={{ color: 'white' }}>LK</span>
              </span>
              {[{ w: 'w-14', active: true }, { w: 'w-12' }, { w: 'w-20' }, { w: 'w-8' }, { w: 'w-10' }, { w: 'w-14' }, { w: 'w-12' }].map((item, i) => (
                <div key={i} className={`h-6 ${item.w} rounded-md`} style={{ background: item.active ? N.navy : 'rgba(255,255,255,0.1)' }} />
              ))}
              <div className="ml-auto flex items-center gap-2">
                <div className="size-6 rounded-full" style={{ background: `${N.navy}99` }} />
                <div className="h-3 w-12 rounded bg-white/20" />
              </div>
            </div>

            {/* Mockup dashboard */}
            <div className="p-5 space-y-3" style={{ background: N.pageBg }}>

              {/* Stats — now at the top, compact */}
              <div className="grid grid-cols-4 gap-2">
                {[
                  { num: heroStats.members,     label: 'Members',    grad: `linear-gradient(135deg,${N.navy},${N.navyMid})` },
                  { num: heroStats.events,      label: 'Events',     grad: 'linear-gradient(135deg,#7c3aed,#8b5cf6)' },
                  { num: heroStats.discussions, label: 'Discussions',grad: 'linear-gradient(135deg,#0d9488,#14b8a6)' },
                  { num: heroStats.jobs,        label: 'Jobs',       grad: 'linear-gradient(135deg,#d97706,#f59e0b)' },
                ].map(({ num, label, grad }) => (
                  <div key={label} className="rounded-lg p-2.5 text-white relative overflow-hidden" style={{ background: grad }}>
                    <div className="text-base font-black leading-none mb-1">{num}</div>
                    <div className="text-[8px] text-white/70 font-medium">{label}</div>
                  </div>
                ))}
              </div>

              {/* Banner — full-bleed photo backdrop behind the greeting */}
              <div className="rounded-xl p-5 relative overflow-hidden" style={{ background: `linear-gradient(135deg, ${N.navA} 0%, ${N.navB} 55%, #1A3A5C 100%)` }}>
                <div className="absolute inset-0 flex">
                  <div className="h-full w-1/3 opacity-70" style={{ background: 'linear-gradient(135deg,#f97316,#f59e0b)' }} />
                  <div className="h-full w-1/3 opacity-70" style={{ background: 'linear-gradient(135deg,#0d9488,#14b8a6)' }} />
                  <div className="h-full w-1/3 opacity-70" style={{ background: 'linear-gradient(135deg,#7c3aed,#8b5cf6)' }} />
                </div>
                <div className="absolute inset-0" style={{ background: `linear-gradient(100deg, ${N.navA}E0 0%, ${N.navA}B0 35%, transparent 75%)` }} />
                <div className="relative h-2.5 w-24 rounded mb-2" style={{ background: `${N.navyMid}80` }} />
                <div className="relative h-5 w-56 rounded bg-white/80 mb-1.5" />
                <div className="relative h-2.5 w-40 rounded bg-white/25" />
              </div>

              {/* TA News ticker */}
              <div className="rounded-xl bg-white border overflow-hidden shadow-sm p-3" style={{ borderColor: N.border }}>
                <div className="flex items-center gap-2 mb-2">
                  <div className="size-4 rounded" style={{ background: `${N.navyMid}30` }} />
                  <div className="h-2.5 w-16 rounded bg-zinc-200" />
                </div>
                <div className="flex gap-2">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="flex-1 rounded-lg p-2" style={{ background: N.pageBg }}>
                      <div className="h-2 w-10 rounded mb-1.5" style={{ background: `${N.navyMid}50` }} />
                      <div className="h-2 w-full rounded bg-zinc-200" />
                    </div>
                  ))}
                </div>
              </div>

              {/* Content cards */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-white border overflow-hidden shadow-sm" style={{ borderColor: N.border }}>
                  <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: N.border }}>
                    <div className="flex items-center gap-2">
                      <div className="size-5 rounded-md flex items-center justify-center" style={{ background: `${N.navyMid}20` }}>
                        <div className="size-2.5 rounded-sm" style={{ background: N.navyMid }} />
                      </div>
                      <div className="h-3 w-32 rounded bg-zinc-200" />
                    </div>
                    <div className="h-2.5 w-12 rounded" style={{ background: `${N.navy}40` }} />
                  </div>
                  {['AI & the Candidate Experience', 'TA Leadership Roundtable', 'Claude Code for TA Leaders'].map((title, i) => (
                    <div key={i} className="flex items-center gap-3 px-4 py-2.5 border-b last:border-0" style={{ borderColor: '#F8FAFC' }}>
                      <div className="w-9 rounded-lg py-1 text-center shrink-0" style={{ background: `${N.navB}15` }}>
                        <div className="text-[8px] font-bold uppercase" style={{ color: N.navy }}>JUN</div>
                        <div className="text-sm font-black leading-tight" style={{ color: N.navA }}>{12+i*7}</div>
                      </div>
                      <div className="text-[10px] font-semibold truncate" style={{ color: N.text }}>{title}</div>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl bg-white border overflow-hidden shadow-sm" style={{ borderColor: N.border }}>
                  <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: N.border }}>
                    <div className="h-3 w-28 rounded bg-zinc-200" />
                    <div className="h-2.5 w-12 rounded" style={{ background: `${N.navy}40` }} />
                  </div>
                  {['How are you using AI in sourcing?', 'Best ATS for a high-growth startup?', 'Negotiating comp bands in this market'].map((topic, i) => (
                    <div key={i} className="px-4 py-2.5 border-b last:border-0" style={{ borderColor: '#F8FAFC' }}>
                      <div className="text-[10px] font-semibold truncate mb-0.5" style={{ color: N.text }}>{topic}</div>
                      <div className="text-[9px]" style={{ color: N.muted }}>{['2h', '4h', '6h'][i]} ago · {[24,18,12][i]} replies</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Social proof ── */}
      {memberCompanies.length > 0 && (
        <div className="border-y py-5" style={{ borderColor: N.border, background: N.cardBg }}>
          <ScrollReveal>
            <p className="text-center text-xs font-semibold uppercase tracking-widest px-6" style={{ color: N.muted }}>TALK members work at</p>
            <div className="mt-4 overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_10%,black_90%,transparent)]">
              <div
                className="flex w-max items-center gap-16 animate-marquee"
                style={{ '--marquee-duration': `${Math.max(60, memberCompanies.length * 6)}s` } as React.CSSProperties}
              >
                {[...memberCompanies, ...memberCompanies].map((co, i) => (
                  <span key={`${co}-${i}`} className="text-sm font-black tracking-tight whitespace-nowrap" style={{ color: `${N.muted}99` }}>{co}</span>
                ))}
              </div>
            </div>
          </ScrollReveal>
        </div>
      )}

      {/* ── Meet our members ── */}
      {featuredMembers.length > 0 && (
        <section className="py-20 px-6 border-t" style={{ borderColor: N.border, background: N.pageBg }}>
          <div className="max-w-6xl mx-auto">
            <ScrollReveal className="text-center mb-10">
              <h2 className="text-4xl font-black tracking-tight mb-4" style={{ color: N.text }}>Meet our members.</h2>
              <p className="text-lg max-w-xl mx-auto" style={{ color: N.muted }}>
                13,000+ TA leaders, from individual contributors to CHROs, across every industry.
              </p>
            </ScrollReveal>
            <ScrollReveal>
              <div className="overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_4%,black_96%,transparent)]">
                <div
                  className="flex w-max gap-5 animate-marquee"
                  style={{ '--marquee-duration': `${Math.max(60, featuredMembers.length * 8)}s` } as React.CSSProperties}
                >
                  {[...featuredMembers, ...featuredMembers].map((m, i) => (
                    <a
                      key={`${m.id}-${i}`}
                      href={m.linkedin_url ?? undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 w-48 rounded-2xl border p-5 text-center hover:shadow-md transition-all"
                      style={{ background: N.cardBg, borderColor: N.border }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={m.avatar_url ?? undefined} alt={m.full_name ?? 'TALK member'} className="size-16 rounded-full object-cover mx-auto mb-3" />
                      <p className="font-bold text-sm truncate" style={{ color: N.text }}>{m.full_name}</p>
                      {(m.title || m.company) && (
                        <p className="text-xs mt-0.5 line-clamp-2" style={{ color: N.muted }}>
                          {[m.title, m.company].filter(Boolean).join(' · ')}
                        </p>
                      )}
                      <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold" style={{ color: N.navyMid }}>
                        <ExternalLink className="size-3" /> LinkedIn
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>
      )}

      {/* ── Upcoming Events ── */}
      {upcomingEvents.length > 0 && (
        <section className="py-24 px-6" style={{ background: N.cardBg }}>
          <div className="max-w-5xl mx-auto">
            <ScrollReveal className="text-center mb-12">
              <h2 className="text-4xl font-black tracking-tight mb-4" style={{ color: N.text }}>See TALK in action.</h2>
              <p className="text-lg max-w-xl mx-auto" style={{ color: N.muted }}>
                Sit in on a live event — register in seconds, membership is free.
              </p>
            </ScrollReveal>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {upcomingEvents.map((event, eventIdx) => {
                const tz = event.timezone || 'America/New_York'
                const month = formatInZone(event.event_date, tz, { month: 'short', weekday: undefined, day: undefined, year: undefined, hour: undefined, minute: undefined, timeZoneName: undefined }).toUpperCase()
                const day = formatInZone(event.event_date, tz, { day: 'numeric', weekday: undefined, month: undefined, year: undefined, hour: undefined, minute: undefined, timeZoneName: undefined })
                const time = formatInZone(event.event_date, tz, { hour: 'numeric', minute: '2-digit', weekday: undefined, month: undefined, day: undefined, year: undefined })
                const isPaid = event.is_paid && event.price != null

                return (
                  <ScrollReveal key={event.id} delay={eventIdx * 100}>
                  <Link
                    href={`/events/${event.id}`}
                    className="group rounded-2xl border overflow-hidden hover:shadow-md transition-all flex flex-col"
                    style={{ background: N.cardBg, borderColor: N.border }}
                  >
                    {event.image_url ? (
                      <div className="w-full aspect-[16/9] overflow-hidden" style={{ background: N.pageBg }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={event.image_url} alt={event.title} className="w-full h-full object-cover" />
                      </div>
                    ) : (
                      <div className="w-full aspect-[16/9] flex items-center justify-center" style={{ background: `linear-gradient(160deg, ${N.navA} 0%, ${N.navB} 55%, #1A3A5C 100%)` }}>
                        <span style={{ fontFamily: 'var(--font-poppins), system-ui', fontWeight: 900, fontSize: '1.75rem', display: 'inline-flex' }}>
                          <span style={{ color: N.red }}>TA</span><span style={{ color: 'white' }}>LK</span>
                        </span>
                      </div>
                    )}
                    <div className="p-5 flex-1 flex flex-col gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-11 rounded-lg py-1 text-center shrink-0" style={{ background: `${N.navB}15` }}>
                          <div className="text-[9px] font-bold uppercase" style={{ color: N.navy }}>{month}</div>
                          <div className="text-base font-black leading-tight" style={{ color: N.navA }}>{day}</div>
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-sm leading-snug line-clamp-2 group-hover:underline" style={{ color: N.text }}>{event.title}</p>
                          <p className="text-xs mt-0.5" style={{ color: N.muted }}>{time}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 text-xs" style={{ color: N.muted }}>
                        {event.is_virtual ? (
                          <><Monitor className="size-3.5" /> Virtual</>
                        ) : (
                          <><MapPin className="size-3.5" /> <span className="truncate">{event.venue_name ?? event.location ?? 'In person'}</span></>
                        )}
                        {isPaid && (
                          <span className="ml-auto font-bold" style={{ color: N.red }}>{formatPrice(event.price!, event.currency)}</span>
                        )}
                      </div>

                      <span className="mt-auto text-xs font-bold inline-flex items-center gap-1" style={{ color: N.red }}>
                        Register <ArrowRight className="size-3" />
                      </span>
                    </div>
                  </Link>
                  </ScrollReveal>
                )
              })}
            </div>
          </div>
        </section>
      )}

      {/* ── Community photos ── */}
      {communityPhotos.length > 0 && (
        <section className="py-20 px-6 border-t" style={{ borderColor: N.border, background: N.cardBg }}>
          <div className="max-w-6xl mx-auto">
            <ScrollReveal className="text-center mb-10">
              <h2 className="text-4xl font-black tracking-tight mb-4" style={{ color: N.text }}>Community moments.</h2>
              <p className="text-lg max-w-xl mx-auto" style={{ color: N.muted }}>
                Snapshots from TALK events, meetups, and classes — shared by our members.
              </p>
            </ScrollReveal>
            <ScrollReveal>
              <div className="overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_4%,black_96%,transparent)]">
                <div
                  className="flex w-max gap-4 animate-marquee"
                  style={{ '--marquee-duration': `${Math.max(50, communityPhotos.length * 6)}s` } as React.CSSProperties}
                >
                  {[...communityPhotos, ...communityPhotos].map((p, i) => (
                    <div key={`${p.id}-${i}`} className="shrink-0 size-48 rounded-2xl overflow-hidden" style={{ background: N.pageBg }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.url} alt={p.caption ?? 'TALK community photo'} className="size-full object-cover" />
                    </div>
                  ))}
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>
      )}

      {/* ── TA News ── */}
      {taNewsItems.length > 0 && (
        <section className="py-20 px-6 border-t" style={{ borderColor: N.border, background: N.pageBg }}>
          <div className="max-w-6xl mx-auto">
            <ScrollReveal className="text-center mb-10">
              <h2 className="text-4xl font-black tracking-tight mb-4" style={{ color: N.text }}>TA news, curated weekly.</h2>
              <p className="text-lg max-w-xl mx-auto" style={{ color: N.muted }}>
                The exact roundup our members get in their inbox every week — join TALK to read the rest.
              </p>
            </ScrollReveal>
            <ScrollReveal>
              <TaNewsTicker items={taNewsItems} ctaHref="/signup" />
            </ScrollReveal>
          </div>
        </section>
      )}

      {/* ── Features ── */}
      <section className="py-28 px-6" style={{ background: N.pageBg }}>
        <div className="max-w-6xl mx-auto">
          <ScrollReveal className="text-center mb-16">
            <h2 className="text-4xl font-black tracking-tight mb-4" style={{ color: N.text }}>Everything a TA leader needs.<br />Nothing they don&apos;t.</h2>
            <p className="text-lg max-w-xl mx-auto" style={{ color: N.muted }}>One place to connect, learn, hire, and grow — built specifically for the talent acquisition profession.</p>
          </ScrollReveal>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              { icon: Users,       title: 'Member Directory',  desc: 'Connect with vetted TA leaders across industries, company sizes, and specializations.',                    color: N.navy },
              { icon: CalendarDays,title: 'Events & Classes',  desc: 'Live roundtables, workshops, and virtual classes taught by practitioners — not consultants.',            color: '#7c3aed' },
              { icon: MessageSquare,title:'Forum',             desc: 'Candid discussions on sourcing, tools, leadership, comp, and everything in between.',                     color: '#0d9488' },
              { icon: Briefcase,   title: 'Job Board',         desc: 'TA-specific roles posted directly by members and trusted companies. No noise.',                          color: N.navyMid },
              { icon: GraduationCap,title:'Mentorship',        desc: 'Get paired with an experienced mentor, or pay it forward by mentoring someone else.',                    color: '#d97706' },
              { icon: Building2,   title: 'Vendor Directory',  desc: 'Honest, peer-reviewed recommendations for the tools and vendors that actually work.',                    color: '#db2777' },
            ].map(({ icon: Icon, title, desc, color }, i) => (
              <ScrollReveal key={title} delay={(i % 3) * 100}>
                <div className="rounded-2xl p-6 border hover:shadow-md transition-all h-full" style={{ background: N.cardBg, borderColor: N.border }}>
                  <div className="size-10 rounded-xl flex items-center justify-center mb-4" style={{ background: `${color}15` }}>
                    <Icon className="size-5" style={{ color }} />
                  </div>
                  <h3 className="font-bold mb-2" style={{ color: N.text }}>{title}</h3>
                  <p className="text-sm leading-relaxed" style={{ color: N.muted }}>{desc}</p>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Why different ── */}
      <section className="py-28 px-6 border-t" style={{ borderColor: N.border, background: N.cardBg }}>
        <div className="max-w-5xl mx-auto grid lg:grid-cols-2 gap-16 items-center">
          <ScrollReveal>
            <h2 className="text-4xl font-black tracking-tight mb-6" style={{ color: N.text }}>Built for people who do the work.</h2>
            <p className="text-lg leading-relaxed mb-8" style={{ color: N.muted }}>TALK is not another LinkedIn group or Slack workspace you never check. It&apos;s a curated space where membership is earned and conversations are real.</p>
            <div className="space-y-4">
              {[
                { icon: Lock,         text: 'Every member is reviewed and approved — no lurkers, no spam' },
                { icon: Zap,          text: 'Private by design — what happens in TALK, stays in TALK' },
                { icon: Globe,        text: 'Members across every industry, company size, and continent' },
                { icon: CheckCircle2, text: 'Run by practitioners, for practitioners — zero vendor bias' },
              ].map(({ icon: Icon, text }) => (
                <div key={text} className="flex items-start gap-3">
                  <div className="size-6 rounded-lg flex items-center justify-center shrink-0 mt-0.5" style={{ background: `${N.navy}15` }}>
                    <Icon className="size-3.5" style={{ color: N.navy }} />
                  </div>
                  <p className="text-sm leading-relaxed" style={{ color: N.muted }}>{text}</p>
                </div>
              ))}
            </div>
          </ScrollReveal>

          {/* Testimonial */}
          <ScrollReveal delay={150} className="rounded-2xl p-8 border relative" style={{ background: `linear-gradient(135deg, ${N.navy}08, ${N.navyMid}05)`, borderColor: N.border }}>
            <div className="text-5xl font-black leading-none mb-4" style={{ color: `${N.navy}30` }}>&ldquo;</div>
            <p className="text-lg leading-relaxed mb-6" style={{ color: N.muted }}>
              TALK is the first community I&apos;ve been part of where I actually learn something every week. The quality of conversation is unlike anything else in the TA space.
            </p>
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-full flex items-center justify-center font-bold text-sm text-white" style={{ background: N.navy }}>S</div>
              <div>
                <p className="text-sm font-bold" style={{ color: N.text }}>Sarah K.</p>
                <p className="text-xs" style={{ color: N.muted }}>Head of Talent · Series B SaaS</p>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="py-28 px-6" style={{ background: `linear-gradient(160deg, ${N.navA}, ${N.navB})` }}>
        <ScrollReveal className="max-w-3xl mx-auto text-center">
          <h2 className="text-4xl font-black tracking-tight mb-4 text-white">Ready to join?</h2>
          <p className="text-white/70 text-lg mb-10 max-w-lg mx-auto">Applications take 2 minutes. We review every one personally and get back to you within a few days.</p>
          <Link
            href="/signup"
            className="inline-flex items-center gap-2 px-10 py-4 rounded-2xl text-base font-black transition-all hover:scale-[1.02] text-white"
            style={{ background: N.red, boxShadow: `0 8px 40px ${N.red}50` }}
          >
            Apply for membership <ArrowRight className="size-4" />
          </Link>
          <p className="mt-5 text-xs text-white/40">Membership is always free for the TA community.</p>
        </ScrollReveal>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t py-10 px-6" style={{ borderColor: 'rgba(255,255,255,0.08)', background: N.navA }}>
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <Wordmark size={20} />
          <div className="flex items-center gap-6 text-xs text-white/40">
            <Link href="/login" className="hover:text-white transition-colors">Sign in</Link>
            <Link href="/signup" className="hover:text-white transition-colors">Apply</Link>
            <Link href="/newsletter" className="hover:text-white transition-colors">Newsletter</Link>
            <a href="/privacy" className="hover:text-white transition-colors">Privacy</a>
            <a href="/terms" className="hover:text-white transition-colors">Terms</a>
            <span>© {new Date().getFullYear()} TALK Community</span>
          </div>
        </div>
      </footer>

    </div>
  )
}
