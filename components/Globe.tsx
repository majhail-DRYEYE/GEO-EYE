'use client';
import dynamic from 'next/dynamic';
import { useMemo } from 'react';
import type { Article } from '@/lib/types';
const GlobeView = dynamic(() => import('react-globe.gl'), { ssr: false });

export default function Globe({ articles, onSelect }: { articles: Article[]; onSelect: (a: Article) => void }) {
  const points = useMemo(() => articles.filter(a => a.lat !== null && a.lng !== null).map(a => ({ ...a, lat: a.lat as number, lng: a.lng as number, size: 0.55 })), [articles]);
  return <div className="globe-wrap">
    <GlobeView
      width={typeof window === 'undefined' ? 700 : Math.min(window.innerWidth * 0.66, 900)}
      height={typeof window === 'undefined' ? 560 : Math.max(440, Math.min(window.innerHeight * 0.66, 650))}
      globeImageUrl="https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg"
      bumpImageUrl="https://unpkg.com/three-globe/example/img/earth-topology.png"
      backgroundColor="rgba(0,0,0,0)"
      atmosphereColor="#5b9bd5"
      atmosphereAltitude={0.18}
      pointsData={points}
      pointLat="lat"
      pointLng="lng"
      pointColor={(d: any) => {
  switch (d.category) {
    case 'Conflict & Security': return '#ff4545';
    case 'Politics': return '#a78bfa';
    case 'Diplomacy': return '#38bdf8';
    case 'Economics': return '#fbbf24';
    default: return '#34d399';
  }
}}
      pointRadius="size"
      pointAltitude={0.025}
      pointLabel={(d: any) => `<div style="background:#101a27;color:#fff;padding:8px 10px;border:1px solid #34465c;border-radius:8px;max-width:220px"><b>${String(d.title).replace(/[<>]/g,'')}</b><br/><small>${d.locationName} · inferred location</small></div>`}
      onPointClick={(d: any) => onSelect(d as Article)}
      pointsMerge={false}
      enablePointerInteraction
    />
  </div>;
}
