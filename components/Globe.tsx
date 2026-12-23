
'use client';

import dynamic from 'next/dynamic';
import * as THREE from 'three';
import { useMemo, useRef, useEffect, useState, useCallback } from 'react';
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
  const animationFrameRef = useRef<number | null>(null);

  const [dimensions, setDimensions] = useState({
    width: 900,
    height: 560
  });

  const [countryFeatures, setCountryFeatures] = useState<CountryFeature[]>([]);
  const [hoveredCountry, setHoveredCountry] = useState<any>(null);
  const [earthTexture, setEarthTexture] = useState<string | null>(null);

  // Load and darken the satellite Earth texture.
  useEffect(() => {
    let cancelled = false;
    const image = new Image();
    image.crossOrigin = 'anonymous';

    image.onload = () => {
      if (cancelled) return;

      const canvas = document.createElement('canvas');
      canvas.width = 4096;
      canvas.height = 2048;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Dark satellite appearance with visible terrain.
      ctx.filter = 'brightness(0.43) contrast(1.32) saturate(0.62)';
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      ctx.filter = 'none';

      // Subtle cool dark grading, without hiding terrain.
      ctx.fillStyle = 'rgba(3, 12, 24, 0.20)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      try {
        if (!cancelled) {
          setEarthTexture(canvas.toDataURL('image/jpeg', 0.94));
        }
      } catch (error) {
        console.error('Earth texture processing failed:', error);
      }
    };

    image.onerror = () => {
      console.error('Satellite Earth texture failed to load.');
    };

    image.src =
      'https://upload.wikimedia.org/wikipedia/commons/0/04/Solarsystemscope_texture_8k_earth_daymap.jpg';

    return () => {
      cancelled = true;
    };
  }, []);

  // Load country boundaries.
  useEffect(() => {
    const controller = new AbortController();

    fetch(
      'https://raw.githubusercontent.com/vasturiano/globe.gl/master/example/datasets/ne_110m_admin_0_countries.geojson',
