'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity, ArrowUpRight, Clock3, Globe2, Search, ShieldAlert,
  RefreshCw, X, TrendingUp, Crosshair, Radio, BarChart3
} from 'lucide-react';
import Globe from '@/components/Globe';
import type { Article } from '@/lib/types';

type Feed = {
  articles: Article[];
  fetchedAt: string;
  source: string;
  note?: string;
  error?: string;
};

const categories = ['All', 'Conflict & Security', 'Politics', 'Diplomacy', 'Economics', 'World Affairs'];

const countryFlags: Record<string, string> = {
  Ukraine: '🇺🇦', Russia: '🇷🇺', Israel: '🇮🇱', Palestine: '🇵🇸',
  Iran: '🇮🇷', Pakistan: '🇵🇰', India: '🇮🇳', China: '🇨🇳',
  Taiwan: '🇹🇼', 'United States': '🇺🇸', 'United Kingdom': '🇬🇧',
  France: '🇫🇷', Germany: '🇩🇪', Turkey: '🇹🇷', Syria: '🇸🇾',
  Lebanon: '🇱🇧', Sudan: '🇸🇩', Myanmar: '🇲🇲', 'North Korea': '🇰🇵',
  'South Korea': '🇰🇷', Japan: '🇯🇵', Yemen: '🇾🇪', Iraq: '🇮🇶',
  'Saudi Arabia': '🇸🇦', Egypt: '🇪🇬', Ethiopia: '🇪🇹', Nigeria: '🇳🇬',
  Afghanistan: '🇦🇫', Canada: '🇨🇦', Australia: '🇦🇺', Serbia: '🇷🇸'
};

const countryRegion: Record<string, string> = {
  Ukraine: 'Eastern Europe', Russia: 'Eastern Europe / Eurasia',
  Israel: 'Middle East', Palestine: 'Middle East', Iran: 'Middle East',
  Pakistan: 'South Asia', India: 'South Asia', China: 'East Asia',
  Taiwan: 'East Asia', Myanmar: 'Southeast Asia', Sudan: 'North Africa',
  Yemen: 'Middle East', Syria: 'Middle East', Iraq: 'Middle East',
  Lebanon: 'Middle East', Afghanistan: 'South Asia'
};

function formatDate(value: string | null) {
  if (!value) return 'Time unavailable';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function getTrend(items: Article[]) {
  const now = Date.now();
  const recent = items.filter(a => a.publishedAt && now - new Date(a.publishedAt).getTime() <= 12 * 3600000).length;
  const previous = items.filter(a => a.publishedAt && now - new Date(a.publishedAt).getTime() > 12 * 3600000 && now - new Date(a.publishedAt).getTime() <= 24 * 3600000).length;
  if (previous === 0) return recent ? null : 0;
  return Math.round(((recent - previous) / previous) * 100);
}

function makeTrend(items: Article[]) {
  const now = Date.now();
  return Array.from({ length: 5 }, (_, index) => {
    const end = now - (4 - index) * 6 * 3600000;
    const start = end - 6 * 3600000;
    return items.filter(a => {
      if (!a.publishedAt) return false;
      const time = new Date(a.publishedAt).getTime();
      return time >= start && time < end;
    }).length;
  });
}

export default function Home() {
  const [feed, setFeed] = useState<Feed | null>(null);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Article | null>(null);
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);
  const [showCountryPreview, setShowCountryPreview] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/news', { cache: 'no-store' });
      if (!response.ok) throw new Error(`News request failed (${response.status})`);
      const data = await response.json();
      setFeed(data);
      setLastUpdated(data.fetchedAt || new Date().toISOString());
    } catch {
      setFeed({
        articles: [], fetchedAt: new Date().toISOString(), source: 'RSS',
        error: 'Unable to reach the news service'
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 60 * 60 * 1000);
    return () => clearInterval(timer);
  }, [load]);

  const allArticles = feed?.articles ?? [];
  const conflictArticles = useMemo(
    () => allArticles.filter(a => a.category === 'Conflict & Security' && a.locationName),
    [allArticles]
  );

  const countryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    conflictArticles.forEach(article => {
      const name = article.locationName!.trim();
      counts.set(name, (counts.get(name) || 0) + 1);
    });
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [conflictArticles]);

  // A country is selected only after an explicit map click.
  // Never auto-select or replace a country when it has zero reports.
  const handleCountrySelect = useCallback((country: string | null) => {
    setSelectedCountry(country);
    setShowCountryPreview(Boolean(country));
  }, []);

  // Keep the map preview temporary, without changing the selected country.
  useEffect(() => {
    if (!showCountryPreview) return;
    const timer = setTimeout(() => setShowCountryPreview(false), 8000);
    return () => clearTimeout(timer);
  }, [showCountryPreview, selectedCountry]);

  const countryReports = useMemo(
    () => selectedCountry
      ? conflictArticles.filter(a => a.locationName?.trim().toLowerCase() === selectedCountry.trim().toLowerCase())
      : [],
    [conflictArticles, selectedCountry]
  );

  // All country-matched headlines for the map preview (not only conflict reports).
  const countryNews = useMemo(
    () => selectedCountry
      ? allArticles.filter(a => a.locationName?.trim().toLowerCase() === selectedCountry.trim().toLowerCase()).slice(0, 3)
      : [],
    [allArticles, selectedCountry]
  );

  const filteredArticles = useMemo(() => allArticles.filter(article => {
    const categoryMatch = category === 'All' || article.category === category;
    const countryMatch = !selectedCountry || article.locationName?.toLowerCase() === selectedCountry.toLowerCase();
    const searchMatch = `${article.title} ${article.domain} ${article.locationName ?? ''}`.toLowerCase().includes(query.toLowerCase());
    return categoryMatch && countryMatch && searchMatch;
  }), [allArticles, category, selectedCountry, query]);

  const trend = useMemo(() => makeTrend(countryReports), [countryReports]);
  const trendPercent = useMemo(() => getTrend(countryReports), [countryReports]);
  const sources = useMemo(() => {
    const map = new Map<string, number>();
    countryReports.forEach(a => map.set(a.domain || 'Unknown source', (map.get(a.domain || 'Unknown source') || 0) + 1));
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  }, [countryReports]);
  const maxSource = Math.max(1, ...sources.map(([, count]) => count));
  const maxTrend = Math.max(1, ...trend);

  const mapped = allArticles.filter(a => a.lat !== null && a.lng !== null).length;
  const latestTime = lastUpdated ? new Date(lastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';

  return (
    <main className="intel-shell">
      <header className="intel-topbar">
        <a className="intel-brand" href="#global">
          <span className="intel-brand-icon"><Globe2 size={21} /></span>
          <span><b>GEO<span>-EYE</span></b><small>GEOPOLITICAL INTELLIGENCE</small></span>
        </a>
        <nav className="intel-nav">
          <a className="active" href="#global"><Globe2 size={15} /> Global View</a>
          <a href="#news"><Activity size={15} /> News Feed</a>
          <a href="#countries"><Crosshair size={15} /> Countries</a>
          <a href="#analysis"><BarChart3 size={15} /> Analysis</a>
        </nav>
        <div className="intel-search"><Search size={15} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search country, conflict or topic..." /></div>
      </header>

      <section className="intel-overview" id="global">
        <div><div className="intel-kicker">GLOBAL SITUATIONAL AWARENESS</div><h1>World conflict <em>monitor</em></h1><p>Geographic intelligence and conflict-related reporting from open sources.</p></div>
        <button className="intel-refresh" onClick={load} disabled={loading}><RefreshCw size={14} className={loading ? 'intel-spin' : ''} />{loading ? 'Updating' : 'Refresh data'}</button>
      </section>

      <section className="intel-metrics">
        <div><small><Radio size={13} /> REPORTS DISCOVERED</small><strong>{allArticles.length}</strong><span>Current feed</span></div>
        <div><small><Globe2 size={13} /> LOCATION MATCHES</small><strong>{mapped}</strong><span>Inferred country matches</span></div>
        <div><small><ShieldAlert size={13} /> CONFLICT REPORTS</small><strong>{conflictArticles.length}</strong><span>With country attribution</span></div>
        <div><small><Clock3 size={13} /> LAST UPDATED</small><strong className="metric-time">{latestTime}</strong><span>{lastUpdated ? new Date(lastUpdated).toLocaleDateString() : 'Awaiting feed'}</span></div>
      </section>

      <section className="intel-main-grid">
        <section className="intel-map-card">
          <div className="intel-card-heading"><div><small>01 / GEOGRAPHIC VIEW</small><h2>Global activity map</h2></div><span className="intel-live"><i /> LIVE FEED</span></div>
          <div className="intel-globe-stage">
            <Globe articles={allArticles} onSelect={setSelected} onCountrySelect={handleCountrySelect} />

            {showCountryPreview && selectedCountry && (
              <div className="intel-country-preview">
                <div className="intel-country-preview-head">
                  <div><small>COUNTRY NEWS PREVIEW</small><strong>{selectedCountry}</strong></div>
                  <button onClick={() => setShowCountryPreview(false)} aria-label="Close country news preview"><X size={16} /></button>
                </div>
                {countryNews.length ? countryNews.map(article => (
                  <button className="intel-country-preview-item" key={article.id} onClick={() => { setSelected(article); setShowCountryPreview(false); }}>
                    <small>{article.category} · {article.domain}</small>
                    <span>{article.title}</span>
                    <ArrowUpRight size={14} />
                  </button>
                )) : (
                  <p className="intel-country-preview-empty">No country-matched news is currently available for {selectedCountry}.</p>
                )}
                <small className="intel-country-preview-note">PREVIEW · CLOSES AUTOMATICALLY</small>
              </div>
            )}

            <div className="intel-map-key"><span><i className="hotspot-key" /> Conflict reporting hotspot</span><span>Ring size reflects report volume</span></div>
          </div>
          <div className="intel-map-foot"><span><Activity size={13} /> {countryCounts.length} countries with conflict-related reporting</span><span>Country-level inferred locations</span></div>
        </section>

        <aside className="intel-country-card" id="countries">
          <div className="intel-country-head">
            <div className="intel-country-name"><span className="intel-flag">{countryFlags[selectedCountry || ''] || '🌐'}</span><div><small>COUNTRY INTELLIGENCE</small><h2>{selectedCountry || 'No country selected'}</h2></div></div>
            {selectedCountry && countryReports.length > 0 && <span className="intel-hotspot-badge">CONFLICT HOTSPOT</span>}
          </div>
          <div className="intel-report-total"><strong>{countryReports.length}</strong><span>Conflict-related reports</span><span className="intel-info" title="This is reporting volume, not verified conflict severity.">i</span></div>
          <div className="intel-country-facts">
            <div><Crosshair size={20} /><span>Region<b>{selectedCountry ? (countryRegion[selectedCountry] || 'Region not classified') : 'Select a country on the map'}</b></span></div>
            <div><ShieldAlert size={20} /><span>Reporting status<b>{countryReports.length ? 'Active reporting' : 'No current reports'}</b></span></div>
            <div><TrendingUp size={20} /><span>Trend (24h)<b className={trendPercent !== null && trendPercent < 0 ? 'trend-down' : 'trend-up'}>{trendPercent === null ? 'Insufficient baseline' : `${trendPercent >= 0 ? '↑' : '↓'} ${Math.abs(trendPercent)}%`}</b></span></div>
          </div>

          <div className="intel-subheading"><h3>Latest conflict reports ({countryReports.length})</h3><a href="#news">View all <ArrowUpRight size={13} /></a></div>
          <div className="intel-latest-list">
            {countryReports.slice(0, 3).map(article => (
              <button className="intel-latest-item" key={article.id} onClick={() => setSelected(article)}>
                <span className="intel-source-thumb"><Globe2 size={21} /></span>
                <span className="intel-latest-copy"><b>{article.title}</b><small>{article.domain} <i>•</i> {formatDate(article.publishedAt)}</small></span>
                <ArrowUpRight size={15} />
              </button>
            ))}
            {!countryReports.length && <div className="intel-empty">No country-matched conflict reports are currently available.</div>}
          </div>

          <div className="intel-analytics" id="analysis">
            <div className="intel-trend-box"><h3>Reporting trend</h3><div className="intel-chart">
              <svg viewBox="0 0 260 112" role="img" aria-label="Conflict report counts across five six-hour periods">
                <defs><linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ed4654" stopOpacity=".35"/><stop offset="100%" stopColor="#ed4654" stopOpacity="0"/></linearGradient></defs>
                {[20, 50, 80].map(y => <line key={y} x1="8" x2="252" y1={y} y2={y} stroke="#253342" strokeDasharray="3 5" />)}
                <polygon points={`8,100 ${trend.map((v, i) => `${8 + i * 61},${92 - (v / maxTrend) * 72}`).join(' ')} 252,100`} fill="url(#trendFill)" />
                <polyline points={trend.map((v, i) => `${8 + i * 61},${92 - (v / maxTrend) * 72}`).join(' ')} fill="none" stroke="#f0525d" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
                {trend.map((v, i) => <circle key={i} cx={8 + i * 61} cy={92 - (v / maxTrend) * 72} r="3.5" fill="#f0525d" stroke="#30151b" strokeWidth="2" />)}
              </svg>
              <div className="intel-chart-labels"><span>24h ago</span><span>18h</span><span>12h</span><span>6h</span><span>Now</span></div>
            </div></div>
            <div className="intel-source-box"><h3>Source breakdown</h3>
              {sources.length ? sources.map(([name, count], index) => <div className="intel-source-row" key={name}><i className={`source-dot source-${index}`} /><span title={name}>{name}</span><b>{Math.round(count / countryReports.length * 100)}%</b><div><i style={{ width: `${count / maxSource * 100}%` }} /></div></div>) : <div className="intel-empty compact">No source data yet.</div>}
            </div>
          </div>
          <p className="intel-caveat">Reporting volume is an indicator of media coverage, not a verified measure of military activity or conflict severity.</p>
        </aside>
      </section>

      <section className="intel-news-section" id="news">
        <div className="intel-news-heading"><div><small>02 / OPEN-SOURCE DEVELOPMENTS</small><h2>Global news stream <span>{filteredArticles.length}</span></h2></div><div className="intel-country-filter">{selectedCountry && <button onClick={() => setSelectedCountry(null)}>Clear country <X size={12} /></button>}</div></div>
        <div className="intel-category-row">{categories.map(item => <button key={item} className={category === item ? 'selected' : ''} onClick={() => setCategory(item)}>{item === 'Conflict & Security' ? 'Security' : item}</button>)}</div>
        <div className="intel-news-list">
          {filteredArticles.slice(0, 12).map(article => <article key={article.id}>
            <div><small>{article.category} · {formatDate(article.publishedAt)}</small><button onClick={() => setSelected(article)}>{article.title}</button><span>{article.domain} · {article.locationName || 'Location unassigned'}</span></div>
            <a href={article.url} target="_blank" rel="noreferrer" aria-label="Open original report"><ArrowUpRight size={16} /></a>
          </article>)}
          {!filteredArticles.length && <div className="intel-empty">No matching reports. Clear the country filter or change the search/category.</div>}
        </div>
      </section>

      {feed?.error && <div className="intel-error">{feed.error}</div>}
      <footer className="intel-footer"><span>GEO-EYE · OPEN-SOURCE GEOPOLITICAL MONITOR</span><span>Country locations are inferred from article text. Always verify against original reporting.</span></footer>

      {selected && <div className="intel-modal-backdrop" onClick={() => setSelected(null)}><section className="intel-modal" onClick={e => e.stopPropagation()}>
        <button className="intel-modal-close" onClick={() => setSelected(null)} aria-label="Close">×</button>
        <small>REPORT DETAIL · {selected.category}</small><h2>{selected.title}</h2>
        <p>{selected.domain} · {formatDate(selected.publishedAt)}</p><div>{selected.summary || 'No additional summary is available from the feed.'}</div>
        <p className="intel-modal-note">{selected.locationName ? `Possible country match: ${selected.locationName}. This is inferred, not a verified incident location.` : 'No reliable country match was inferred.'}</p>
        <a href={selected.url} target="_blank" rel="noreferrer">Read original publisher report <ArrowUpRight size={15} /></a>
      </section></div>}
    </main>
  );
}
