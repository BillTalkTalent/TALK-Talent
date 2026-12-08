import Link from 'next/link'
import { Sparkles, Heart, Target, Users, ArrowRight } from 'lucide-react'

const N = {
  navA: '#0F1F35',
  navB: '#162D4A',
  red: '#E8503A',
  pageBg: '#F5F8FC',
  cardBg: '#ffffff',
  border: '#DDE6F0',
  text: '#0F1F35',
  muted: '#5A7090',
}

const values = [
  {
    icon: Sparkles,
    title: 'Curiosity',
    desc: 'The best TA leaders I know are the ones still asking questions — about their craft, their teams, and what\'s coming next. TALK is built for people who want to keep learning, not just keep up.',
  },
  {
    icon: Heart,
    title: 'Authenticity',
    desc: 'No vendor pitches dressed up as advice, no humble-brags, no pretending the job is easier than it is. Just TA leaders being honest with each other about what\'s actually working.',
  },
  {
    icon: Target,
    title: 'Purpose',
    desc: 'Recruiting is how people find the work that changes their lives. That matters — and it deserves leaders who treat it like it matters, not just a function to optimize.',
  },
]

export default function AboutPage() {
  return (
    <div className="min-h-screen font-sans" style={{ background: N.pageBg, color: N.text }}>
      <header className="fixed top-0 left-0 right-0 z-50" style={{ background: `linear-gradient(90deg, ${N.navA}, ${N.navB})` }}>
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="inline-flex items-baseline" style={{ fontFamily: 'var(--font-poppins), system-ui', fontWeight: 900, fontSize: 26, letterSpacing: '-0.03em' }}>
            <span style={{ color: N.red }}>TA</span>
            <span style={{ color: 'white' }}>LK</span>
          </Link>
          <Link href="/" className="text-sm font-medium text-white/60 hover:text-white transition-colors">
            Back to TALK
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden" style={{ background: `linear-gradient(160deg, ${N.navA} 0%, ${N.navB} 55%, #1A3A5C 100%)` }}>
        <div className="absolute top-10 left-1/2 -translate-x-1/2 w-[600px] h-[300px] rounded-full opacity-10 blur-[120px] pointer-events-none" style={{ background: `radial-gradient(ellipse, ${N.red} 0%, transparent 70%)` }} />
        <div className="absolute top-32 right-0 w-80 h-80 rounded-full opacity-10 blur-[100px] pointer-events-none" style={{ background: 'radial-gradient(ellipse, #3B82F6 0%, transparent 70%)' }} />

        <div className="relative max-w-3xl mx-auto text-center pt-36 pb-20 px-6">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border text-xs font-bold mb-6 tracking-wide uppercase" style={{ borderColor: '#2563EB50', background: '#2563EB20', color: '#93C5FD' }}>
            <span className="size-1.5 rounded-full bg-blue-400 animate-pulse" />
            From the Founder
          </div>

          <img
            src="https://kvbnoxszghvhrtyfwuqk.supabase.co/storage/v1/object/public/avatars/b2b0a174-0f4e-49e3-b8b5-8dca7e5bd8c3/avatar.jpeg"
            alt="Bill Fanning"
            className="size-28 rounded-full object-cover mx-auto mb-6 border-4"
            style={{ borderColor: 'rgba(255,255,255,0.15)' }}
          />

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-white leading-[1.08] tracking-tight">
            Hi, I&apos;m Bill Fanning
          </h1>
          <p className="mt-5 text-white/70 text-lg leading-relaxed max-w-xl mx-auto">
            I started TALK because I kept having the best conversations about talent acquisition in hallways,
            DMs, and after-hours calls — never anywhere the rest of the industry could learn from them too.
          </p>
        </div>
      </section>

      {/* Story */}
      <section className="relative max-w-3xl mx-auto px-6 pt-16 pb-16">
        <div className="space-y-6 text-lg leading-relaxed" style={{ color: N.muted }}>
          <p>
            I&apos;ve spent my career on the go-to-market side of talent technology — close enough to TA leaders
            to hear what actually frustrates them, and close enough to the tools to know when the answer being
            sold to them doesn&apos;t match the problem they actually have.
          </p>
          <p>
            That gap is what TALK is for. Not another vendor community dressed up as a peer network, not another
            feed of recycled &quot;thought leadership.&quot; A place where TA leaders can say what&apos;s actually
            going on — what&apos;s broken, what&apos;s working, what they&apos;re scared to ask out loud — and get
            honest answers from people doing the same job.
          </p>
          <p>
            What started as a handful of people trading notes is now a community of 12,800+ TA leaders, across
            dozens of chapters, with a weekly newsletter, live discussions, and now a national conference. I still
            think of it the same way I did on day one: it&apos;s a place to be curious, be honest, and do work
            that actually matters — and I&apos;m glad you&apos;re here.
          </p>
        </div>
      </section>

      {/* Values */}
      <section className="relative max-w-5xl mx-auto px-6 pb-20">
        <div className="text-center max-w-lg mx-auto mb-10">
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight" style={{ color: N.text }}>
            What TALK stands for
          </h2>
        </div>
        <div className="grid sm:grid-cols-3 gap-5">
          {values.map((v) => (
            <div
              key={v.title}
              className="rounded-2xl p-6 border"
              style={{ background: N.cardBg, borderColor: N.border }}
            >
              <div
                className="size-10 rounded-xl flex items-center justify-center mb-4"
                style={{ background: `${N.red}15` }}
              >
                <v.icon className="size-5" style={{ color: N.red }} />
              </div>
              <h3 className="font-bold text-lg mb-2" style={{ color: N.text }}>{v.title}</h3>
              <p className="text-sm leading-relaxed" style={{ color: N.muted }}>{v.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Video */}
      <section className="relative max-w-3xl mx-auto px-6 pb-20">
        <div className="text-center max-w-lg mx-auto mb-8">
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight" style={{ color: N.text }}>
            More of the story
          </h2>
          <p className="mt-3 text-sm" style={{ color: N.muted }}>
            A conversation on leading with curiosity, authenticity, and purpose in talent acquisition.
          </p>
        </div>
        <div className="rounded-2xl overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.12)] border" style={{ borderColor: N.border, aspectRatio: '16/9' }}>
          <iframe
            className="w-full h-full"
            src="https://www.youtube.com/embed/hXhvWPkfQT8"
            title="Bill Fanning: Leading with Curiosity, Authenticity and Purpose in Talent Acquisition"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
      </section>

      {/* CTA */}
      <section className="relative" style={{ background: `linear-gradient(160deg, ${N.navA} 0%, ${N.navB} 100%)` }}>
        <div className="max-w-2xl mx-auto text-center px-6 py-16">
          <Users className="size-8 mx-auto mb-4 text-white/60" />
          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Come be part of it
          </h2>
          <p className="mt-3 text-white/70">
            12,800+ TA leaders are already in the room. Membership is reviewed and approved — no spam, ever.
          </p>
          <Link
            href="/signup"
            className="inline-flex items-center gap-2 mt-7 px-8 py-4 rounded-2xl text-base font-black transition-all hover:scale-[1.02] hover:shadow-xl text-white"
            style={{ background: N.red }}
          >
            Apply for membership <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>
    </div>
  )
}
