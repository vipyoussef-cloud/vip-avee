/* 𝐕𝐈𝐏 𝐏𝐥𝐚𝐲𝐞𝐫 - preset editor
   Edit the live preset: bar layers, text, images and particle fields, drag them on
   the canvas, change their properties, and save or load a preset as a .json file. */

const Editor = (() => {
  let work = null;       // working copy of the preset
  let sel = null;        // {kind, index}
  let dragging = false;

  const clone = o => JSON.parse(JSON.stringify(o));

  function $(id) { return document.getElementById(id); }

  function open() {
    work = clone(Visualizer.preset);
    if (!work.elements) work.elements = [];
    work.id = 'custom';
    work.name = 'CUSTOM';
    sel = { kind: 'bars', index: 0 };
    $('editor').classList.add('show');
    render();
    apply();
  }

  function close() {
    $('editor').classList.remove('show');
    // keep whatever was built as the live preset
    if (work) {
      work.id = 'custom';
      work.name = 'CUSTOM';
      Visualizer.setPreset(work);
      $('btn-preset').textContent = 'CUSTOM';
      $('app-sub').textContent = 'CUSTOM';
      try { localStorage.setItem('vp.custom', JSON.stringify(work)); } catch (e) {}
      try { localStorage.setItem('vp.preset', 'custom'); } catch (e) {}
    }
  }

  function apply() {
    if (!work) return;
    Visualizer.setPreset(work);
  }

  function target() {
    if (!sel) return null;
    if (sel.kind === 'bars') return work.bars[sel.index];
    if (sel.kind === 'element') return work.elements[sel.index];
    if (sel.kind === 'art') return work.art;
    if (sel.kind === 'bg') return work.bg;
    return null;
  }

  /* ---------- element list ---------- */
  function listItems() {
    const out = [{ kind: 'bg', label: 'الخلفية' }, { kind: 'art', label: 'الغلاف' }];
    (work.bars || []).forEach((b, i) => out.push({ kind: 'bars', index: i, label: 'بار ' + (i + 1) }));
    (work.elements || []).forEach((el, i) => {
      const names = { text: 'نص', image: 'صورة', particles: 'جزيئات' };
      out.push({ kind: 'element', index: i, label: (names[el.type] || el.type) + ' ' + (i + 1) });
    });
    if (work.particles) out.push({ kind: 'base-particles', label: 'جزيئات أساسية' });
    return out;
  }

  function renderList() {
    const box = $('ed-list');
    box.innerHTML = '';
    listItems().forEach(it => {
      const b = document.createElement('button');
      b.className = 'ed-item' + (sel && sel.kind === it.kind && sel.index === it.index ? ' on' : '');
      b.textContent = it.label;
      b.addEventListener('click', () => { sel = { kind: it.kind, index: it.index }; render(); });
      box.appendChild(b);
    });
  }

  /* ---------- property controls ---------- */
  function field(label, type, value, onChange, opts) {
    const wrap = document.createElement('label');
    wrap.className = 'ed-field';
    const span = document.createElement('span');
    span.textContent = label;
    wrap.appendChild(span);
    let input;
    if (type === 'select') {
      input = document.createElement('select');
      (opts || []).forEach(o => {
        const op = document.createElement('option');
        op.value = o;
        op.textContent = o;
        input.appendChild(op);
      });
      input.value = value;
      input.addEventListener('change', () => onChange(input.value));
    } else if (type === 'color') {
      input = document.createElement('input');
      input.type = 'color';
      input.value = value || '#ffffff';
      input.addEventListener('input', () => onChange(input.value));
    } else if (type === 'toggle') {
      input = document.createElement('button');
      input.className = 'switch' + (value ? ' on' : '');
      input.innerHTML = '<i></i>';
      input.addEventListener('click', () => {
        const v = !input.classList.contains('on');
        input.classList.toggle('on', v);
        onChange(v);
      });
    } else if (type === 'text') {
      input = document.createElement('input');
      input.type = 'text';
      input.value = value || '';
      input.addEventListener('input', () => onChange(input.value));
    } else {
      input = document.createElement('input');
      input.type = 'number';
      input.step = opts && opts.step ? opts.step : '0.01';
      if (opts && opts.min !== undefined) input.min = opts.min;
      if (opts && opts.max !== undefined) input.max = opts.max;
      input.value = value;
      input.addEventListener('input', () => onChange(parseFloat(input.value)));
    }
    wrap.appendChild(input);
    return wrap;
  }

  function renderProps() {
    const box = $('ed-props');
    box.innerHTML = '';
    const t = target();
    if (!t) return;

    const set = (key, val) => { t[key] = val; apply(); };

    if (sel.kind === 'bg') {
      box.append(
        field('لون 1', 'color', t.from, v => set('from', v)),
        field('لون 2', 'color', t.to, v => set('to', v)),
        field('زاوية', 'number', t.angle, v => set('angle', v), { min: 0, max: 360, step: 1 }),
        field('تعتيم الحواف', 'number', t.vignette, v => set('vignette', v), { min: 0, max: 1 })
      );
    } else if (sel.kind === 'art') {
      box.append(
        field('الشكل', 'select', t.shape, v => set('shape', v), ['none', 'circle', 'polygon', 'full']),
        field('الحجم', 'number', t.scale, v => set('scale', v), { min: 0, max: 2 }),
        field('الإضاءة', 'number', t.glow, v => set('glow', v), { min: 0, max: 2 }),
        field('التعتيم', 'number', t.dim, v => set('dim', v), { min: 0, max: 1 })
      );
    } else if (sel.kind === 'bars') {
      box.append(
        field('الشكل', 'select', t.shape, v => set('shape', v), ['circle', 'line', 'polygon']),
        field('النمط', 'select', t.style, v => set('style', v), ['bars', 'round', 'sharp', 'line']),
        field('العدد', 'number', t.count, v => set('count', Math.round(v)), { min: 4, max: 400, step: 1 }),
        field('العرض', 'number', t.thickness, v => set('thickness', v), { min: 0.1, max: 3 }),
        field('المسافة', 'number', t.gap, v => set('gap', v), { min: 0, max: 0.95 }),
        field('أقصر طول', 'number', t.minH, v => set('minH', v), { min: 0, max: 1 }),
        field('أطول طول', 'number', t.maxH, v => set('maxH', v), { min: 0, max: 2 }),
        field('الدوران', 'number', t.rotation || 0, v => set('rotation', v), { min: 0, max: 360, step: 1 }),
        field('الحجم الأفقي', 'number', t.scaleX, v => set('scaleX', v), { min: 0.05, max: 2 }),
        field('الحجم الرأسي', 'number', t.scaleY, v => set('scaleY', v), { min: -2, max: 2 }),
        field('اللون من', 'color', t.colorFrom, v => set('colorFrom', v)),
        field('اللون إلى', 'color', t.colorTo, v => set('colorTo', v)),
        field('تدوير اللون', 'toggle', !!t.hueCycle, v => set('hueCycle', v))
      );
    } else if (sel.kind === 'base-particles' && work.particles) {
      const p = work.particles;
      const setp = (k, v) => { p[k] = v; apply(); };
      box.append(
        field('العدد', 'number', p.count, v => setp('count', Math.round(v)), { min: 0, max: 3000, step: 1 }),
        field('السرعة', 'number', p.speed, v => setp('speed', v), { min: 0, max: 1 }),
        field('الحجم', 'number', p.size, v => setp('size', v), { min: 0.2, max: 12 }),
        field('العمر', 'number', p.life, v => setp('life', v), { min: 0.2, max: 12 }),
        field('اللون من', 'color', p.colorFrom, v => setp('colorFrom', v)),
        field('اللون إلى', 'color', p.colorTo, v => setp('colorTo', v)),
        field('الشفافية', 'number', p.alpha, v => setp('alpha', v), { min: 0, max: 1 })
      );
    } else if (sel.kind === 'element') {
      const el = work.elements[sel.index];
      const sete = (k, v) => { el[k] = v; apply(); };
      if (el.type === 'text') {
        box.append(
          field('المحتوى', 'select', el.mode || 'custom', v => sete('mode', v), ['custom', 'title', 'artist', 'clock', 'time']),
          field('النص', 'text', el.text || '', v => sete('text', v)),
          field('الحجم', 'number', el.size || 0.05, v => sete('size', v), { min: 0.01, max: 0.4 }),
          field('اللون', 'color', el.color, v => sete('color', v)),
          field('الشفافية', 'number', el.opacity === undefined ? 1 : el.opacity, v => sete('opacity', v), { min: 0, max: 1 }),
          field('المحاذاة', 'select', el.align || 'center', v => sete('align', v), ['left', 'center', 'right'])
        );
      } else if (el.type === 'image') {
        const pick = document.createElement('button');
        pick.className = 'row-btn';
        pick.textContent = el.src ? 'تغيير الصورة' : 'اختيار صورة';
        pick.addEventListener('click', () => { window.__edPickImage = idx => sete('src', idx); $('ed-img').click(); });
        box.append(
          field('الشكل', 'select', el.shape || 'rect', v => sete('shape', v), ['rect', 'circle']),
          field('الحجم', 'number', el.scale || 0.3, v => sete('scale', v), { min: 0.02, max: 2 }),
          field('الدوران', 'number', el.rotation || 0, v => sete('rotation', v), { min: -180, max: 180, step: 1 }),
          field('الشفافية', 'number', el.opacity === undefined ? 1 : el.opacity, v => sete('opacity', v), { min: 0, max: 1 }),
          pick
        );
      } else if (el.type === 'particles') {
        box.append(
          field('العدد', 'number', el.count || 100, v => sete('count', Math.round(v)), { min: 0, max: 3000, step: 1 }),
          field('السرعة', 'number', el.speed === undefined ? 0.06 : el.speed, v => sete('speed', v), { min: 0, max: 1 }),
          field('الحجم', 'number', el.size || 2, v => sete('size', v), { min: 0.2, max: 12 }),
          field('العمر', 'number', el.life || 2.5, v => sete('life', v), { min: 0.2, max: 12 }),
          field('اللون من', 'color', el.colorFrom, v => sete('colorFrom', v)),
          field('اللون إلى', 'color', el.colorTo, v => sete('colorTo', v))
        );
      }
      const del = document.createElement('button');
      del.className = 'row-btn';
      del.textContent = 'حذف العنصر';
      del.addEventListener('click', () => {
        work.elements.splice(sel.index, 1);
        sel = { kind: 'bars', index: 0 };
        apply(); render();
      });
      box.appendChild(del);
    }

    const hint = document.createElement('p');
    hint.className = 'hint';
    hint.textContent = 'اسحب على الشاشة لتحريك العنصر المحدد.';
    box.appendChild(hint);
  }

  function render() { renderList(); renderProps(); }

  function add(type) {
    if (!work.elements) work.elements = [];
    if (type === 'bars') {
      work.bars.push({ shape: 'circle', rotation: 0, scaleX: 0.5, scaleY: 0.5, count: 64,
        thickness: 1, gap: 0.25, minH: 0.01, maxH: 0.2, style: 'bars',
        colorFrom: '#ffffff', colorTo: '#38d0ff', hueCycle: false, alpha: 1 });
      sel = { kind: 'bars', index: work.bars.length - 1 };
    } else if (type === 'text') {
      work.elements.push({ type: 'text', mode: 'title', text: '𝐕𝐈𝐏', x: 0.5, y: 0.32,
        size: 0.06, color: '#ffffff', opacity: 1, align: 'center' });
      sel = { kind: 'element', index: work.elements.length - 1 };
    } else if (type === 'image') {
      work.elements.push({ type: 'image', src: null, x: 0.5, y: 0.5, scale: 0.3, rotation: 0, opacity: 1, shape: 'rect' });
      sel = { kind: 'element', index: work.elements.length - 1 };
    } else if (type === 'particles') {
      work.elements.push({ type: 'particles', count: 120, speed: 0.06, size: 2, life: 2.5,
        colorFrom: '#ffffff', colorTo: '#38d0ff', opacity: 0.55 });
      sel = { kind: 'element', index: work.elements.length - 1 };
    }
    apply(); render();
  }

  /* ---------- dragging on the canvas ---------- */
  function movable() {
    if (!sel) return null;
    if (sel.kind === 'element') {
      const el = work.elements[sel.index];
      return el && (el.type === 'text' || el.type === 'image') ? el : null;
    }
    if (sel.kind === 'bars') return work.bars[sel.index];
    if (sel.kind === 'art') return null;
    return null;
  }

  function bindDrag() {
    const cv = document.getElementById('vis');
    const move = e => {
      if (!dragging) return;
      const t = movable();
      if (!t) return;
      const r = cv.getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      if (sel.kind === 'bars') { t.cx = x; t.cy = y; }
      else { t.x = x; t.y = y; }
      apply();
    };
    cv.addEventListener('pointerdown', e => {
      if (!$('editor').classList.contains('show')) return;
      if (!movable()) return;
      dragging = true;
      cv.setPointerCapture(e.pointerId);
      move(e);
    });
    cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', () => { dragging = false; });
    cv.addEventListener('pointercancel', () => { dragging = false; });
  }

  /* ---------- save / load ---------- */
  function exportFile() {
    const data = JSON.stringify(work, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'vip-preset-' + (work.name || 'custom').toLowerCase() + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  async function importFile(file) {
    const text = await file.text();
    const data = JSON.parse(text);
    if (!data || !data.bars || !data.bg) throw new Error('bad preset');
    work = data;
    work.id = 'custom';
    work.name = 'CUSTOM';
    if (!work.elements) work.elements = [];
    sel = { kind: 'bars', index: 0 };
    apply(); render();
  }

  function init() {
    document.querySelectorAll('#editor [data-add]').forEach(b => {
      b.addEventListener('click', () => add(b.dataset.add));
    });
    $('ed-close').addEventListener('click', close);
    $('ed-export').addEventListener('click', exportFile);
    $('ed-import').addEventListener('click', () => $('ed-file').click());
    $('ed-file').addEventListener('change', async e => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try { await importFile(f); } catch (err) { alert('ملف غير صالح'); }
      e.target.value = '';
    });
    $('ed-img').addEventListener('change', async e => {
      const f = e.target.files && e.target.files[0];
      if (f) {
        const url = await new Promise(res => {
          const fr = new FileReader();
          fr.onload = () => res(fr.result);
          fr.readAsDataURL(f);
        });
        if (window.__edPickImage) window.__edPickImage(url);
        render();
      }
      e.target.value = '';
    });
    bindDrag();
  }

  return { open, close, init };
})();
