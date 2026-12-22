  if (/election|president|parliament|minister|government|vote|political/i.test(s)) return 'Politics';
  if (/sanction|trade|tariff|oil|economy|market|central bank|currency/i.test(s)) return 'Economics';
  if (/talks|diplomat|summit|agreement|ambassador|foreign minister/i.test(s)) return 'Diplomacy';
  return 'World Affairs';
}

async function readFeed(name: string, url: string) {
  try {
    const r = await fetch(url, {
      headers: { Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*', 'User-Agent': 'GEO-EYE/0.3' },
      next: { revalidate: 300 }, signal: AbortSignal.timeout(7000),
    });
    if (!r.ok) return { name, articles: [] as Article[], error: 'HTTP ' + r.status };
    const xml = await r.text();
    const blocks = xml.match(/<(item|entry)\b[\s\S]*?<\/\1\s*>/gi) || [];
    const articles = blocks.map((b, i) => {
      const title = tag(b, 'title');
      const href = b.match(/<link\b[^>]*href=["']([^"']+)["']/i);
      const url = tag(b, 'link') || (href ? href[1] : '');
      if (!title || !/^https?:\/\//i.test(url)) return null;
      const summary = tag(b, 'description') || tag(b, 'summary');
      return {
        id: tag(b, 'guid') || url || name + i, title, url, domain: name,
        sourceCountry: 'Unknown', language: 'English',
        publishedAt: tag(b, 'pubDate') || tag(b, 'published') || tag(b, 'updated') || null,
        image: null, summary: summary || 'Open the original publisher report.',
        category: category(title + ' ' + summary), ...inferLocation(title),
      } as Article;
    }).filter((a): a is Article => a !== null);
    return { name, articles, error: null as string | null };
  } catch (e) {
    return { name, articles: [] as Article[], error: e instanceof Error ? e.message : 'Feed request failed' };
  }
}

export async function GET() {
  const results = await Promise.all(FEEDS.map(([name, url]) => readFeed(name, url)));
  const unique = new Map<string, Article>();
  results.flatMap(r => r.articles).forEach(a => {
    const key = a.url.split('?')[0].replace(/\\/$/, '').toLowerCase();
    if (!unique.has(key)) unique.set(key, a);
  });
  const articles = [...unique.values()].sort((a, b) =>
    Date.parse(b.publishedAt || '') - Date.parse(a.publishedAt || '')).slice(0, 100);
  return NextResponse.json({
    articles, fetchedAt: new Date().toISOString(), source: 'Multi-source RSS',
    sourcesChecked: FEEDS.length,
    sourcesAvailable: results.filter(r => r.articles.length).map(r => r.name),
    sourcesUnavailable: results.filter(r => r.error).map(r => ({ source: r.name, error: r.error })),
    error: articles.length ? undefined : 'No publisher feeds returned usable articles.',
    note: 'Publisher headlines link to original reports. Country matches are inferred from headline text, not verified incident coordinates.',
  }, { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } });
}


