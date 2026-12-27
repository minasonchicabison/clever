/* Minason V2: rail layout + background system. Additive: remove this script tag to undo. */
(function () {
"use strict";
var KEY = "minason.v2.bg", NAMES = {aurora:"Aurora",waves:"Waves",mesh:"Mesh",stars:"Starfield",network:"Network",topo:"Contours",geometry:"Geometry",particles:"Particles",grain:"Grain",classic:"Classic dots"};
var cfg = {bg:"aurora", speed:1, intensity:1, opacity:.8};
try { Object.assign(cfg, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}

/* Self-contained so it can also be serialized into the home frame. Add new backgrounds here and in NAMES. */
function draw(x, id, w, h, t, k, m) {
  var i, j, a, b, r = function (n) { var v = Math.sin(n * 127.1) * 43758.5; return v - Math.floor(v); };
  var col = ["#2de2a6", "#4d7cff", "#b45cff"];
  x.clearRect(0, 0, w, h); x.lineWidth = 1;
  function glow(px, py, rad, c) { var g = x.createRadialGradient(px, py, 0, px, py, rad); g.addColorStop(0, c + "99"); g.addColorStop(1, c + "00"); x.fillStyle = g; x.fillRect(0, 0, w, h); }
  function dot(px, py, s, c) { x.fillStyle = c; x.fillRect(px, py, s, s); }
  function line(f, c) { x.strokeStyle = c; x.beginPath(); for (var p = 0; p <= w + 12; p += 12) x[p ? "lineTo" : "moveTo"](p, f(p)); x.stroke(); }
  if (id === "aurora") for (i = 0; i < 3; i++) for (j = 0; j <= w; j += 14) {
    a = h * (.2 + i * .12) + Math.sin(j / 190 + t * .4 + i * 2) * h * .09 * k; b = x.createLinearGradient(0, a, 0, a + h * .35);
    b.addColorStop(0, col[i] + "55"); b.addColorStop(1, col[i] + "00"); x.fillStyle = b; x.fillRect(j, a, 14, h * .35); }
  if (id === "waves") for (i = 0; i < 4; i++) { x.fillStyle = col[i % 3] + "33"; x.beginPath(); x.moveTo(0, h);
    for (j = 0; j <= w + 20; j += 20) x.lineTo(j, h * (.55 + i * .1) + Math.sin(j / (160 + i * 40) + t * (.7 + i * .2)) * 40 * k); x.lineTo(w, h); x.fill(); }
  if (id === "mesh") for (i = 0; i < 4; i++) glow(w * (.5 + .4 * Math.sin(t * .2 + i * 1.7)), h * (.5 + .4 * Math.cos(t * .27 + i * 2.3)), Math.max(w, h) * .5 * k, col[i % 3]);
  if (id === "stars") for (i = 0; i < 180 * k; i++) { a = r(i + 3); dot((r(i) * w + t * 14 * a) % w, r(i + 9) * h, a * 2.2, "rgba(255,255,255," + (.4 + .5 * Math.abs(Math.sin(t + i))) + ")"); }
  if (id === "particles") for (i = 0; i < 60 * k; i++) { x.fillStyle = col[i % 3] + "77"; x.beginPath(); x.arc(r(i) * w + Math.sin(t * .5 + i) * 30, h - (r(i + 7) * h + t * (8 + r(i + 2) * 20)) % h, 2 + r(i + 4) * 6, 0, 7); x.fill(); }
  if (id === "network") { var P = []; for (i = 0; i < 55 * k; i++) { P.push([w * (.5 + .5 * Math.sin(t * .05 * (.5 + r(i)) + r(i + 1) * 9)), h * (.5 + .5 * Math.cos(t * .06 * (.5 + r(i + 2)) + r(i + 3) * 9))]); }
    if (m) P.push(m);
    P.forEach(function (p, n) { dot(p[0] - 1.5, p[1] - 1.5, 3, "#9fc0ff"); for (var q = n + 1; q < P.length; q++) { var d = Math.hypot(p[0] - P[q][0], p[1] - P[q][1]); if (d < 130) { x.strokeStyle = "rgba(120,160,255," + (1 - d / 130) * .6 + ")"; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(P[q][0], P[q][1]); x.stroke(); } } }); }
  if (id === "topo") for (i = 0; i < 18; i++) line(function (p) { return i * h / 16 + (Math.sin(p / 140 + i * .35 + t * .25) * 34 + Math.sin(p / 61 - i * .2) * 14) * k; }, "rgba(90,220,180,.4)");
  if (id === "geometry") for (i = -1; i < w / 90 + 1; i++) for (j = -1; j < h / 90 + 1; j++) { x.save(); x.translate(i * 90 + 45, j * 90 + 45); x.rotate(t * .2 + (i + j) * .4); a = 18 + 10 * Math.sin(t + i - j) * k; x.strokeStyle = col[(i + j + 3) % 3] + "88"; x.strokeRect(-a, -a, a * 2, a * 2); x.restore(); }
  if (id === "grain") { glow(w * .3, h * .2, w * .7, "#4d7cff"); for (i = 0; i < 2200 * k; i++) dot(Math.random() * w, Math.random() * h, 1.5, "rgba(255,255,255,.22)"); }
}

/* Runs inside the home frame (and draws nothing for "classic"). */
function engine(c0) {
  var c = c0, cv = document.createElement("canvas"), x = cv.getContext("2d"), m = null, last = 0, t = 0;
  var still = matchMedia("(prefers-reduced-motion: reduce)");
  cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:0";
  document.body.prepend(cv);
  var st = document.createElement("style"); document.head.appendChild(st);
  function apply() { cv.style.opacity = c.opacity; st.textContent = c.bg === "classic" ? "" : "#grid{display:none!important}"; cv.style.display = c.bg === "classic" ? "none" : ""; last = 0; }
  addEventListener("message", function (e) { if (e.source === parent && e.data && e.data.mnV2) { c = e.data.mnV2; apply(); } });
  addEventListener("pointermove", function (e) { m = [e.clientX, e.clientY]; });
  apply();
  (function tick(now) { requestAnimationFrame(tick);
    if (document.hidden || c.bg === "classic" || (last && (still.matches || !c.speed || now - last < 33))) return;
    t += last ? Math.min(now - last, 100) / 1000 * c.speed : 0; last = now || 1;
    if (cv.width !== innerWidth || cv.height !== innerHeight) { cv.width = innerWidth; cv.height = innerHeight; }
    draw(x, c.bg, cv.width, cv.height, t, c.intensity, m);
  })(0);
}

function patch(f) {
  var s = f.getAttribute("src") || "", p = "data:text/html;charset=utf-8;base64,";
  if (s.indexOf(p) !== 0 || f.__mnV2 === s) return;
  var html = new TextDecoder().decode(Uint8Array.from(atob(s.slice(p.length)), function (c) { return c.charCodeAt(0); }));
  if (html.indexOf('id="grid"') < 0) return;
  html = html.replace('<i class="ver">v1</i>', '<i class="ver">v2</i>');
  var add = "<script>(function(){var draw=" + draw + ";(" + engine + ")(" + JSON.stringify(cfg) + ")})()<\/script>";
  var at = html.lastIndexOf("</body>"); html = at < 0 ? html + add : html.slice(0, at) + add + html.slice(at);
  var u = new TextEncoder().encode(html), bin = ""; for (var i = 0; i < u.length; i += 8192) bin += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
  f.__mnV2 = p + btoa(bin); f.setAttribute("src", f.__mnV2);
}
function scan() { document.querySelectorAll("iframe.mw-frame").forEach(patch); mount(); }
function save() { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} document.querySelectorAll("iframe.mw-frame").forEach(function (f) { f.contentWindow && f.contentWindow.postMessage({mnV2: cfg}, "*"); }); }
function el(tag, props, parent) { var n = document.createElement(tag); for (var k in props) n.setAttribute(k, props[k]); if (parent) parent.appendChild(n); return n; }

var css = "@media(max-width:600px){.browser-omnibox-shell{flex-wrap:wrap!important;height:auto!important;row-gap:6px}.browser-omnibox-shell .url-wrap{order:-1;flex:1 0 100%!important}.top-bar,.url-form{height:auto!important}}.top-bar .material-symbols-outlined{display:inline-block;width:1em;overflow:hidden;white-space:nowrap}.top-bar{background:#0d1020!important;border-color:#232845!important}#mw-tabs .mwt{border-radius:6px!important}.url-wrap{border-radius:8px!important;border:1px solid #30375f!important}"
 + "@media(min-width:760px){.mn-shell{display:grid!important;grid-template-columns:54px minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}.mn-shell>.top-bar{display:contents!important}.mn-shell .tab-bar{grid-area:1/1/3/2;align-items:flex-start!important;justify-content:flex-start!important;background:#0d1020;border-right:1px solid #232845;height:auto!important;padding:14px 8px;overflow:auto}.mn-shell #mw-tabs{flex-direction:column!important;align-items:stretch!important;width:100%;gap:6px}.mn-shell .tab-bar{box-sizing:border-box;position:relative;z-index:40;width:54px;overflow:hidden!important;transition:width .2s ease,box-shadow .2s}.mn-shell .tab-bar:hover,.mn-shell .tab-bar:focus-within{width:220px;transition-delay:3s;box-shadow:12px 0 32px #0008}.mn-shell .tab-bar:focus-within{transition-delay:0s}.mn-shell .tab-bar:not(:hover):not(:focus-within) :is(.mwt-title,.mwt-x){display:none!important}.mn-shell #mw-tabs .mwt{padding-inline:8px!important;width:100%!important;max-width:none!important;flex:none!important;min-height:36px}.mn-shell .url-form{grid-area:1/2;background:#0d1020;padding:10px 14px;margin:0!important}.mn-shell>.tab-panel{grid-area:2/2;min-height:0;height:100%}}"
 + "#mn-bg .g{display:grid;grid-template-columns:1fr 1fr;gap:8px}#mn-bg button{display:flex!important;flex-direction:column;align-items:stretch;min-width:0;text-align:center;background:#ffffff0d;color:inherit;font:600 12px system-ui;border:1px solid #ffffff26;border-radius:12px;padding:5px;cursor:pointer}#mn-bg button[aria-pressed=true]{border-color:#2de2a6;box-shadow:0 0 0 1px #2de2a6}#mn-bg canvas{width:100%;display:block;border-radius:8px;background:#070913;margin-bottom:4px}#mn-bg label{display:flex;justify-content:space-between;align-items:center;margin-top:12px}";
/* One quiet, consistent skin for every panel. Styling only: no layout or behavior changes. */
var P = ":is(.mws,.mww-card,.mwsch-card,.mwc,.mwg-shell,.mwg-player,.mwe-pop,#mw-ai,#mw-ai-panel)";
var skin = "body " + P + "{background:#111319!important;background-image:none!important;color:#e9ebf1!important;border:1px solid #272b36!important;border-radius:14px!important;box-shadow:0 20px 50px #0009!important;font-family:'Manrope Variable',system-ui,sans-serif!important;letter-spacing:0}"
 + "body :is(.mwc-side,.mwc-head,.mwg-head,.mwg-rail,.mwg-bar,.mws-head){background:#0d0f14!important;background-image:none!important;border-color:#272b36!important}"
 + "body " + P + " :is(button,input,textarea,select){border-radius:8px!important;text-shadow:none!important;box-shadow:none!important;font-family:inherit}"
 + "body " + P + " :is(input,textarea,select,.mwg-search){background:#0b0d11!important;border:1px solid #2e3341!important;color:#e9ebf1!important}"
 + "body :is(.mwg-btn,.mwg-chip,.mwg-pill,.mwc-btn:not(#_),.mwc-chip,.mwsch-btn,.mww-btn):not(.nav-btn){background:#1b1e27;border:1px solid #2e3341!important;font-weight:600}"
 + "body :is(.mww-btn:first-of-type,.mwsch-btn:first-of-type,.mwg-chip.on,.mwc-chip.on){background:var(--mw-accent,#4d7cff)!important;color:#0b0d11!important;border-color:transparent!important}"
 + "body :is(.mwg-card,.mwc-card,.mwc-bubble,.mwc-trow){border-radius:10px!important;box-shadow:none!important}body .mwg-card{border:1px solid #272b36!important;background:#161922!important}"
 + "body " + P + " :is(h1,h2,h3,strong,.mwc-title){letter-spacing:-.01em!important;text-transform:none!important}body .mws h3{font-size:13px!important;color:#aab0bf!important}"
 + "body " + P + " :focus-visible{outline:2px solid var(--mw-accent,#4d7cff)!important;outline-offset:2px}";
/* Desktop layouts (phones keep the previous ones). */
var wide = "@media(min-width:760px){"
 + "body .mwc.mwc-panel{position:fixed!important;top:0!important;right:0!important;bottom:0!important;left:auto!important;width:min(780px,70vw)!important;height:auto!important;max-height:none!important;border-radius:0!important}.mwc .mwc-side{width:240px!important;flex:0 0 240px!important}.mwc .mwc-main{flex:1!important;min-width:0}"
 + "body #mw-ai{top:0!important;right:0!important;bottom:0!important;left:auto!important;width:460px!important;height:auto!important;max-height:none!important;border-radius:0!important}"
 + "body .mwg-browser{display:grid!important;grid-template-columns:200px minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}.mwg-browser>.mwg-head{grid-column:1/3}.mwg-browser>.mwg-chips{grid-area:2/1;display:flex!important;flex-direction:column!important;flex-wrap:nowrap!important;align-items:stretch!important;gap:4px;overflow-y:auto;overflow-x:hidden;padding:12px 10px!important;border-right:1px solid #272b36}.mwg-browser>.mwg-chips>*{text-align:left!important;flex:none!important;width:100%}.mwg-browser>.mwg-scroll{grid-area:2/2;min-height:0}"
 + "body .mws{top:50%!important;left:50%!important;right:auto!important;transform:translate(-50%,-50%)!important;width:min(820px,calc(100vw - 48px))!important;height:min(580px,calc(100vh - 48px))!important;max-height:none!important;overflow:hidden!important;display:grid!important;grid-template-columns:190px minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);gap:0 20px}.mws>.mws-head{grid-column:1/3}.mws>.mn-nav{grid-area:2/1;display:flex;flex-direction:column;gap:4px;border-right:1px solid #272b36;padding-right:10px}.mws>section{grid-area:2/2;overflow:auto;margin:0!important;border:0!important;align-self:stretch}.mws>section:not(.mn-on){display:none!important}body .mws #mn-bg .g{grid-template-columns:repeat(3,1fr)}"
 + "body .mws .mn-nav button{border:0;background:transparent;color:#aab0bf;text-align:left;padding:10px 12px;font:600 13px system-ui;cursor:pointer}body .mws .mn-nav button[aria-current=true]{background:#1e2230;color:#fff}}"
 + "@media(max-width:759px){.mn-nav{display:none}}";
var TITLES = {"Background":"Backgrounds"};
function tabs(panel) {
  var secs = Array.prototype.filter.call(panel.children, function (c) { return c.localName === "section"; });
  var nav = panel.querySelector(".mn-nav") || el("nav", {"class":"mn-nav", "aria-label":"Settings sections"}, panel);
  if (nav.children.length === secs.length) return;
  nav.textContent = "";
  var buttons = secs.map(function (s) {
    var h = s.querySelector("h3"), b = el("button", {type:"button"}, nav), name = h ? h.textContent : "More";
    b.textContent = TITLES[name] || name;
    b.onclick = function (e) { e.stopPropagation(); show(s, b); };
    return b;
  });
  function show(s, b) { secs.forEach(function (x) { x.classList.toggle("mn-on", x === s); }); buttons.forEach(function (x) { x.setAttribute("aria-current", String(x === b)); }); }
  if (secs.length) show(secs[0], buttons[0]);
}
var mounted = false;
function mount() {
  var bar = document.querySelector(".top-bar"); if (bar) bar.parentElement.classList.add("mn-shell");
  var panel = document.querySelector(".mws"); if (panel && !panel.querySelector("#mn-bg")) section(panel);
  if (panel) tabs(panel);
  if (mounted || !bar) return; mounted = true;
  el("style", {}, document.body).textContent = css + skin + wide;
}
function section(panel) {
  var box = el("section", {id:"mn-bg"}, panel); el("h3", {}, box).textContent = "Background";
  var g = el("div", {"class":"g"}, box);
  function mark() { g.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.id === cfg.bg)); }); }
  Object.keys(NAMES).forEach(function (id) {
    var b = el("button", {type:"button", "data-id":id}, g), c = el("canvas", {width:320, height:180}, b);
    if (id !== "classic") draw(c.getContext("2d"), id, 320, 180, 4, 1); else for (var i = 0; i < 160; i++) { var x = c.getContext("2d"); x.fillStyle = "#889"; x.fillRect(i % 16 * 20 + 10, Math.floor(i / 16) * 20, 2, 2); }
    el("span", {}, b).textContent = NAMES[id];
    b.onclick = function () { cfg.bg = id; save(); mark(); };
  });
  [["speed","Speed",0,2],["intensity","Intensity",.3,1.6],["opacity","Opacity",.1,1]].forEach(function (s) {
    var l = el("label", {}, box); l.textContent = s[1];
    var r = el("input", {type:"range", min:s[2], max:s[3], step:.1}, l); r.value = cfg[s[0]];
    r.oninput = function () { cfg[s[0]] = +r.value; save(); };
  });
  mark();
}
new MutationObserver(scan).observe(document.documentElement, {subtree:true, childList:true, attributes:true, attributeFilter:["src"]});
scan();
})();
