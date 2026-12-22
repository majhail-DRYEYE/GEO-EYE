
'use client';

import dynamic from 'next/dynamic';
import { useMemo, useRef } from 'react';
import type { Article } from '@/lib/types';

const GlobeView = dynamic(() => import('react-globe.gl'), {
  ssr: false
});

export default function Globe({
  articles,
  onSelect
}: {
  articles: Article[];
  onSelect: (a: Article) => void;
}) {
  const globeRef = useRef<any>(null);

  const points = useMemo(
    () =>
      articles
        .filter(a => a.lat != null && a.lng != null)
        .map(a => ({
          ...a,
          lat: Number(a.lat),
          lng: Number(a.lng)
        })),
    [articles]
  );

 const handleGlobeReady = () => {
  const globe = globeRef.current;
  if (!globe) return;

  const controls = globe.controls();

  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.7;
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enableZoom = true;
  controls.enablePan = false;
  controls.minDistance = 130;
  controls.maxDistance = 400;

  globe.pointOfView(
    { lat: 20, lng: 10, altitude: 1.8 },
    1500
  );

  globe.renderer().setPixelRatio(
    Math.min(window.devicePixelRatio || 1, 2)
  );
}; 

  const getPointColor = (d: any) => {
    switch (d.category) {
      case 'Conflict & Security':
        return '#ff4545';
      case 'Politics':
        return '#a78bfa';
      case 'Diplomacy':
        return '#38bdf8';
      case 'Economics':
        return '#fbbf24';
      default:
        return '#34d399';
    }
  };

  return (
    <div className="globe-wrap">
      <GlobeView
        ref={globeRef}
       width={typeof window === 'undefined' ? 900 : Math.min(window.innerWidth * 0.85, 1100)}
height={typeof window === 'undefined' ? 650 : Math.min(window.innerHeight * 0.75, 750)}
        globeImageUrl="https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg"

        backgroundColor="rgba(0,0,0,0)"

        showAtmosphere={true}
        atmosphereColor="#60a5fa"
        atmosphereAltitude={0.18}

        globeCurvatureResolution={6}

        rendererConfig={{
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance'
        }}

        animateIn={true}
        waitForGlobeReady={true}

        pointsData={points}
        pointLat="lat"
        pointLng="lng"
        pointColor={getPointColor}
        pointRadius={0.32}
        pointAltitude={0.018}
        pointResolution={8}

        pointLabel={(d: any) =>
          `${d.title} — ${d.domain} — Inferred location`
        }

        pointsMerge={false}
        pointsTransitionDuration={800}

        enablePointerInteraction={true}
        showPointerCursor={true}

        onPointClick={(point: any) =>
          onSelect(point as Article)
        }

        onGlobeReady={handleGlobeReady}
      />
    </div>
  );
}

