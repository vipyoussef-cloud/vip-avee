/* 𝐕𝐈𝐏 𝐏𝐥𝐚𝐲𝐞𝐫 - app wiring */

(() => {
  const $ = id => document.getElementById(id);
  const canvas = $('vis');
  const state = {
    presetId: localStorage.getItem('vp.preset') || 'green',
    shuffle: localStorage.getItem('vp.shuffle') === '1',
    opts: {
      width: parseFloat(localStorage.getItem('vp.width') || '1'),
      gap: parseFloat(localStorage.getItem('vp.gap') || '0.25'),
      glow: parseFloat(localStorage.getItem('vp.glow') || '1.35'),
      blur: 1, smooth: 0.72, mirror: false, hue: false, art: true,
      from: null, to: null, bg: null
    }
  };

  Visualizer.attach(canvas);
  Visualizer.setOptions(state.opts);

  /* ---------- cover art ---------- */
  function makeCover(text, accent, withLetter) {
    const c = document.createElement('canvas');
    c.width = c.height = 640;
    const x = c.getContext('2d');
    const a = accent || '#00acec';
    const grd = x.createRadialGradient(200, 170, 30, 320, 320, 520);
    grd.addColorStop(0, a);
    grd.addColorStop(0.45, '#101426');
    grd.addColorStop(1, '#04060d');
    x.fillStyle = grd;
    x.fillRect(0, 0, 640, 640);
    x.globalAlpha = 0.18;
    for (let i = 0; i < 26; i++) {
      x.beginPath();
      x.arc(320 + Math.cos(i * 2.1) * (60 + i * 9), 320 + Math.sin(i * 1.7) * (60 + i * 9), 2 + (i % 5) * 2.5, 0, Math.PI * 2);
      x.fillStyle = '#ffffff';
      x.fill();
    }
    x.globalAlpha = 1;
    if (withLetter !== false) {
      x.fillStyle = 'rgba(255,255,255,0.92)';
      x.font = '600 118px -apple-system,"Segoe UI",Roboto,sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      const letter = (Array.from((text || 'V').trim())[0] || 'V').toUpperCase();
      x.fillText(letter, 320, 330);
    } else {
      const g2 = x.createLinearGradient(0, 0, 640, 640);
      g2.addColorStop(0, 'rgba(255,255,255,0.10)');
      g2.addColorStop(0.5, 'rgba(255,255,255,0.02)');
      g2.addColorStop(1, 'rgba(255,255,255,0.12)');
      x.fillStyle = g2;
      x.fillRect(0, 0, 640, 640);
    }
    return c;
  }
  function setArtBoth(img) { Visualizer.setArt(img, img); }
  Visualizer.setArt(makeCover('V', '#00acec'), makeCover('V', '#00acec', false));

  // a cover the user picked wins over the one inside the file, and is remembered
  let manualCover = null;
  function loadStoredCover() {
    const data = localStorage.getItem('vp.cover');
    if (!data) return;
    const img = new Image();
    img.onload = () => { manualCover = CoverArt.fit(img, 900); setArtBoth(manualCover); };
    img.src = data;
  }
  function saveCover(canvas) {
    try { localStorage.setItem('vp.cover', canvas.toDataURL('image/jpeg', 0.82)); } catch (e) {}
  }

  /* ---------- presets ---------- */
  // a preset saved from the editor comes back as its own tile
  try {
    const saved = JSON.parse(localStorage.getItem('vp.custom') || 'null');
    if (saved && saved.bars && saved.bg) {
      saved.id = 'custom'; saved.name = 'CUSTOM';
      PRESETS.push(saved);
    }
  } catch (e) {}

  const grid = $('preset-grid');
  const tiles = {};
  PRESETS.forEach(p => {
    const b = document.createElement('button');
    b.className = 'preset-tile';
    b.dataset.id = p.id;
    const c = document.createElement('canvas');
    c.width = 260; c.height = 180;
    const label = document.createElement('span');
    label.textContent = p.name;
    b.appendChild(c); b.appendChild(label);
    b.addEventListener('click', () => { applyPreset(p.id); closeDrawer(); });
    grid.appendChild(b);
    tiles[p.id] = { el: b, canvas: c, drawn: false };
  });

  function paintThumb(id) {
    const t = tiles[id];
    if (!t || t.drawn) return;
    try { Visualizer.drawPreview(t.canvas, PRESET_BY_ID(id)); t.drawn = true; } catch (e) { console.warn(e); }
  }

  function applyPreset(id, keepColors) {
    const p = PRESET_BY_ID(id);
    state.presetId = id;
    localStorage.setItem('vp.preset', id);
    Visualizer.setPreset(p);
    if (!keepColors) { state.opts.from = null; state.opts.to = null; state.opts.bg = null; }
    Visualizer.setOptions(state.opts);
    document.documentElement.style.setProperty('--accent', p.accent);
    $('btn-preset').textContent = p.name;
    $('app-sub').textContent = p.name;
    Object.keys(tiles).forEach(k => tiles[k].el.classList.toggle('sel', k === id));
    $('c-from').value = state.opts.from || p.bars[0].colorFrom;
    $('c-to').value = state.opts.to || p.bars[0].colorTo;
    $('c-bg').value = state.opts.bg || p.bg.from;
    if (!tiles[id]) {
      const p2 = PRESET_BY_ID(id);
      const b = document.createElement('button');
      b.className = 'preset-tile';
      b.dataset.id = id;
      const c = document.createElement('canvas');
      c.width = 260; c.height = 180;
      const label = document.createElement('span');
      label.textContent = p2.name;
      b.appendChild(c); b.appendChild(label);
      b.addEventListener('click', () => { applyPreset(id); closeDrawer(); });
      grid.appendChild(b);
      tiles[id] = { el: b, canvas: c, drawn: false };
    }
    if (!tiles[id] || !tiles[id].drawn) paintThumb(id);
  }

  /* ---------- playback UI ---------- */
  const seek = $('seek'), fill = $('seek-fill'), knob = $('seek-knob');
  const tCur = $('t-cur'), tDur = $('t-dur');

  function fmt(t) {
    if (!isFinite(t) || t < 0) t = 0;
    const m = Math.floor(t / 60), s = Math.floor(t % 60);
    return m + ':' + (s < 10 ? '0' + s : s);
  }

  function paintTime() {
    const d = AudioEngine.duration || 0;
    const c = AudioEngine.currentTime() || 0;
    tCur.textContent = fmt(c);
    tDur.textContent = fmt(d);
    const p = d > 0 ? Math.min(1, c / d) : 0;
    fill.style.width = (p * 100) + '%';
    knob.style.left = (p * 100) + '%';
  }
  setInterval(paintTime, 200);

  let dragging = false;
  function seekFromEvent(e) {
    const r = seek.getBoundingClientRect();
    const x = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
    const p = Math.max(0, Math.min(1, x / r.width));
    AudioEngine.seek(p * (AudioEngine.duration || 0));
    paintTime();
  }
  seek.addEventListener('pointerdown', e => { dragging = true; seek.classList.add('dragging'); seek.setPointerCapture(e.pointerId); seekFromEvent(e); });
  seek.addEventListener('pointermove', e => { if (dragging) seekFromEvent(e); });
  seek.addEventListener('pointerup', e => { dragging = false; seek.classList.remove('dragging'); });
  seek.addEventListener('pointercancel', () => { dragging = false; seek.classList.remove('dragging'); });

  function paintPlayIcon() {
    const playing = AudioEngine.isPlaying();
    $('ic-play').classList.toggle('hide', playing);
    $('ic-pause').classList.toggle('hide', !playing);
  }
  $('btn-play').addEventListener('click', () => { AudioEngine.toggle(); setTimeout(paintPlayIcon, 30); });
  $('btn-prev').addEventListener('click', () => { goPrev(); });
  $('btn-next').addEventListener('click', () => { goNext(); });
  $('btn-loop').addEventListener('click', e => {
    const on = !e.currentTarget.classList.contains('on');
    e.currentTarget.classList.toggle('on', on);
    AudioEngine.setLoop(on);
  });
  $('btn-shuffle').addEventListener('click', e => {
    state.shuffle = !state.shuffle;
    e.currentTarget.classList.toggle('on', state.shuffle);
    localStorage.setItem('vp.shuffle', state.shuffle ? '1' : '0');
  });

  /* ---------- playlist ---------- */
  const plBox = $('playlist');

  function renderPlaylist() {
    plBox.innerHTML = '';
    if (!Playlist.items.length) {
      const d = document.createElement('div');
      d.className = 'pl-empty';
      d.textContent = 'لا يوجد ملفات في القائمة';
      plBox.appendChild(d);
      return;
    }
    Playlist.items.forEach((t, i) => {
      const row = document.createElement('div');
      row.className = 'pl-item' + (i === Playlist.current ? ' on' : '');
      const num = document.createElement('span'); num.className = 'pl-num'; num.textContent = i + 1;
      const nm = document.createElement('span'); nm.className = 'pl-name'; nm.textContent = t.title || t.name;
      const up = document.createElement('button'); up.className = 'pl-btn'; up.textContent = '↑'; up.setAttribute('aria-label', 'up');
      const dn = document.createElement('button'); dn.className = 'pl-btn'; dn.textContent = '↓'; dn.setAttribute('aria-label', 'down');
      const del = document.createElement('button'); del.className = 'pl-btn'; del.textContent = '×'; del.setAttribute('aria-label', 'remove');
      up.addEventListener('click', e => { e.stopPropagation(); Playlist.move(t.id, -1); });
      dn.addEventListener('click', e => { e.stopPropagation(); Playlist.move(t.id, 1); });
      del.addEventListener('click', e => { e.stopPropagation(); Playlist.remove(t.id); });
      row.addEventListener('click', () => { playIndex(i); closeDrawer(); });
      row.append(num, nm, up, dn, del);
      plBox.appendChild(row);
    });
  }

  async function playIndex(i, autoplay) {
    const t = Playlist.items[i];
    if (!t) return;
    await Playlist.setCurrent(i);
    let f = t.file;
    if (!(f instanceof File)) f = new File([f], (t.title || t.name) + '.mp3', { type: (f && f.type) || 'audio/mpeg' });
    try {
      const meta = await AudioEngine.loadFile(f);
      onTrack(Object.assign({}, meta, { title: meta.title || t.title, artist: meta.artist || t.artist }), f);
      if (autoplay !== false) AudioEngine.play();
      paintPlayIcon();
    } catch (e) { console.warn('track failed', e); }
  }

  function goNext() {
    if (!Playlist.items.length) return;
    playIndex(Playlist.nextIndex(state.shuffle));
  }
  function goPrev() {
    if (!Playlist.items.length) return;
    playIndex(Playlist.prevIndex());
  }

  Playlist.on('change', renderPlaylist);
  AudioEngine.on('ended', () => {
    if (Playlist.items.length > 1) goNext();
    else paintPlayIcon();
  });

  const filesInput = $('files');
  $('btn-add-files').addEventListener('click', () => { filesInput.value = ''; filesInput.click(); });
  filesInput.addEventListener('change', async () => {
    if (!filesInput.files || !filesInput.files.length) return;
    const added = await Playlist.addFiles(filesInput.files);
    if (added.length && Playlist.current < 0) playIndex(Playlist.items.length - added.length);
    else if (added.length && Playlist.items.length === added.length) playIndex(0);
  });
  $('btn-clear-list').addEventListener('click', () => Playlist.clear());

  Playlist.load().then(() => {
    renderPlaylist();
    if (Playlist.items.length && Playlist.current >= 0) {
      // bring the remembered track back into the player, without starting it
      playIndex(Playlist.current, false);
    }
  });

  /* ---------- file / demo ---------- */
  const fileInput = $('file');
  function openFile() { fileInput.value = ''; fileInput.click(); }
  $('btn-open').addEventListener('click', openFile);
  $('btn-open2').addEventListener('click', openFile);
  fileInput.addEventListener('change', async () => {
    const f = fileInput.files && fileInput.files[0];
    if (!f) return;
    try {
      const added = await Playlist.addFiles([f]);
      const idx = Playlist.items.findIndex(t => t.id === added[0].id);
      await playIndex(idx);
    } catch (err) { alert('تعذر فتح الملف'); }
  });

  async function startDemo() {
    AudioEngine.startDemo();
    onTrack(AudioEngine.meta, null);
    paintPlayIcon();
  }
  $('btn-demo').addEventListener('click', startDemo);
  $('btn-demo2').addEventListener('click', () => { startDemo(); closeDrawer(); });

  async function applyCover(file, meta) {
    if (manualCover) { setArtBoth(manualCover); return; }
    let img = null;
    if (file) { try { img = await CoverArt.fromBlob(file); } catch (e) { img = null; } }
    const art = img ? CoverArt.fit(img, 900) : makeCover(meta.title || 'V', PRESET_BY_ID(state.presetId).accent);
    setArtBoth(art);
    if (!img) {
      // keep the letterless backdrop for the generated cover so full-screen presets stay clean
      Visualizer.setArt(art, makeCover(meta.title || 'V', PRESET_BY_ID(state.presetId).accent, false));
    }
  }

  function onTrack(meta, file) {
    const em = $('empty');
    em.classList.add('gone');
    setTimeout(() => { em.style.display = 'none'; }, 420);
    $('song-title').textContent = meta.title || 'بدون عنوان';
    $('song-artist').textContent = meta.artist || '𝐕𝐈𝐏 𝐏𝐥𝐚𝐲𝐞𝐫';
    $('song-info').textContent = meta.info || '';
    const acc = PRESET_BY_ID(state.presetId).accent;
    applyCover(file, meta);
    paintTime();
  }

  // drag and drop anywhere
  window.addEventListener('dragover', e => e.preventDefault());
  window.addEventListener('drop', async e => {
    e.preventDefault();
    const fs = e.dataTransfer && e.dataTransfer.files;
    if (!fs || !fs.length) return;
    try {
      const added = await Playlist.addFiles(fs);
      const idx = Playlist.items.findIndex(t => t.id === added[0].id);
      await playIndex(idx);
    } catch (err) {}
  });

  /* ---------- drawer ---------- */
  const drawer = $('drawer'), drawerBg = $('drawer-bg');
  function openDrawer() {
    drawer.classList.add('open'); drawerBg.classList.add('show');
    drawer.setAttribute('aria-hidden', 'false');
    Object.keys(tiles).forEach(paintThumb);
  }
  function closeDrawer() {
    drawer.classList.remove('open'); drawerBg.classList.remove('show');
    drawer.setAttribute('aria-hidden', 'true');
  }
  $('btn-menu').addEventListener('click', openDrawer);
  $('btn-close').addEventListener('click', closeDrawer);
  drawerBg.addEventListener('click', closeDrawer);
  $('btn-preset').addEventListener('click', openDrawer);
  Editor.init();
  $('btn-editor').addEventListener('click', () => { closeDrawer(); Editor.open(); });

  /* ---------- colour + shape controls ---------- */
  const cFrom = $('c-from'), cTo = $('c-to'), cBg = $('c-bg');
  cFrom.addEventListener('input', () => { state.opts.from = cFrom.value; Visualizer.setOptions(state.opts); });
  cTo.addEventListener('input', () => { state.opts.to = cTo.value; Visualizer.setOptions(state.opts); });
  cBg.addEventListener('input', () => { state.opts.bg = cBg.value; Visualizer.setOptions(state.opts); });

  function bindSlider(id, key, label, digits) {
    const el = $(id), out = $(label);
    el.value = state.opts[key];
    out.textContent = Number(el.value).toFixed(digits);
    el.addEventListener('input', () => {
      state.opts[key] = parseFloat(el.value);
      out.textContent = state.opts[key].toFixed(digits);
      Visualizer.setOptions(state.opts);
      localStorage.setItem('vp.' + key, state.opts[key]);
    });
  }
  bindSlider('s-width', 'width', 'v-width', 2);
  bindSlider('s-gap', 'gap', 'v-gap', 2);
  bindSlider('s-glow', 'glow', 'v-glow', 2);
  bindSlider('s-blur', 'blur', 'v-blur', 1);
  bindSlider('s-smooth', 'smooth', 'v-smooth', 2);

  function bindSwitch(id, key) {
    const el = $(id);
    el.classList.toggle('on', !!state.opts[key]);
    el.setAttribute('aria-pressed', String(!!state.opts[key]));
    el.addEventListener('click', () => {
      state.opts[key] = !state.opts[key];
      el.classList.toggle('on', state.opts[key]);
      el.setAttribute('aria-pressed', String(state.opts[key]));
      Visualizer.setOptions(state.opts);
    });
  }
  const coverInput = $('cover-file');
  $('btn-cover').addEventListener('click', () => { coverInput.value = ''; coverInput.click(); });
  coverInput.addEventListener('change', async () => {
    const f = coverInput.files && coverInput.files[0];
    if (!f) return;
    try {
      const img = await CoverArt.fromImageFile(f);
      manualCover = CoverArt.fit(img, 900);
      setArtBoth(manualCover);
      saveCover(manualCover);
      closeDrawer();
    } catch (e) { alert('تعذر قراءة الصورة'); }
  });
  $('btn-cover-clear').addEventListener('click', () => {
    manualCover = null;
    localStorage.removeItem('vp.cover');
    const meta = AudioEngine.meta || {};
    const art = makeCover(meta.title || 'V', PRESET_BY_ID(state.presetId).accent);
    Visualizer.setArt(art, makeCover(meta.title || 'V', PRESET_BY_ID(state.presetId).accent, false));
    closeDrawer();
  });
  loadStoredCover();
  if (!manualCover) {
    const logo = new Image();
    logo.onload = () => {
      // the logo is the default centre art whatever the preset, and whatever
      // order the preset and the image happen to load in
      manualCover = logo;
      const black = document.createElement('canvas');
      black.width = black.height = 8;
      Visualizer.setArt(logo, black);
    };
    logo.src = 'assets/logo-ym.png';
  }

  bindSwitch('t-hue', 'hue');
  bindSwitch('t-art', 'art');
  bindSwitch('t-mirror', 'mirror');

  /* ---------- export ---------- */
  const modal = $('export-modal');
  function openExport() {
    modal.classList.add('show');
    $('e-start').value = Math.floor(AudioEngine.currentTime() || 0);
    const d = AudioEngine.duration || 0;
    if (d > 0) $('e-hint').textContent = 'مدة الأغنية ' + fmt(d) + ' — التصدير بيتم في الوقت الحقيقي (زي التسجيل)، خلي الشاشة مفتوحة.';
    closeDrawer();
  }
  $('btn-export').addEventListener('click', openExport);
  $('btn-export-close').addEventListener('click', () => modal.classList.remove('show'));
  $('btn-export-stop').addEventListener('click', () => VideoExport.stop());

  $('btn-export-go').addEventListener('click', async () => {
    const [w, h] = $('e-res').value.split('x').map(Number);
    const fps = Number($('e-fps').value);
    const bitrate = Number($('e-br').value);
    let dur = Number($('e-dur').value);
    const startAt = Math.max(0, Number($('e-start').value) || 0);
    if (dur === 0) dur = Math.max(1, (AudioEngine.duration || 30) - startAt);
    $('export-progress').classList.remove('hide');
    $('export-preview').classList.add('hide');
    $('export-download').classList.add('hide');
    $('export-status').textContent = 'جاري التصدير…';
    $('btn-export-go').disabled = true;
    $('btn-export-stop').classList.remove('hide');
    try {
      await VideoExport.start({
        width: w, height: h, fps, bitrate, duration: dur, startAt,
        onProgress: (p, elapsed) => {
          $('export-bar').style.width = (p * 100).toFixed(1) + '%';
          $('export-status').textContent = 'جاري التصدير… ' + Math.round(p * 100) + '% (' + fmt(elapsed) + ' / ' + fmt(dur) + ')';
        },
        onDone: (blob, ext) => {
          const url = URL.createObjectURL(blob);
          const name = 'vip-player-' + state.presetId + '-' + Date.now() + '.' + ext;
          const v = $('export-preview');
          v.src = url; v.classList.remove('hide');
          const a = $('export-download');
          a.href = url; a.download = name; a.textContent = 'تنزيل الفيديو (' + (blob.size / 1048576).toFixed(1) + ' MB · ' + ext + ')';
          a.classList.remove('hide');
          $('export-status').textContent = 'خلص التصدير.';
          $('btn-export-go').disabled = false;
          $('btn-export-stop').classList.add('hide');
        }
      });
    } catch (err) {
      $('export-status').textContent = 'التصدير مش متاح على المتصفح ده: ' + (err && err.message ? err.message : err);
      $('btn-export-go').disabled = false;
      $('btn-export-stop').classList.add('hide');
    }
  });

  /* ---------- render loop ---------- */
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.06, (now - last) / 1000);
    last = now;
    Visualizer.frame(dt);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  window.addEventListener('resize', () => { if (!VideoExport.running) Visualizer.resize(); });
  window.addEventListener('orientationchange', () => setTimeout(() => Visualizer.resize(), 300));

  const qs = new URLSearchParams(location.search);
  if (qs.get('p')) state.presetId = qs.get('p');
  $('btn-shuffle').classList.toggle('on', state.shuffle);
  applyPreset(state.presetId, true);

  // optional autostart for quick testing: ?demo, ?open=1, ?export=1
  if (qs.get('demo') !== null) setTimeout(() => { startDemo(); }, 400);
  if (qs.get('open')) setTimeout(openDrawer, 500);
  if (qs.get('export')) setTimeout(openExport, 500);
})();
