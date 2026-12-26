/* 𝐕𝐈𝐏 𝐏𝐥𝐚𝐲𝐞𝐫 - audio engine
   file playback through an <audio> element, one analyser feeding the visualizer,
   plus a synthesized demo loop so the visualizer can be tested without a file. */

const AudioEngine = (() => {
  let ctx = null, analyser = null, gain = null, recDest = null;
  let srcNode = null, el = null, elSource = null;
  let demoBuffer = null, demoNode = null;
  let mode = 'none';            // 'file' | 'demo'
  let freqData = null, timeData = null;
  let sampleRate = 44100, binHz = 5.86;
  let duration = 0, demoStartCtx = 0, demoOffset = 0;
  let meta = { title: '', artist: '', info: '' };
  let beat = 0, beatAvg = 0, lastBeat = 0, level = 0, peak = 0;
  const listeners = {};

  function on(evt, fn) { (listeners[evt] || (listeners[evt] = [])).push(fn); }
  function emit(evt, data) { (listeners[evt] || []).forEach(fn => fn(data)); }

  function ensure() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    analyser = ctx.createAnalyser();
    analyser.fftSize = 8192;
    analyser.smoothingTimeConstant = 0.72;
    analyser.minDecibels = -95;
    analyser.maxDecibels = -12;
    freqData = new Uint8Array(analyser.frequencyBinCount);
    timeData = new Uint8Array(analyser.fftSize);
    gain = ctx.createGain();
    gain.gain.value = 1;
    analyser.connect(gain);
    gain.connect(ctx.destination);
    recDest = ctx.createMediaStreamDestination();
    gain.connect(recDest);
    sampleRate = ctx.sampleRate;
    binHz = sampleRate / analyser.fftSize;
  }

  function resume() { ensure(); if (ctx.state === 'suspended') ctx.resume(); }

  function attachElement() {
    ensure();
    if (!el) {
    el = document.createElement('audio');
    el.preload = 'metadata';
    el.playsInline = true;
    el.crossOrigin = 'anonymous';
    el.addEventListener('ended', () => { emit('ended'); emit('state', isPlaying()); });
    el.addEventListener('play', () => emit('state', true));
    el.addEventListener('pause', () => emit('state', false));
    el.addEventListener('timeupdate', () => emit('time', el.currentTime));
    }
    // one media element source per element, ever - reusing the element across tracks
    if (!elSource) {
      elSource = ctx.createMediaElementSource(el);
      elSource.connect(analyser);
    }
  }

  async function loadFile(file) {
    resume(); attachElement();
    stopDemo();
    if (el.src) URL.revokeObjectURL(el.src);
    el.src = URL.createObjectURL(file);
    mode = 'file';
    await new Promise((res, rej) => {
      el.onloadedmetadata = () => res();
      el.onerror = () => rej(new Error('audio load failed'));
    });
    duration = el.duration || 0;
    const sr = sampleRate;
    const kbps = duration > 0 ? Math.round(file.size * 8 / duration / 1000) : 0;
    const name = (file.name || '').replace(/\.[a-z0-9]+$/i, '');
    const parts = name.split(' - ');
    meta = {
      title: parts.length > 1 ? parts[1].trim() : name,
      artist: parts.length > 1 ? parts[0].trim() : '𝐕𝐈𝐏 𝐏𝐥𝐚𝐲𝐞𝐫',
      info: (kbps ? kbps + ' kbps' : '— kbps') + ' · ' + Math.round(sr / 100) / 10 + ' kHz'
    };
    emit('track', Object.assign({ duration, file }, meta));
    return meta;
  }

  /* ---------- demo loop ---------- */
  function buildDemo() {
    if (demoBuffer) return demoBuffer;
    const sr = ctx.sampleRate, secs = 30, len = Math.floor(sr * secs);
    const buf = ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    const bpm = 124, beatLen = 60 / bpm, step = beatLen / 4;
    const kick = (t0, amp) => {
      const n = Math.floor(sr * 0.34), i0 = Math.floor(t0 * sr);
      for (let i = 0; i < n && i0 + i < len; i++) {
        const t = i / sr, env = Math.exp(-t * 15);
        const f = 48 + 95 * Math.exp(-t * 26);
        d[i0 + i] += Math.sin(2 * Math.PI * f * t) * env * amp;
      }
    };
    const hat = (t0, amp) => {
      const n = Math.floor(sr * 0.05), i0 = Math.floor(t0 * sr);
      for (let i = 0; i < n && i0 + i < len; i++) {
        const t = i / sr;
        d[i0 + i] += (Math.random() * 2 - 1) * Math.exp(-t * 70) * amp;
      }
    };
    const bass = (t0, dur, hz, amp) => {
      const n = Math.floor(sr * dur), i0 = Math.floor(t0 * sr);
      for (let i = 0; i < n && i0 + i < len; i++) {
        const t = i / sr;
        const env = Math.min(1, t * 40) * Math.exp(-t * 2.6);
        const ph = 2 * Math.PI * hz * t;
        d[i0 + i] += (Math.sin(ph) * 0.7 + Math.sin(ph * 2) * 0.22 + (Math.sin(ph * 3) * 0.1)) * env * amp;
      }
    };
    const lead = (t0, dur, hz, amp) => {
      const n = Math.floor(sr * dur), i0 = Math.floor(t0 * sr);
      for (let i = 0; i < n && i0 + i < len; i++) {
        const t = i / sr;
        const env = Math.min(1, t * 14) * Math.exp(-t * 3.2);
        const ph = 2 * Math.PI * hz * t;
        d[i0 + i] += (Math.sin(ph) * 0.55 + Math.sin(ph * 2.01) * 0.28 + Math.sin(ph * 3.02) * 0.12) * env * amp;
      }
    };
    const scale = [220, 246.94, 293.66, 329.63, 392, 440, 523.25];
    const stepsPerBar = 16, bars = Math.floor(secs / (beatLen * 4));
    for (let b = 0; b < bars; b++) {
      const t0 = b * beatLen * 4;
      for (let s = 0; s < stepsPerBar; s++) {
        const t = t0 + s * step;
        if (s % 4 === 0) kick(t, 0.95);
        if (s % 4 === 2) hat(t, 0.16);
        if (s % 2 === 1) hat(t, 0.07);
        if (s % 2 === 0) bass(t, step * 1.9, s % 8 === 0 ? 55 : 65.4, 0.42);
        if (s % 2 === 0) {
          const note = scale[(b * 3 + s) % scale.length];
          lead(t, step * 1.7, note, 0.2);
        }
        if (s === 6 || s === 14) lead(t, step * 2, scale[(b + s) % scale.length] * 2, 0.09);
      }
    }
    // gentle limiter
    let m = 0;
    for (let i = 0; i < len; i++) m = Math.max(m, Math.abs(d[i]));
    const k = m > 0.98 ? 0.98 / m : 1;
    for (let i = 0; i < len; i++) d[i] *= k;
    demoBuffer = buf;
    return buf;
  }

  function startDemo() {
    resume();
    const buf = buildDemo();
    if (demoNode) { try { demoNode.stop(); } catch (e) {} demoNode = null; }
    demoNode = ctx.createBufferSource();
    demoNode.buffer = buf;
    demoNode.loop = true;
    demoNode.connect(analyser);
    demoNode.start();
    mode = 'demo';
    demoStartCtx = ctx.currentTime;
    demoOffset = 0;
    duration = buf.duration;
    meta = { title: '𝐕𝐈𝐏 demo loop', artist: '𝐕𝐈𝐏 𝐏𝐥𝐚𝐲𝐞𝐫', info: '124 BPM · synth' };
    emit('track', Object.assign({ duration, file: null }, meta));
    emit('state', true);
  }

  function stopDemo() {
    if (demoNode) { try { demoNode.stop(); } catch (e) {} demoNode = null; }
    if (mode === 'demo') mode = 'none';
  }

  function play() {
    resume();
    if (mode === 'file') { el.play(); }
    else if (mode === 'demo') {
      if (!demoNode) startDemo();
      else { demoStartCtx = ctx.currentTime - demoOffset; emit('state', true); }
    }
  }
  function pause() {
    if (mode === 'file') el.pause();
    else if (mode === 'demo') { demoOffset = currentTime(); if (demoNode) { try { demoNode.stop(); } catch (e) {} demoNode = null; } emit('state', false); }
  }
  function toggle() { isPlaying() ? pause() : play(); }
  function isPlaying() {
    if (mode === 'file') return !!el && !el.paused && !el.ended;
    if (mode === 'demo') return !!demoNode;
    return false;
  }
  function currentTime() {
    if (mode === 'file') return el ? el.currentTime : 0;
    if (mode === 'demo' && demoNode) return (ctx.currentTime - demoStartCtx) % duration;
    return mode === 'demo' ? demoOffset : 0;
  }
  function seek(t) {
    t = Math.max(0, Math.min(duration - 0.05, t));
    if (mode === 'file') { el.currentTime = t; emit('time', t); }
    else if (mode === 'demo') {
      const wasPlaying = isPlaying();
      demoOffset = t;
      if (demoNode) { try { demoNode.stop(); } catch (e) {} demoNode = null; }
      if (wasPlaying) { demoNode = ctx.createBufferSource(); demoNode.buffer = demoBuffer; demoNode.loop = true; demoNode.connect(analyser); demoNode.start(0, t); demoStartCtx = ctx.currentTime - t; }
      emit('time', t);
    }
  }
  function setLoop(v) { if (el) el.loop = v; if (demoNode) demoNode.loop = v; }

  /* ---------- analysis ---------- */
  function spectrum(bands) {
    if (!analyser) return new Float32Array(bands);
    analyser.getByteFrequencyData(freqData);
    const out = new Float32Array(bands);
    const nyq = sampleRate / 2;
    const fMin = 32, fMax = Math.min(16000, nyq);
    const logMin = Math.log10(fMin), logMax = Math.log10(fMax);
    let sum = 0;
    for (let i = 0; i < bands; i++) {
      const f0 = Math.pow(10, logMin + (logMax - logMin) * (i / bands));
      const f1 = Math.pow(10, logMin + (logMax - logMin) * ((i + 1) / bands));
      let b0 = Math.max(1, Math.floor(f0 / binHz)), b1 = Math.max(b0 + 1, Math.ceil(f1 / binHz));
      let v = 0, n = 0;
      for (let b = b0; b < b1 && b < freqData.length; b++) { v += freqData[b]; n++; }
      v = n ? v / n / 255 : 0;
      // tilt: lift the quiet top end a little, like the original's spectrum view
      v = Math.pow(v, 0.86) * (0.82 + 0.32 * (i / bands));
      out[i] = Math.min(1, v);
      sum += v;
    }
    level = sum / bands;
    peak = Math.max(peak * 0.94, level);
    return out;
  }

  function waveform(points) {
    if (!analyser) return new Float32Array(points);
    analyser.getByteTimeDomainData(timeData);
    const out = new Float32Array(points);
    const step = Math.floor(timeData.length / points);
    for (let i = 0; i < points; i++) {
      let v = 0;
      for (let k = 0; k < step; k++) v += (timeData[i * step + k] - 128) / 128;
      out[i] = v / step;
    }
    return out;
  }

  function detectBeat() {
    if (!analyser) return 0;
    let e = 0, n = 0;
    const hi = Math.floor(150 / binHz);
    for (let b = 1; b < hi && b < freqData.length; b++) { e += freqData[b]; n++; }
    e = n ? e / n / 255 : 0;
    beatAvg = beatAvg ? beatAvg * 0.92 + e * 0.08 : e;
    const now = performance.now();
    if (e > Math.max(0.06, beatAvg * 1.32) && now - lastBeat > 170) {
      beat = 1; lastBeat = now;
    }
    beat *= 0.92;
    return beat;
  }

  function getBeat() { return beat; }
  function getLevel() { return level; }

  return {
    ensure, resume, loadFile, startDemo, stopDemo, play, pause, toggle, isPlaying,
    currentTime, seek, setLoop, spectrum, waveform, detectBeat, getBeat, getLevel,
    on, get duration() { return duration; }, get mode() { return mode; },
    get sampleRate() { return sampleRate; }, get meta() { return meta; },
    get recordingStream() { ensure(); return recDest.stream; },
    get context() { ensure(); return ctx; },
    get analyser() { ensure(); return analyser; }
  };
})();
