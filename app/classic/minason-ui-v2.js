/* Minason Web v2 interface layer. Styling only: loads last and overrides older styles. */
(function () {
  "use strict";
  if (document.getElementById("mw-ui-v2")) return;
  window.addEventListener("message", function (e) {
    var d = e.data;
    if (!d || !e.source || (d.type !== "mw-bg-get" && d.type !== "mw-bg-set")) return;
    var v = "waves";
    try {
      if (d.type === "mw-bg-set" && /^[a-z]{1,12}$/.test(d.v)) localStorage.setItem("mw-bg-effect", d.v);
      v = localStorage.getItem("mw-bg-effect") || v;
    } catch (err) {}
    if (d.type === "mw-bg-get") e.source.postMessage({ type: "mw-bg-is", v: v }, "*");
  });
  function q(x) { return document.querySelector(x); }
  function byIcon(n) { return Array.from(document.querySelectorAll(".omnibox-nav button")).find(function (b) { return b.textContent.indexOf(n) > -1; }); }
  function open(v) {
    if (v === "chat" && window.minasonChat) return window.minasonChat.open();
    var el = v === "games" ? q("#mw-games-toggle") : v === "ai" ? q("#mw-ai-btn") : v === "settings" ? byIcon("tune") : v === "home" ? byIcon("home") : null;
    if (el) el.click();
  }
  window.addEventListener("message", function (e) { if (e.data && e.data.type === "mw-open") open(e.data.v); });
  var rail = document.createElement("nav");
  rail.id = "mw-rail";
  [["home", "Home", "M3 11l9-8 9 8M5 10v10h14V10"], ["games", "Games", "M7 8h10a5 5 0 010 10l-3-2h-4l-3 2A5 5 0 017 8zM8 11v4M6 13h4M16 12h.1"], ["ai", "Minason AI", "M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z"], ["chat", "Chat", "M4 4h16v13H9l-5 4z"], ["settings", "Settings", "M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4"]].forEach(function (a) {
    var b = document.createElement("button");
    b.type = "button"; b.title = a[1]; b.setAttribute("aria-label", "Sidebar: " + a[1]); b.dataset.k = a[0];
    b.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' + a[2] + '"/></svg>';
    b.onclick = function () { open(a[0]); };
    rail.appendChild(b);
  });
  document.body.appendChild(rail);
  var s = document.createElement("style");
  s.id = "mw-ui-v2";
  s.textContent = `
:root{--u-s1:color-mix(in srgb,var(--mw-bg) 92%,#fff);--u-s2:color-mix(in srgb,var(--mw-bg) 86%,#fff);--u-line:rgba(255,255,255,.09);--mw-line:var(--u-line)}
html,body,body>div{background:var(--mw-bg)!important;background-image:none!important}
html body .top-bar{background:var(--u-s1)!important;backdrop-filter:none;-webkit-backdrop-filter:none;box-shadow:none;border-bottom:1px solid var(--u-line)!important;padding:6px 8px!important;gap:6px!important}
html body .mwt{border-radius:8px;border:1px solid transparent;box-shadow:none;font-weight:550;transition:background .15s,color .15s;transform:none}
html body .mwt.on{background:var(--u-s2);border-color:var(--u-line);box-shadow:inset 0 -2px 0 var(--mw-accent)}
html body .mwt-add,html body .mwt-x,html body .nav-btn{border-radius:7px}
html body .url-wrap,html body .url-form{min-width:0;flex:1 1 auto}
html body .top-bar .url-input,html body .top-bar input{background:var(--mw-bg)!important;border-radius:9px!important;border:1px solid var(--u-line)!important;box-shadow:none!important;min-height:34px}
html body .top-bar input:focus{border-color:var(--mw-accent)!important;box-shadow:0 0 0 3px color-mix(in srgb,var(--mw-accent) 24%,transparent)!important}
html body .chip{border-radius:8px}
html body .top-bar .mwc-btn,html body #mw-ai-btn,html body #mw-games-toggle:not(.mw-games-floating){height:34px;min-width:34px;margin:0 0 0 4px;border-radius:9px!important;background:var(--u-s2)!important;border:1px solid var(--u-line)!important;box-shadow:none;color:var(--mw-fg)!important;font-weight:600;transition:border-color .15s,background .15s}
html body .top-bar .mwc-btn:hover,html body #mw-ai-btn:hover,html body #mw-games-toggle:hover{border-color:var(--mw-accent)!important}
html body .top-bar .mwc-btn{order:1}html body .top-bar #mw-ai-btn{order:2}html body .top-bar #mw-games-toggle{order:3}
html body .mws,html body .mwc-panel,html body #mw-ai,html body .mww-card,html body .mww-pop,html body .mwsch-card{border-radius:14px!important;background:var(--u-s1)!important;border:1px solid var(--u-line)!important;box-shadow:0 18px 50px rgba(0,0,0,.45)!important}
html body .mwg-card,html body .mww-rel{border-radius:10px;box-shadow:none}
html body .mwg-btn,html body .mwg-chip,html body .mww-btn,html body .tab-panel button:not(.tab-button){border-radius:8px!important}
html body .mww-tg{border-radius:5px}
html body .mww-spot{border-radius:10px}
html body #mw-boot-screen{background:var(--mw-bg)!important}
html body #mw-boot-screen::before,html body #mw-boot-screen::after,html body .mw-boot-spinner+.mw-boot-core::after,#xsnow,#xtree{display:none!important}
html body .mw-boot-core{background:var(--u-s2);border-radius:12px;box-shadow:none}
html body .mw-boot-emblem::before,html body .mw-boot-emblem::after{display:none}
html body .mw-boot-wordmark{letter-spacing:.02em}
html body .tab-bar{padding-bottom:6px;border-bottom:1px solid var(--u-line)}
html body .mwt{height:34px}
html body .nav-btn{width:34px;height:34px;background:transparent;border:1px solid transparent}
html body .nav-btn:hover{background:var(--u-s2);border-color:var(--u-line)}
@media(max-width:640px){html body .top-bar{padding:4px 5px!important}html body .top-bar #mw-games-toggle .mw-games-label,html body #mw-ai-btn span+span{display:none}html body .top-bar .mwc-btn,html body #mw-ai-btn,html body #mw-games-toggle:not(.mw-games-floating){height:32px;min-width:32px;margin-left:2px;padding:0 7px}}
html body .top-bar .material-symbols-outlined{display:inline-block;width:1em;overflow:hidden;white-space:nowrap}
#mw-rail{position:fixed;left:0;top:0;bottom:0;width:56px;z-index:2000;display:flex;flex-direction:column;align-items:center;gap:12px;padding:12px 0;box-sizing:border-box;background:#0a0a0b;border-right:1px solid var(--u-line)}
#mw-rail button{width:40px;height:40px;flex:none;border-radius:50%;display:grid;place-items:center;background:#161619;border:1px solid var(--u-line);color:#a9a9b2;cursor:pointer}
#mw-rail button:hover{color:#fff;border-color:var(--mw-accent)}
#mw-rail button[data-k=settings]{margin-top:auto}
@media(min-width:701px){html body .top-bar{box-sizing:border-box;width:100%;padding-left:64px!important}html body .tab-panel{box-sizing:border-box;margin-left:56px!important;width:calc(100% - 56px)!important}html body .top-bar #mw-ai-btn,html body .top-bar #mw-games-toggle,html body .top-bar .mwc-btn{display:none}}
@media(max-width:700px){#mw-rail{display:none}}
@media(max-width:700px){html body .top-bar .browser-omnibox-shell{display:flex;flex-wrap:wrap;width:100%;gap:4px;justify-content:flex-end}html body .top-bar .url-wrap{order:-1;flex:1 0 100%}html body .top-bar .omnibox-nav{order:0;margin:0}html body .top-bar .omnibox-nav:first-child{margin-right:auto}html body .top-bar .url-form,html body .top-bar .browser-omnibox-shell{box-sizing:border-box;width:100%;max-width:100%;min-width:0;margin:0}}
@media(prefers-reduced-motion:reduce){html body *{transition-duration:.01ms!important}}`;
  (document.head || document.documentElement).appendChild(s);
})();
