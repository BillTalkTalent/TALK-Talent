export interface NewsletterNewsItem {
  title: string;
  source: string | null;
  date: string | null;
  summary: string | null;
  url: string | null;
}

function stripTags(html: string): string {
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

// The newsletter editor writes each Industry/TALK News item as a numbered
// "<p><strong>N. Title (Source, Date)</strong></p>" headline paragraph,
// followed by a summary paragraph, an optional "Why it's valuable" aside,
// and a closing "<p><a href="...">Read the article</a></p>" link. This
// parses that convention back out into discrete, linkable items.
export function parseIndustryNewsItems(html: string | null | undefined): NewsletterNewsItem[] {
  if (!html) return [];

  const items: NewsletterNewsItem[] = [];
  const headlineRe = /<p>(<strong>\d+\.[\s\S]*?)<\/p>/g;
  const headlines: { index: number; end: number; raw: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = headlineRe.exec(html)) !== null) {
    headlines.push({ index: m.index, end: m.index + m[0].length, raw: m[1] });
  }

  for (let i = 0; i < headlines.length; i++) {
    const cur = headlines[i];
    const bodyEnd = i + 1 < headlines.length ? headlines[i + 1].index : html.length;
    const body = html.slice(cur.end, bodyEnd);

    const rawTitle = stripTags(cur.raw).replace(/^\d+\.\s*/, "");
    let title = rawTitle;
    let source: string | null = null;
    let date: string | null = null;
    const paren = rawTitle.match(/^(.*)\(([^,()]+),\s*([^()]+)\)\s*$/);
    if (paren) {
      title = paren[1].trim();
      source = paren[2].trim();
      date = paren[3].trim();
    }
    if (!title) continue;

    let summary: string | null = null;
    const paraRe = /<p>([\s\S]*?)<\/p>/g;
    let p: RegExpExecArray | null;
    while ((p = paraRe.exec(body)) !== null) {
      const text = stripTags(p[1]);
      if (text && !/^why it.s valuable/i.test(text)) {
        summary = text;
        break;
      }
    }

    let url: string | null = null;
    const links = [...body.matchAll(/<a[^>]+href="([^"]+)"[^>]*>/g)];
    if (links.length > 0) url = links[links.length - 1][1];

    items.push({ title, source, date, summary, url });
  }

  return items;
}
