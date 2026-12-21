// ✦ AGENT: talk to NOKT, it rewrites the code — typed out live in the editor, played from the next bar.
// You keep the knobs, MIDI and BREAK; the agent works next to you. Key A (or ✦ AGENT in the code pane) opens the bar;
// 🎙 takes a spoken command; PERFORM lets it evolve the set by itself every 16 bars.
// The thinking happens on vngrd.live/v1/nokt-agent (cloudflare-worker/agent.js in VNGRD): it checks every piece
// before sending it, so a broken edit never reaches the music. Owner access: type "/key <your key>" in the bar.
const URL_DEFAULT = 'https://vngrd.live/v1/nokt-agent';
const PERFORM_BARS = 16, PERFORM_PROMPT = 'Keep the set moving: evolve the piece for the next 16 bars the way a live performer would — one clear change, keep the groove.';

export function agentBar({ editor, evaluate, log, clock, onBreak, startVideo, stopVideo, videoActive }) {
  const el = document.createElement('div');
  el.id = 'agent'; el.hidden = true;
  el.innerHTML = `<span class="ag-mark" aria-hidden="true">✦</span>
    <button class="btn mini ag-mic" type="button" title="speak a command">🎙</button>
    <input class="ag-in" type="text" spellcheck="false" autocomplete="off" maxlength="600" placeholder="tell the agent: darker bass · chop the break · breakcore · record a video" aria-label="command for the agent">
    <button class="btn mini ag-go" type="button" title="send (Enter)">GO</button>
    <button class="btn mini ag-perf" type="button" title="PERFORM: the agent evolves the set by itself every ${PERFORM_BARS} bars">PERFORM</button>
    <span class="ag-st" aria-live="polite"></span>`;
  document.body.appendChild(el);
  const $ = (s) => el.querySelector(s), input = $('.ag-in'), st = $('.ag-st'), mic = $('.ag-mic'), perfBtn = $('.ag-perf');
  const recent = [];
  let busy = false, perfTimer = 0, typing = 0;

  const status = (t, cls = '') => { st.textContent = t; st.className = 'ag-st ' + cls; };
  const key = () => localStorage.getItem('nokt:agent-key') || '';
  const endpoint = () => localStorage.getItem('nokt:agent-url') || URL_DEFAULT;

  // the new code is typed over the old one: what both share stays, the rest is rewritten at speed (≤ 2.5 s)
  function typeOut(next) {
    return new Promise((done) => {
      cancelAnimationFrame(typing);
      const old = editor.value; let p = 0;
      while (p < old.length && p < next.length && old[p] === next[p]) p++;
      const tail = next.slice(p), perFrame = Math.max(3, Math.ceil(tail.length / 150));
      let i = 0; editor.value = old.slice(0, p);
      const ta = editor.ta;
      const step = () => {
        i = Math.min(tail.length, i + perFrame);
        editor.value = next.slice(0, p + i);
        if (ta) ta.scrollTop = ta.scrollHeight;   // follow the cursor: the text being typed is always at the end
        if (i < tail.length) typing = requestAnimationFrame(step); else done();
      };
      if (!tail.length) { editor.value = next; return done(); }
      typing = requestAnimationFrame(step);
    });
  }

  function act(a) {
    if (a === 'break') onBreak();
    else if (a === 'video_vertical' && !videoActive()) startVideo('9:16');
    else if (a === 'video_wide' && !videoActive()) startVideo('16:9');
    else if (a === 'video_stop' && videoActive()) stopVideo();
  }

  async function ask(prompt, { auto = false } = {}) {
    prompt = String(prompt || '').trim(); if (!prompt || busy) return;
    if (/^\/key\b/i.test(prompt)) {
      const k = prompt.replace(/^\/key\s*/i, '').trim();
      if (k) localStorage.setItem('nokt:agent-key', k); else localStorage.removeItem('nokt:agent-key');
      showIfReady(document.getElementById('agent-btn'));
      input.value = ''; return status(k ? 'key saved on this device' : 'key removed');
    }
    busy = true; el.classList.add('busy'); status(auto ? 'performing…' : 'thinking…');
    if (!auto) log('✦ you: ' + prompt);
    try {
      const r = await fetch(endpoint(), { method: 'POST', headers: { 'Content-Type': 'application/json', ...(key() ? { 'X-NOKT-Key': key() } : {}) },
        body: JSON.stringify({ prompt, code: editor.value, bpm: clock.bpm, recent }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { status(j.error || 'the agent could not answer', 'err'); log('✦ ' + (j.error || `the agent could not answer (${r.status})`), 'err'); if (auto) setPerform(false); return; }
      if (!auto) input.value = '';
      log('✦ ' + (j.say || '…'), 'ok');
      recent.push({ you: prompt, agent: j.say || '' }); if (recent.length > 6) recent.shift();
      if (j.code && j.code !== editor.value) { status('typing…'); await typeOut(j.code); evaluate(j.code); }
      (j.actions || []).forEach(act);
      status(j.code ? 'playing from the next bar' : '');
    } catch (e) {
      status('no connection to the agent', 'err'); log('✦ no connection to the agent — the music keeps going', 'err');
    } finally { busy = false; el.classList.remove('busy'); }
  }

  // PERFORM: every 16 bars (at the current tempo) the agent makes one move; stops if it errors or you stop it
  function setPerform(on) {
    clearTimeout(perfTimer); perfBtn.classList.toggle('on', on);
    if (!on) return;
    const tick = async () => {
      if (!perfBtn.classList.contains('on')) return;
      if (clock.playing && !busy) await ask(PERFORM_PROMPT, { auto: true });
      if (perfBtn.classList.contains('on')) perfTimer = setTimeout(tick, (PERFORM_BARS * 4 * 60 * 1000) / Math.max(40, clock.bpm || 120));
    };
    perfTimer = setTimeout(tick, 400);
    log(`✦ PERFORM: the agent takes a turn every ${PERFORM_BARS} bars — press PERFORM again to stop`);
  }
  perfBtn.onclick = () => setPerform(!perfBtn.classList.contains('on'));

  // voice: the browser's own speech recognition (Chrome, Edge, Safari); the words go into the bar and are sent
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) mic.hidden = true;
  let rec = null;
  mic.onclick = () => {
    if (rec) { rec.stop(); return; }
    rec = new SR(); rec.lang = navigator.language || 'en-US'; rec.interimResults = true; rec.maxAlternatives = 1;
    mic.classList.add('on'); status('listening…');
    rec.onresult = (e) => { const r = e.results[e.results.length - 1]; input.value = r[0].transcript; if (r.isFinal) ask(input.value); };
    rec.onerror = (e) => status(e.error === 'not-allowed' ? 'the microphone is blocked for this site' : 'did not catch that', 'err');
    rec.onend = () => { rec = null; mic.classList.remove('on'); if (st.textContent === 'listening…') status(''); };
    rec.start();
  };

  input.addEventListener('keydown', (e) => {
    e.stopPropagation();   // typing here never triggers NOKT's keys
    if (e.key === 'Enter') { e.preventDefault(); ask(input.value); }
    else if (e.key === 'Escape') close();
  });
  $('.ag-go').onclick = () => ask(input.value);

  // ✦ AGENT shows only where it can answer: the agent is switched on and open to everyone, or this device has the owner key
  async function showIfReady(btn) {
    if (!btn) return; btn.hidden = true;
    try { const j = await (await fetch(endpoint())).json(); btn.hidden = !(j.on && (j.open || key())); } catch (e) { btn.hidden = !key(); }
  }

  function open() { el.hidden = false; input.focus(); if (!key() && !localStorage.getItem('nokt:agent-seen')) { localStorage.setItem('nokt:agent-seen', '1'); status('say what you want to hear — it rewrites the code live'); } }
  function close() { el.hidden = true; input.blur(); }
  return { el, open, close, showIfReady, toggle: () => (el.hidden ? open() : close()), ask, get busy() { return busy; } };
}
