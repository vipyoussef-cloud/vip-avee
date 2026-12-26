/* 𝐕𝐈𝐏 𝐏𝐥𝐚𝐲𝐞𝐫 - video export
   Records the canvas plus the live audio output with MediaRecorder. MP4/H.264 is
   used when the browser can really encode it, otherwise WebM. Recording runs in
   real time, so the length of the segment is how long the export takes. */

const VideoExport = (() => {
  let rec = null, chunks = [], running = false, stopFlag = false;
  let raf = 0, stopTimer = 0;

  function candidates() {
    return [
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4;codecs=avc1.4D401E,mp4a.40.2',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm'
    ];
  }

  function pickMime() {
    if (typeof MediaRecorder === 'undefined') return null;
    for (const m of candidates()) {
      try { if (MediaRecorder.isTypeSupported(m)) return m; } catch (e) {}
    }
    return '';
  }

  function supported() { return typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream; }

  function makeRecorder(stream, settings) {
    // isTypeSupported can lie, so a codec is only accepted if the recorder builds
    const tries = [];
    for (const m of candidates()) {
      try { if (MediaRecorder.isTypeSupported(m)) tries.push(m); } catch (e) {}
    }
    tries.push('video/webm;codecs=vp8,opus', 'video/webm', '');
    let lastErr = null;
    for (const m of tries) {
      try {
        return m ? new MediaRecorder(stream, Object.assign({}, settings, { mimeType: m }))
                 : new MediaRecorder(stream, settings);
      } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('التسجيل غير مدعوم على المتصفح ده');
  }

  function stop() {
    stopFlag = true;
    if (rec && rec.state !== 'inactive') {
      try { rec.stop(); } catch (e) {}
    }
    cancelAnimationFrame(raf);
    clearTimeout(stopTimer);
  }

  async function start(opts) {
    if (running) return { busy: true };
    if (!supported()) throw new Error('المتصفح لا يدعم التسجيل');
    const { width, height, fps, bitrate, duration, startAt, onProgress, onDone, onError } = opts;

    running = true;
    stopFlag = false;
    chunks = [];

    try {
      AudioEngine.resume();
      Visualizer.forceSize(width, height);

      const canvas = document.getElementById('vis');
      const vStream = canvas.captureStream(fps);
      const aStream = AudioEngine.recordingStream;
      const stream = new MediaStream([
        ...vStream.getVideoTracks(),
        ...aStream.getAudioTracks()
      ]);

      rec = makeRecorder(stream, {
        videoBitsPerSecond: Math.round(bitrate * 1e6),
        audioBitsPerSecond: 160000
      });

      const startTime = performance.now();
      const total = duration > 0 ? duration : Math.max(1, AudioEngine.duration - startAt);

      rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onerror = e => {
        running = false;
        cancelAnimationFrame(raf);
        clearTimeout(stopTimer);
        if (onError) onError((e && e.error) || new Error('recorder error'));
      };
      rec.onstop = () => {
        try {
          cancelAnimationFrame(raf);
          clearTimeout(stopTimer);
          running = false;
          stream.getTracks().forEach(t => { if (t.kind === 'video') t.stop(); });
          Visualizer.forceSize(window.innerWidth * Math.min(2, window.devicePixelRatio || 1),
                               window.innerHeight * Math.min(2, window.devicePixelRatio || 1));
          Visualizer.resize();
          try { AudioEngine.pause(); } catch (e) {}
          const type = (rec.mimeType || 'video/webm').split(';')[0];
          const blob = new Blob(chunks, { type });
          const ext = type.indexOf('mp4') >= 0 ? 'mp4' : 'webm';
          if (onDone) onDone(blob, ext, total);
        } catch (err) {
          running = false;
          if (onError) onError(err);
        }
      };

      AudioEngine.seek(startAt);
      AudioEngine.play();
      rec.start(1000);

      // a real timer stops the recording, so a backgrounded tab cannot hang it
      stopTimer = setTimeout(() => { if (running) stop(); }, total * 1000 + 400);

      const tick = () => {
        if (!running) return;
        const elapsed = (performance.now() - startTime) / 1000;
        const p = Math.min(1, elapsed / total);
        if (onProgress) onProgress(p, elapsed);
        if (p >= 1 || stopFlag) { stop(); return; }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      return { mime: rec.mimeType || 'default' };
    } catch (err) {
      running = false;
      clearTimeout(stopTimer);
      cancelAnimationFrame(raf);
      try { Visualizer.resize(); } catch (e) {}
      if (onError) { onError(err); return { error: String(err) }; }
      throw err;
    }
  }

  return { start, stop, supported, pickMime, get running() { return running; } };
})();
