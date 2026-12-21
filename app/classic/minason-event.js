/* Minason live click event. Owner starts it; the server keeps time and score. */
(function () {
  "use strict";
  if (window.__mwEvent) return; window.__mwEvent = 1;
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

  var css = el("style", "", "#mwe{position:fixed;inset:0;z-index:2147483550;background:#000;color:#fff;font:600 15px system-ui,sans-serif;display:none;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:16px;box-sizing:border-box;overflow:auto;user-select:none;-webkit-user-select:none;touch-action:manipulation}#mwe.on{display:flex}#mwe button,.mwe-go{font:800 15px system-ui;border:0;border-radius:99px;padding:10px 18px;background:#ffd60a;color:#000;cursor:pointer}#mwe .x{position:absolute;top:14px;right:14px;background:#222;color:#fff}.mwe-t{font-size:clamp(44px,11vh,84px);font-weight:900;font-variant-numeric:tabular-nums}.mwe-t.hot{color:#ff453a}#mwe .gift{background:none;padding:0;width:min(80vw,46vh);aspect-ratio:1;-webkit-tap-highlight-color:transparent}.gift svg{width:100%;height:100%;overflow:visible}.mwe-pop{position:fixed;pointer-events:none;font-weight:900;font-size:26px;color:#ffd60a;animation:mweUp .6s ease-out forwards}@keyframes mweUp{to{transform:translateY(-70px);opacity:0}}.mwe-row{display:flex;justify-content:space-between;width:min(90vw,420px);background:#161616;border-radius:12px;padding:9px 14px;animation:mweIn .4s both}.mwe-row.me{outline:2px solid #ffd60a}.mwe-pod{display:flex;align-items:flex-end;gap:8px;width:min(92vw,440px);text-align:center}.mwe-col{flex:1;min-width:0;overflow-wrap:anywhere;animation:mweIn .6s both}.mwe-col div{border-radius:14px 14px 0 0;padding-top:12px;font-size:26px;font-weight:900;color:#000}.mwe-go{position:fixed;left:14px;bottom:14px;z-index:2147483000}@keyframes mweIn{from{transform:translateY(50px);opacity:0}}@media(prefers-reduced-motion:reduce){#mwe *{animation:none!important}}");

  /* original six-stage art: a present that cracks open */
  function gift(s) {
    var lift = [0, 0, 0, 14, 34, 90][s], g = "<svg viewBox='0 0 200 200'>";
    if (s >= 3) g += "<ellipse cx='100' cy='82' rx='" + (30 + s * 12) + "' ry='" + (s * 9) + "' fill='#ffd60a' opacity='.35'/>";
    g += "<rect x='38' y='84' width='124' height='96' rx='8' fill='#c1121f'/><rect x='88' y='84' width='24' height='96' fill='#ffd60a'/>";
    var cracks = ["M52 100l18 16-8 14 14 12", "M150 96l-20 22 10 14-16 18", "M60 176l12-22 16 8 6-20", "M142 172l-14-16 4-14", "M40 128l26 6 8 20"];
    for (var i = 0; i < s; i++) g += "<path d='" + cracks[i] + "' fill='none' stroke='#fff1a8' stroke-width='3' stroke-linejoin='round'/>";
    g += "<g transform='translate(0 " + -lift + ") rotate(" + [0, -2, 4, -6, 10, -24][s] + " 100 74)'><rect x='30' y='62' width='140' height='28' rx='6' fill='#e5383b'/><rect x='88' y='62' width='24' height='28' fill='#ffd60a'/><path d='M100 62C60 20 45 60 100 62C155 60 140 20 100 62Z' fill='none' stroke='#ffd60a' stroke-width='10'/></g>";
    if (s === 5) g += "<path d='M100 14l13 36 38 2-30 23 10 37-31-21-31 21 10-37-30-23 38-2z' fill='#ffd60a' stroke='#fff' stroke-width='3'/>";
    return g + "</svg>";
  }

  var root, x, title, timer, btn, score, list, pill, start;
  function build() {
    document.head.appendChild(css);
    root = el("div"); root.id = "mwe";
    x = el("button", "x", "Close", root); title = el("div", "", "", root); timer = el("div", "mwe-t", "", root);
    btn = el("button", "gift", null, root); btn.setAttribute("aria-label", "Tap the present");
    score = el("div", "", "", root); list = el("div", "", null, root);
    list.style.cssText = "display:flex;flex-direction:column;gap:6px;align-items:center";
    pill = el("button", "mwe-go", "Live event \u25B6"); start = el("button", "mwe-go", "Start click event");
    pill.hidden = start.hidden = true;
    document.body.append(root, pill, start);
    x.onclick = function () { closed = shown; root.classList.remove("on"); };
    pill.onclick = function () { closed = 0; root.classList.add("on"); };
    start.onclick = function () {
      if (!confirm("Start a 30 second click event for everyone?")) return;
      rpc("mwc_event_start", { p_token: ls("mwc-st") }).then(apply).catch(function (e) { alert(e.message); });
    };
    btn.addEventListener("pointerdown", function (e) { e.preventDefault(); if (e.isTrusted) tap(e.clientX, e.clientY); });
    btn.addEventListener("keydown", function (e) { if ((e.key === " " || e.key === "Enter") && !e.repeat && e.isTrusted) { e.preventDefault(); var r = btn.getBoundingClientRect(); tap(r.x + r.width / 2, r.y + r.height / 2); } });
  }
  function live() { return st && st.id && now() >= st.start && now() < st.end; }
  function draw(s) { if (s !== stage) { stage = s; btn.innerHTML = gift(s); } }
  function tap(px, py) {
    if (!live()) return;
    mine++; pend++;
    draw(Math.min(5, Math.floor(mine / 20)));
    score.textContent = mine + " clicks";
    if (btn.animate) btn.animate([{ transform: "scale(.9) rotate(" + (Math.random() * 6 - 3) + "deg)" }, { transform: "scale(1)" }], { duration: 140, easing: "ease-out" });
    var p = el("span", "mwe-pop", "+1", root); p.style.left = px + "px"; p.style.top = py - 30 + "px";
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
    start.hidden = !d.owner || !!(d.id && now() < d.end);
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
      ? rpc("mwc_event_tap", { p_event: st.id, p_name: ls("mwc-name") || "Guest", p_taps: sending }).then(function (d) { d.owner = st.owner; return d; })
      : rpc("mwc_event_state", { p_token: ls("mwc-st") || null });
    p.then(apply).catch(function () { pend += sending; }).then(function () { busy = false; });
  }
  function tick() {
    var t = now(), on = st && st.id;
    pill.hidden = !(on && closed && t < st.end);
    if (on) {
      if (t < st.start) { timer.textContent = Math.ceil((st.start - t) / 1000); title.textContent = "Get ready! Tap the present as fast as you can"; }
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