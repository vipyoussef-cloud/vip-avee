/* 𝐕𝐈𝐏 𝐏𝐥𝐚𝐲𝐞𝐫 - visualizer renderer (part 1: state, colour helpers, layers) */

const Visualizer = (() => {
  let cv = null, g = null, W = 1, H = 1, dpr = 1;
  let bloom = null, bg2 = null, snap = null;
  let preset = PRESETS[0];
  let opt = { width: 1, gap: 0.25, glow: 0.8, blur: 1, smooth: 0.72, mirror: false,
              hue: true, art: true, from: null, to: null, bg: null };
  let bands = new Float32Array(160);
  let smoothBands = new Float32Array(160);
  let particles = [];
  let clock = 0, hueAngle = 0, beatPulse = 0;
  let artImage = null, artBackdrop = null;
  const LEN = () => Math.min(W, H) * 0.34;

  function make(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return c;
  }

  function attach(canvas) {
    cv = canvas; g = cv.getContext('2d', { alpha: false });
    resize();
  }

  function resize() {
    if (!cv) return;
    const r = cv.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(2, Math.round(r.width * dpr));
    H = Math.max(2, Math.round(r.height * dpr));
    cv.width = W; cv.height = H;
    bloom = make(W * 0.3, H * 0.3);
    bg2 = make(W * 0.25, H * 0.25);
    snap = make(W, H);
  }

  /* ---------- colour ---------- */
  function hexToRgb(h) {
    h = (h || '#ffffff').replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const n = parseInt(h.slice(0, 6), 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  const rgbStr = (c, a) => `rgba(${c.r | 0},${c.g | 0},${c.b | 0},${a === undefined ? 1 : a})`;

  function shift(rgb, deg) {
    let { r, g, b } = rgb;
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h, s, l = (max + min) / 2;
    if (max === min) { h = 0; s = 0; }
    else {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0));
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    h = (h + deg / 360) % 1;
    const hue2 = (p, q, t) => {
      if (t < 0) t += 1; if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    let rr, gg, bb;
    if (s === 0) rr = gg = bb = l;
    else {
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      rr = hue2(p, q, h + 1 / 3); gg = hue2(p, q, h); bb = hue2(p, q, h - 1 / 3);
    }
    return { r: rr * 255, g: gg * 255, b: bb * 255 };
  }

  function layerColors(layer) {
    const f = hexToRgb(opt.from || layer.colorFrom);
    const t = hexToRgb(opt.to || layer.colorTo);
    const cycle = (opt.hue && layer.hueCycle) ? hueAngle : 0;
    return { from: shift(f, cycle), to: shift(t, cycle) };
  }

  /* ---------- background ---------- */
  function drawBackground(c, w, h, bg) {
    const a = (bg.angle || 90) * Math.PI / 180;
    const dx = Math.cos(a), dy = Math.sin(a);
    const grad = c.createLinearGradient(w / 2 - dx * w / 2, h / 2 - dy * h / 2,
                                        w / 2 + dx * w / 2, h / 2 + dy * h / 2);
    grad.addColorStop(0, opt.bg || bg.from);
    grad.addColorStop(1, bg.to);
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);
  }

  function drawArt(c, w, h, art) {
    if (!opt.art || !art || art.shape === 'none') return;
    const size = Math.min(w, h) * art.scale;
    const cx = w / 2, cy = h / 2;
    c.save();
    if (art.shape === 'full') {
      // cover the screen with the album art, dimmed, so it reads as a backdrop
      const srcImg = artBackdrop || artImage;
      if (srcImg) {
        c.globalAlpha = 1;
        const s = Math.max(w / srcImg.width, h / srcImg.height);
        try { c.filter = 'blur(' + Math.round(14 * (art.blur || 1)) + 'px)'; } catch (e) {}
        c.drawImage(srcImg, cx - srcImg.width * s / 2, cy - srcImg.height * s / 2,
                    srcImg.width * s, srcImg.height * s);
        try { c.filter = 'none'; } catch (e) {}
      }
      c.globalCompositeOperation = 'multiply';
      c.globalAlpha = art.dim === undefined ? 0.7 : art.dim;
      drawBackground(c, w, h, { from: '#000000', to: '#000000', angle: 0 });
      c.globalCompositeOperation = 'source-over';
    } else {
      c.globalCompositeOperation = 'lighter';
      if (art.glow > 0) {
        const glowR = size * (0.75 + 0.5 * art.glow + 0.12 * beatPulse);
        const rg = c.createRadialGradient(cx, cy, size * 0.25, cx, cy, glowR);
        rg.addColorStop(0, 'rgba(120,180,255,0.28)');
        rg.addColorStop(0.5, 'rgba(60,110,220,0.10)');
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = rg;
        c.beginPath(); c.arc(cx, cy, glowR, 0, Math.PI * 2); c.fill();
      }
      c.globalCompositeOperation = 'source-over';
      c.save();
      c.beginPath();
      if (art.shape === 'polygon') {
        const sides = art.sides || 6;
        for (let i = 0; i <= sides; i++) {
          const a = (i / sides) * Math.PI * 2 - Math.PI / 2;
          const x = cx + Math.cos(a) * size / 2, y = cy + Math.sin(a) * size / 2;
          i ? c.lineTo(x, y) : c.moveTo(x, y);
        }
      } else {
        c.arc(cx, cy, size / 2, 0, Math.PI * 2);
      }
      c.closePath(); c.clip();
      if (artImage) {
        const s = Math.max(size / artImage.width, size / artImage.height);
        if (art.bright) { try { c.filter = 'brightness(' + art.bright + ') saturate(1.15)'; } catch (e) {} }
        c.drawImage(artImage, cx - artImage.width * s / 2, cy - artImage.height * s / 2,
                    artImage.width * s, artImage.height * s);
        try { c.filter = 'none'; } catch (e) {}
      } else {
        const rg = c.createRadialGradient(cx - size * 0.2, cy - size * 0.2, size * 0.05, cx, cy, size * 0.7);
        rg.addColorStop(0, 'rgba(255,255,255,0.30)');
        rg.addColorStop(1, 'rgba(255,255,255,0.06)');
        c.fillStyle = rg; c.fillRect(cx - size / 2, cy - size / 2, size, size);
      }
      c.restore();
      // soft edge
      if (art.edge === false) { c.restore(); return; }
      c.strokeStyle = 'rgba(255,255,255,0.10)';
      c.lineWidth = Math.max(1, size * 0.006);
      c.beginPath();
      if (art.shape === 'polygon') {
        const sides = art.sides || 6;
        for (let i = 0; i <= sides; i++) {
          const a = (i / sides) * Math.PI * 2 - Math.PI / 2;
          const x = cx + Math.cos(a) * size / 2, y = cy + Math.sin(a) * size / 2;
          i ? c.lineTo(x, y) : c.moveTo(x, y);
        }
        c.closePath();
      } else c.arc(cx, cy, size / 2, 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();
  }

  function setArt(img, backdrop) { artImage = img; if (backdrop !== undefined) artBackdrop = backdrop; }

  /* bars, particles, text and the frame loop are appended below */

  /* ---------- bars ---------- */
  function lerpColor(a, b, t) {
    return { r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t };
  }

  function sampleBand(arr, i, count) {
    const pos = (i / count) * (arr.length - 1);
    const i0 = Math.floor(pos), f = pos - i0;
    const v1 = arr[Math.min(arr.length - 1, i0 + 1)] || 0;
    return arr[i0] * (1 - f) + v1 * f;
  }

  function barPoints(layer) {
    const pts = [];
    const n = layer.count || 64;
    const rot = (layer.rotation || 0) * Math.PI / 180;
    const minDim = Math.min(W, H);
    if (layer.shape === 'circle') {
      const rx = (layer.scaleX || 0.4) * 0.5 * minDim;
      const ry = (layer.scaleY || 0.4) * 0.5 * minDim;
      const cx = W * (layer.cx === undefined ? 0.5 : layer.cx);
      const cy = H * (layer.cy === undefined ? 0.5 : layer.cy);
      const seg = (2 * Math.PI * Math.min(rx, ry)) / n;
      for (let i = 0; i < n; i++) {
        const a = rot + (i / n) * Math.PI * 2;
        const x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
        let nx = Math.cos(a) / Math.max(1, rx), ny = Math.sin(a) / Math.max(1, ry);
        const l = Math.hypot(nx, ny) || 1;
        pts.push({ x, y, dx: nx / l, dy: ny / l, seg });
      }
      return pts;
    }
    if (layer.shape === 'polygon') {
      const sides = layer.sides || 6;
      const r = (layer.scaleX || 0.6) * 0.5 * minDim;
      const cx = W * (layer.cx === undefined ? 0.5 : layer.cx);
      const cy = H * (layer.cy === undefined ? 0.5 : layer.cy);
      const verts = [];
      for (let i = 0; i < sides; i++) {
        const a = rot - Math.PI / 2 + (i / sides) * Math.PI * 2;
        verts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
      }
      let perim = 0;
      const edges = [];
      for (let i = 0; i < sides; i++) {
        const p = verts[i], q = verts[(i + 1) % sides];
        const len = Math.hypot(q.x - p.x, q.y - p.y);
        edges.push({ p, q, len }); perim += len;
      }
      let made = 0;
      edges.forEach((e, ei) => {
        const k = Math.max(1, Math.round((e.len / perim) * n));
        const mx = (e.p.x + e.q.x) / 2 - cx, my = (e.p.y + e.q.y) / 2 - cy;
        const ml = Math.hypot(mx, my) || 1;
        for (let i = 0; i < k && made < n; i++, made++) {
          const t = (i + 0.5) / k;
          pts.push({ x: e.p.x + (e.q.x - e.p.x) * t, y: e.p.y + (e.q.y - e.p.y) * t,
                     dx: mx / ml, dy: my / ml, seg: e.len / k });
        }
      });
      return pts;
    }
    // straight line (bottom or centre baseline)
    const baseY = (layer.baseline === undefined ? 0.86 : layer.baseline) * H;
    const lineShift = (layer.cx === undefined ? 0 : (layer.cx - 0.5)) * W;
    const dir = (layer.scaleY === undefined || layer.scaleY >= 0) ? -1 : 1;
    const seg = W / n;
    for (let i = 0; i < n; i++) {
      pts.push({ x: (i + 0.5) / n * W + lineShift, y: baseY, dx: 0, dy: dir, seg });
    }
    return pts;
  }

  function drawBarLayer(c, layer, data, colorA, colorB, offsetX, offsetY, forceColor) {
    const pts = barPoints(layer);
    const minDim = Math.min(W, H);
    const baseLen = layer.shape === 'line' ? H * 0.42 : minDim * 0.34;
    const gscale = (layer.gap === undefined ? opt.gap : layer.gap);
    const wscale = (layer.thickness || 1) * opt.width;
    const rgbSplit = preset.effects && preset.effects.rgb > 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      let v = sampleBand(data, i, pts.length);
      if (layer.smooth) {
        const n = pts.length, k = layer.smooth;
        let acc = 0, wsum = 0;
        for (let j = -k; j <= k; j++) {
          const w = 1 - Math.abs(j) / (k + 1);
          acc += sampleBand(data, (i + j + n) % n, n) * w;
          wsum += w;
        }
        v = acc / wsum;
      }
      if (layer.curve) v = Math.pow(Math.max(0, v), layer.curve);
      const len = (layer.minH + v * (layer.maxH - layer.minH)) * baseLen;
      if (len <= 0.2) continue;
      const width = Math.max(1, p.seg * (1 - gscale) * wscale);
      const col = forceColor ? forceColor : lerpColor(colorA, colorB, i / Math.max(1, pts.length - 1));
      const alpha = layer.alpha === undefined ? 1 : layer.alpha;
      const ex = p.x + offsetX, ey = p.y + offsetY;
      c.save();
      c.globalCompositeOperation = layer.blend === 'add' ? 'lighter' : 'source-over';
      if (layer.style === 'line') {
        c.strokeStyle = rgbStr(col, alpha);
        c.lineWidth = Math.max(1, width * 0.55);
        c.lineCap = 'round';
        c.beginPath(); c.moveTo(ex, ey); c.lineTo(ex + p.dx * len, ey + p.dy * len); c.stroke();
      } else if (layer.style === 'round') {
        c.strokeStyle = rgbStr(col, alpha);
        c.lineWidth = width;
        c.lineCap = 'round';
        c.beginPath(); c.moveTo(ex, ey); c.lineTo(ex + p.dx * len, ey + p.dy * len); c.stroke();
      } else if (layer.style === 'sharp') {
        const ang = Math.atan2(p.dy, p.dx);
        c.translate(ex, ey); c.rotate(ang);
        c.fillStyle = rgbStr(col, alpha);
        c.beginPath();
        c.moveTo(0, -width / 2); c.lineTo(len, 0); c.lineTo(0, width / 2);
        c.closePath(); c.fill();
      } else {
        const ang = Math.atan2(p.dy, p.dx);
        c.translate(ex, ey); c.rotate(ang);
        c.fillStyle = rgbStr(col, alpha);
        c.fillRect(0, -width / 2, len, width);
      }
      c.restore();
    }
  }

  function splinePoints(layer, data) {
    const n = layer.count || 20;
    const md = Math.min(W, H);
    const cx = W * (layer.cx === undefined ? 0.5 : layer.cx);
    const cy = H * (layer.cy === undefined ? 0.5 : layer.cy);
    const base = (layer.scaleX || 0.6) * 0.5 * md;
    const lowN = Math.max(4, Math.floor(data.length * (layer.lowFrac || 0.35)));
    const pts = [];
    for (let i = 0; i < n; i++) {
      const pos = (i / n) * (lowN - 1);
      const i0 = Math.floor(pos), f = pos - i0;
      const v0 = data[i0] || 0, v1 = data[Math.min(lowN - 1, i0 + 1)] || 0;
      let v = v0 * (1 - f) + v1 * f;
      if (layer.curve) v = Math.pow(Math.max(0, v), layer.curve);
      const minH = layer.minH || 0, maxH = layer.maxH === undefined ? 0.2 : layer.maxH;
      const r = base * (1 + minH + v * (maxH - minH));
      const a = (layer.rotation || 0) * Math.PI / 180 + (i / n) * Math.PI * 2 - Math.PI / 2;
      pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    }
    return pts;
  }

  function traceClosedSpline(c, pts) {
    const n = pts.length;
    c.beginPath();
    const last = pts[n - 1];
    c.moveTo((last.x + pts[0].x) / 2, (last.y + pts[0].y) / 2);
    for (let i = 0; i < n; i++) {
      const p = pts[i], nx = pts[(i + 1) % n];
      c.quadraticCurveTo(p.x, p.y, (p.x + nx.x) / 2, (p.y + nx.y) / 2);
    }
    c.closePath();
  }

  function drawSplineLayer(c, layer, data, forceColor) {
    const pts = splinePoints(layer, data);
    const md = Math.min(W, H);
    const base = (layer.scaleX || 0.6) * 0.5 * md;
    const width = Math.max(2, md * 0.011 * (layer.thickness || 1));
    const cols = layerColors(layer);
    const col = forceColor || { r: (cols.from.r + cols.to.r) / 2, g: (cols.from.g + cols.to.g) / 2, b: (cols.from.b + cols.to.b) / 2 };
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.lineCap = 'round';
    c.lineJoin = 'round';
    traceClosedSpline(c, pts);
    c.strokeStyle = rgbStr(col, layer.alpha === undefined ? 1 : layer.alpha);
    c.lineWidth = width;
    c.stroke();
    if (layer.core) {
      c.strokeStyle = rgbStr({ r: 255, g: 255, b: 255 }, layer.core.alpha === undefined ? 0.85 : layer.core.alpha);
      c.lineWidth = width * (layer.core.width || 0.35);
      c.stroke();
    }
    c.restore();
  }

  function drawLayer(c, layer, data, forceColor) {
    if (layer.style === 'spline') drawSplineLayer(c, layer, data, forceColor);
    else drawBarLayer(c, layer, data, layerColors(layer).from, layerColors(layer).to, 0, 0, forceColor);
  }

  function drawBars(c, scaleFactor) {
    (preset.bars || []).forEach(layer => {
      const cols = layerColors(layer);
      const rgb = preset.effects && preset.effects.rgb;
      if (rgb > 0) {
        const off = (2 + 9 * rgb) * beatPulse + 2.5 * rgb;
        drawBarLayer(c, layer, smoothBands, cols.from, cols.to, -off, 0, { r: 255, g: 30, b: 60 });
        drawBarLayer(c, layer, smoothBands, cols.from, cols.to, off, 0, { r: 0, g: 220, b: 255 });
        drawBarLayer(c, layer, smoothBands, cols.from, cols.to, 0, 0);
      } else {
        drawBarLayer(c, layer, smoothBands, cols.from, cols.to, 0, 0);
      }
    });
  }

  /* ---------- particles ---------- */
  function updateParticles(dt, spec) {
    const want = Math.round(spec.count || 0);
    while (particles.length < want) {
      particles.push({
        x: Math.random(), y: spec.area === 'line' ? 0.5 + (Math.random() - 0.5) * 0.04 : Math.random(),
        vx: (Math.random() - 0.5) * spec.speed, vy: (Math.random() - 0.5) * spec.speed - (spec.gravity < 0 ? 0 : 0),
        age: Math.random() * spec.life, life: spec.life * (0.6 + Math.random() * 0.8),
        size: (0.4 + Math.random() * 1.2) * (spec.size || 2)
      });
    }
    if (particles.length > want) particles.length = want;
    for (const p of particles) {
      p.age += dt;
      p.vy += (spec.gravity || 0) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.age > p.life || p.y < -0.05 || p.y > 1.05 || p.x < -0.05 || p.x > 1.05) {
        p.age = 0;
        p.x = spec.area === 'line' ? 0.5 + (Math.random() - 0.5) * 0.04 : Math.random();
        p.y = spec.area === 'line' ? 0.5 : Math.random();
        p.vx = (Math.random() - 0.5) * spec.speed;
        p.vy = (Math.random() - 0.5) * spec.speed;
      }
    }
  }

  function drawParticles(c, spec) {
    const a = hexToRgb(spec.colorFrom), b = hexToRgb(spec.colorTo);
    const minDim = Math.min(W, H);
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const p of particles) {
      const t = Math.min(1, p.age / p.life);
      const fade = Math.sin(Math.PI * t) * (spec.alpha || 0.5);
      if (fade <= 0.005) continue;
      const col = lerpColor(a, b, t);
      const r = Math.max(0.6, p.size * minDim * 0.0016 * (0.6 + 0.6 * beatPulse));
      const grd = c.createRadialGradient(p.x * W, p.y * H, 0, p.x * W, p.y * H, r * 3);
      grd.addColorStop(0, rgbStr(col, fade));
      grd.addColorStop(1, rgbStr(col, 0));
      c.fillStyle = grd;
      c.beginPath(); c.arc(p.x * W, p.y * H, r * 3, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }

  /* ---------- text ---------- */
  function fmtTime(t) {
    if (!isFinite(t) || t < 0) t = 0;
    const m = Math.floor(t / 60), s = Math.floor(t % 60);
    return m + ':' + (s < 10 ? '0' + s : s);
  }

  function drawText(c, mode) {
    if (!mode || mode === 'none') return;
    const meta = AudioEngine.meta;
    const artist = meta.artist || '', title = meta.title || '';
    c.save();
    c.textBaseline = 'middle';
    if (mode === 'big') {
      c.textAlign = 'center';
      c.fillStyle = 'rgba(255,255,255,0.95)';
      c.font = '600 ' + Math.round(Math.min(W, H) * 0.055) + 'px -apple-system,"Segoe UI",Roboto,sans-serif';
      c.fillText(artist || title, W / 2, H * 0.40, W * 0.86);
      c.fillStyle = 'rgba(255,255,255,0.55)';
      c.font = '400 ' + Math.round(Math.min(W, H) * 0.03) + 'px -apple-system,"Segoe UI",Roboto,sans-serif';
      c.fillText(artist ? title : '', W / 2, H * 0.40 + Math.min(W, H) * 0.055, W * 0.8);
    } else if (mode === 'clock') {
      const d = new Date();
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      c.textAlign = 'center';
      c.fillStyle = 'rgba(255,255,255,0.94)';
      c.font = '200 ' + Math.round(Math.min(W, H) * 0.13) + 'px -apple-system,"Segoe UI",Roboto,sans-serif';
      c.fillText(hh + ':' + mm, W / 2, H * 0.46);
      c.fillStyle = 'rgba(255,255,255,0.45)';
      c.font = '500 ' + Math.round(Math.min(W, H) * 0.022) + 'px -apple-system,"Segoe UI",Roboto,sans-serif';
      c.fillText((artist || '') + (title ? '  ·  ' + title : ''), W / 2, H * 0.46 + Math.min(W, H) * 0.10, W * 0.86);
    } else if (mode === 'time') {
      c.textAlign = 'center';
      c.fillStyle = 'rgba(255,255,255,0.9)';
      c.font = '300 ' + Math.round(Math.min(W, H) * 0.09) + 'px ui-monospace,Menlo,monospace';
      c.fillText(fmtTime(AudioEngine.currentTime()), W / 2, H / 2);
    } else {
      c.textAlign = 'left';
      c.fillStyle = 'rgba(255,255,255,0.78)';
      c.font = '600 ' + Math.round(Math.min(W, H) * 0.032) + 'px -apple-system,"Segoe UI",Roboto,sans-serif';
      c.fillText(artist || title, W * 0.07, H * 0.66, W * 0.86);
      c.fillStyle = 'rgba(255,255,255,0.42)';
      c.font = '400 ' + Math.round(Math.min(W, H) * 0.024) + 'px -apple-system,"Segoe UI",Roboto,sans-serif';
      c.fillText(artist ? title : '', W * 0.07, H * 0.66 + Math.min(W, H) * 0.036, W * 0.86);
    }
    c.restore();
  }

  /* ---------- editor elements ---------- */
  const imgCache = {};

  function elImage(el) {
    if (el.src) {
      if (!imgCache[el.src]) {
        const im = new Image();
        im.src = el.src;
        imgCache[el.src] = im;
      }
      return imgCache[el.src];
    }
    return artImage;
  }

  function drawElementImage(c, el) {
    const img = elImage(el);
    if (!img || !img.width) return;
    const size = Math.min(W, H) * (el.scale || 0.3);
    const cx = W * (el.x === undefined ? 0.5 : el.x);
    const cy = H * (el.y === undefined ? 0.5 : el.y);
    c.save();
    c.globalAlpha = el.opacity === undefined ? 1 : el.opacity;
    c.translate(cx, cy);
    if (el.rotation) c.rotate(el.rotation * Math.PI / 180);
    c.beginPath();
    if (el.shape === 'circle') c.arc(0, 0, size / 2, 0, Math.PI * 2);
    else c.rect(-size / 2, -size / 2, size, size);
    c.clip();
    c.drawImage(img, -size / 2, -size / 2, size, size);
    c.restore();
  }

  function textValue(el) {
    const meta = AudioEngine.meta || {};
    switch (el.mode) {
      case 'title': return meta.title || '';
      case 'artist': return meta.artist || '';
      case 'time': return fmtTime(AudioEngine.currentTime());
      case 'clock': {
        const d = new Date();
        return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
      }
      default: return el.text || '';
    }
  }

  function drawElementText(c, el) {
    const val = textValue(el);
    if (!val) return;
    const size = Math.min(W, H) * (el.size || 0.05);
    c.save();
    c.globalAlpha = el.opacity === undefined ? 1 : el.opacity;
    c.fillStyle = el.color || 'rgba(255,255,255,0.95)';
    c.font = (el.weight || 600) + ' ' + Math.round(size) + 'px ' + (el.font || '-apple-system,"Segoe UI",Roboto,sans-serif');
    c.textAlign = el.align || 'center';
    c.textBaseline = 'middle';
    c.fillText(val, W * (el.x === undefined ? 0.5 : el.x), H * (el.y === undefined ? 0.5 : el.y), W * 0.92);
    c.restore();
  }

  function drawElementParticles(c, el, dt) {
    if (!el._p) el._p = [];
    const spec = {
      count: el.count || 100, speed: el.speed === undefined ? 0.06 : el.speed,
      gravity: el.gravity || 0, life: el.life || 2.5, size: el.size || 2,
      area: el.area || 'rect', colorFrom: el.colorFrom || '#ffffff',
      colorTo: el.colorTo || '#2f7dff', alpha: el.opacity === undefined ? 0.5 : el.opacity
    };
    const saved = particles;
    particles = el._p;
    updateParticles(dt, spec);
    drawParticles(c, spec);
    particles = saved;
  }

  /* ---------- lens flare ---------- */
  function drawFlare(c, amount) {
    if (!amount) return;
    const ac = hexToRgb((preset && preset.accent) || '#bcd9ff');
    const tint = (a) => 'rgba(' + ac.r + ',' + ac.g + ',' + ac.b + ',' + a + ')';
    const cx = W / 2, cy = H * 0.46;
    const r = Math.min(W, H) * (0.26 + 0.07 * beatPulse);
    c.save();
    c.globalCompositeOperation = 'lighter';
    let gr = c.createRadialGradient(cx, cy, 0, cx, cy, r);
    gr.addColorStop(0, 'rgba(255,255,255,' + (0.42 * amount) + ')');
    gr.addColorStop(0.35, tint(0.2 * amount));
    gr.addColorStop(1, tint(0));
    c.fillStyle = gr;
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();
    c.save();
    c.translate(cx, cy); c.scale(5.5, 1);
    gr = c.createRadialGradient(0, 0, 0, 0, 0, r * 0.5);
    gr.addColorStop(0, 'rgba(255,255,255,' + (0.22 * amount) + ')');
    gr.addColorStop(1, tint(0));
    c.fillStyle = gr;
    c.beginPath(); c.arc(0, 0, r * 0.5, 0, Math.PI * 2); c.fill();
    c.restore();
    [[-1.1, 0.14], [-0.55, 0.09], [0.7, 0.12], [1.25, 0.07]].forEach(([k, sz]) => {
      const gx = cx + k * r * 1.1, gy = cy + k * r * 0.3;
      const grr = c.createRadialGradient(gx, gy, 0, gx, gy, r * sz * 2);
      grr.addColorStop(0, tint(0.14 * amount));
      grr.addColorStop(1, tint(0));
      c.fillStyle = grr;
      c.beginPath(); c.arc(gx, gy, r * sz * 2, 0, Math.PI * 2); c.fill();
    });
    c.restore();
  }

  /* ---------- frame ---------- */
  function setPreset(p) { preset = p || PRESETS[0]; particles.length = 0; }
  function setOptions(o) { Object.assign(opt, o || {}); }

  function frame(dt) {
    if (!g) return;
    clock += dt;
    const dur = AudioEngine.duration || 1;
    if (opt.hue) hueAngle = (AudioEngine.currentTime() / dur) * 720;
    beatPulse = AudioEngine.getBeat();

    const raw = AudioEngine.spectrum(160);
    let idle = AudioEngine.mode === 'none';
    try { if (!idle && AudioEngine.context.state !== 'running') idle = true; } catch (e) { idle = true; }
    const playing = AudioEngine.isPlaying();
    for (let i = 0; i < 160; i++) {
      if (idle) {
        raw[i] = 0.05 + 0.05 * (0.5 + 0.5 * Math.sin(clock * 1.1 + i * 0.33)) *
                 (0.6 + 0.4 * Math.sin(clock * 0.37 + i * 0.07));
      } else if (!playing) {
        raw[i] = raw[i] * 0.55;
      }
    }
    // bass weighting: the low bands drive the ring, the highs barely move it
    for (let i = 0; i < 160; i++) {
      const tilt = 1.95 - 1.65 * (i / 159);
      raw[i] = Math.min(1, raw[i] * tilt);
    }
    for (let i = 0; i < 160; i++) {
      const prev = smoothBands[i] || 0;
      const v = raw[i];
      smoothBands[i] = v > prev ? prev + (v - prev) * 0.65 : prev * opt.smooth + v * (1 - opt.smooth);
    }

    // never leave the ring a dead circle: if the analyser is silent (no track,
    // or a suspended audio context) drive it with a slow synthetic undulation
    let peak = 0;
    for (let i = 0; i < 160; i++) if (smoothBands[i] > peak) peak = smoothBands[i];
    window.__vipPeak = peak;
    if (peak < 0.06) {
      const t = clock || 0;
      for (let i = 0; i < 160; i++) {
        const a = (i / 160) * Math.PI * 2;
        const s = 0.30 + 0.18 * Math.sin(a * 3 + t * 0.85) + 0.11 * Math.sin(a * 5 - t * 1.25)
                       + 0.07 * Math.sin(a * 2 + t * 0.45);
        if (s > smoothBands[i]) smoothBands[i] = s;
      }
    }

    const fx = preset.effects || { motion: 0, rgb: 0, mirror: 'none' };
    const trail = Math.min(0.55, fx.motion * 0.55);

    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    if (trail > 0.02) {
      g.fillStyle = 'rgba(0,0,0,' + (1 - trail) + ')';
      g.fillRect(0, 0, W, H);
    }
    const bgc = { from: preset.bg.from, to: preset.bg.to, angle: preset.bg.angle };
    g.globalAlpha = trail > 0.02 ? Math.max(0.12, 1 - trail * 1.6) : 1;
    drawBackground(g, W, H, bgc);
    g.globalAlpha = 1;

    drawArt(g, W, H, preset.art);

    // bloom pass at low resolution, then add it back scaled up
    const bc = bloom.getContext('2d');
    bc.setTransform(1, 0, 0, 1, 0, 0);
    bc.clearRect(0, 0, bloom.width, bloom.height);
    bc.save();
    const sx = bloom.width / W, sy = bloom.height / H;
    bc.scale(sx, sy);
    const midCol = hexToRgb((preset.bars[0] || {}).colorTo || '#ffffff');
    (preset.bars || []).forEach(layer => {
      if (layer.style === 'spline') drawSplineLayer(bc, layer, smoothBands, midCol);
      else drawBarLayer(bc, layer, smoothBands, midCol, midCol, 0, 0, midCol);
    });
    bc.restore();
    if (opt.glow > 0.01) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = Math.min(1, opt.glow * 0.62);
      g.drawImage(bloom, 0, 0, W, H);
      g.restore();
    }

    (preset.elements || []).forEach(el => {
      if (el.type === 'image') drawElementImage(g, el);
      else if (el.type === 'particles') drawElementParticles(g, el, dt);
    });

    if (fx.flare) drawFlare(g, fx.flare * (0.75 + 0.5 * beatPulse));

    drawBars(g);

    if (preset.reflection) {
      const r = preset.reflection;
      const md = Math.min(W, H);
      const sc = snap.getContext('2d');
      sc.setTransform(1, 0, 0, 1, 0, 0);
      sc.clearRect(0, 0, W, H);
      sc.drawImage(cv, 0, 0);
      const srcH = md * (r.srcFrac || 0.34);
      const srcTop = H * 0.5 + md * 0.01;
      const dstH = srcH * (r.squash || 0.45);
      const dstTop = H * 0.5 + md * (r.gap || 0.30);
      const slices = 22;
      const sh = srcH / slices;
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < slices; i++) {
        const sy = srcTop + srcH - (i + 1) * sh;
        g.globalAlpha = (r.amount || 0.3) * (1 - i / slices);
        g.drawImage(snap, 0, sy, W, sh, 0, dstTop + i * (dstH / slices), W, dstH / slices);
      }
      g.restore();
    }

    if (preset.particles) { updateParticles(dt, preset.particles); drawParticles(g, preset.particles); }
    else if (particles.length) particles.length = 0;

    drawText(g, preset.text);
    (preset.elements || []).forEach(el => { if (el.type === 'text') drawElementText(g, el); });

    const mirrorMode = (fx.mirror && fx.mirror !== 'none') ? fx.mirror : (opt.mirror ? 'h' : 'none');
    if (mirrorMode !== 'none') {
      const sc = snap.getContext('2d');
      sc.clearRect(0, 0, W, H);
      sc.drawImage(cv, 0, 0);
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.55;
      if (mirrorMode === 'h' || mirrorMode === 'hv') {
        g.save(); g.translate(W, 0); g.scale(-1, 1); g.drawImage(snap, 0, 0); g.restore();
      }
      if (mirrorMode === 'v' || mirrorMode === 'hv') {
        g.save(); g.translate(0, H); g.scale(1, -1); g.drawImage(snap, 0, 0); g.restore();
      }
      g.restore();
    }

    // gentle vignette on top so the controls stay readable
    if (preset.bg.vignette) {
      const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.75);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(0,0,0,' + preset.bg.vignette + ')');
      g.fillStyle = vg;
      g.fillRect(0, 0, W, H);
    }
  }

  /* ---------- static thumbnail for the preset tiles ---------- */
  function drawPreview(canvas, p) {
    const savedPreset = preset, savedW = W, savedH = H, savedBloom = bloom, savedSnap = snap;
    preset = p;
    const c = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    W = w; H = h;
    bloom = make(Math.max(8, w * 0.3), Math.max(8, h * 0.3));
    snap = make(w, h);
    g = c;
    smoothBands = new Float32Array(160);
    for (let i = 0; i < 160; i++) {
      const x = i / 160;
      smoothBands[i] = 0.28 + 0.5 * Math.abs(Math.sin(i * 0.55)) * (1 - x * 0.55) + 0.18 * Math.sin(i * 0.19);
    }
    beatPulse = 0.4;
    hueAngle = 0;
    g.setTransform(1, 0, 0, 1, 0, 0);
    drawBackground(g, w, h, { from: p.bg.from, to: p.bg.to, angle: p.bg.angle });
    drawArt(g, w, h, p.art);
    const bc = bloom.getContext('2d');
    bc.clearRect(0, 0, bloom.width, bloom.height);
    bc.save(); bc.scale(bloom.width / w, bloom.height / h);
    const midCol = hexToRgb((p.bars[0] || {}).colorTo || '#ffffff');
    (p.bars || []).forEach(l => drawBarLayer(bc, l, smoothBands, midCol, midCol, 0, 0, midCol));
    bc.restore();
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5;
    g.drawImage(bloom, 0, 0, w, h); g.restore();
    drawBars(g);
    preset = savedPreset; W = savedW; H = savedH; bloom = savedBloom; snap = savedSnap;
    g = cv.getContext('2d', { alpha: false });
    smoothBands = new Float32Array(160);
  }

  function forceSize(w, h) {
    W = Math.max(2, Math.round(w)); H = Math.max(2, Math.round(h));
    if (!cv) return;
    cv.width = W; cv.height = H;
    bloom = make(W * 0.3, H * 0.3);
    bg2 = make(W * 0.25, H * 0.25);
    snap = make(W, H);
  }

  return { attach, resize, forceSize, setPreset, setOptions, setArt, frame, drawPreview,
           get preset() { return preset; }, get options() { return opt; } };
})();
