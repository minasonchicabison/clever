/* Minason live click event. Owner starts it; the server keeps time and score. */
(function () {
  "use strict";
  if (window.__mwEvent) return; window.__mwEvent = 1;
  var artScriptUrl = document.currentScript && document.currentScript.src ? document.currentScript.src : location.href;
  var eventArtBase = new URL("./event-art/", artScriptUrl).href;
  var stageArt = [];
  for (var ai = 1; ai <= 6; ai++) { var preload = new Image(); preload.src = eventArtBase + "stage-" + ai + ".webp"; stageArt.push(preload); }
  var URL_ = "https://jfyiacqukplisjqoduwz.supabase.co", KEY = "sb_publishable_WdMhXxnm_hbValzrizv0gg_-bPU9C6I";
  var st = null, off = 0, shown = 0, closed = 0, done = 0, mine = 0, pend = 0, busy = false, stage = -1, poll = 0;
  function ls(k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }
  function rpc(fn, args) {
    var t = ""; try { t = JSON.parse(ls("sb-jfyiacqukplisjqoduwz-auth-token")).access_token; } catch (e) {}
    var h = { apikey: KEY, "Content-Type": "application/json" }; if (t) h.Authorization = "Bearer " + t;
    return fetch(URL_ + "/rest/v1/rpc/" + fn, { method: "POST", headers: h, body: JSON.stringify(args) })
      .then(function (r) { return r.text().then(function (x) { var d = x ? JSON.parse(x) : null; if (!r.ok) throw Error(d && d.message || r.status); return d; }); });
  }
  function el(tag, cls, text, parent) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; }
  function now() { return Date.now() + off; }
  var punchCtx = null, punchNoise = null, lastPunchAt = 0;
  function playPunch() {
    var stamp = Date.now();
    if (stamp - lastPunchAt < 38) return;
    lastPunchAt = stamp;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!punchCtx || punchCtx.state === "closed") punchCtx = new AC();
      var ctx = punchCtx;
      function hit() {
        if (ctx.state !== "running") return;
        var t = ctx.currentTime;
        var osc = ctx.createOscillator(), og = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(125, t);
        osc.frequency.exponentialRampToValueAtTime(48, t + 0.105);
        og.gain.setValueAtTime(0.26, t);
        og.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        osc.connect(og); og.connect(ctx.destination); osc.start(t); osc.stop(t + 0.125);
        if (!punchNoise) {
          punchNoise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.085), ctx.sampleRate);
          var data = punchNoise.getChannelData(0);
          for (var i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2);
        }
        var src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), ng = ctx.createGain();
        src.buffer = punchNoise; filter.type = "lowpass"; filter.frequency.value = 1850;
        ng.gain.setValueAtTime(0.13, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
        src.connect(filter); filter.connect(ng); ng.connect(ctx.destination); src.start(t); src.stop(t + 0.09);
      }
      if (ctx.state === "running") hit();
      else ctx.resume().then(hit).catch(function () {});
    } catch (e) {}
  }
  function chatDisplayName() {
    try {
      if (window.minasonChat && typeof window.minasonChat.getDisplayName === "function") {
        return window.minasonChat.getDisplayName() || ls("mwc-name") || "Guest";
      }
    } catch (e) {}
    return ls("mwc-name") || "Guest";
  }
  function startEvent() {
    if (!ls("mwc-st")) { alert("Log in as the owner in Minason Chat first."); return Promise.resolve(false); }
    if (!confirm("Start a 20 second click event for everyone?")) return Promise.resolve(false);
    return rpc("mwc_event_start", { p_token: ls("mwc-st") }).then(function (d) { apply(d); return true; })
      .catch(function (e) { alert(e.message); return false; });
  }
  window.minasonClickEvent = { start: startEvent };

  var css = el("style", "", "#mwe{position:fixed;inset:0;z-index:2147483550;background:#000!important;color:#fff;font:600 15px system-ui,sans-serif;display:none;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:16px;box-sizing:border-box;overflow:auto;user-select:none;-webkit-user-select:none;touch-action:manipulation}#mwe.on{display:flex}#mwe button,.mwe-go{font:800 15px system-ui;border:0;border-radius:99px;padding:10px 18px;background:#ffd60a;color:#000;cursor:pointer}#mwe .x{position:absolute;top:14px;right:14px;background:#222;color:#fff}.mwe-t{font-size:clamp(44px,11vh,84px);font-weight:900;font-variant-numeric:tabular-nums}.mwe-t.hot{color:#ff453a}#mwe .gift{background:none;padding:0;width:min(80vw,46vh);aspect-ratio:1;-webkit-tap-highlight-color:transparent}.gift img{width:100%;height:100%;object-fit:contain;display:block;pointer-events:none}.mwe-pop{position:fixed;pointer-events:none;font-weight:900;font-size:34px;color:#ffd60a;animation:mweUp .6s ease-out forwards}@keyframes mweUp{to{transform:translateY(-70px);opacity:0}}.mwe-row{display:flex;justify-content:space-between;width:min(90vw,420px);background:#161616;border-radius:12px;padding:9px 14px;animation:mweIn .4s both}.mwe-row.me{outline:2px solid #ffd60a}.mwe-pod{display:flex;align-items:flex-end;gap:8px;width:min(92vw,440px);text-align:center}.mwe-col{flex:1;min-width:0;overflow-wrap:anywhere;animation:mweIn .6s both}.mwe-col div{border-radius:14px 14px 0 0;padding-top:12px;font-size:26px;font-weight:900;color:#000}.mwe-go{position:fixed;left:14px;bottom:14px;z-index:2147483000}@keyframes mweIn{from{transform:translateY(50px);opacity:0}}@media(prefers-reduced-motion:reduce){#mwe *{animation:none!important}}");

  var root, x, title, timer, btn, score, list, pill;
  function build() {
    document.head.appendChild(css);
    root = el("div"); root.id = "mwe";
    x = el("button", "x", "Close", root); title = el("div", "", "", root); timer = el("div", "mwe-t", "", root);
    btn = el("button", "gift", null, root); btn.setAttribute("aria-label", "Beat the Keegan");
    score = el("div", "", "", root); list = el("div", "", null, root);
    list.style.cssText = "display:flex;flex-direction:column;gap:6px;align-items:center";
    pill = el("button", "mwe-go", "Live event \\u25B6");
    pill.hidden = true;
    document.body.append(root, pill);
    x.onclick = function () { closed = shown; root.classList.remove("on"); };
    pill.onclick = function () { closed = 0; root.classList.add("on"); };
    btn.addEventListener("pointerdown", function (e) { e.preventDefault(); if (e.isTrusted) tap(e.clientX, e.clientY); });
    btn.addEventListener("keydown", function (e) { if ((e.key === " " || e.key === "Enter") && !e.repeat && e.isTrusted) { e.preventDefault(); var r = btn.getBoundingClientRect(); tap(r.x + r.width / 2, r.y + r.height / 2); } });
  }
  function live() { return st && st.id && now() >= st.start && now() < st.end; }
  function draw(s) {
    if (s !== stage) {
      stage = s;
      var img = document.createElement("img");
      img.src = eventArtBase + "stage-" + (s + 1) + ".webp";
      img.alt = "";
      img.draggable = false;
      img.decoding = "async";
      img.setAttribute("aria-hidden", "true");
      btn.textContent = "";
      btn.appendChild(img);
    }
  }
  function tap(px, py) {
    if (!live()) return;
    mine++; pend++;
    draw(Math.min(5, Math.floor(mine / 20)));
    score.textContent = mine + " clicks";
    playPunch();
    if (btn.animate) btn.animate([{ transform: "scale(.9) rotate(" + (Math.random() * 6 - 3) + "deg)" }, { transform: "scale(1)" }], { duration: 140, easing: "ease-out" });
    var p = el("span", "mwe-pop", "👊", root); p.style.left = px + "px"; p.style.top = py - 30 + "px";
    setTimeout(function () { p.remove(); }, 600);
  }
  function rows(b, from) {
    list.textContent = "";
    b.slice(from).forEach(function (r, i) {
      var d = el("div", "mwe-row" + (r.me ? " me" : ""), null, list);
      el("span", "", from + i + 1 + ". " + r.name, d); el("span", "", r.clicks, d);
    });
  }
  function results() {
    var b = st.board, w = b[0];
    root.classList.add("on"); closed = 0; btn.hidden = true; timer.textContent = "\uD83C\uDFC6";
    title.textContent = w ? w.name + " wins with " + w.clicks + " clicks!" : "No clicks, no winner";
    score.textContent = "";
    rows(b, 3);
    var pod = el("div", "mwe-pod"); list.prepend(pod);
    [[1, 110, "#d9d9d9"], [0, 150, "#ffd60a"], [2, 80, "#cd7f32"]].forEach(function (c) {
      var r = b[c[0]], col = el("div", "mwe-col", null, pod); if (!r) return;
      col.style.animationDelay = [1.6, .9, .2][c[0]] + "s";
      el("p", "", r.name + " \u00B7 " + r.clicks, col);
      var bar = el("div", "", c[0] + 1, col); bar.style.height = c[1] + "px"; bar.style.background = c[2];
    });
    for (var i = 0; w && i < 60; i++) {
      var f = el("span", "mwe-pop", "\u25A0", root);
      f.style.cssText = "left:" + Math.random() * 100 + "vw;top:-30px;color:hsl(" + i * 47 + ",90%,60%);animation:none";
      if (f.animate) f.animate([{ transform: "none" }, { transform: "translateY(110vh) rotate(" + Math.random() * 900 + "deg)" }], { duration: 1800 + Math.random() * 1800, delay: 1600, fill: "both" });
      setTimeout(f.remove.bind(f), 5500);
    }
  }
  function apply(d) {
    if (!d) return;
    off = d.now - Date.now(); st = d;
    if (!d.id) { root.classList.remove("on"); pill.hidden = true; shown = 0; return; }
    if (d.id !== shown) {
      shown = d.id; closed = 0; done = 0; mine = 0; pend = 0; stage = -1; draw(0);
      btn.hidden = false; list.textContent = ""; score.textContent = "0 clicks";
      if (now() < d.end) root.classList.add("on");
    }
    if (now() < d.end && !closed) rows(d.board.slice(0, 5), 0);
  }
  function sync() {
    if (busy) return; busy = true;
    var sending = pend; pend = 0;
    var p = st && st.id && now() >= st.start && now() < st.end + 1500 && root.classList.contains("on")
      ? rpc("mwc_event_tap", { p_event: st.id, p_name: chatDisplayName(), p_taps: sending }).then(function (d) { d.owner = st.owner; return d; })
      : rpc("mwc_event_state", { p_token: ls("mwc-st") || null });
    p.then(apply).catch(function () { pend += sending; }).then(function () { busy = false; });
  }
  function tick() {
    var t = now(), on = st && st.id;
    pill.hidden = !(on && closed && t < st.end);
    if (on) {
      if (t < st.start) { timer.textContent = Math.ceil((st.start - t) / 1000); title.textContent = "Get ready! Beat Keegan as fast as you can to win!"; }
      else if (t < st.end) { timer.textContent = ((st.end - t) / 1000).toFixed(1); title.textContent = st.players + " playing"; }
      else if (t < st.end + 2500) { timer.textContent = "TIME!"; title.textContent = "Counting clicks\u2026"; }
      else if (done !== st.id) { done = st.id; rpc("mwc_event_state", { p_token: ls("mwc-st") || null }).then(function (d) { if (d && d.id === done) { st = d; results(); } }).catch(function () { done = 0; }); }
      timer.classList.toggle("hot", t > st.end - 5000 && t < st.end);
    }
    var fast = on && t < st.end + 1500 && !closed;
    if (Date.now() - poll > (fast ? 700 : 4000) && !document.hidden) { poll = Date.now(); sync(); }
  }
  function init() { if (!document.body) return setTimeout(init, 100); build(); setInterval(tick, 100); }
  init();
})();
