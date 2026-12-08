/* Film-Hitster – admin: redigera filmer, exportera clips.js, generera QR-koder. */
(function () {
  'use strict';
  const KEY = 'filmhitster_clips_v1';
  const $ = (id) => document.getElementById(id);
  let clips = load(), editing = null, qrObj = null, qrId = null;

  function load() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(s)) return s; } catch (e) {}
    return JSON.parse(JSON.stringify(window.CLIPS || []));
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(clips)); } catch (e) {} }

  /* "90", "1:30" eller "1:02:03" → sekunder (NaN vid fel) */
  function parseTime(v) {
    v = String(v).trim();
    if (/^\d+(\.\d+)?$/.test(v)) return parseFloat(v);
    const m = /^(?:(\d+):)?(\d+):(\d+(?:\.\d+)?)$/.exec(v);
    return m ? (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + parseFloat(m[3]) : NaN;
  }
  function fmt(s) { s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

  /* Plocka ut 11-teckens video-ID ur vanliga YouTube-länkar */
  function ytId(v) {
    v = v.trim();
    if (/^[\w-]{11}$/.test(v)) return v;
    try {
      const u = new URL(v);
      if (u.hostname === 'youtu.be') return /^[\w-]{11}/.test(u.pathname.slice(1)) ? u.pathname.slice(1, 12) : null;
      const p = u.pathname.match(/\/(?:embed|shorts|live|v)\/([\w-]{11})/);
      if (p) return p[1];
      const q = u.searchParams.get('v');
      if (q && /^[\w-]{11}$/.test(q)) return q;
    } catch (e) {}
    return null;
  }
  function nextId() {
    let n = clips.reduce((m, c) => Math.max(m, parseInt(c.id, 10) || 0), 0) + 1;
    return String(n).padStart(3, '0');
  }
  function url(id) { return $('base').value.trim() + '?clip=' + encodeURIComponent(id); }

  function render() {
    const body = $('list'); body.textContent = '';
    clips.forEach((c) => {
      const tr = document.createElement('tr');
      [c.id, c.title, c.year, fmt(c.start) + '–' + fmt(c.end)].forEach((t) => { const td = document.createElement('td'); td.textContent = t; tr.appendChild(td); });
      const td = document.createElement('td'); td.className = 'acts';
      const add = (label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = label; b.onclick = fn; td.appendChild(b); };
      add('QR', () => showQr(c.id));
      add('Testa', () => window.open(url(c.id), '_blank', 'noopener'));
      add('Redigera', () => edit(c.id));
      add('Ta bort', () => { if (confirm('Ta bort ' + c.id + '?')) { clips = clips.filter((x) => x !== c); save(); render(); } });
      tr.appendChild(td); body.appendChild(tr);
    });
    $('fId').value = $('fId').value || nextId();
  }

  function edit(id) {
    const c = clips.find((x) => x.id === id); if (!c) return;
    editing = id;
    $('fId').value = c.id; $('fUrl').value = c.youtubeId; $('fStart').value = c.start; $('fEnd').value = c.end;
    $('fYear').value = c.year; $('fTitle').value = c.title; $('fAspect').value = c.aspect || '16:9';
    $('formTitle').textContent = 'Redigera ' + id; $('cancel').hidden = false;
    $('form').scrollIntoView({ behavior: 'smooth' });
  }
  function resetForm() {
    editing = null; $('form').reset(); $('fId').value = nextId();
    $('formTitle').textContent = 'Lägg till film'; $('cancel').hidden = true; $('err').textContent = '';
  }

  $('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const err = (t) => { $('err').textContent = t; };
    const id = $('fId').value.trim(), vid = ytId($('fUrl').value);
    const start = parseTime($('fStart').value), end = parseTime($('fEnd').value), year = parseInt($('fYear').value, 10);
    if (!/^[\w-]{1,32}$/.test(id)) return err('ID får bara innehålla bokstäver, siffror, - och _.');
    if (clips.some((c) => c.id === id && c.id !== editing)) return err('ID:t används redan.');
    if (!vid) return err('Kunde inte tolka YouTube-länken.');
    if (!isFinite(start) || !isFinite(end) || end <= start) return err('Tider ogiltiga: slut måste vara efter start.');
    if (!(year >= 1880 && year <= 2100)) return err('Ogiltigt årtal.');
    const rec = { id, youtubeId: vid, start, end, title: $('fTitle').value.trim(), year, aspect: $('fAspect').value };
    const i = clips.findIndex((c) => c.id === editing);
    if (i >= 0) clips[i] = rec; else clips.push(rec);
    save(); resetForm(); render(); showQr(id);
  });
  $('cancel').onclick = resetForm;

  function showQr(id) {
    qrId = id; $('qrCard').hidden = false; $('qr').textContent = '';
    $('qrTitle').textContent = 'QR-kod för ' + id; $('qrUrl').textContent = url(id);
    if (typeof QRCode === 'undefined') { $('qr').textContent = 'QR-biblioteket kunde inte laddas (offline?).'; return; }
    qrObj = new QRCode($('qr'), { text: url(id), width: 256, height: 256, correctLevel: QRCode.CorrectLevel.M });
    $('qrCard').scrollIntoView({ behavior: 'smooth' });
  }
  $('qrDl').onclick = () => {
    const c = $('qr').querySelector('canvas'); if (!c) return;
    const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = 'qr-' + qrId + '.png'; a.click();
  };

  function exportJs() {
    const txt = '/* Genererad av admin.html */\nwindow.CLIPS = ' + JSON.stringify(clips, null, 2) + ';\n';
    $('out').value = txt; return txt;
  }
  $('exp').onclick = exportJs;
  $('copy').onclick = () => { exportJs(); $('out').select(); (navigator.clipboard ? navigator.clipboard.writeText($('out').value) : Promise.resolve(document.execCommand('copy'))); };
  $('dl').onclick = () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportJs()], { type: 'text/javascript' }));
    a.download = 'clips.js'; a.click(); URL.revokeObjectURL(a.href);
  };
  $('reset').onclick = () => {
    if (!confirm('Kasta lokala ändringar och läs in clips.js på nytt?')) return;
    try { localStorage.removeItem(KEY); } catch (e) {}
    clips = JSON.parse(JSON.stringify(window.CLIPS || [])); resetForm(); render();
  };

  $('base').value = location.href.replace(/admin\.html.*$/, 'index.html');
  $('fId').value = nextId();
  render();
})();
