/* 𝐕𝐈𝐏 𝐏𝐥𝐚𝐲𝐞𝐫 - visualizer presets
   Each preset is plain data: a background, optional album-art layer, one or more
   bar layers (circular ring, straight line or polygon), particles, text and effects.
   The shapes and ratios follow the layout of Avee Player's shipped presets; every
   value here is written by hand for this app. */

const PRESETS = [
  {
    id: 'green', name: 'GREEN', accent: '#22ff44',
    bg: { from: '#000000', to: '#000000', angle: 90, vignette: 0.0 },
    art: { shape: 'circle', scale: 0.40, glow: 0.0, dim: 1.0, blur: 0.3, bright: 1.35, edge: false },
    bars: [
      // the closed ring: dense short bars that merge into one deforming stroke
      { shape: 'circle', rotation: 0, scaleX: 0.60, scaleY: 0.60, count: 240, thickness: 1.12, curve: 0.62, smooth: 7,
        gap: 0.02, minH: 0.020, maxH: 0.18, style: 'round', softness: 0.85,
        colorFrom: '#c8ffc8', colorTo: '#0dff35', hueCycle: false, alpha: 1 },
      // white-hot core running inside the stroke
      { shape: 'circle', rotation: 0, scaleX: 0.60, scaleY: 0.60, count: 240, thickness: 0.38, curve: 0.62, smooth: 7,
        gap: 0.02, minH: 0.014, maxH: 0.12, style: 'round', softness: 1, blend: 'add',
        colorFrom: '#ffffff', colorTo: '#d8ffd8', hueCycle: false, alpha: 0.85 },
      // spikes that push out of the ring on loud bands
      { shape: 'circle', rotation: 0, scaleX: 0.60, scaleY: 0.60, count: 64, thickness: 0.55,
        gap: 0.5, minH: 0.0, maxH: 0.135, style: 'bars', softness: 0.45,
        colorFrom: '#eaffea', colorTo: '#00ff1e', hueCycle: false, alpha: 0.85 }
    ],
    reflection: { amount: 0.34, srcFrac: 0.30, squash: 0.45, gap: 0.27 },
    particles: { count: 220, speed: 0.05, gravity: -0.01, life: 5.0, size: 0.85, area: 'rect',
      colorFrom: '#dcffdc', colorTo: '#0aff2a', alpha: 0.45 },
    text: 'none',
    effects: { motion: 0.04, rgb: 0, mirror: 'none', flare: 0.75 }
  },
  {
    id: 'bars', name: 'BARS', accent: '#46d2ff',
    bg: { from: '#000000', to: '#00003a', angle: 90, vignette: 0.4 },
    art: { shape: 'full', scale: 1.05, glow: 0.0, dim: 0.45, blur: 1.2 },
    bars: [
      { shape: 'line', rotation: 0, baseline: 0.80, scaleX: 1.0, scaleY: 1.0, count: 64,
        thickness: 1.0, gap: 0.34, heightScale: 1.5, minH: 0.012, maxH: 0.55, style: 'round',
        softness: 0.35, colorFrom: '#9df3f4', colorTo: '#46d2ff', hueCycle: false, alpha: 1 }
    ],
    particles: { count: 90, speed: 0.06, gravity: -0.02, life: 1.6, size: 1.6, area: 'rect',
      colorFrom: '#ffffff', colorTo: '#2f7dff', alpha: 0.55 },
    text: 'none', effects: { motion: 0.1, rgb: 0, mirror: 'none' }
  },
  {
    id: 'mirror', name: 'MIRROR', accent: '#9100ff',
    bg: { from: '#05000a', to: '#1b0033', angle: 90, vignette: 0.5 },
    art: { shape: 'full', scale: 1.15, glow: 0.0, dim: 0.38, blur: 1.4 },
    bars: [
      { shape: 'line', rotation: 0, baseline: 0.5, scaleX: 1.0, scaleY: 1.0, count: 72,
        thickness: 1.0, gap: 0.28, heightScale: 1.6, minH: 0.006, maxH: 0.34, style: 'bars',
        softness: 0.4, colorFrom: '#c721ba', colorTo: '#9df3f4', hueCycle: false, alpha: 1 },
      { shape: 'line', rotation: 0, baseline: 0.5, scaleX: 1.0, scaleY: -1.0, count: 72,
        thickness: 1.0, gap: 0.28, heightScale: 1.6, minH: 0.006, maxH: 0.34, style: 'bars',
        softness: 0.4, colorFrom: '#c721ba', colorTo: '#9df3f4', hueCycle: false, alpha: 0.8 }
    ],
    particles: { count: 70, speed: 0.04, gravity: 0.05, life: 2.4, size: 2.2, area: 'line',
      colorFrom: '#ffffff', colorTo: '#7a00ff', alpha: 0.5 },
    text: 'big', effects: { motion: 0.18, rgb: 0, mirror: 'none' }
  },
  {
    id: 'orbit', name: 'ORBIT', accent: '#ff4500',
    bg: { from: '#02060f', to: '#0b1c33', angle: 90, vignette: 0.55 },
    art: { shape: 'circle', scale: 0.56, glow: 0.85, dim: 1.0, blur: 0.6 },
    bars: [
      { shape: 'circle', rotation: 0, scaleX: 0.64, scaleY: 0.64, count: 112, thickness: 0.85,
        gap: 0.3, minH: 0.012, maxH: 0.20, style: 'round', softness: 0.6,
        colorFrom: '#ff4500', colorTo: '#ffd166', hueCycle: false, alpha: 1 }
    ],
    particles: null, text: 'none', effects: { motion: 0.0, rgb: 0.55, mirror: 'none' }
  },
  {
    id: 'polygon', name: 'POLYGON', accent: '#1de9c4',
    bg: { from: '#000a10', to: '#00222c', angle: 100, vignette: 0.6 },
    art: { shape: 'polygon', sides: 7, scale: 0.72, glow: 0.7, dim: 0.85, blur: 0.7 },
    bars: [
      { shape: 'polygon', sides: 7, rotation: 0, scaleX: 0.94, scaleY: 0.94, count: 84,
        thickness: 1.0, gap: 0.22, minH: 0.006, maxH: 0.22, style: 'sharp',
        softness: 0.45, colorFrom: '#9df3f4', colorTo: '#1de9c4', hueCycle: false, alpha: 1 }
    ],
    particles: { count: 120, speed: 0.11, gravity: 0.0, life: 3.0, size: 1.4, area: 'rect',
      colorFrom: '#9df3f4', colorTo: '#0b6b8a', alpha: 0.5 },
    text: 'none', effects: { motion: 0.22, rgb: 0, mirror: 'none' }
  },
  {
    id: 'stack', name: 'STACK', accent: '#ec00ac',
    bg: { from: '#05000a', to: '#2a0033', angle: 90, vignette: 0.55 },
    art: { shape: 'circle', scale: 0.52, glow: 0.9, dim: 1.0, blur: 0.5 },
    bars: [
      { shape: 'circle', rotation: 0, scaleX: 0.52, scaleY: 0.52, count: 128, thickness: 0.7, gap: 0.1,
        heightScale: 1.9, minH: 0.01, maxH: 0.16, style: 'line', softness: 0.7, colorFrom: '#ff8ad8', colorTo: '#ec00ac', hueCycle: false, alpha: 0.9 },
      { shape: 'circle', rotation: 0, scaleX: 0.62, scaleY: 0.62, count: 128, thickness: 0.7, gap: 0.1,
        heightScale: 1.6, minH: 0.01, maxH: 0.14, style: 'line', softness: 0.6, colorFrom: '#c721ba', colorTo: '#6d3ea3', hueCycle: false, alpha: 0.8 },
      { shape: 'circle', rotation: 0, scaleX: 0.72, scaleY: 0.72, count: 128, thickness: 0.7, gap: 0.1,
        heightScale: 1.3, minH: 0.01, maxH: 0.12, style: 'line', softness: 0.5, colorFrom: '#6d3ea3', colorTo: '#21172b', hueCycle: false, alpha: 0.75 },
      { shape: 'circle', rotation: 0, scaleX: 0.82, scaleY: 0.82, count: 128, thickness: 0.7, gap: 0.1,
        heightScale: 1.0, minH: 0.01, maxH: 0.1, style: 'line', softness: 0.4, colorFrom: '#ec00ac', colorTo: '#21172b', hueCycle: false, alpha: 0.6 }
    ],
    particles: null, text: 'none', effects: { motion: 0.12, rgb: 0, mirror: 'none' }
  },
  {
    id: 'nebula', name: 'NEBULA', accent: '#c77d26',
    bg: { from: '#0a0605', to: '#2c273a', angle: 110, vignette: 0.6 },
    art: { shape: 'circle', scale: 0.54, glow: 1.0, dim: 1.0, blur: 0.55 },
    bars: [
      { shape: 'circle', rotation: 0, scaleX: 0.62, scaleY: 0.62, count: 96, thickness: 0.9,
        gap: 0.24, minH: 0.012, maxH: 0.16, style: 'bars', softness: 0.75,
        colorFrom: '#f9bb35', colorTo: '#894622', hueCycle: false, alpha: 1 }
    ],
    particles: { count: 110, speed: 0.09, gravity: 0.0, life: 2.0, size: 2.6, area: 'rect',
      colorFrom: '#f9bb35', colorTo: '#542b28', alpha: 0.6 },
    text: 'none', effects: { motion: 0.4, rgb: 0, mirror: 'none' }
  },
  {
    id: 'rgb', name: 'RGB', accent: '#00fff4',
    bg: { from: '#000000', to: '#001016', angle: 90, vignette: 0.7 },
    art: { shape: 'none', scale: 0.0, glow: 0, dim: 0, blur: 0 },
    bars: [
      { shape: 'line', rotation: 0, baseline: 0.5, scaleX: 1.0, scaleY: 1.0, count: 80,
        thickness: 1.0, gap: 0.2, heightScale: 1.5, minH: 0.004, maxH: 0.42, style: 'line',
        softness: 0.5, colorFrom: '#00fff4', colorTo: '#ff00fc', hueCycle: false, alpha: 1 }
    ],
    particles: null, text: 'time',
    effects: { motion: 0.3, rgb: 0.9, mirror: 'hv' }
  }
];

PRESETS.push(
  {
    id: 'clock', name: 'CLOCK', accent: '#8899bb',
    bg: { from: '#000208', to: '#101a33', angle: 105, vignette: 0.6 },
    art: { shape: 'none', scale: 0, glow: 0, dim: 0, blur: 0 },
    bars: [
      { shape: 'circle', rotation: 0, scaleX: 0.92, scaleY: 0.68, count: 88, thickness: 0.8,
        gap: 0.3, minH: 0.02, maxH: 0.22, style: 'line', softness: 0.6,
        colorFrom: '#8899bb', colorTo: '#225599', hueCycle: false, alpha: 0.9 },
      { shape: 'circle', rotation: 0, scaleX: 0.58, scaleY: 0.42, count: 88, thickness: 0.8,
        gap: 0.34, minH: 0.012, maxH: 0.12, style: 'line', softness: 0.5,
        colorFrom: '#ffffff', colorTo: '#8899bb', hueCycle: false, alpha: 0.5 }
    ],
    particles: { count: 60, speed: 0.03, gravity: -0.01, life: 4, size: 1.2, area: 'rect',
      colorFrom: '#ffffff', colorTo: '#225599', alpha: 0.4 },
    text: 'clock', effects: { motion: 0.08, rgb: 0, mirror: 'none' }
  },
  {
    id: 'flare', name: 'FLARE', accent: '#c77d26',
    bg: { from: '#0a0605', to: '#231a2e', angle: 110, vignette: 0.62 },
    art: { shape: 'circle', scale: 0.30, glow: 0.9, dim: 1.0, blur: 0.6 },
    bars: [
      { shape: 'circle', rotation: 0, scaleX: 0.34, scaleY: 0.34, count: 96, thickness: 0.85,
        gap: 0.26, minH: 0.01, maxH: 0.15, style: 'round', softness: 0.8,
        colorFrom: '#f9bb35', colorTo: '#c77d26', hueCycle: false, alpha: 0.95 }
    ],
    particles: { count: 90, speed: 0.07, gravity: -0.02, life: 2.6, size: 1.6, area: 'rect',
      colorFrom: '#f9bb35', colorTo: '#542b28', alpha: 0.5 },
    text: 'none', effects: { motion: 0.35, rgb: 0, mirror: 'none', flare: 0.9 }
  }
);

const PRESET_BY_ID = id => PRESETS.find(p => p.id === id) || PRESETS[0];
