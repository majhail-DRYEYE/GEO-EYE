  
import { NextResponse } from 'next/server';
import { inferLocation } from '@/lib/geo';
import type { Article } from '@/lib/types';

export const revalidate = 300;

const FEEDS = [
  ['BBC News', 'https://feeds.bbci.co.uk/news/world/rss.xml'],
  ['Deutsche Welle', 'https://rss.dw.com/rdf/rss-en-all'],
  ['Al Jazeera', 'https://www.aljazeera.com/xml/rss/all.xml'],
  ['France 24', 'https://www.france24.com/en/rss'],
  ['The Guardian', 'https://www.theguardian.com/world/rss'],
  ['UN News', 'https://news.un.org/feed/subscribe/en/news/all/rss.xml'],
  ['ABC Australia', 'https://www.abc.net.au/news/feed/51120/rss.xml'],
  ['CNA', 'https://www.channelnewsasia.com/rssfeeds/8395986'],
] as const;

function textOf(s: string) {
  return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ').trim();
}

function tag(s: string, name: string) {
  const n = name.replace(':', '\\:');
  const m = s.match(new RegExp('<' + n + '(?:\\s[^>]*)?>([\\s\\S]*?)<\\/' + n + '\\s*>', 'i'));
  return m ? textOf(m[1]) : '';
}

function category(s: string) {
  if (/war|conflict|attack|missile|military|troops|airstrike|ceasefire|army|navy|drone/i.test(s)) return 'Conflict & Security';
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
   const cleanUrl = a.url.split('?')[0];
const key = (cleanUrl.endsWith('/') ? cleanUrl.slice(0, -1) : cleanUrl).toLowerCase();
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


