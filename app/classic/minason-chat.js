/* Minason Chat: iOS-style live chat + group call
   Chat: Supabase Realtime (Broadcast + Presence, no tables needed)
   Calls: LiveKit Cloud, tokens minted by the Supabase Edge Function in supabase/functions/livekit-token
   Only public values live here. NEVER put the LiveKit API secret or a Supabase secret key in this file. */
(function () {
  "use strict";
  if (window.__minasonChatLoaded) return;
  window.__minasonChatLoaded = true;

  var CONFIG = Object.assign({
    supabaseUrl: "https://jfyiacqukplisjqoduwz.supabase.co",
    supabaseAnonKey: "sb_publishable_WdMhXxnm_hbValzrizv0gg_-bPU9C6I",
    livekitUrl: "wss://minason-chat-16m5bz2l.livekit.cloud",
    tokenFunction: "livekit-token",
    channel: "minason-chat",
    maxLen: 500
  }, window.MINASON_CHAT_CONFIG || {});

  var SUPABASE_JS = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js";
  var LIVEKIT_JS = "https://cdn.jsdelivr.net/npm/livekit-client@2.5.7/dist/livekit-client.umd.js";
  var SVGNS = "http://www.w3.org/2000/svg";

  var P = {
    chat: "M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z",
    phone: "M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z",
    x: "M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z",
    send: "M12 4l-6.5 6.5 1.4 1.4L11 7.8V20h2V7.8l4.1 4.1 1.4-1.4z",
    mic: "M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z",
    slash: "M4.27 3L3 4.27l16.73 16.73L21 19.73z",
    chev: "M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6z",
    people: "M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"
  };

  /* ---------- helpers ---------- */
  function $(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function icon(d, size, extra) {
    var s = document.createElementNS(SVGNS, "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("width", size || 20);
    s.setAttribute("height", size || 20);
    s.setAttribute("aria-hidden", "true");
    [d, extra].forEach(function (pd) {
      if (!pd) return;
      var p = document.createElementNS(SVGNS, "path");
      p.setAttribute("d", pd);
      p.setAttribute("fill", "currentColor");
      s.appendChild(p);
    });
    return s;
  }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function lsGet(k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function uid() {
    try { if (crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
    return Math.random().toString(36).slice(2) + Date.now().toString(36);
  }
  function hue(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; }
  function paintAvatar(el, name) {
    el.textContent = ((name || "?").trim()[0] || "?").toUpperCase();
    el.style.background = "hsl(" + hue(name || "?") + ",55%,46%)";
  }
  function clean(s, n) { return String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, n); }
  function fmtTime(ts) { try { return new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); } catch (e) { return ""; } }
  function fmtDur(s) { var m = Math.floor(s / 60), r = s % 60; return m + ":" + (r < 10 ? "0" : "") + r; }
  function cfgOK() { return !!(CONFIG.supabaseUrl && CONFIG.supabaseAnonKey); }
  function callOK() { return !!CONFIG.livekitUrl; }

  var loaded = {};
  function loadScript(src, test) {
    if (test()) return Promise.resolve();
    if (loaded[src]) return loaded[src];
    loaded[src] = new Promise(function (res, rej) {
      var s = document.createElement("script");
      s.src = src;
      s.onload = function () { res(); };
      s.onerror = function () { delete loaded[src]; rej(new Error("Could not load a required library")); };
      document.head.appendChild(s);
    });
    return loaded[src];
  }

  /* ---------- state ---------- */
  var S = {
    id: uid(), name: lsGet("mwc-name"), msgs: [], unread: 0, open: false, renaming: false,
    sb: null, ch: null, ready: false, online: 0, callCount: 0,
    inCall: false, joining: false, room: null, callStart: 0, timer: 0,
    ring: null, ringTimer: 0, dismissed: {}, lastSend: 0, sheetOpen: false, needAudio: false
  };
  var E = {};

  /* ---------- styles ---------- */
  var CSS = [
    ".mwc{font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','SF Pro Display',system-ui,'Manrope Variable',sans-serif;-webkit-font-smoothing:antialiased;color:#fff;box-sizing:border-box}",
    ".mwc *{box-sizing:border-box}",
    ".mwc-btn{position:relative;flex:none;width:34px;height:34px;margin-left:6px;border-radius:50%;border:1px solid rgba(255,255,255,.18) !important;background:linear-gradient(180deg,#3d9bff,#0a84ff) !important;color:#fff !important;display:inline-grid;place-items:center;cursor:pointer;padding:0;box-shadow:inset 0 1px 0 rgba(255,255,255,.4),0 4px 14px rgba(10,132,255,.35);transition:transform .4s cubic-bezier(.34,1.56,.64,1)}",
    ".mwc-btn:active{transform:scale(.9)}",
    ".mwc-btn.float{position:fixed;top:10px;right:12px;margin:0;z-index:2147482900}",
    ".mwc-badge{position:absolute;top:-5px;right:-5px;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:#ff3b30;color:#fff;font:600 11px/18px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;text-align:center;box-shadow:0 0 0 2px rgba(20,20,24,.95);transform:scale(0);transition:transform .4s cubic-bezier(.34,1.56,.64,1)}",
    ".mwc-badge.on{transform:scale(1)}",
    ".mwc-panel{position:fixed;top:60px;right:12px;width:380px;max-width:calc(100vw - 16px);height:600px;display:flex;flex-direction:column;overflow:hidden;z-index:2147483000;border-radius:26px;background:rgba(28,28,30,.8);-webkit-backdrop-filter:blur(40px) saturate(180%);backdrop-filter:blur(40px) saturate(180%);border:1px solid rgba(255,255,255,.12);box-shadow:0 30px 80px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.1);transform-origin:top right;opacity:0;transform:scale(.9) translateY(-10px);pointer-events:none;transition:transform .45s cubic-bezier(.34,1.4,.5,1),opacity .25s}",
    ".mwc-panel.open{opacity:1;transform:none;pointer-events:auto}",
    ".mwc-head{display:flex;align-items:center;gap:8px;padding:12px 12px 10px 18px;border-bottom:1px solid rgba(255,255,255,.08)}",
    ".mwc-ht{flex:1;min-width:0}",
    ".mwc-title{font-size:17px;font-weight:700;letter-spacing:-.01em}",
    ".mwc-sub{display:block;max-width:100%;padding:0;border:0 !important;background:none !important;color:#8e8e93 !important;font-size:12px;text-align:left;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".mwc-cbtn,.mwc-xbtn{flex:none;width:34px;height:34px;border-radius:50%;border:0 !important;display:grid;place-items:center;cursor:pointer;padding:0;color:#fff !important;transition:transform .35s cubic-bezier(.34,1.56,.64,1),filter .2s}",
    ".mwc-cbtn{background:#30d158 !important}",
    ".mwc-cbtn.live{background:#ff453a !important}",
    ".mwc-xbtn{background:rgba(120,120,128,.32) !important;width:30px;height:30px}",
    ".mwc-cbtn:active,.mwc-xbtn:active{transform:scale(.88)}",
    ".mwc-banner{display:none;align-items:center;justify-content:space-between;margin:8px 12px 0;padding:7px 8px 7px 14px;border-radius:16px;background:rgba(48,209,88,.16);color:#30d158;font-size:13px;font-weight:600}",
    ".mwc-banner.on{display:flex}",
    ".mwc-join{border:0 !important;border-radius:14px;padding:6px 14px;background:#30d158 !important;color:#000 !important;font-weight:700;font-size:13px;cursor:pointer}",
    ".mwc-list{flex:1;overflow-y:auto;padding:10px 12px;display:flex;flex-direction:column;scrollbar-width:thin}",
    ".mwc-empty{margin:auto;text-align:center;color:#8e8e93;font-size:14px;line-height:1.5;padding:0 30px}",
    ".mwc-time{align-self:center;margin:12px 0 4px;color:#8e8e93;font-size:11px;font-weight:600}",
    ".mwc-sys{align-self:center;margin:8px 0;color:#8e8e93;font-size:12px;text-align:center}",
    ".mwc-row{display:flex;animation:mwcPop .35s cubic-bezier(.34,1.4,.5,1) both}",
    ".mwc-row.gap{margin-top:8px}",
    ".mwc-row.mine{justify-content:flex-end}",
    ".mwc-stack{max-width:78%;display:flex;flex-direction:column}",
    ".mwc-row.mine .mwc-stack{align-items:flex-end}",
    ".mwc-who{margin:0 0 2px 12px;color:#8e8e93;font-size:11px}",
    ".mwc-bubble{padding:8px 13px;border-radius:19px;background:#3a3a3c;font-size:15px;line-height:1.3;word-break:break-word;white-space:pre-wrap}",
    ".mwc-row.mine .mwc-bubble{background:#0a84ff}",
    ".mwc-row:not(.mine) .mwc-bubble.ct{border-top-left-radius:6px}",
    ".mwc-row:not(.mine) .mwc-bubble.cb{border-bottom-left-radius:6px}",
    ".mwc-row.mine .mwc-bubble.ct{border-top-right-radius:6px}",
    ".mwc-row.mine .mwc-bubble.cb{border-bottom-right-radius:6px}",
    ".mwc-comp{display:flex;align-items:center;gap:8px;padding:8px 10px 12px;border-top:1px solid rgba(255,255,255,.06)}",
    ".mwc-input{flex:1;min-width:0;height:38px;border-radius:19px;border:1px solid rgba(255,255,255,.1) !important;background:rgba(118,118,128,.24) !important;color:#fff !important;padding:0 15px !important;font-size:15px !important;outline:none !important}",
    ".mwc-input::placeholder{color:#8e8e93}",
    ".mwc-send{flex:none;width:34px;height:34px;border-radius:50%;border:0 !important;background:#0a84ff !important;color:#fff !important;display:grid;place-items:center;cursor:pointer;padding:0;opacity:.35;transform:scale(.9);transition:opacity .2s,transform .35s cubic-bezier(.34,1.56,.64,1)}",
    ".mwc-send.on{opacity:1;transform:none}",
    ".mwc-gate{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:28px;text-align:center;background:rgba(28,28,30,.96);z-index:3}",
    ".mwc-gate.on{display:flex}",
    ".mwc-gicon{width:72px;height:72px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(180deg,#3d9bff,#0a84ff);box-shadow:0 10px 30px rgba(10,132,255,.4)}",
    ".mwc-gate h2{margin:6px 0 0;font-size:22px;font-weight:700;letter-spacing:-.02em}",
    ".mwc-gate p{margin:0;color:#8e8e93;font-size:14px;line-height:1.45}",
    ".mwc-gate .mwc-input{width:100%;flex:none;height:44px;border-radius:14px;text-align:center;font-size:17px !important}",
    ".mwc-primary{width:100%;height:46px;border:0 !important;border-radius:14px;background:#0a84ff !important;color:#fff !important;font-size:16px;font-weight:600;cursor:pointer;transition:transform .3s cubic-bezier(.34,1.56,.64,1)}",
    ".mwc-primary:active{transform:scale(.97)}",
    ".mwc-shake{animation:mwcShake .4s}",
    ".mwc-island{position:fixed;top:10px;left:50%;width:126px;height:37px;margin-left:-63px;border-radius:20px;background:#000;color:#fff;overflow:hidden;z-index:2147483200;opacity:0;pointer-events:none;box-shadow:0 8px 30px rgba(0,0,0,.5);transition:width .55s cubic-bezier(.34,1.4,.5,1),margin-left .55s cubic-bezier(.34,1.4,.5,1),height .55s cubic-bezier(.34,1.4,.5,1),border-radius .55s,opacity .25s}",
    ".mwc-island.ring{width:min(94vw,380px);margin-left:calc(min(94vw,380px) / -2);height:84px;border-radius:42px;opacity:1;pointer-events:auto}",
    ".mwc-island.live{width:176px;margin-left:-88px;opacity:1;pointer-events:auto;cursor:pointer}",
    ".mwc-i-ring,.mwc-i-live{display:none;height:100%;align-items:center}",
    ".mwc-island.ring .mwc-i-ring{display:flex;gap:12px;padding:0 18px 0 18px;animation:mwcFade .45s .12s both}",
    ".mwc-island.live .mwc-i-live{display:flex;justify-content:space-between;padding:0 14px;font-size:13px;font-weight:600;animation:mwcFade .35s both}",
    ".mwc-av{flex:none;width:48px;height:48px;border-radius:50%;display:grid;place-items:center;font-size:20px;font-weight:700;color:#fff}",
    ".mwc-i-txt{flex:1;min-width:0}",
    ".mwc-i-name{font-size:16px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".mwc-i-sub{font-size:13px;color:#8e8e93;margin-top:1px}",
    ".mwc-rb{flex:none;width:48px;height:48px;border-radius:50%;border:0 !important;display:grid;place-items:center;cursor:pointer;padding:0;color:#fff !important;transition:transform .3s cubic-bezier(.34,1.56,.64,1)}",
    ".mwc-rb:active{transform:scale(.88)}",
    ".mwc-rb.no{background:#ff453a !important}",
    ".mwc-rb.no svg{transform:rotate(135deg)}",
    ".mwc-rb.yes{background:#30d158 !important;animation:mwcRingPulse 1.2s infinite}",
    ".mwc-dot{width:8px;height:8px;border-radius:50%;background:#30d158;animation:mwcBlink 1.4s infinite}",
    ".mwc-i-cnt{display:flex;align-items:center;gap:4px;color:#30d158}",
    ".mwc-sheet{position:fixed;inset:0;z-index:2147483100;display:flex;flex-direction:column;align-items:center;padding:56px 20px 34px;background:radial-gradient(90vmax 60vmax at 50% -10%,rgba(48,209,88,.16),transparent),rgba(12,12,16,.9);-webkit-backdrop-filter:blur(36px);backdrop-filter:blur(36px);opacity:0;transform:translateY(24px) scale(.98);pointer-events:none;transition:opacity .3s,transform .5s cubic-bezier(.34,1.3,.5,1)}",
    ".mwc-sheet.open{opacity:1;transform:none;pointer-events:auto}",
    ".mwc-s-top{width:100%;max-width:560px;display:flex;align-items:center;justify-content:center;position:relative;flex-direction:column;gap:2px}",
    ".mwc-s-min{position:absolute;left:0;top:0;width:36px;height:36px;border-radius:50%;border:0 !important;background:rgba(120,120,128,.32) !important;color:#fff !important;display:grid;place-items:center;cursor:pointer;padding:0}",
    ".mwc-s-title{font-size:20px;font-weight:700}",
    ".mwc-s-time{font-size:14px;color:#8e8e93;font-variant-numeric:tabular-nums}",
    ".mwc-grid{flex:1;width:100%;max-width:560px;overflow-y:auto;display:flex;flex-wrap:wrap;align-content:center;justify-content:center;gap:26px 24px;padding:20px 0}",
    ".mwc-tile{width:96px;text-align:center}",
    ".mwc-tile .mwc-av{width:88px;height:88px;margin:0 auto 8px;font-size:34px;position:relative;transition:box-shadow .2s}",
    ".mwc-tile.speaking .mwc-av{box-shadow:0 0 0 4px #30d158,0 0 28px rgba(48,209,88,.6)}",
    ".mwc-tile .mwc-nm{font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".mwc-muted{position:absolute;right:-2px;bottom:-2px;width:26px;height:26px;border-radius:50%;background:#2c2c2e;color:#ff453a;display:grid;place-items:center;border:2px solid #0c0c10}",
    ".mwc-ctls{display:flex;gap:34px;align-items:flex-start}",
    ".mwc-ctl{display:flex;flex-direction:column;align-items:center;gap:8px;font-size:12px;color:#d1d1d6}",
    ".mwc-ctl button{width:68px;height:68px;border-radius:50%;border:0 !important;display:grid;place-items:center;cursor:pointer;padding:0;background:rgba(120,120,128,.36) !important;color:#fff !important;transition:transform .35s cubic-bezier(.34,1.56,.64,1),background .2s}",
    ".mwc-ctl button:active{transform:scale(.9)}",
    ".mwc-ctl button.off{background:#fff !important;color:#000 !important}",
    ".mwc-ctl button.end{background:#ff453a !important}",
    ".mwc-ctl button.end svg{transform:rotate(135deg)}",
    ".mwc-audio-btn{display:none;margin-bottom:14px;border:0 !important;border-radius:16px;padding:9px 18px;background:#0a84ff !important;color:#fff !important;font-weight:600;font-size:14px;cursor:pointer}",
    ".mwc-audio-btn.on{display:inline-block}",
    "@keyframes mwcPop{from{opacity:0;transform:scale(.85) translateY(8px)}to{opacity:1;transform:none}}",
    "@keyframes mwcFade{from{opacity:0}to{opacity:1}}",
    "@keyframes mwcShake{20%{transform:translateX(-7px)}40%{transform:translateX(6px)}60%{transform:translateX(-4px)}80%{transform:translateX(3px)}}",
    "@keyframes mwcBlink{50%{opacity:.35}}",
    "@keyframes mwcRingPulse{0%{box-shadow:0 0 0 0 rgba(48,209,88,.55)}100%{box-shadow:0 0 0 16px rgba(48,209,88,0)}}",
    "@media (max-width:640px){.mwc-panel{top:auto !important;left:0 !important;right:0 !important;bottom:0;width:100%;max-width:100%;height:88vh !important;border-radius:26px 26px 0 0;transform-origin:bottom center;transform:translateY(40px)}.mwc-panel.open{transform:none}.mwc-tile{width:84px}}",
    "@media (prefers-reduced-motion:reduce){.mwc *,.mwc{animation:none !important;transition-duration:.01ms !important}}"
  ].join("\n");

  /* ---------- build UI ---------- */
  function build() {
    var st = document.createElement("style");
    st.textContent = CSS;
    document.head.appendChild(st);

    /* toolbar button */
    E.btn = $("button", "mwc mwc-btn");
    E.btn.type = "button";
    E.btn.title = "Minason Chat";
    E.btn.setAttribute("aria-label", "Minason Chat");
    E.btn.appendChild(icon(P.chat, 18));
    E.badge = $("span", "mwc-badge");
    E.btn.appendChild(E.badge);
    E.btn.addEventListener("click", function (e) { e.stopPropagation(); S.open ? closePanel() : openPanel(); });

    /* chat panel */
    var p = E.panel = $("div", "mwc mwc-panel");
    var head = $("div", "mwc-head");
    var ht = $("div", "mwc-ht");
    ht.appendChild($("div", "mwc-title", "Minason Chat"));
    E.sub = $("button", "mwc-sub");
    E.sub.type = "button";
    E.sub.title = "Change name";
    E.sub.addEventListener("click", function () { S.renaming = true; renderGate(); });
    ht.appendChild(E.sub);
    E.callBtn = $("button", "mwc-cbtn");
    E.callBtn.type = "button";
    E.callBtn.title = "Start or join the call";
    E.callBtn.appendChild(icon(P.phone, 18));
    E.callBtn.addEventListener("click", function () { S.inCall ? openSheet() : startCall(); });
    var xb = $("button", "mwc-xbtn");
    xb.type = "button";
    xb.setAttribute("aria-label", "Close");
    xb.appendChild(icon(P.x, 16));
    xb.addEventListener("click", closePanel);
    head.appendChild(ht); head.appendChild(E.callBtn); head.appendChild(xb);

    E.banner = $("div", "mwc-banner");
    E.bannerTxt = $("span", "", "");
    var jb = $("button", "mwc-join", "Join");
    jb.type = "button";
    jb.addEventListener("click", startCall);
    E.banner.appendChild(E.bannerTxt); E.banner.appendChild(jb);

    E.list = $("div", "mwc-list");

    var comp = $("div", "mwc-comp");
    E.input = $("input", "mwc-input");
    E.input.type = "text";
    E.input.placeholder = "Message";
    E.input.maxLength = CONFIG.maxLen;
    E.input.setAttribute("autocomplete", "off");
    E.input.addEventListener("input", updateSend);
    E.input.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); sendMsg(); } });
    E.send = $("button", "mwc-send");
    E.send.type = "button";
    E.send.setAttribute("aria-label", "Send");
    E.send.appendChild(icon(P.send, 20));
    E.send.addEventListener("click", sendMsg);
    comp.appendChild(E.input); comp.appendChild(E.send);

    E.gate = $("div", "mwc-gate");

    p.appendChild(head); p.appendChild(E.banner); p.appendChild(E.list); p.appendChild(comp); p.appendChild(E.gate);
    ["keydown", "keyup", "keypress"].forEach(function (ev) {
      p.addEventListener(ev, function (e) { if (ev === "keydown" && e.key === "Escape") closePanel(); e.stopPropagation(); });
    });
    document.body.appendChild(p);

    /* dynamic island */
    var isl = E.island = $("div", "mwc mwc-island");
    var ir = $("div", "mwc-i-ring");
    E.ringAv = $("div", "mwc-av");
    var it = $("div", "mwc-i-txt");
    E.ringName = $("div", "mwc-i-name");
    it.appendChild(E.ringName);
    it.appendChild($("div", "mwc-i-sub", "Minason Chat call"));
    var no = $("button", "mwc-rb no"); no.type = "button"; no.setAttribute("aria-label", "Decline"); no.appendChild(icon(P.phone, 22));
    var yes = $("button", "mwc-rb yes"); yes.type = "button"; yes.setAttribute("aria-label", "Accept"); yes.appendChild(icon(P.phone, 22));
    no.addEventListener("click", function (e) { e.stopPropagation(); declineRing(); });
    yes.addEventListener("click", function (e) { e.stopPropagation(); acceptRing(); });
    ir.appendChild(E.ringAv); ir.appendChild(it); ir.appendChild(no); ir.appendChild(yes);
    var il = $("div", "mwc-i-live");
    il.appendChild($("span", "mwc-dot"));
    E.liveTime = $("span", "", "0:00");
    var cnt = $("span", "mwc-i-cnt");
    cnt.appendChild(icon(P.people, 16));
    E.liveCnt = $("span", "", "1");
    cnt.appendChild(E.liveCnt);
    il.appendChild(E.liveTime); il.appendChild(cnt);
    isl.appendChild(ir); isl.appendChild(il);
    isl.addEventListener("click", function () { if (isl.classList.contains("live")) openSheet(); });
    document.body.appendChild(isl);

    /* call sheet */
    var sh = E.sheet = $("div", "mwc mwc-sheet");
    var top = $("div", "mwc-s-top");
    var mn = $("button", "mwc-s-min"); mn.type = "button"; mn.setAttribute("aria-label", "Minimize"); mn.appendChild(icon(P.chev, 22));
    mn.addEventListener("click", minimizeSheet);
    top.appendChild(mn);
    top.appendChild($("div", "mwc-s-title", "Minason Chat"));
    E.sheetTime = $("div", "mwc-s-time", "Connecting\u2026");
    top.appendChild(E.sheetTime);
    E.grid = $("div", "mwc-grid");
    E.audioBtn = $("button", "mwc-audio-btn", "Tap to enable audio");
    E.audioBtn.type = "button";
    E.audioBtn.addEventListener("click", function () { if (S.room) S.room.startAudio().then(function () { S.needAudio = false; E.audioBtn.classList.remove("on"); }).catch(function () {}); });
    var ctls = $("div", "mwc-ctls");
    var c1 = $("div", "mwc-ctl");
    E.muteBtn = $("button", ""); E.muteBtn.type = "button";
    E.muteBtn.addEventListener("click", toggleMute);
    E.muteLbl = $("span", "", "Mute");
    c1.appendChild(E.muteBtn); c1.appendChild(E.muteLbl);
    var c2 = $("div", "mwc-ctl");
    var eb = $("button", "end"); eb.type = "button"; eb.setAttribute("aria-label", "Leave call"); eb.appendChild(icon(P.phone, 30));
    eb.addEventListener("click", leaveCall);
    c2.appendChild(eb); c2.appendChild($("span", "", "Leave"));
    ctls.appendChild(c1); ctls.appendChild(c2);
    sh.appendChild(top); sh.appendChild(E.grid); sh.appendChild(E.audioBtn); sh.appendChild(ctls);
    document.body.appendChild(sh);

    setMuteUI(false);
    renderGate(); renderMeta(); renderList(); updateSend();
    window.addEventListener("resize", positionPanel);
  }

  /* ---------- toolbar attach ---------- */
  var floatSince = 0;
  function ensureButton() {
    if (!E.btn) return;
    var bar = document.querySelector(".top-bar");
    var input = null;
    if (bar) {
      var ins = bar.querySelectorAll("input");
      for (var i = 0; i < ins.length; i++) { if (ins[i].offsetParent !== null) { input = ins[i]; break; } }
    }
    if (input) {
      var host = input, par = input.parentElement;
      if (par && par !== bar && par.children.length <= 3 && par.querySelectorAll("input").length === 1 && par.parentElement) host = par;
      if (E.btn.previousElementSibling !== host || E.btn.parentElement !== host.parentElement) {
        host.parentElement.insertBefore(E.btn, host.nextSibling);
      }
      E.btn.classList.remove("float");
      floatSince = 0;
    } else if (!E.btn.isConnected || E.btn.parentElement !== document.body) {
      if (!floatSince) floatSince = Date.now();
      if (Date.now() - floatSince > 8000 && !document.getElementById("mw-boot-screen")) {
        E.btn.classList.add("float");
        document.body.appendChild(E.btn);
      }
    }
  }

  /* ---------- panel ---------- */
  function positionPanel() {
    if (!E.btn || !E.panel) return;
    if (window.innerWidth <= 640) { E.panel.style.top = ""; E.panel.style.right = ""; return; }
    var r = E.btn.getBoundingClientRect();
    E.panel.style.top = Math.round(r.bottom + 10) + "px";
    E.panel.style.right = Math.max(10, Math.round(window.innerWidth - r.right)) + "px";
    E.panel.style.height = Math.max(320, Math.min(620, window.innerHeight - r.bottom - 24)) + "px";
  }
  function openPanel() {
    positionPanel();
    S.open = true; S.unread = 0; updateBadge();
    E.panel.classList.add("open");
    renderList(true);
    setTimeout(function () {
      var g = E.gate.querySelector("input");
      (E.gate.classList.contains("on") && g ? g : E.input).focus();
    }, 260);
  }
  function closePanel() { S.open = false; E.panel.classList.remove("open"); }
  function updateBadge() {
    E.badge.textContent = S.unread > 99 ? "99+" : String(S.unread);
    E.badge.classList.toggle("on", S.unread > 0);
  }
  function updateSend() { E.send.classList.toggle("on", E.input.value.trim().length > 0); }
  function shake(el) { el.classList.remove("mwc-shake"); void el.offsetWidth; el.classList.add("mwc-shake"); }

  function renderGate() {
    var g = E.gate;
    clear(g);
    if (!cfgOK()) {
      var ic = $("div", "mwc-gicon"); ic.appendChild(icon(P.chat, 34));
      g.appendChild(ic);
      g.appendChild($("h2", "", "Almost ready"));
      g.appendChild($("p", "", "Minason Chat isn't connected yet. The site owner needs to add the Supabase and LiveKit details."));
      g.classList.add("on");
      return;
    }
    if (S.name && !S.renaming) { g.classList.remove("on"); return; }
    var ic2 = $("div", "mwc-gicon"); ic2.appendChild(icon(P.chat, 34));
    g.appendChild(ic2);
    g.appendChild($("h2", "", "Choose a name"));
    g.appendChild($("p", "", "This is how everyone on the site will see you in Minason Chat."));
    var inp = $("input", "mwc-input");
    inp.type = "text"; inp.maxLength = 20; inp.placeholder = "Your name"; inp.value = S.name || "";
    var go = $("button", "mwc-primary", "Continue"); go.type = "button";
    function submit() {
      var n = inp.value.replace(/\s+/g, " ").trim();
      n = clean(n, 20);
      if (n.length < 2) { shake(inp); return; }
      S.name = n; S.renaming = false; lsSet("mwc-name", n);
      trackPresence(); renderGate(); renderMeta();
      setTimeout(function () { E.input.focus(); }, 80);
    }
    go.addEventListener("click", submit);
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); submit(); } });
    g.appendChild(inp); g.appendChild(go);
    g.classList.add("on");
    setTimeout(function () { if (S.open) inp.focus(); }, 280);
  }

  function renderMeta() {
    if (!E.sub) return;
    var t = !cfgOK() ? "Not connected" : (S.ready ? S.online + " online" : "Connecting\u2026");
    if (S.name) t += " \u00b7 " + S.name;
    E.sub.textContent = t;
    var showB = S.callCount > 0 && !S.inCall;
    E.banner.classList.toggle("on", showB);
    E.bannerTxt.textContent = "Call in progress \u00b7 " + S.callCount + (S.callCount === 1 ? " person" : " people");
    E.callBtn.classList.toggle("live", S.inCall);
  }

  /* ---------- messages ---------- */
  function grp(a, b) { return !!(a && b && a.type === "msg" && b.type === "msg" && a.uid === b.uid && b.ts - a.ts < 120000); }
  function renderList(forceBottom) {
    var L = E.list;
    var near = forceBottom || (L.scrollHeight - L.scrollTop - L.clientHeight < 90);
    clear(L);
    if (!S.msgs.length) {
      L.appendChild($("div", "mwc-empty", "No messages yet. Say hi to everyone on the site."));
      return;
    }
    S.msgs.forEach(function (m, i) {
      var prev = S.msgs[i - 1], next = S.msgs[i + 1];
      if (!prev || m.ts - prev.ts > 15 * 60000) L.appendChild($("div", "mwc-time", fmtTime(m.ts)));
      if (m.type === "sys") { L.appendChild($("div", "mwc-sys", m.text)); return; }
      var gp = grp(prev, m) && m.ts - prev.ts <= 15 * 60000;
      var row = $("div", "mwc-row" + (m.mine ? " mine" : "") + (gp ? "" : " gap"));
      var stack = $("div", "mwc-stack");
      if (!m.mine && !gp) stack.appendChild($("div", "mwc-who", m.name));
      var b = $("div", "mwc-bubble", m.text);
      if (gp) b.classList.add("ct");
      if (grp(m, next)) b.classList.add("cb");
      stack.appendChild(b); row.appendChild(stack); L.appendChild(row);
    });
    if (near) L.scrollTop = L.scrollHeight;
  }
  function pushMsg(m, countUnread) {
    S.msgs.push(m);
    if (S.msgs.length > 200) S.msgs.shift();
    if (countUnread && !S.open) { S.unread++; updateBadge(); }
    renderList(m.mine);
  }
  function pushSys(text) { pushMsg({ type: "sys", text: text, ts: Date.now() }, false); }

  function onMsg(p) {
    if (!p || typeof p !== "object" || p.uid === S.id) return;
    var text = clean(p.text, CONFIG.maxLen).trim();
    if (!text) return;
    pushMsg({ type: "msg", uid: clean(p.uid, 64), name: clean(p.name, 24) || "Guest", text: text, ts: Date.now(), mine: false }, true);
  }
  function sendMsg() {
    var t = E.input.value.trim().slice(0, CONFIG.maxLen);
    if (!t) return;
    if (!S.name) { renderGate(); return; }
    var now = Date.now();
    if (now - S.lastSend < 600) return;
    if (!S.ready) { shake(E.input); return; }
    S.lastSend = now;
    S.ch.send({ type: "broadcast", event: "msg", payload: { uid: S.id, name: S.name, text: t } });
    E.input.value = ""; updateSend();
    pushMsg({ type: "msg", uid: S.id, name: S.name, text: t, ts: now, mine: true }, false);
  }

  /* ---------- realtime ---------- */
  function trackPresence() {
    if (S.ch && S.ready) { try { S.ch.track({ name: S.name || "", inCall: S.inCall }); } catch (e) {} }
  }
  function onPresence() {
    var st = S.ch.presenceState(), keys = Object.keys(st), n = 0;
    keys.forEach(function (k) { var m = st[k] && st[k][0]; if (m && m.inCall) n++; });
    S.online = keys.length; S.callCount = n;
    renderMeta();
  }
  function connect() {
    if (!cfgOK()) return;
    loadScript(SUPABASE_JS, function () { return !!window.supabase; }).then(function () {
      S.sb = window.supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey, { realtime: { params: { eventsPerSecond: 10 } } });
      S.ch = S.sb.channel(CONFIG.channel, { config: { broadcast: { self: false }, presence: { key: S.id } } });
      S.ch.on("broadcast", { event: "msg" }, function (m) { onMsg(m.payload); })
        .on("broadcast", { event: "ring" }, function (m) { onRing(m.payload); })
        .on("presence", { event: "sync" }, onPresence)
        .subscribe(function (status) {
          if (status === "SUBSCRIBED") { S.ready = true; trackPresence(); }
          else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") { S.ready = false; }
          renderMeta();
        });
    }).catch(function () { S.ready = false; renderMeta(); });
  }

  /* ---------- ringing / dynamic island ---------- */
  var ac = null, ringIv = 0;
  function chime() {
    try {
      if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === "suspended") ac.resume();
      var t = ac.currentTime;
      [[880, 0], [1175, 0.18], [880, 0.9], [1175, 1.08]].forEach(function (n) {
        var o = ac.createOscillator(), g = ac.createGain();
        o.type = "sine"; o.frequency.value = n[0];
        g.gain.setValueAtTime(0.0001, t + n[1]);
        g.gain.linearRampToValueAtTime(0.12, t + n[1] + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + n[1] + 0.45);
        o.connect(g); g.connect(ac.destination);
        o.start(t + n[1]); o.stop(t + n[1] + 0.5);
      });
    } catch (e) {}
  }
  function startRingtone() {
    stopRingtone(); chime(); ringIv = setInterval(chime, 2600);
    try { if (navigator.vibrate) navigator.vibrate([300, 150, 300]); } catch (e) {}
  }
  function stopRingtone() { if (ringIv) clearInterval(ringIv); ringIv = 0; }

  function setIsland() {
    var c = "mwc mwc-island";
    if (S.ring) c += " ring";
    else if (S.inCall && !S.sheetOpen) c += " live";
    E.island.className = c;
  }
  function onRing(p) {
    if (!p || typeof p !== "object" || p.from === S.id || S.inCall || S.ring || S.joining) return;
    var id = clean(p.id, 64);
    if (!id || S.dismissed[id]) return;
    var name = clean(p.name, 24) || "Someone";
    S.ring = { id: id, name: name };
    paintAvatar(E.ringAv, name);
    E.ringName.textContent = name;
    pushSys(name + " started a call");
    setIsland(); startRingtone();
    clearTimeout(S.ringTimer);
    S.ringTimer = setTimeout(function () { declineRing(); }, 30000);
  }
  function endRing() {
    clearTimeout(S.ringTimer); stopRingtone();
    if (S.ring) S.dismissed[S.ring.id] = true;
    S.ring = null; setIsland();
  }
  function declineRing() { endRing(); }
  function acceptRing() {
    endRing();
    if (!S.name) { S.name = "Guest " + Math.floor(1000 + Math.random() * 9000); lsSet("mwc-name", S.name); renderGate(); renderMeta(); }
    joinCall(false);
  }

  /* ---------- calls (LiveKit) ---------- */
  function startCall() {
    if (!cfgOK() || !callOK()) { openPanel(); return; }
    if (!S.name) { if (!S.open) openPanel(); renderGate(); return; }
    joinCall(S.callCount === 0);
  }
  function joinCall(ringOthers) {
    if (S.inCall || S.joining) return;
    if (!callOK()) { pushSys("Calls aren't set up yet."); openPanel(); return; }
    S.joining = true;
    E.sheetTime.textContent = "Connecting\u2026";
    loadScript(LIVEKIT_JS, function () { return !!window.LivekitClient; })
      .then(function () {
        if (!S.sb) throw new Error("Chat isn't connected yet");
        return S.sb.functions.invoke(CONFIG.tokenFunction, { body: { identity: S.id, name: S.name } });
      })
      .then(function (res) {
        if (res.error || !res.data || !res.data.token) throw new Error("Couldn't get a call token");
        var LK = window.LivekitClient;
        var room = new LK.Room({ adaptiveStream: true, dynacast: true, audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
        S.room = room;
        var rd = function () { if (S.room === room) renderCall(); };
        room.on(LK.RoomEvent.TrackSubscribed, function (track) {
          if (track.kind === "audio") { var el = track.attach(); el.className = "mwc-audio"; el.style.display = "none"; document.body.appendChild(el); }
          rd();
        });
        room.on(LK.RoomEvent.TrackUnsubscribed, function (track) { track.detach().forEach(function (el) { if (el.parentNode) el.parentNode.removeChild(el); }); rd(); });
        room.on(LK.RoomEvent.ParticipantConnected, function (pt) { pushSys((pt.name || "Someone") + " joined the call"); rd(); });
        room.on(LK.RoomEvent.ParticipantDisconnected, function (pt) { pushSys((pt.name || "Someone") + " left the call"); rd(); });
        room.on(LK.RoomEvent.ActiveSpeakersChanged, rd);
        room.on(LK.RoomEvent.TrackMuted, rd);
        room.on(LK.RoomEvent.TrackUnmuted, rd);
        room.on(LK.RoomEvent.LocalTrackPublished, rd);
        room.on(LK.RoomEvent.AudioPlaybackStatusChanged, function () {
          S.needAudio = !room.canPlaybackAudio;
          E.audioBtn.classList.toggle("on", S.needAudio);
        });
        room.on(LK.RoomEvent.Disconnected, function () { if (S.room === room) leaveCall(); });
        return room.connect(CONFIG.livekitUrl, res.data.token).then(function () {
          return room.localParticipant.setMicrophoneEnabled(true).catch(function () { pushSys("Microphone access was blocked, so you're muted."); });
        }).then(function () {
          try { room.startAudio().catch(function () {}); } catch (e) {}
          S.inCall = true; S.joining = false;
          S.callStart = Date.now();
          clearInterval(S.timer);
          S.timer = setInterval(tick, 1000); tick();
          trackPresence();
          if (ringOthers && S.ready) {
            S.ch.send({ type: "broadcast", event: "ring", payload: { id: uid(), from: S.id, name: S.name } });
          }
          renderCall(); renderMeta(); openSheet();
        });
      })
      .catch(function (err) {
        S.joining = false;
        var r = S.room; S.room = null;
        if (r) { try { r.disconnect(); } catch (e) {} }
        pushSys("Couldn't join the call: " + clean(err && err.message ? err.message : err, 80));
        E.sheetTime.textContent = "";
        if (!S.open) openPanel();
      });
  }
  function leaveCall() {
    var r = S.room; S.room = null;
    if (r) { try { r.disconnect(); } catch (e) {} }
    var as = document.querySelectorAll("audio.mwc-audio");
    for (var i = 0; i < as.length; i++) if (as[i].parentNode) as[i].parentNode.removeChild(as[i]);
    S.inCall = false; S.joining = false; S.sheetOpen = false; S.needAudio = false;
    clearInterval(S.timer);
    E.sheet.classList.remove("open");
    E.audioBtn.classList.remove("on");
    setIsland(); trackPresence(); renderMeta();
  }
  function openSheet() { S.sheetOpen = true; E.sheet.classList.add("open"); setIsland(); renderCall(); }
  function minimizeSheet() { S.sheetOpen = false; E.sheet.classList.remove("open"); setIsland(); }
  function tick() {
    var d = fmtDur(Math.max(0, Math.floor((Date.now() - S.callStart) / 1000)));
    E.sheetTime.textContent = d; E.liveTime.textContent = d;
  }
  function setMuteUI(muted) {
    clear(E.muteBtn);
    E.muteBtn.appendChild(muted ? icon(P.mic, 30, P.slash) : icon(P.mic, 30));
    E.muteBtn.className = muted ? "off" : "";
    E.muteLbl.textContent = muted ? "Unmute" : "Mute";
  }
  function toggleMute() {
    if (!S.room) return;
    var lp = S.room.localParticipant;
    lp.setMicrophoneEnabled(!lp.isMicrophoneEnabled).then(renderCall).catch(function () { pushSys("Couldn't access the microphone."); });
  }
  function renderCall() {
    if (!S.room) return;
    var lp = S.room.localParticipant;
    var ps = [lp].concat(Array.from(S.room.remoteParticipants.values()));
    clear(E.grid);
    ps.forEach(function (p) {
      var nm = p.name || (p.identity || "Guest").slice(0, 6);
      var t = $("div", "mwc-tile" + (p.isSpeaking ? " speaking" : ""));
      var av = $("div", "mwc-av"); paintAvatar(av, nm);
      if (!p.isMicrophoneEnabled) { var mu = $("span", "mwc-muted"); mu.appendChild(icon(P.mic, 14, P.slash)); av.appendChild(mu); }
      t.appendChild(av);
      t.appendChild($("div", "mwc-nm", p === lp ? "You" : nm));
      E.grid.appendChild(t);
    });
    E.liveCnt.textContent = String(ps.length);
    setMuteUI(!lp.isMicrophoneEnabled);
  }

  /* ---------- init ---------- */
  function init() {
    if (!document.body) { setTimeout(init, 100); return; }
    build();
    ensureButton();
    setInterval(ensureButton, 1200);
    connect();
    window.minasonChat = { open: openPanel, close: closePanel, config: CONFIG };
  }
  init();
})();
