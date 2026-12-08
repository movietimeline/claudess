/* Film-Hitster – spelsida. Läser ?clip=ID, laddar YouTube IFrame API och spelar start→slut. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const el = { stage: $('stage'), frame: $('frame'), cover: $('cover'), msg: $('msg'), start: $('startBtn'),
    replay: $('replayBtn'), answer: $('answerBtn'), ans: $('answer'), title: $('ansTitle'), year: $('ansYear'), notice: $('notice') };

  /* Svart remsa över spelarens titelfält. SHIELD_PERCENT = höjd i % av ramen (0 = av).
     SHIELD_SECONDS = hur länge efter uppspelningsstart den ligger kvar (0 = hela klippet). */
  const SHIELD_PERCENT = 14, SHIELD_SECONDS = 0;
  const shield = $('shield');
  shield.style.height = SHIELD_PERCENT + '%';
  shield.hidden = SHIELD_PERCENT === 0;
  let shieldTimer = null;

  let player = null, ready = false, poll = null, finished = false, started = false, ratio = 16 / 9, clip = null;

  /* ---------- Hjälpfunktioner ---------- */
  function showNotice(text) { el.stage.hidden = true; el.notice.textContent = text; el.notice.hidden = false; }
  function setCover(text, showBtn, btnLabel) {
    el.cover.classList.remove('hidden');
    el.msg.textContent = text || '';
    el.start.hidden = !showBtn;
    if (btnLabel) el.start.textContent = btnLabel;
  }
  function parseAspect(s) {
    const m = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(String(s || '16:9').trim());
    const r = m ? parseFloat(m[1]) / parseFloat(m[2]) : NaN;
    return r > 0.2 && r < 5 ? r : 16 / 9;
  }
  function validate(c) {
    return c && /^[\w-]{11}$/.test(c.youtubeId) && isFinite(c.start) && isFinite(c.end) &&
      c.start >= 0 && c.end > c.start && typeof c.title === 'string' && c.title && c.year;
  }

  /* Anpassa ramen efter klippets bildförhållande och skärmen – ingen beskärning, ingen sträckning */
  function fit() {
    const availW = el.stage.clientWidth;
    const vh = (window.visualViewport ? window.visualViewport.height : window.innerHeight);
    const availH = Math.max(160, vh * 0.62);
    const w = Math.floor(Math.min(availW, availH * ratio));
    el.frame.style.width = w + 'px';
    el.frame.style.height = Math.round(w / ratio) + 'px';
  }

  /* ---------- Start: validera URL ---------- */
  const id = new URLSearchParams(location.search).get('clip');
  if (!id) { showNotice('Skanna en QR-kod på ett spelkort för att starta ett klipp.'); return; }
  if (!/^[\w-]{1,32}$/.test(id)) { showNotice('Ogiltigt klipp-ID.'); return; }
  clip = (window.CLIPS || []).find((c) => String(c.id) === id);
  if (!clip) { showNotice('Klippet "' + id + '" finns inte.'); return; }
  if (!validate(clip)) { showNotice('Klippets data är felaktig. Kontrollera clips.js.'); return; }

  ratio = parseAspect(clip.aspect);
  el.stage.hidden = false;
  el.frame.style.aspectRatio = String(ratio);
  fit();
  window.addEventListener('resize', fit);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fit);
  setCover('Laddar klipp …', false);

  /* Svar: gömt tills knappen trycks. Texten sätts först då. */
  el.answer.addEventListener('click', () => {
    el.title.textContent = clip.title;
    el.year.textContent = String(clip.year);
    el.ans.hidden = false;
    el.answer.disabled = true;
  });

  /* ---------- YouTube IFrame API ---------- */
  const tag = document.createElement('script');
  tag.src = 'https://www.youtube.com/iframe_api';
  tag.onerror = apiFail;
  document.head.appendChild(tag);
  const apiTimer = setTimeout(apiFail, 10000);
  function apiFail() { if (!ready) setCover('Kunde inte ladda YouTube. Kontrollera nätverk/annonsblockerare och ladda om.', false); }

  window.onYouTubeIframeAPIReady = function () {
    player = new YT.Player('player', {
      host: 'https://www.youtube-nocookie.com',
      width: '100%', height: '100%', videoId: clip.youtubeId,
      playerVars: { controls: 0, disablekb: 1, fs: 0, rel: 0, iv_load_policy: 3, modestbranding: 1,
        playsinline: 1, cc_load_policy: 0, autoplay: 0, origin: location.origin },
      events: { onReady, onStateChange, onError, onAutoplayBlocked }
    });
  };

  function onReady() {
    clearTimeout(apiTimer);
    ready = true;
    el.replay.disabled = false;
    play(); // försök autoplay; blockeras det visas startknappen
    setTimeout(() => { if (!started && !finished) setCover('', true, '▶ Starta klipp'); }, 1500);
  }

  /* Laddar om klippet från starttid med sluttid – officiella parametrar i loadVideoById */
  function play() {
    if (!ready) return;
    finished = false; started = false;
    shield.hidden = SHIELD_PERCENT === 0;
    setCover('Laddar klipp …', false);
    player.loadVideoById({ videoId: clip.youtubeId, startSeconds: clip.start, endSeconds: clip.end });
  }

  function onStateChange(e) {
    const S = YT.PlayerState;
    if (e.data === S.PLAYING) {
      started = true;
      if (SHIELD_PERCENT && SHIELD_SECONDS > 0) { clearTimeout(shieldTimer); shieldTimer = setTimeout(() => { shield.hidden = true; }, SHIELD_SECONDS * 1000); }
      el.cover.classList.add('hidden');
      clearInterval(poll);
      poll = setInterval(tick, 100); // extra säkerhet utöver endSeconds
    } else if (e.data === S.ENDED) {
      finish();
    } else if (e.data === S.PAUSED && !finished) {
      clearInterval(poll);
      setCover('', true, '▶ Fortsätt'); // t.ex. om fliken bytts; döljer pausvyn
    }
  }

  function tick() {
    if (!player || !player.getCurrentTime) return;
    if (player.getCurrentTime() >= clip.end - 0.05) { player.pauseVideo(); finish(); }
  }

  function finish() {
    finished = true;
    clearInterval(poll);
    setCover('', true, '↻ Spela om');
  }

  function onAutoplayBlocked() { setCover('', true, '▶ Starta klipp'); }

  function onError(e) {
    clearInterval(poll);
    finished = true;
    const msgs = {
      2: 'Ogiltigt video-ID eller parameter.',
      5: 'Videon kan inte spelas i webbläsaren just nu.',
      100: 'Videon finns inte längre eller är privat.',
      101: 'Ägaren tillåter inte inbäddning av videon.',
      150: 'Ägaren tillåter inte inbäddning av videon.'
    };
    setCover((msgs[e.data] || 'Okänt uppspelningsfel.') + ' Välj ett annat klipp.', false);
  }

  /* ---------- Knappar ---------- */
  el.start.addEventListener('click', () => {
    if (ready && !finished && started && player.getPlayerState() === YT.PlayerState.PAUSED) player.playVideo();
    else play();
  });
  el.replay.addEventListener('click', play);
})();
