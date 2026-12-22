import { NextResponse } from 'next/server';
import { inferLocation } from '@/lib/geo';
import type { Article } from '@/lib/types';

// The route and each upstream feed are cached for five minutes.
// Feeds are fetched in parallel and isolated: one unavailable publisher
// must not prevent the other publishers from appearing.
export const revalidate = 300;

type FeedSource = {
  name: string;
  url: string;
};

const FEEDS: FeedSource[] = [
  { name: 'BBC News', url: 'https://feeds.bbci.co.uk/news/world/rss.xml' },
  { name: 'Deutsche Welle', url: 'https://rss.dw.com/rdf/rss-en-all' },
  { name: 'Al Jazeera', url: 'https://www.aljazeera.com/xml/rss/all.xml' },
  { name: 'France 24', url: 'https://www.france24.com/en/rss' },
  { name: 'The Guardian', url: 'https://www.theguardian.com/world/rss' },
  { name: 'UN News', url: 'https://news.un.org/feed/subscribe/en/news/all/rss.xml' },
  { name: 'ABC Australia', url: 'https://www.abc.net.au/news/feed/51120/rss.xml' },
  { name: 'CNA', url: 'https://www.channelnewsasia.com/rssfeeds/8395986' },
];

function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/\s+/g, ' ')
    .trim();
}

function tagValue(block: string, tag: string): string {
  const escaped = tag.replace(':', '\\:');
  const match = block.match(new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}\\s*>`, 'i'));
  return match ? decodeXml(match[1]) : '';
}

function categoryFor(title: string, description: string): string {
  const text = `${title} ${description}`.toLowerCase();
  if (/war|conflict|attack|missile|military|troops|airstrike|ceasefire|weapon|army|navy|drone|terror|border clash/.test(text)) return 'Conflict & Security';
  if (/election|president|parliament|minister|government|vote|political|opposition party/.test(text)) return 'Politics';
  if (/sanction|trade|tariff|oil|economy|market|central bank|currency|inflation/.test(text)) return 'Economics';
  if (/talks|diplomat|summit|agreement|ambassador|foreign minister|peace deal/.test(text)) return 'Diplomacy';
  return 'World Affairs';
}

function parseItems(xml: string, source: FeedSource): Article[] {
  const blocks = xml.match(/<(?:item|entry)\b[\s\S]*?<\/(?:item|entry)\s*>/gi) ?? [];

  return blocks.map((block, index) => {
    const title = tagValue(block, 'title');
    const description = tagValue(block, 'description') || tagValue(block, 'summary') || tagValue(block, 'content:encoded');
    const linkTag = block.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*\/?>/i);
    const link = tagValue(block, 'link') || linkTag?.[1] || '';
    const publishedAt = tagValue(block, 'pubDate') || tagValue(block, 'published') || tagValue(block, 'updated') || tagValue(block, 'dc:date');
    const guid = tagValue(block, 'guid') || link || `${source.name}-${index}`;
    const cleanTitle = title.trim();
    if (!cleanTitle || !/^https?:\/\//i.test(link)) return null;

    const geo = inferLocation(cleanTitle);
    return {
      id: guid,
      title: cleanTitle,
      url: link,
      domain: source.name,
      sourceCountry: 'Unknown',
      language: 'English',
      publishedAt: publishedAt || null,
      image: null,
      summary: description || 'Open the original publisher report for the full story.',
      category: categoryFor(cleanTitle, description),
      ...geo,
    } satisfies Article;
  }).filter((article): article is Article => article !== null);
}

async function fetchFeed(source: FeedSource): Promise<{ source: string; articles: Article[]; ok: boolean; error?: string }> {
  try {
    const response = await fetch(source.url, {
      headers: {
        Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*',
        'User-Agent': 'GEO-EYE/0.2 (public news discovery; publisher attribution preserved)',
      },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(7000),
    });
