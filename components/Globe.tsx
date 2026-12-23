
'use client';

import dynamic from 'next/dynamic';
import * as THREE from 'three';
import { useMemo, useRef, useEffect, useState } from 'react';
import type { Article } from '@/lib/types';
import { countries } from '@/lib/geo';

const GlobeView = dynamic(() => import('react-globe.gl'), {
  ssr: false
});

type CountryFeature = {
  type: string;
  properties: {
    ADMIN?: string;
    NAME?: string;
    ISO_A3?: string;
  };
  geometry: any;
};

export default function Globe({
  articles,
  onSelect
}: {
  articles: Article[];
  onSelect: (a: Article) => void;
}) {
  const globeRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const cloudsRef = useRef<THREE.Mesh | null>(null);
  const rotationAnimationRef = useRef<number | null>(null);
  const cloudAnimationRef = useRef<number | null>(null);

  const [dimensions, setDimensions] = useState({
    width: 900,
    height: 560
  });

  const [countryFeatures, setCountryFeatures] =
    useState<CountryFeature[]>([]);

  const [hoveredCountry, setHoveredCountry] =
    useState<any>(null);

  // Load country boundaries
  useEffect(() => {
    const controller = new AbortController();

    fetch(
      'https://raw.githubusercontent.com/vasturiano/globe.gl/master/example/datasets/ne_110m_admin_0_countries.geojson',
      { signal: controller.signal }
    )
      .then(response => {
        if (!response.ok) {
          throw new Error('Could not load country boundaries');
        }
        return response.json();
      })
      .then(data => {
        setCountryFeatures(
          (data.features || []).filter(
            (feature: CountryFeature) =>
              feature.properties?.ADMIN &&
              feature.properties.ADMIN !== 'Antarctica'
          )
        );
      })
      .catch(error => {
        if (error.name !== 'AbortError') {
          console.error('Country boundary loading failed:', error);
        }
      });

    return () => controller.abort();
  }, []);

  // Responsive globe dimensions
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(entries => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width <= 0) return;

      const width = Math.floor(rect.width);

      const height = Math.max(
        320,
        Math.floor(
          Math.min(
            rect.height || 560,
            width * 0.82,
            window.innerHeight * 0.72,
            680
          )
        )
      );

      setDimensions({ width, height });
    });

    observer.observe(container);

    return () => observer.disconnect();
  }, []);

  // Valid news coordinates
  const points = useMemo(
    () =>
      articles
        .filter(
          article =>
            article.lat != null &&
            article.lng != null &&
            Number.isFinite(Number(article.lat)) &&
            Number.isFinite(Number(article.lng))
        )
        .map(article => ({
          ...article,
          lat: Number(article.lat),
          lng: Number(article.lng)
        })),
    [articles]
  );

  // Conflict signals
  const conflictSignals = useMemo(
    () =>
      points.filter(
        article => article.category === 'Conflict & Security'
      ),
    [points]
  );

  const getPointColor = (article: any) => {
    switch (article.category) {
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

  // Rotate the entire globe scene directly.
  // This avoids dependence on OrbitControls autoRotate.
  const startGlobeRotation = () => {
    const globe = globeRef.current;

    if (!globe || rotationAnimationRef.current !== null) {
      return;
    }

    let previousTime = 0;

    const animate = (time: number) => {
      const activeGlobe = globeRef.current;

      if (!activeGlobe) {
        rotationAnimationRef.current = null;
        return;
      }

      const scene = activeGlobe.scene();

      const delta = previousTime
        ? Math.min(time - previousTime, 50)
        : 16;

      previousTime = time;

      // Approximately 1 degree per second
      scene.rotation.y += delta * 0.000018;

      rotationAnimationRef.current =
        requestAnimationFrame(animate);
    };

    rotationAnimationRef.current =
      requestAnimationFrame(animate);
  };

  // Globe initialisation
  const handleGlobeReady = () => {
    const globe = globeRef.current;
    if (!globe) return;

    globe.resumeAnimation();

    const renderer = globe.renderer();

    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, 1.75)
    );

    const controls = globe.controls();

    // Manual scene rotation is used instead of autoRotate.
    controls.autoRotate = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enableZoom = true;
    controls.enablePan = false;
    controls.minDistance = 125;
    controls.maxDistance = 450;

    // Initial camera position
    globe.pointOfView(
      {
        lat: 22,
        lng: 15,
        altitude: 1.65
      },
      1200
    );

    controls.update();

    // Start continuous globe rotation
    startGlobeRotation();

    // Preserve the country bump effect
    const earthMaterial =
      globe.globeMaterial() as THREE.MeshPhongMaterial;

    earthMaterial.color.set('#858b91');
    earthMaterial.bumpScale = 3.5;
    earthMaterial.shininess = 5;

    // Avoid duplicate cloud layers
    if (cloudsRef.current) return;

    // Separate transparent cloud layer
    const loader = new THREE.TextureLoader();

    loader.load(
      'https://clouds.matteason.co.uk/images/2048x1024/clouds-alpha.png',

      texture => {
        if (!globeRef.current) {
          texture.dispose();
          return;
        }

        texture.colorSpace = THREE.SRGBColorSpace;

        const geometry = new THREE.SphereGeometry(
          globe.getGlobeRadius() * 1.004,
          128,
          128
        );

        const material = new THREE.MeshPhongMaterial({
          map: texture,
          transparent: true,
          opacity: 0.38,
          depthWrite: false
        });

        const clouds = new THREE.Mesh(
          geometry,
          material
        );

        globe.scene().add(clouds);
        cloudsRef.current = clouds;

        // Independent cloud movement
        let previousCloudTime = 0;

        const animateClouds = (time: number) => {
          const activeClouds = cloudsRef.current;

          if (!activeClouds) {
            cloudAnimationRef.current = null;
            return;
          }

          const delta = previousCloudTime
            ? Math.min(time - previousCloudTime, 50)
            : 16;

          previousCloudTime = time;

          activeClouds.rotation.y += delta * 0.000006;

          cloudAnimationRef.current =
            requestAnimationFrame(animateClouds);
        };

        cloudAnimationRef.current =
          requestAnimationFrame(animateClouds);
      },

      undefined,

      error => {
        console.error('Cloud texture failed:', error);
      }
    );
  };

  // Clean up animation loops and cloud resources
  useEffect(() => {
    return () => {
      if (rotationAnimationRef.current !== null) {
        cancelAnimationFrame(rotationAnimationRef.current);
        rotationAnimationRef.current = null;
      }

      if (cloudAnimationRef.current !== null) {
        cancelAnimationFrame(cloudAnimationRef.current);
        cloudAnimationRef.current = null;
      }

      const clouds = cloudsRef.current;

      if (clouds) {
        clouds.parent?.remove(clouds);
        clouds.geometry.dispose();

        const material =
          clouds.material as THREE.MeshPhongMaterial;

        material.map?.dispose();
        material.dispose();

        cloudsRef.current = null;
      }
    };
  }, []);

  return (
    <div
      className="globe-wrap"
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        minHeight: '360px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden'
      }}
    >
      <GlobeView
        ref={globeRef}
        width={dimensions.width}
        height={dimensions.height}

        // Existing terrestrial surface
        globeImageUrl="https://cdn.jsdelivr.net/npm/three-globe/example/img/earth-blue-marble.jpg"

        // Keep geographical bump and relief
        bumpImageUrl="https://cdn.jsdelivr.net/npm/three-globe/example/img/earth-topology.png"

        // Dark space background
        backgroundImageUrl="https://cdn.jsdelivr.net/npm/three-globe/example/img/night-sky.png"
        backgroundColor="#02040b"

        // Blue atmospheric edge
        showAtmosphere={true}
        atmosphereColor="#397fc1"
        atmosphereAltitude={0.13}

        globeCurvatureResolution={3}

        rendererConfig={{
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance'
        }}

        animateIn={true}
        waitForGlobeReady={true}

        // Country outlines
        polygonsData={countryFeatures}
        polygonGeoJsonGeometry="geometry"

        polygonAltitude={(feature: any) =>
          feature === hoveredCountry ? 0.009 : 0.003
        }

        polygonCapColor={(feature: any) =>
          feature === hoveredCountry
            ? 'rgba(35, 110, 155, 0.20)'
            : 'rgba(5, 12, 22, 0.015)'
        }

        polygonSideColor={() =>
          'rgba(30, 65, 95, 0.12)'
        }

        polygonStrokeColor={() =>
          'rgba(125, 165, 195, 0.62)'
        }

        polygonLabel={(feature: any) =>
          `<div style="background:#07111e;color:#e5edf5;padding:8px 11px;border:1px solid #36516a;border-radius:6px;font-family:Arial,sans-serif;font-size:12px">
            <strong>${feature.properties.ADMIN || feature.properties.NAME}</strong>
          </div>`
        }

        onPolygonHover={(feature: any) => {
          setHoveredCountry(feature || null);
        }}

        polygonsTransitionDuration={250}

        // Country labels
        labelsData={countries}
        labelLat="lat"
        labelLng="lng"
        labelText="name"
        labelSize={0.65}
        labelDotRadius={0.12}
        labelColor={() =>
          'rgba(210, 225, 240, 0.85)'
        }
        labelAltitude={0.012}
        labelResolution={2}

        // Conflict rings
        ringsData={conflictSignals}
        ringLat="lat"
        ringLng="lng"
        ringColor={() => '#ff4545'}
        ringMaxRadius={3}
        ringPropagationSpeed={1.2}
        ringRepeatPeriod={1800}

        // News markers
        pointsData={points}
        pointLat="lat"
        pointLng="lng"
        pointColor={getPointColor}
        pointRadius={0.18}
        pointAltitude={0.012}
        pointResolution={10}

        pointLabel={(article: any) =>
          `${article.title} — ${article.domain} — Inferred country location`
        }

        pointsMerge={false}
        pointsTransitionDuration={400}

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
