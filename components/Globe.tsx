
'use client';

import dynamic from 'next/dynamic';
import { useMemo, useRef, useEffect, useState } from 'react';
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

  const [dimensions, setDimensions] = useState({
    width: 900,
    height: 560
  });

  // Keep globe dimensions responsive
  useEffect(() => {
    const updateDimensions = () => {
      setDimensions({
        width: Math.max(320, Math.min(window.innerWidth * 0.65, 950)),
        height: Math.max(400, Math.min(window.innerHeight * 0.65, 560))
      });
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);

    return () => {
      window.removeEventListener('resize', updateDimensions);
    };
  }, []);

  const points = useMemo(
    () =>
      articles
        .filter(
          a =>
            a.lat != null &&
            a.lng != null &&
            Number.isFinite(Number(a.lat)) &&
            Number.isFinite(Number(a.lng))
        )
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

    globe.resumeAnimation();

    const controls = globe.controls();

    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.45;
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enableZoom = true;
    controls.enablePan = false;
    controls.minDistance = 150;
    controls.maxDistance = 450;

    globe.pointOfView(
      {
        lat: 22,
        lng: 15,
        altitude: 1.5
      },
      1800
    );

    controls.update();

    globe.renderer().setPixelRatio(
      Math.min(window.devicePixelRatio || 1, 1.5)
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
        width={dimensions.width}
        height={dimensions.height}

        // Earth texture
        globeImageUrl="https://cdn.jsdelivr.net/npm/three-globe/example/img/earth-blue-marble.jpg"

        // Space background
        backgroundImageUrl="https://cdn.jsdelivr.net/npm/three-globe/example/img/night-sky.png"
        backgroundColor="#02040b"

        // Atmosphere
        showAtmosphere={true}
        atmosphereColor="#4da6ff"
        atmosphereAltitude={0.15}

        // Higher surface curvature for smoother globe geometry
        globeCurvatureResolution={12}

        // Rendering
        rendererConfig={{
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance'
        }}

        animateIn={true}
        waitForGlobeReady={true}

        // News markers
        pointsData={points}
        pointLat="lat"
        pointLng="lng"
        pointColor={getPointColor}
        pointRadius={0.35}
        pointAltitude={0.025}
        pointResolution={10}
        pointLabel={(d: any) =>
          `${d.title} — ${d.domain} — Inferred location`
        }

        pointsMerge={false}
        pointsTransitionDuration={500}

        enablePointerInteraction={true}
        showPointerCursor={true}

        onPointClick={(point: any) => {
          onSelect(point as Article);
        }}

        onGlobeReady={handleGlobeReady}
      />
    </div>
  );
}

