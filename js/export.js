/* 𝐕𝐈𝐏 𝐏𝐥𝐚𝐲𝐞𝐫 - video export
   Records the canvas plus the live audio output with MediaRecorder. MP4/H.264 is
   used when the browser can encode it, otherwise WebM. Recording runs in real time. */

const VideoExport = (() => {
  let rec = null, chunks = [], running = false, stopFlag = false;
  let raf = 0;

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

  function stop() {
    stopFlag = true;
    if (rec && rec.state !== 'inactive') rec.stop();
    cancelAnimationFrame(raf);
  }

  async function start(opts) {
    if (running) return;
    if (!supported()) throw new Error('المتصفح لا يدعم التسجيل');
    const mime = pickMime();
    const { width, height, fps, bitrate, duration, startAt, onProgress, onDone, onError } = opts;

    AudioEngine.resume();
    running = true; stopFlag = false; chunks = [];

    const prevCanvas = { w: document.getElementById('vis').width, h: document.getElementById('vis').height };
    Visualizer.forceSize(width, height);

    const canvas = document.getElementById('vis');
    const vStream = canvas.captureStream(fps);
    const aStream = AudioEngine.recordingStream;
    const stream = new MediaStream([
      ...vStream.getVideoTracks(),
      ...aStream.getAudioTracks()
    ]);

    const settings = { videoBitsPerSecond: Math.round(bitrate * 1e6), audioBitsPerSecond: 160000 };
    if (mime) settings.mimeType = mime;
    rec = new MediaRecorder(stream, settings);

    const startTime = performance.now();
    const total = duration > 0 ? duration : Math.max(1, AudioEngine.duration - startAt);

    AudioEngine.seek(startAt);
    AudioEngine.play();

    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      clearTimer();
      cancelAnimationFrame(raf);
      running = false;
      stream.getTracks().forEach(t => { if (t.kind === 'video') t.stop(); });
      Visualizer.forceSize(window.innerWidth * Math.min(2, devicePixelRatio || 1),
                           window.innerHeight * Math.min(2, devicePixelRatio || 1));
      Visualizer.resize();
      AudioEngine.pause();
      const type = (rec.mimeType || mime || 'video/webm').split(';')[0];
      const blob = new Blob(chunks, { type });
      const ext = type.indexOf('mp4') >= 0 ? 'mp4' : 'webm';
      if (onDone) onDone(blob, ext, total);
    };

    rec.start(1000);

    // a real timer stops the recording, so a backgrounded tab cannot hang it
    const stopTimer = setTimeout(() => { if (running) stop(); }, total * 1000 + 300);
    const clearTimer = () => clearTimeout(stopTimer);

    const tick = () => {
      if (!running) return;
      const elapsed = (performance.now() - startTime) / 1000;
      const p = Math.min(1, elapsed / total);
      if (onProgress) onProgress(p, elapsed);
      if (p >= 1 || stopFlag) { clearTimer(); stop(); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return { mime: mime || 'default' };
  }

  return { start, stop, supported, pickMime, get running() { return running; } };
})();
