/* Minason Chat v2: iOS-style live chat + group/direct calls
   Chat: Supabase Realtime (Broadcast + Presence, no tables needed)
   Calls: LiveKit Cloud, tokens minted by the Supabase Edge Function in supabase/functions/livekit-token
   New in v2: direct messages + 1:1 calls, admin login + moderation, golden admin tag, replies, stickers/GIFs.
   Only public values live here. NEVER put the LiveKit API secret or a Supabase secret key in this file.

   STICKERS: paste free API keys below (or in window.MINASON_CHAT_CONFIG) to enable the pickers:
     giphyKey  -> https://developers.giphy.com/  (create an app, choose API)
     tenorKey  -> Google Cloud console, enable "Tenor API", create an API key
   Without keys people can still paste a giphy.com / tenor.com image link. */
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
    maxLen: 500,
    giphyKey: "6cxMZRfrh1FSzRFDzfuXuJjsE10nLioY",
    tenorKey: ""
  }, window.MINASON_CHAT_CONFIG || {});

  /* Admin account. Only a salted hash is stored here, never the PIN itself.
     NOTE: this check runs in the browser, so it keeps honest users out but is not hard security. */
  var ADMIN_NAME = "sef";
  var ADMIN_HASH = "be2ba737b0442be01c3d300ba61453505638006dad87614619e623659c93b057";

  var SUPABASE_JS = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js";
  var LIVEKIT_JS = "https://cdn.jsdelivr.net/npm/livekit-client@2.5.7/dist/livekit-client.umd.js";
  var SVGNS = "http://www.w3.org/2000/svg";
  var DAY = 86400000;

  var P = {
    chat: "M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z",
    phone: "M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z",
    x: "M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z",
    send: "M12 4l-6.5 6.5 1.4 1.4L11 7.8V20h2V7.8l4.1 4.1 1.4-1.4z",
    mic: "M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z",
    slash: "M4.27 3L3 4.27l16.73 16.73L21 19.73z",
    chev: "M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6z",
    people: "M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z",
    reply: "M10 9V5l-7 7 7 7v-4.1c5 0 8.5 1.6 11 5.1-1-5-4-10-11-11z",
    smile: "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-3.5 7a1.5 1.5 0 110 3 1.5 1.5 0 010-3zm7 0a1.5 1.5 0 110 3 1.5 1.5 0 010-3zM12 18c-2.33 0-4.31-1.46-5.11-3.5h10.22C16.31 16.54 14.33 18 12 18z",
    star: "M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z",
    shield: "M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z",
    dots: "M6 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm12 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm-6 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"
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
  function rid(n) {
    var a = "abcdefghijklmnopqrstuvwxyz0123456789", out = "";
    try {
      var b = new Uint8Array(n); crypto.getRandomValues(b);
      for (var i = 0; i < n; i++) out += a[b[i] % a.length];
      return out;
    } catch (e) {}
    for (var j = 0; j < n; j++) out += a[Math.floor(Math.random() * a.length)];
    return out;
  }
  function uid() {
    try { if (crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
    return rid(12) + Date.now().toString(36);
  }
  function hue(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; }
  function paintAvatar(el, name) {
    el.textContent = ((name || "?").trim()[0] || "?").toUpperCase();
    el.style.background = "hsl(" + hue(name || "?") + ",55%,46%)";
  }
  function clean(s, n) { return String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, n); }
  function fmtTime(ts) { try { return new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); } catch (e) { return ""; } }
  function fmtDur(s) {
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    var ms = (h ? (m < 10 ? "0" : "") : "") + m + ":" + (r < 10 ? "0" : "") + r;
    return h ? h + ":" + ms : ms;
  }
  function durLabel(ms) {
    if (!ms) return "until an admin removes it";
    var m = Math.round(ms / 60000);
    if (m < 60) return m + (m === 1 ? " minute" : " minutes");
    var h = Math.round(m / 60);
    if (h < 24) return h + (h === 1 ? " hour" : " hours");
    var d = Math.round(h / 24);
    return d + (d === 1 ? " day" : " days");
  }
  function cfgOK() { return !!(CONFIG.supabaseUrl && CONFIG.supabaseAnonKey); }
  function callOK() { return !!CONFIG.livekitUrl; }
  function normName(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
  function reserved(n) { return normName(n) === normName(ADMIN_NAME); }
  function snip(s, n) { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "\u2026" : s; }
  function sha256(str) {
    if (!(window.crypto && crypto.subtle && window.TextEncoder)) return Promise.reject(new Error("Secure context needed"));
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode(str)).then(function (buf) {
      var a = new Uint8Array(buf), h = "";
      for (var i = 0; i < a.length; i++) h += (a[i] < 16 ? "0" : "") + a[i].toString(16);
      return h;
    });
  }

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

  /* ---------- stickers: allowed hosts ---------- */
  function okSticker(u) {
    try {
      u = String(u || "");
      if (u.length > 500) return false;
      var x = new URL(u);
      if (x.protocol !== "https:") return false;
      var h = x.hostname.toLowerCase();
      if (!(/(^|\.)giphy\.com$/.test(h) || /(^|\.)tenor\.com$/.test(h))) return false;
      return /\.(gif|webp|png|jpe?g)$/i.test(x.pathname);
    } catch (e) { return false; }
  }
  function normalizeLink(s) {
    s = String(s || "").trim();
    var m = s.match(/giphy\.com\/(?:gifs|stickers|clips)\/(?:[^\/?#]*-)?([A-Za-z0-9]+)(?:[\/?#]|$)/);
    if (m) return "https://media.giphy.com/media/" + m[1] + "/giphy.gif";
    return s;
  }
  function availProvs() {
    var k = [];
    if (CONFIG.giphyKey) k.push("giphy");
    if (CONFIG.tenorKey) k.push("tenor");
    return k;
  }
  function fetchJson(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
  }
  function fetchGiphy(q, kind) {
    var url = "https://api.giphy.com/v1/" + (kind === "stickers" ? "stickers" : "gifs") + (q ? "/search" : "/trending") +
      "?api_key=" + encodeURIComponent(CONFIG.giphyKey) + "&limit=24&rating=pg-13" + (q ? "&q=" + encodeURIComponent(q) : "");
    return fetchJson(url).then(function (d) {
      return (d.data || []).map(function (g) {
        var im = g.images || {};
        var full = (im.fixed_width || im.fixed_height || im.original || {}).url;
        var th = (im.fixed_width_small || im.fixed_width || {}).url || full;
        return { url: full, thumb: th };
      }).filter(function (x) { return x.url && okSticker(x.url); });
    });
  }
  function fetchTenor(q, kind) {
    var url = "https://tenor.googleapis.com/v2/" + (q ? "search" : "featured") + "?key=" + encodeURIComponent(CONFIG.tenorKey) +
      "&client_key=minason-web&limit=24&contentfilter=medium&media_filter=tinygif,gif" +
      (kind === "stickers" ? "&searchfilter=sticker,-static" : "") + (q ? "&q=" + encodeURIComponent(q) : "");
    return fetchJson(url).then(function (d) {
      return (d.results || []).map(function (r) {
        var mf = r.media_formats || {};
        var u = (mf.tinygif || mf.gif || {}).url;
        var t = (mf.tinygif || mf.gif || {}).url;
        return { url: u, thumb: t };
      }).filter(function (x) { return x.url && okSticker(x.url); });
    });
  }

  /* ---------- state ---------- */
  var didSaved = lsGet("mwc-did");
  if (!/^[a-z0-9]{12,24}$/.test(didSaved)) { didSaved = rid(16); lsSet("mwc-did", didSaved); }
  var S = {
    id: uid(), did: didSaved, name: lsGet("mwc-name"), admin: false,
    threads: { global: { msgs: [], unread: 0 } }, active: "global", peers: {}, tabDid: {},
    open: false, renaming: false, gateMode: "name", admFails: 0, admLock: 0,
    sb: null, ch: null, ready: false, online: 0, callCount: 0,
    inCall: false, joining: false, room: null, callStart: 0, timer: 0, callIsDm: false,
    ring: null, ringTimer: 0, dismissed: {}, lastSend: 0, sheetOpen: false, needAudio: false,
    sanc: {}, seenMod: {}, seenMsg: {}, reply: null, sideOpen: false, pickOpen: false,
    pk: { prov: "", kind: "stickers", q: "", gen: 0, timer: 0 }, syncTimer: 0
  };
  S.admin = lsGet("mwc-adm") === "1" && S.name === ADMIN_NAME;
  if (!S.admin && reserved(S.name)) { S.name = ""; lsSet("mwc-name", ""); }
  (function loadSanc() {
    try {
      var o = JSON.parse(lsGet("mwc-sanc") || "{}"), now = Date.now(), out = {};
      ["to", "mc", "mk"].forEach(function (k) {
        var r = o[k];
        if (r && typeof r === "object" && (r.until === 0 || r.until > now)) out[k] = r;
      });
      if (Object.keys(out).length && !S.admin) S.sanc[S.did] = out;
    } catch (e) {}
  })();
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
    ".mwc-panel{position:fixed;top:60px;right:12px;width:740px;max-width:calc(100vw - 16px);height:640px;display:flex;flex-direction:row;overflow:hidden;z-index:2147483000;border-radius:26px;background:rgba(28,28,30,.84) !important;-webkit-backdrop-filter:blur(40px) saturate(180%);backdrop-filter:blur(40px) saturate(180%);border:1px solid rgba(255,255,255,.12);box-shadow:0 30px 80px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.1);transform-origin:top right;opacity:0;transform:scale(.9) translateY(-10px);pointer-events:none;transition:transform .45s cubic-bezier(.34,1.4,.5,1),opacity .25s}",
    ".mwc-panel.open{opacity:1;transform:none;pointer-events:auto}",
    /* sidebar */
    ".mwc-side{flex:none;width:224px;display:flex;flex-direction:column;border-right:1px solid rgba(255,255,255,.08);background:rgba(0,0,0,.18);transition:transform .35s cubic-bezier(.34,1.2,.5,1)}",
    ".mwc-side-h{padding:16px 16px 8px;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#8e8e93}",
    ".mwc-side-l{flex:1;overflow-y:auto;padding:4px 8px 12px;scrollbar-width:thin}",
    ".mwc-trow{display:flex;align-items:center;gap:10px;width:100%;padding:8px 8px;margin:1px 0;border:0 !important;border-radius:14px;background:transparent !important;color:#fff !important;text-align:left;cursor:pointer;transition:background .2s}",
    ".mwc-trow:hover{background:rgba(255,255,255,.07) !important}",
    ".mwc-trow.on{background:rgba(10,132,255,.35) !important}",
    ".mwc-trow.off{opacity:.55}",
    ".mwc-tav{flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-size:15px;font-weight:700;color:#fff;position:relative}",
    ".mwc-tav.all{background:linear-gradient(180deg,#3d9bff,#0a84ff)}",
    ".mwc-tav i{position:absolute;right:-1px;bottom:-1px;width:11px;height:11px;border-radius:50%;background:#30d158;border:2px solid #1c1c1e}",
    ".mwc-tav i.call{background:#ff9f0a}",
    ".mwc-tt{flex:1;min-width:0}",
    ".mwc-tn{font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".mwc-ts{font-size:11px;color:#8e8e93;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".mwc-tu{flex:none;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:#ff3b30;color:#fff;font:600 11px/18px -apple-system,system-ui,sans-serif;text-align:center}",
    ".mwc-tact{flex:none;width:28px;height:28px;border-radius:50%;border:0 !important;background:rgba(120,120,128,.28) !important;color:#fff !important;display:grid;place-items:center;cursor:pointer;padding:0}",
    ".mwc-tact:hover{background:#30d158 !important}",
    ".mwc-tact.mod:hover{background:#f5b301 !important;color:#000 !important}",
    ".mwc-noone{padding:10px 12px;color:#8e8e93;font-size:13px;line-height:1.4}",
    /* main */
    ".mwc-main{position:relative;flex:1;min-width:0;display:flex;flex-direction:column}",
    ".mwc-head{display:flex;align-items:center;gap:8px;padding:12px 12px 10px 16px;border-bottom:1px solid rgba(255,255,255,.08)}",
    ".mwc-sidebtn{display:none;flex:none;width:34px;height:34px;border-radius:50%;border:0 !important;background:rgba(120,120,128,.32) !important;color:#fff !important;place-items:center;cursor:pointer;padding:0;position:relative}",
    ".mwc-sidebtn b{position:absolute;top:-3px;right:-3px;min-width:16px;height:16px;border-radius:8px;background:#ff3b30;font:600 10px/16px system-ui,sans-serif;text-align:center;padding:0 4px;display:none}",
    ".mwc-sidebtn b.on{display:block}",
    ".mwc-ht{flex:1;min-width:0}",
    ".mwc-title{font-size:17px;font-weight:700;letter-spacing:-.01em;display:flex;align-items:center;white-space:nowrap;overflow:hidden}",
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
    ".mwc-sys{align-self:center;margin:8px 0;color:#8e8e93;font-size:12px;text-align:center;max-width:90%}",
    ".mwc-sys.mod{color:#f5c542}",
    ".mwc-row{display:flex;animation:mwcPop .35s cubic-bezier(.34,1.4,.5,1) both;border-radius:20px}",
    ".mwc-row.gap{margin-top:8px}",
    ".mwc-row.mine{justify-content:flex-end}",
    ".mwc-row.flash{animation:mwcFlash 1.2s}",
    ".mwc-stack{max-width:78%;display:flex;flex-direction:column}",
    ".mwc-row.mine .mwc-stack{align-items:flex-end}",
    ".mwc-who{margin:0 0 2px 12px;color:#8e8e93;font-size:11px;display:flex;align-items:center}",
    ".mwc-who.adm{color:#f5c542;font-weight:600}",
    ".mwc-row.mine .mwc-who{margin:0 12px 2px 0}",
    ".mwc-adm{display:inline-flex;align-items:center;gap:3px;margin-left:5px;padding:1px 6px 1px 4px;border-radius:8px;background:linear-gradient(180deg,#ffe27a,#f5b301);color:#3b2a00;font:800 9px/12px -apple-system,system-ui,sans-serif;letter-spacing:.07em;text-transform:uppercase;box-shadow:0 0 8px rgba(245,179,1,.45);flex:none}",
    ".mwc-bubble{padding:8px 13px;border-radius:19px;background:#3a3a3c;font-size:15px;line-height:1.3;word-break:break-word;white-space:pre-wrap;cursor:pointer}",
    ".mwc-bubble.adm{box-shadow:0 0 0 1px rgba(245,179,1,.55)}",
    ".mwc-bubble.stk{background:transparent;padding:2px;box-shadow:none}",
    ".mwc-bubble.stk img{display:block;max-width:190px;max-height:190px;border-radius:12px}",
    ".mwc-row.mine .mwc-bubble{background:#0a84ff}",
    ".mwc-row.mine .mwc-bubble.stk{background:transparent}",
    ".mwc-row:not(.mine) .mwc-bubble.ct{border-top-left-radius:6px}",
    ".mwc-row:not(.mine) .mwc-bubble.cb{border-bottom-left-radius:6px}",
    ".mwc-row.mine .mwc-bubble.ct{border-top-right-radius:6px}",
    ".mwc-row.mine .mwc-bubble.cb{border-bottom-right-radius:6px}",
    ".mwc-quote{max-width:100%;margin:0 0 -10px;padding:6px 12px 14px;border-radius:16px;background:rgba(120,120,128,.28);color:#c7c7cc;font-size:12px;line-height:1.3;cursor:pointer;border-left:3px solid #0a84ff;overflow:hidden}",
    ".mwc-quote b{display:block;color:#fff;font-weight:600;font-size:11px}",
    ".mwc-menu{position:absolute;z-index:6;min-width:170px;padding:5px;border-radius:14px;background:rgba(44,44,46,.96);-webkit-backdrop-filter:blur(30px);backdrop-filter:blur(30px);border:1px solid rgba(255,255,255,.12);box-shadow:0 14px 40px rgba(0,0,0,.5);animation:mwcPop .22s both}",
    ".mwc-mi{display:flex;align-items:center;gap:9px;width:100%;padding:9px 11px;border:0 !important;border-radius:10px;background:transparent !important;color:#fff !important;font-size:14px;text-align:left;cursor:pointer}",
    ".mwc-mi:hover{background:rgba(255,255,255,.1) !important}",
    ".mwc-mi.danger{color:#ff453a !important}",
    ".mwc-mi.gold{color:#f5c542 !important}",
    ".mwc-lock{display:none;margin:0 10px 6px;padding:9px 13px;border-radius:14px;background:rgba(255,69,58,.16);color:#ff6961;font-size:12.5px;line-height:1.35}",
    ".mwc-lock.on{display:block}",
    ".mwc-rbar{display:none;align-items:center;gap:8px;margin:0 10px;padding:7px 8px 7px 12px;border-radius:12px;background:rgba(120,120,128,.24);border-left:3px solid #0a84ff;font-size:12px;color:#c7c7cc}",
    ".mwc-rbar.on{display:flex}",
    ".mwc-rbar span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".mwc-rbar b{color:#fff}",
    ".mwc-rx{flex:none;width:22px;height:22px;border-radius:50%;border:0 !important;background:rgba(120,120,128,.4) !important;color:#fff !important;display:grid;place-items:center;cursor:pointer;padding:0}",
    ".mwc-comp{display:flex;align-items:center;gap:8px;padding:8px 10px 12px}",
    ".mwc-input{flex:1;min-width:0;height:38px;border-radius:19px;border:1px solid rgba(255,255,255,.1) !important;background:rgba(118,118,128,.24) !important;color:#fff !important;padding:0 15px !important;font-size:15px !important;outline:none !important}",
    ".mwc-input::placeholder{color:#8e8e93}",
    ".mwc-input:disabled{opacity:.5}",
    ".mwc-stkb{flex:none;width:34px;height:34px;border-radius:50%;border:0 !important;background:rgba(120,120,128,.32) !important;color:#fff !important;display:grid;place-items:center;cursor:pointer;padding:0;transition:background .2s}",
    ".mwc-stkb.on{background:#ff9f0a !important}",
    ".mwc-stkb:disabled{opacity:.4;cursor:default}",
    ".mwc-send{flex:none;width:34px;height:34px;border-radius:50%;border:0 !important;background:#0a84ff !important;color:#fff !important;display:grid;place-items:center;cursor:pointer;padding:0;opacity:.35;transform:scale(.9);transition:opacity .2s,transform .35s cubic-bezier(.34,1.56,.64,1)}",
    ".mwc-send.on{opacity:1;transform:none}",
    /* picker */
    ".mwc-pick{display:none;flex-direction:column;height:272px;margin:0 8px 4px;padding:8px;border-radius:18px;background:rgba(44,44,46,.9);border:1px solid rgba(255,255,255,.08)}",
    ".mwc-pick.on{display:flex}",
    ".mwc-pr{display:flex;align-items:center;gap:6px;margin-bottom:6px}",
    ".mwc-chip{flex:none;padding:5px 11px;border-radius:999px;border:0 !important;background:rgba(120,120,128,.3) !important;color:#fff !important;font-size:12px;font-weight:600;cursor:pointer}",
    ".mwc-chip.on{background:#0a84ff !important}",
    ".mwc-pq{flex:1;min-width:0;height:30px;border-radius:15px;border:1px solid rgba(255,255,255,.1) !important;background:rgba(118,118,128,.24) !important;color:#fff !important;padding:0 12px !important;font-size:13px !important;outline:none !important}",
    ".mwc-pg{flex:1;min-height:0;overflow-y:auto;display:grid;grid-template-columns:repeat(4,1fr);grid-auto-rows:88px;gap:6px;align-content:start;scrollbar-width:thin}",
    ".mwc-pg .mwc-empty{grid-column:1/-1;margin:20px 0}",
    ".mwc-pi{display:block;position:relative;width:100%;height:100%;min-height:0;min-width:0;border:0 !important;border-radius:10px;background:rgba(255,255,255,.05) !important;padding:2px;cursor:pointer;overflow:hidden}",
    ".mwc-pi:hover{background:rgba(255,255,255,.14) !important}",
    ".mwc-pi img{position:absolute;inset:2px;width:calc(100% - 4px);height:calc(100% - 4px);max-width:none;object-fit:contain;display:block}",
    ".mwc-pl{display:flex;gap:6px;margin-top:6px}",
    ".mwc-pcr{margin-top:4px;font-size:10px;color:#8e8e93;text-align:right}",
    /* gate */
    ".mwc-gate{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:28px;text-align:center;background:rgba(28,28,30,.97);z-index:8}",
    ".mwc-gate.on{display:flex}",
    ".mwc-gicon{width:72px;height:72px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(180deg,#3d9bff,#0a84ff);box-shadow:0 10px 30px rgba(10,132,255,.4)}",
    ".mwc-gicon.gold{background:linear-gradient(180deg,#ffe27a,#f5b301);color:#3b2a00;box-shadow:0 10px 30px rgba(245,179,1,.4)}",
    ".mwc-gate h2{margin:6px 0 0;font-size:22px;font-weight:700;letter-spacing:-.02em}",
    ".mwc-gate p{margin:0;color:#8e8e93;font-size:14px;line-height:1.45}",
    ".mwc-gate .mwc-input{width:100%;max-width:320px;flex:none;height:44px;border-radius:14px;text-align:center;font-size:17px !important}",
    ".mwc-gate .mwc-primary{max-width:320px}",
    ".mwc-primary{width:100%;height:46px;border:0 !important;border-radius:14px;background:#0a84ff !important;color:#fff !important;font-size:16px;font-weight:600;cursor:pointer;transition:transform .3s cubic-bezier(.34,1.56,.64,1)}",
    ".mwc-primary.gold{background:linear-gradient(180deg,#ffe27a,#f5b301) !important;color:#3b2a00 !important}",
    ".mwc-primary:active{transform:scale(.97)}",
    ".mwc-link{border:0 !important;background:none !important;color:#f5c542 !important;font-size:13px;font-weight:600;cursor:pointer;padding:6px}",
    ".mwc-link.dim{color:#8e8e93 !important}",
    ".mwc-err{min-height:18px;color:#ff6961;font-size:13px}",
    ".mwc-shake{animation:mwcShake .4s}",
    /* modal + toast */
    ".mwc-ov{position:fixed;inset:0;z-index:2147483400;display:grid;place-items:center;padding:20px;background:rgba(0,0,0,.5) !important;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);animation:mwcFade .25s both}",
    ".mwc-card{width:min(360px,100%);padding:22px 20px 16px;border-radius:24px;background:rgba(44,44,46,.97);border:1px solid rgba(255,255,255,.12);box-shadow:0 30px 80px rgba(0,0,0,.6);animation:mwcPop .35s cubic-bezier(.34,1.4,.5,1) both;text-align:center}",
    ".mwc-card h3{margin:8px 0 4px;font-size:19px;font-weight:700;letter-spacing:-.01em}",
    ".mwc-card .mwc-gicon{width:58px;height:58px;margin:0 auto}",
    ".mwc-card .mwc-gicon.red{background:linear-gradient(180deg,#ff6961,#ff3b30);box-shadow:0 10px 30px rgba(255,59,48,.4)}",
    ".mwc-rows{margin:12px 0 14px;border-radius:14px;background:rgba(120,120,128,.2);text-align:left;overflow:hidden}",
    ".mwc-r{display:flex;justify-content:space-between;gap:12px;padding:9px 13px;font-size:14px;border-bottom:1px solid rgba(255,255,255,.06)}",
    ".mwc-r:last-child{border-bottom:0}",
    ".mwc-r span:first-child{color:#8e8e93;flex:none}",
    ".mwc-r span:last-child{text-align:right;word-break:break-word}",
    ".mwc-fld{display:block;margin:10px 0 0;text-align:left;font-size:12px;color:#8e8e93}",
    ".mwc-fld select,.mwc-fld input{display:block;width:100%;height:40px;margin-top:5px;padding:0 12px;border-radius:12px;border:1px solid rgba(255,255,255,.1) !important;background:rgba(118,118,128,.24) !important;color:#fff !important;font-size:15px;outline:none}",
    ".mwc-fld select option{color:#000}",
    ".mwc-btnrow{display:flex;gap:8px;margin-top:14px}",
    ".mwc-btnrow .mwc-primary{height:42px;font-size:15px}",
    ".mwc-primary.ghost{background:rgba(120,120,128,.32) !important}",
    ".mwc-primary.red{background:#ff3b30 !important}",
    ".mwc-toast{position:fixed;top:64px;left:50%;transform:translateX(-50%);z-index:2147483500;padding:9px 16px;border-radius:999px;background:rgba(44,44,46,.96) !important;border:1px solid rgba(255,255,255,.14);color:#fff;font-size:13px;font-weight:600;box-shadow:0 10px 30px rgba(0,0,0,.5);animation:mwcPop .3s both;max-width:90vw;text-align:center}",
    /* call island + sheet */
    ".mwc-island{position:fixed;top:10px;left:50%;width:126px;height:37px;margin-left:-63px;border-radius:20px;background:#000 !important;color:#fff;overflow:hidden;z-index:2147483200;opacity:0;pointer-events:none;box-shadow:0 8px 30px rgba(0,0,0,.5);transition:width .55s cubic-bezier(.34,1.4,.5,1),margin-left .55s cubic-bezier(.34,1.4,.5,1),height .55s cubic-bezier(.34,1.4,.5,1),border-radius .55s,opacity .25s}",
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
    ".mwc-sheet{position:fixed;inset:0;z-index:2147483100;display:flex;flex-direction:column;align-items:center;padding:56px 20px 34px;background:radial-gradient(90vmax 60vmax at 50% -10%,rgba(48,209,88,.16),transparent),rgba(12,12,16,.9) !important;-webkit-backdrop-filter:blur(36px);backdrop-filter:blur(36px);opacity:0;transform:translateY(24px) scale(.98);pointer-events:none;transition:opacity .3s,transform .5s cubic-bezier(.34,1.3,.5,1)}",
    ".mwc-sheet.open{opacity:1;transform:none;pointer-events:auto}",
    ".mwc-s-top{width:100%;max-width:560px;display:flex;align-items:center;justify-content:center;position:relative;flex-direction:column;gap:2px}",
    ".mwc-s-min{position:absolute;left:0;top:0;width:36px;height:36px;border-radius:50%;border:0 !important;background:rgba(120,120,128,.32) !important;color:#fff !important;display:grid;place-items:center;cursor:pointer;padding:0}",
    ".mwc-s-title{font-size:20px;font-weight:700}",
    ".mwc-s-time{font-size:14px;color:#8e8e93;font-variant-numeric:tabular-nums}",
    ".mwc-grid{flex:1;width:100%;max-width:560px;overflow-y:auto;display:flex;flex-wrap:wrap;align-content:center;justify-content:center;gap:26px 24px;padding:20px 0}",
    ".mwc-tile{width:96px;text-align:center}",
    ".mwc-tile.modable{cursor:pointer}",
    ".mwc-tile .mwc-av{width:88px;height:88px;margin:0 auto 8px;font-size:34px;position:relative;transition:box-shadow .2s}",
    ".mwc-tile.speaking .mwc-av{box-shadow:0 0 0 4px #30d158,0 0 28px rgba(48,209,88,.6)}",
    ".mwc-tile.isadm .mwc-av{box-shadow:0 0 0 3px #f5b301}",
    ".mwc-tile .mwc-nm{font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".mwc-tile .mwc-hint{font-size:10px;color:#f5c542;margin-top:2px}",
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
    "@keyframes mwcFlash{0%,60%{background:rgba(245,197,66,.28)}100%{background:transparent}}",
    "@keyframes mwcRingPulse{0%{box-shadow:0 0 0 0 rgba(48,209,88,.55)}100%{box-shadow:0 0 0 16px rgba(48,209,88,0)}}",
    "@media (max-width:640px){.mwc-panel{top:auto !important;left:0 !important;right:0 !important;bottom:0;width:100%;max-width:100%;height:90vh !important;border-radius:26px 26px 0 0;transform-origin:bottom center;transform:translateY(40px)}.mwc-panel.open{transform:none}.mwc-tile{width:84px}.mwc-side{position:absolute;left:0;top:0;bottom:0;width:80%;max-width:300px;z-index:7;background:rgba(28,28,30,.98);transform:translateX(-105%)}.mwc-side.open{transform:none;box-shadow:12px 0 40px rgba(0,0,0,.5)}.mwc-sidebtn{display:grid}.mwc-pg{grid-template-columns:repeat(3,1fr)}}",
    "@media (prefers-reduced-motion:reduce){.mwc *,.mwc{animation:none !important;transition-duration:.01ms !important}}"
  ].join("\n");

  /* ---------- threads ---------- */
  function thr(k) { return S.threads[k] || (S.threads[k] = { msgs: [], unread: 0 }); }
  function totalUnread() { var n = 0; for (var k in S.threads) n += S.threads[k].unread; return n; }
  function peerOf(key) { return key.indexOf("dm:") === 0 ? key.slice(3) : ""; }
  function dmName(did) {
    if (S.peers[did]) return S.peers[did].name;
    var t = S.threads["dm:" + did];
    return (t && t.name) || "Someone";
  }

  /* ---------- sanctions ---------- */
  function active(r) { return !!(r && (r.until === 0 || r.until > Date.now())); }
  function mySanc() { return S.sanc[S.did] || {}; }
  function setSanc(did, kind, rec) {
    S.sanc[did] = S.sanc[did] || {};
    S.sanc[did][kind] = rec;
    if (did === S.did) persistSanc();
  }
  function persistSanc() { lsSet("mwc-sanc", JSON.stringify(S.sanc[S.did] || {})); }
  function blockedSender(did) {
    var s = S.sanc[did];
    return !!(s && (active(s.to) || active(s.mc)));
  }
  function lockInfo() {
    var s = mySanc();
    if (active(s.to)) return { rec: s.to, label: "Timed out" };
    if (active(s.mc)) return { rec: s.mc, label: "Muted in chat" };
    return null;
  }
  function callBlock() {
    var s = mySanc();
    return active(s.to) ? s.to : null;
  }
  function remTxt(until) {
    if (!until) return "until an admin removes it";
    return fmtDur(Math.max(0, Math.ceil((until - Date.now()) / 1000))) + " left";
  }

  /* ---------- UI helpers: toast / notice ---------- */
  var toastT = 0;
  function toast(text) {
    var old = document.querySelector(".mwc-toast");
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var t = $("div", "mwc mwc-toast", text);
    document.body.appendChild(t);
    clearTimeout(toastT);
    toastT = setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 3600);
  }
  function overlay(card) {
    var ov = $("div", "mwc mwc-ov");
    ov.appendChild(card);
    ov.addEventListener("click", function (e) { if (e.target === ov) closeOv(ov); });
    ["keydown", "keyup", "keypress"].forEach(function (ev) { ov.addEventListener(ev, function (e) { if (ev === "keydown" && e.key === "Escape") closeOv(ov); e.stopPropagation(); }); });
    document.body.appendChild(ov);
    return ov;
  }
  function closeOv(ov) { if (ov && ov.parentNode) ov.parentNode.removeChild(ov); }
  function notice(title, rows, tone) {
    var card = $("div", "mwc-card");
    var ic = $("div", "mwc-gicon " + (tone || "red"));
    ic.appendChild(icon(tone === "gold" ? P.star : P.shield, 28));
    card.appendChild(ic);
    card.appendChild($("h3", "", title));
    var box = $("div", "mwc-rows");
    rows.forEach(function (r) {
      var row = $("div", "mwc-r");
      row.appendChild($("span", "", r[0]));
      var v = $("span", "", r[1]);
      if (r[2]) v.setAttribute("data-live", r[2]);
      row.appendChild(v);
      box.appendChild(row);
    });
    card.appendChild(box);
    var ok = $("button", "mwc-primary", "OK"); ok.type = "button";
    card.appendChild(ok);
    var ov = overlay(card);
    ok.addEventListener("click", function () { closeOv(ov); });
    return ov;
  }
  function adminTag() {
    var t = $("span", "mwc-adm");
    t.appendChild(icon(P.star, 9));
    t.appendChild(document.createTextNode("Admin"));
    return t;
  }

  /* ---------- build UI ---------- */
  function build() {
    var st = document.createElement("style");
    st.textContent = CSS;
    document.head.appendChild(st);

    E.btn = $("button", "mwc mwc-btn");
    E.btn.type = "button";
    E.btn.title = "Minason Chat";
    E.btn.setAttribute("aria-label", "Minason Chat");
    E.btn.appendChild(icon(P.chat, 18));
    E.badge = $("span", "mwc-badge");
    E.btn.appendChild(E.badge);
    E.btn.addEventListener("click", function (e) { e.stopPropagation(); S.open ? closePanel() : openPanel(); });

    var p = E.panel = $("div", "mwc mwc-panel");

    /* sidebar */
    E.side = $("div", "mwc-side");
    E.side.appendChild($("div", "mwc-side-h", "Chats"));
    E.sideList = $("div", "mwc-side-l");
    E.side.appendChild(E.sideList);

    /* main column */
    var main = $("div", "mwc-main");
    var head = $("div", "mwc-head");
    E.sideBtn = $("button", "mwc-sidebtn"); E.sideBtn.type = "button"; E.sideBtn.setAttribute("aria-label", "Chats and people");
    E.sideBtn.appendChild(icon(P.people, 18));
    E.sideDot = $("b", ""); E.sideBtn.appendChild(E.sideDot);
    E.sideBtn.addEventListener("click", function () { S.sideOpen = !S.sideOpen; renderSide(); });
    var ht = $("div", "mwc-ht");
    E.title = $("div", "mwc-title");
    ht.appendChild(E.title);
    E.sub = $("button", "mwc-sub");
    E.sub.type = "button";
    E.sub.title = "Change name / admin login";
    E.sub.addEventListener("click", function () { S.renaming = true; S.gateMode = "name"; renderGate(); });
    ht.appendChild(E.sub);
    E.callBtn = $("button", "mwc-cbtn");
    E.callBtn.type = "button";
    E.callBtn.title = "Start or join the call";
    E.callBtn.appendChild(icon(P.phone, 18));
    E.callBtn.addEventListener("click", function () {
      if (S.inCall) { openSheet(); return; }
      var pd = peerOf(S.active);
      pd ? startDm(pd) : startCall();
    });
    var xb = $("button", "mwc-xbtn");
    xb.type = "button";
    xb.setAttribute("aria-label", "Close");
    xb.appendChild(icon(P.x, 16));
    xb.addEventListener("click", closePanel);
    head.appendChild(E.sideBtn); head.appendChild(ht); head.appendChild(E.callBtn); head.appendChild(xb);

    E.banner = $("div", "mwc-banner");
    E.bannerTxt = $("span", "", "");
    var jb = $("button", "mwc-join", "Join");
    jb.type = "button";
    jb.addEventListener("click", startCall);
    E.banner.appendChild(E.bannerTxt); E.banner.appendChild(jb);

    E.list = $("div", "mwc-list");
    E.lock = $("div", "mwc-lock");

    /* sticker picker */
    var pk = E.pick = $("div", "mwc-pick");
    var pr = $("div", "mwc-pr");
    E.chipGiphy = $("button", "mwc-chip", "GIPHY"); E.chipGiphy.type = "button";
    E.chipTenor = $("button", "mwc-chip", "Tenor"); E.chipTenor.type = "button";
    E.chipStk = $("button", "mwc-chip", "Stickers"); E.chipStk.type = "button";
    E.chipGif = $("button", "mwc-chip", "GIFs"); E.chipGif.type = "button";
    E.chipGiphy.addEventListener("click", function () { S.pk.prov = "giphy"; pickLoad(); });
    E.chipTenor.addEventListener("click", function () { S.pk.prov = "tenor"; pickLoad(); });
    E.chipStk.addEventListener("click", function () { S.pk.kind = "stickers"; pickLoad(); });
    E.chipGif.addEventListener("click", function () { S.pk.kind = "gifs"; pickLoad(); });
    E.pq = $("input", "mwc-pq"); E.pq.type = "text"; E.pq.placeholder = "Search\u2026"; E.pq.setAttribute("autocomplete", "off");
    E.pq.addEventListener("input", function () {
      clearTimeout(S.pk.timer);
      S.pk.timer = setTimeout(function () { S.pk.q = E.pq.value.trim(); pickLoad(); }, 400);
    });
    pr.appendChild(E.chipGiphy); pr.appendChild(E.chipTenor); pr.appendChild(E.chipStk); pr.appendChild(E.chipGif); pr.appendChild(E.pq);
    E.pgrid = $("div", "mwc-pg");
    var pl = $("div", "mwc-pl");
    E.plink = $("input", "mwc-pq"); E.plink.type = "text"; E.plink.placeholder = "Or paste a giphy.com / tenor.com image link"; E.plink.setAttribute("autocomplete", "off");
    var plb = $("button", "mwc-chip on", "Send"); plb.type = "button";
    function sendLink() {
      var u = normalizeLink(E.plink.value);
      if (!okSticker(u)) { toast("Use a direct image link from giphy.com or tenor.com (ending in .gif)"); return; }
      if (sendOut({ sticker: u })) { E.plink.value = ""; togglePick(false); }
    }
    plb.addEventListener("click", sendLink);
    E.plink.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); sendLink(); } });
    pl.appendChild(E.plink); pl.appendChild(plb);
    E.pcr = $("div", "mwc-pcr", "");
    pk.appendChild(pr); pk.appendChild(E.pgrid); pk.appendChild(pl); pk.appendChild(E.pcr);

    E.replyBar = $("div", "mwc-rbar");
    E.replyTxt = $("span", "");
    var rx = $("button", "mwc-rx"); rx.type = "button"; rx.setAttribute("aria-label", "Cancel reply"); rx.appendChild(icon(P.x, 12));
    rx.addEventListener("click", clearReply);
    E.replyBar.appendChild(E.replyTxt); E.replyBar.appendChild(rx);

    var comp = $("div", "mwc-comp");
    E.stk = $("button", "mwc-stkb"); E.stk.type = "button"; E.stk.title = "Stickers & GIFs"; E.stk.setAttribute("aria-label", "Stickers and GIFs");
    E.stk.appendChild(icon(P.smile, 20));
    E.stk.addEventListener("click", function () { togglePick(!S.pickOpen); });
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
    comp.appendChild(E.stk); comp.appendChild(E.input); comp.appendChild(E.send);

    E.gate = $("div", "mwc-gate");

    main.appendChild(head); main.appendChild(E.banner); main.appendChild(E.list); main.appendChild(E.lock);
    main.appendChild(pk); main.appendChild(E.replyBar); main.appendChild(comp);
    p.appendChild(E.side); p.appendChild(main); p.appendChild(E.gate);
    ["keydown", "keyup", "keypress"].forEach(function (ev) {
      p.addEventListener(ev, function (e) { if (ev === "keydown" && e.key === "Escape") closePanel(); e.stopPropagation(); });
    });
    document.body.appendChild(p);
    document.addEventListener("click", closeMenu);

    /* dynamic island */
    var isl = E.island = $("div", "mwc mwc-island");
    var ir = $("div", "mwc-i-ring");
    E.ringAv = $("div", "mwc-av");
    var it = $("div", "mwc-i-txt");
    E.ringName = $("div", "mwc-i-name");
    it.appendChild(E.ringName);
    E.ringSub = $("div", "mwc-i-sub", "Minason Chat call");
    it.appendChild(E.ringSub);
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
    E.sheetTitle = $("div", "mwc-s-title", "Minason Chat");
    top.appendChild(E.sheetTitle);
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
    renderGate(); renderHead(); renderMeta(); renderSide(); renderList(); updateSend(); updateComposer(); pickChips();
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
    E.panel.style.height = Math.max(400, Math.min(660, window.innerHeight - r.bottom - 24)) + "px";
  }
  function openPanel() {
    positionPanel();
    S.open = true;
    thr(S.active).unread = 0; updateBadge();
    E.panel.classList.add("open");
    renderSide(); renderList(true);
    setTimeout(function () {
      var g = E.gate.querySelector("input");
      (E.gate.classList.contains("on") && g ? g : E.input).focus();
    }, 260);
  }
  function closePanel() { S.open = false; S.sideOpen = false; closeMenu(); E.panel.classList.remove("open"); renderSide(); }
  function updateBadge() {
    var n = totalUnread();
    E.badge.textContent = n > 99 ? "99+" : String(n);
    E.badge.classList.toggle("on", n > 0);
    var other = 0;
    for (var k in S.threads) if (k !== S.active) other += S.threads[k].unread;
    E.sideDot.textContent = other > 9 ? "9+" : String(other);
    E.sideDot.classList.toggle("on", other > 0);
  }
  function updateSend() { E.send.classList.toggle("on", E.input.value.trim().length > 0); }
  function shake(el) { el.classList.remove("mwc-shake"); void el.offsetWidth; el.classList.add("mwc-shake"); }

  function openThread(key) {
    S.active = key; S.sideOpen = false;
    thr(key).unread = 0;
    clearReply(); togglePick(false); closeMenu();
    renderHead(); renderSide(); renderList(true); updateComposer(); updateBadge();
    if (S.open) setTimeout(function () { if (!E.input.disabled) E.input.focus(); }, 60);
  }

  /* ---------- gate (name + admin login) ---------- */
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
    if (S.gateMode === "admin") { renderAdminGate(); return; }

    var ic2 = $("div", "mwc-gicon"); ic2.appendChild(icon(P.chat, 34));
    g.appendChild(ic2);
    g.appendChild($("h2", "", "Choose a name"));
    g.appendChild($("p", "", "This is how everyone on the site will see you in Minason Chat."));
    var inp = $("input", "mwc-input");
    inp.type = "text"; inp.maxLength = 20; inp.placeholder = "Your name"; inp.value = (S.name && !S.admin) ? S.name : (S.admin ? "" : "");
    var err = $("div", "mwc-err", "");
    var go = $("button", "mwc-primary", "Continue"); go.type = "button";
    function submit() {
      var n = clean(inp.value.replace(/\s+/g, " ").trim(), 20);
      if (n.length < 2) { shake(inp); err.textContent = "Names need at least 2 characters."; return; }
      if (reserved(n) && !S.admin) { shake(inp); err.textContent = "That name is reserved."; return; }
      S.name = n; S.renaming = false; lsSet("mwc-name", n);
      trackPresence(); renderGate(); renderHead(); renderMeta();
      setTimeout(function () { E.input.focus(); }, 80);
    }
    go.addEventListener("click", submit);
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); submit(); } });
    g.appendChild(inp); g.appendChild(err); g.appendChild(go);
    if (S.admin) {
      var lo = $("button", "mwc-link dim", "Log out of admin"); lo.type = "button";
      lo.addEventListener("click", function () {
        S.admin = false; S.name = ""; S.renaming = false;
        lsSet("mwc-adm", ""); lsSet("mwc-name", "");
        trackPresence(); renderGate(); renderHead(); renderMeta(); renderList(); updateComposer();
      });
      g.appendChild(lo);
    } else {
      var la = $("button", "mwc-link", "Log in as admin"); la.type = "button";
      la.addEventListener("click", function () { S.gateMode = "admin"; renderGate(); });
      g.appendChild(la);
    }
    if (S.name && S.renaming) {
      var cancel = $("button", "mwc-link dim", "Cancel"); cancel.type = "button";
      cancel.addEventListener("click", function () { S.renaming = false; renderGate(); });
      g.appendChild(cancel);
    }
    g.classList.add("on");
    setTimeout(function () { if (S.open) inp.focus(); }, 280);
  }
  function renderAdminGate() {
    var g = E.gate;
    var ic = $("div", "mwc-gicon gold"); ic.appendChild(icon(P.shield, 34));
    g.appendChild(ic);
    g.appendChild($("h2", "", "Admin login"));
    g.appendChild($("p", "", "Admins can timeout, mute, rename people and delete messages."));
    var u = $("input", "mwc-input"); u.type = "text"; u.placeholder = "Username"; u.setAttribute("autocomplete", "off"); u.autocapitalize = "off";
    var pn = $("input", "mwc-input"); pn.type = "password"; pn.placeholder = "PIN"; pn.maxLength = 12; pn.setAttribute("inputmode", "numeric"); pn.setAttribute("autocomplete", "off");
    var err = $("div", "mwc-err", "");
    var go = $("button", "mwc-primary gold", "Log in"); go.type = "button";
    function submit() {
      var now = Date.now();
      if (S.admLock > now) { err.textContent = "Too many tries. Wait " + Math.ceil((S.admLock - now) / 1000) + "s."; shake(go); return; }
      var un = u.value.trim().toLowerCase(), pin = pn.value.trim();
      if (!un || !pin) { shake(go); err.textContent = "Enter your username and PIN."; return; }
      go.disabled = true;
      sha256("mwc-admin-v1|" + un + "|" + pin).then(function (h) {
        go.disabled = false;
        if (h === ADMIN_HASH) {
          S.admFails = 0; S.admin = true; S.name = ADMIN_NAME; S.renaming = false; S.gateMode = "name";
          lsSet("mwc-adm", "1"); lsSet("mwc-name", ADMIN_NAME);
          delete S.sanc[S.did]; persistSanc();
          trackPresence(); renderGate(); renderHead(); renderMeta(); renderSide(); renderList(); updateComposer();
          toast("Logged in as admin");
        } else {
          S.admFails++;
          if (S.admFails >= 5) { S.admLock = Date.now() + 30000; S.admFails = 0; }
          err.textContent = "Wrong username or PIN."; shake(pn); pn.value = "";
        }
      }).catch(function (e) { go.disabled = false; err.textContent = String(e && e.message || e).slice(0, 80); });
    }
    go.addEventListener("click", submit);
    [u, pn].forEach(function (i) { i.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); submit(); } }); });
    var back = $("button", "mwc-link dim", "Back"); back.type = "button";
    back.addEventListener("click", function () { S.gateMode = "name"; renderGate(); });
    g.appendChild(u); g.appendChild(pn); g.appendChild(err); g.appendChild(go); g.appendChild(back);
    g.classList.add("on");
    setTimeout(function () { if (S.open) u.focus(); }, 280);
  }

  /* ---------- header / meta / sidebar ---------- */
  function renderHead() {
    if (!E.title) return;
    clear(E.title);
    var pd = peerOf(S.active);
    if (!pd) { E.title.appendChild(document.createTextNode("Minason Chat")); }
    else {
      E.title.appendChild(document.createTextNode(dmName(pd)));
      if (S.peers[pd] && S.peers[pd].adm) E.title.appendChild(adminTag());
    }
    renderMeta();
  }
  function renderMeta() {
    if (!E.sub) return;
    var pd = peerOf(S.active), t;
    if (!cfgOK()) t = "Not connected";
    else if (pd) t = S.peers[pd] ? "Direct message \u00b7 online" : "Direct message \u00b7 offline";
    else t = S.ready ? S.online + " online" : "Connecting\u2026";
    if (S.name) t += " \u00b7 " + S.name + (S.admin ? " (admin)" : "");
    E.sub.textContent = t;
    var showB = S.callCount > 0 && !S.inCall;
    E.banner.classList.toggle("on", showB);
    E.bannerTxt.textContent = "Group call in progress \u00b7 " + S.callCount + (S.callCount === 1 ? " person" : " people");
    E.callBtn.classList.toggle("live", S.inCall);
    E.callBtn.title = S.inCall ? "Open the call" : (pd ? "Call " + dmName(pd) : "Start or join the group call");
  }
  function renderSide() {
    if (!E.sideList) return;
    E.side.classList.toggle("open", S.sideOpen);
    var L = E.sideList;
    clear(L);
    function row(key, name, sub, opts) {
      opts = opts || {};
      var b = $("div", "mwc-trow" + (S.active === key ? " on" : "") + (opts.off ? " off" : ""));
      b.setAttribute("role", "button"); b.tabIndex = 0;
      var av = $("div", "mwc-tav" + (key === "global" ? " all" : ""));
      if (key === "global") av.appendChild(icon(P.people, 18)); else paintAvatar(av, name);
      if (opts.online) av.appendChild($("i", opts.inCall ? "call" : ""));
      var tt = $("div", "mwc-tt");
      var tn = $("div", "mwc-tn", name);
      if (opts.adm) { tn.appendChild(adminTag()); }
      tt.appendChild(tn); tt.appendChild($("div", "mwc-ts", sub));
      b.appendChild(av); b.appendChild(tt);
      var u = S.threads[key] ? S.threads[key].unread : 0;
      if (u > 0) b.appendChild($("span", "mwc-tu", u > 99 ? "99+" : String(u)));
      if (opts.did && opts.online) {
        var cb = $("button", "mwc-tact"); cb.type = "button"; cb.title = "Call " + name; cb.setAttribute("aria-label", "Call " + name); cb.appendChild(icon(P.phone, 14));
        cb.addEventListener("click", function (e) { e.stopPropagation(); startDm(opts.did); });
        b.appendChild(cb);
        if (S.admin && !opts.adm) {
          var mb = $("button", "mwc-tact mod"); mb.type = "button"; mb.title = "Moderate " + name; mb.setAttribute("aria-label", "Moderate " + name); mb.appendChild(icon(P.shield, 14));
          mb.addEventListener("click", function (e) { e.stopPropagation(); modDialog(opts.did, name); });
          b.appendChild(mb);
        }
      }
      b.addEventListener("click", function () { openThread(key); });
      b.addEventListener("keydown", function (e) { if (e.key === "Enter") openThread(key); });
      L.appendChild(b);
    }
    row("global", "Everyone", S.ready ? S.online + " online" : "Connecting\u2026");
    var dids = Object.keys(S.peers).sort(function (a, b) {
      var pa = S.peers[a], pb = S.peers[b];
      if (pa.adm !== pb.adm) return pa.adm ? -1 : 1;
      return pa.name.localeCompare(pb.name);
    });
    var h = $("div", "mwc-side-h", "Online now");
    L.appendChild(h);
    if (!dids.length) L.appendChild($("div", "mwc-noone", "No one else is online right now. When someone joins you can message or call them here."));
    dids.forEach(function (d) {
      var pr = S.peers[d];
      row("dm:" + d, pr.name, pr.inCall ? "In a call" : "Online", { did: d, online: true, inCall: pr.inCall, adm: pr.adm });
    });
    var past = Object.keys(S.threads).filter(function (k) { return k.indexOf("dm:") === 0 && !S.peers[k.slice(3)]; });
    if (past.length) {
      L.appendChild($("div", "mwc-side-h", "Offline"));
      past.forEach(function (k) { row(k, dmName(k.slice(3)), "Offline", { off: true }); });
    }
  }

  /* ---------- messages ---------- */
  function grp(a, b) { return !!(a && b && a.type === "msg" && b.type === "msg" && a.did === b.did && b.ts - a.ts < 120000); }
  function renderList(forceBottom) {
    var L = E.list, th = thr(S.active);
    var near = forceBottom || (L.scrollHeight - L.scrollTop - L.clientHeight < 90);
    L._stick = near;
    clear(L);
    if (!th.msgs.length) {
      L.appendChild($("div", "mwc-empty", peerOf(S.active) ? "No messages yet. Say hi to " + dmName(peerOf(S.active)) + "." : "No messages yet. Say hi to everyone on the site."));
      return;
    }
    th.msgs.forEach(function (m, i) {
      var prev = th.msgs[i - 1], next = th.msgs[i + 1];
      if (!prev || m.ts - prev.ts > 15 * 60000) L.appendChild($("div", "mwc-time", fmtTime(m.ts)));
      if (m.type === "sys") { L.appendChild($("div", "mwc-sys" + (m.mod ? " mod" : ""), m.text)); return; }
      var gp = grp(prev, m) && m.ts - prev.ts <= 15 * 60000;
      var row = $("div", "mwc-row" + (m.mine ? " mine" : "") + (gp ? "" : " gap"));
      row.setAttribute("data-mid", m.mid);
      var stack = $("div", "mwc-stack");
      if (!gp && (!m.mine || m.adm)) {
        var who = $("div", "mwc-who" + (m.adm ? " adm" : ""));
        who.appendChild(document.createTextNode(m.mine ? "You" : m.name));
        if (m.adm) who.appendChild(adminTag());
        stack.appendChild(who);
      }
      if (m.reply) {
        var q = $("div", "mwc-quote");
        q.appendChild($("b", "", m.reply.name || "Message"));
        q.appendChild(document.createTextNode(m.reply.text || "Sticker"));
        q.addEventListener("click", function (e) { e.stopPropagation(); jumpTo(m.reply.mid); });
        stack.appendChild(q);
      }
      var b;
      if (m.sticker) {
        b = $("div", "mwc-bubble stk");
        var im = $("img");
        im.alt = "Sticker"; im.loading = "lazy"; im.referrerPolicy = "no-referrer"; im.src = m.sticker;
        im.addEventListener("load", function () { if (L._stick) L.scrollTop = L.scrollHeight; });
        b.appendChild(im);
      } else {
        b = $("div", "mwc-bubble" + (m.adm ? " adm" : ""), m.text);
        if (gp) b.classList.add("ct");
        if (grp(m, next)) b.classList.add("cb");
      }
      b.addEventListener("click", function (e) { e.stopPropagation(); openMenu(e, m); });
      stack.appendChild(b); row.appendChild(stack); L.appendChild(row);
    });
    if (near) L.scrollTop = L.scrollHeight;
  }
  function jumpTo(mid) {
    var el = E.list.querySelector('[data-mid="' + String(mid).replace(/"/g, "") + '"]');
    if (!el) { toast("That message is no longer here"); return; }
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
  }
  function pushMsgTo(key, m, countUnread) {
    var th = thr(key);
    th.msgs.push(m);
    if (th.msgs.length > 200) th.msgs.shift();
    if (m.type === "msg" && m.mid) S.seenMsg[m.mid] = 1;
    if (countUnread && !(S.open && S.active === key)) { th.unread++; updateBadge(); renderSide(); }
    if (S.active === key) renderList(m.mine);
  }
  function pushSys(text, isMod) { pushMsgTo("global", { type: "sys", text: text, ts: Date.now(), mod: !!isMod }, false); }

  function parseIncoming(p) {
    if (!p || typeof p !== "object") return null;
    var did = clean(p.did, 32);
    if (!did || did === S.did) return null;
    if (blockedSender(did)) return null;
    var text = clean(p.text, CONFIG.maxLen).trim();
    var stk = p.sticker ? String(p.sticker) : "";
    if (stk && !okSticker(stk)) return null;
    if (!text && !stk) return null;
    var mid = clean(p.mid, 40) || uid();
    if (S.seenMsg[mid]) return null;
    var adm = p.adm === ADMIN_HASH;
    var name = clean(p.name, 24) || "Guest";
    if (!adm && reserved(name)) name += " (not admin)";
    var rep = null;
    if (p.reply && typeof p.reply === "object" && p.reply.mid) rep = { mid: clean(p.reply.mid, 40), name: clean(p.reply.name, 24), text: clean(p.reply.text, 90) };
    return { type: "msg", mid: mid, did: did, name: name, adm: adm, text: text, sticker: stk, reply: rep, ts: Date.now(), mine: false };
  }
  function onMsg(p) {
    var m = parseIncoming(p);
    if (m) pushMsgTo("global", m, true);
  }
  function onDm(p) {
    if (!p || p.to !== S.did) return;
    var m = parseIncoming(p);
    if (!m) return;
    var key = "dm:" + m.did;
    thr(key).name = m.name;
    pushMsgTo(key, m, true);
    renderSide();
  }

  function setReply(m) {
    S.reply = { mid: m.mid, name: m.mine ? "yourself" : m.name, text: m.sticker ? "Sticker" : snip(m.text, 80) };
    E.replyTxt.textContent = "";
    var b = $("b", "", "Replying to " + S.reply.name);
    E.replyTxt.appendChild(b);
    E.replyTxt.appendChild(document.createTextNode(" \u00b7 " + S.reply.text));
    E.replyBar.classList.add("on");
    E.input.focus();
  }
  function clearReply() { S.reply = null; if (E.replyBar) E.replyBar.classList.remove("on"); }

  function sendMsg() {
    var t = E.input.value.trim().slice(0, CONFIG.maxLen);
    if (!t) return;
    if (sendOut({ text: t })) { E.input.value = ""; updateSend(); }
  }
  function sendOut(c) {
    if (!S.name) { renderGate(); return false; }
    if (lockInfo()) { updateComposer(); return false; }
    var key = S.active, pd = peerOf(key);
    if (pd && !S.peers[pd]) { toast(dmName(pd) + " is offline"); return false; }
    var now = Date.now();
    if (now - S.lastSend < 600) return false;
    if (!S.ready) { shake(E.input); return false; }
    var mid = uid();
    var rep = S.reply ? { mid: S.reply.mid, name: S.reply.name === "yourself" ? S.name : S.reply.name, text: S.reply.text } : null;
    var pl = { mid: mid, did: S.did, name: S.name, adm: S.admin ? ADMIN_HASH : 0, reply: rep };
    if (c.text) pl.text = c.text; else pl.sticker = c.sticker;
    if (pd) { pl.to = pd; S.ch.send({ type: "broadcast", event: "dm", payload: pl }); }
    else S.ch.send({ type: "broadcast", event: "msg", payload: pl });
    S.lastSend = now;
    pushMsgTo(key, { type: "msg", mid: mid, did: S.did, name: S.name, adm: S.admin, text: c.text || "", sticker: c.sticker || "", reply: rep, ts: now, mine: true }, false);
    clearReply();
    return true;
  }

  /* ---------- message menu ---------- */
  function closeMenu() { if (E.menu && E.menu.parentNode) E.menu.parentNode.removeChild(E.menu); E.menu = null; }
  function openMenu(ev, m) {
    closeMenu();
    var mn = E.menu = $("div", "mwc-menu");
    function item(label, fn, cls) {
      var b = $("button", "mwc-mi" + (cls ? " " + cls : ""), label); b.type = "button";
      b.addEventListener("click", function (e) { e.stopPropagation(); closeMenu(); fn(); });
      mn.appendChild(b);
    }
    item("Reply", function () { setReply(m); });
    if (m.text) item("Copy text", function () { try { navigator.clipboard.writeText(m.text); toast("Copied"); } catch (e) {} });
    if (S.admin && S.active === "global") item("Delete message", function () { sendMod({ act: "delete", mid: m.mid }); }, "danger");
    if (S.admin && !m.mine && !m.adm && m.did) item("Moderate " + snip(m.name, 14) + "\u2026", function () { modDialog(m.did, m.name); }, "gold");
    E.panel.appendChild(mn);
    var pr = E.panel.getBoundingClientRect();
    var x = ev.clientX - pr.left, y = ev.clientY - pr.top;
    var w = mn.offsetWidth || 180, h = mn.offsetHeight || 120;
    mn.style.left = Math.max(8, Math.min(x, pr.width - w - 8)) + "px";
    mn.style.top = Math.max(8, Math.min(y, pr.height - h - 8)) + "px";
  }

  /* ---------- composer lock ---------- */
  function updateComposer() {
    if (!E.input) return;
    var li = lockInfo(), pd = peerOf(S.active), off = !!pd && !S.peers[pd];
    var dis = !!li || off;
    E.input.disabled = dis; E.stk.disabled = dis;
    E.input.placeholder = li ? "You can't send messages right now" : (off ? dmName(pd) + " is offline" : "Message");
    E.lock.classList.toggle("on", !!li);
    if (li) {
      var r = li.rec;
      E.lock.textContent = li.label + " \u00b7 " + remTxt(r.until) + " \u00b7 by " + (r.by || "an admin") + " \u2014 " + (r.reason || "No reason given");
      togglePick(false);
    }
    var cb = callBlock();
    E.callBtn.style.opacity = cb ? ".45" : "";
  }

  /* ---------- stickers picker ---------- */
  function togglePick(on) {
    S.pickOpen = !!on && !lockInfo();
    E.pick.classList.toggle("on", S.pickOpen);
    E.stk.classList.toggle("on", S.pickOpen);
    if (S.pickOpen) { pickChips(); pickLoad(); }
  }
  function pickChips() {
    var pv = availProvs();
    E.chipGiphy.style.display = pv.indexOf("giphy") >= 0 ? "" : "none";
    E.chipTenor.style.display = pv.indexOf("tenor") >= 0 ? "" : "none";
    if (pv.length && pv.indexOf(S.pk.prov) < 0) S.pk.prov = pv[0];
    E.chipGiphy.classList.toggle("on", S.pk.prov === "giphy");
    E.chipTenor.classList.toggle("on", S.pk.prov === "tenor");
    E.chipStk.classList.toggle("on", S.pk.kind === "stickers");
    E.chipGif.classList.toggle("on", S.pk.kind === "gifs");
    E.pq.style.display = pv.length ? "" : "none";
    E.chipStk.style.display = pv.length ? "" : "none";
    E.chipGif.style.display = pv.length ? "" : "none";
    E.pcr.textContent = pv.length ? (S.pk.prov === "tenor" ? "Powered by Tenor" : "Powered by GIPHY") : "";
  }
  function pickLoad() {
    pickChips();
    var gen = ++S.pk.gen, pv = availProvs();
    clear(E.pgrid);
    if (!pv.length) {
      E.pgrid.appendChild($("div", "mwc-empty", "Sticker search isn't set up yet. The site owner can add a free Giphy and/or Tenor API key. You can still paste a link below."));
      return;
    }
    E.pgrid.appendChild($("div", "mwc-empty", "Loading\u2026"));
    var req = S.pk.prov === "tenor" ? fetchTenor(S.pk.q, S.pk.kind) : fetchGiphy(S.pk.q, S.pk.kind);
    req.then(function (items) {
      if (gen !== S.pk.gen) return;
      clear(E.pgrid);
      if (!items.length) { E.pgrid.appendChild($("div", "mwc-empty", "Nothing found. Try another search.")); return; }
      items.forEach(function (it) {
        var b = $("button", "mwc-pi"); b.type = "button";
        var im = $("img"); im.alt = ""; im.loading = "lazy"; im.referrerPolicy = "no-referrer"; im.src = it.thumb || it.url;
        b.appendChild(im);
        b.addEventListener("click", function () { if (sendOut({ sticker: it.url })) togglePick(false); });
        E.pgrid.appendChild(b);
      });
    }).catch(function () {
      if (gen !== S.pk.gen) return;
      clear(E.pgrid);
      E.pgrid.appendChild($("div", "mwc-empty", "Couldn't load stickers. The API key may be wrong or blocked."));
    });
  }

  /* ---------- moderation ---------- */
  function sendMod(o) {
    if (!S.admin || !S.ready) { toast("Not connected yet"); return; }
    o.proof = ADMIN_HASH; o.id = uid(); o.by = S.name;
    S.ch.send({ type: "broadcast", event: "mod", payload: o });
    applyMod(o);
  }
  function removeMsg(mid, by) {
    if (!mid) return;
    var th = S.threads.global, n = th.msgs.length;
    th.msgs = th.msgs.filter(function (m) { return m.mid !== mid; });
    if (th.msgs.length !== n) { pushSys("A message was deleted by " + by, true); }
    if (S.active === "global") renderList();
  }
  function applyMod(p) {
    if (!p || typeof p !== "object" || p.proof !== ADMIN_HASH) return;
    var id = clean(p.id, 40);
    if (!id || S.seenMod[id]) return;
    S.seenMod[id] = 1;
    var act = String(p.act || ""), tgt = clean(p.target, 32);
    var by = clean(p.by, 24) || "An admin", reason = clean(p.reason, 120).trim() || "No reason given";
    var tname = clean(p.tname, 24) || "Someone";
    var dur = Math.max(0, Math.min(+p.dur || 0, 31 * DAY)), now = Date.now(), until = dur ? now + dur : 0;
    if (act === "delete") { removeMsg(clean(p.mid, 40), by); return; }
    if (!tgt) return;
    var tgtAdmin = (tgt === S.did && S.admin) || !!(S.peers[tgt] && S.peers[tgt].adm);
    var me = tgt === S.did;
    if (act === "timeout" || act === "mute") {
      if (tgtAdmin) return;
      var kinds = act === "timeout" ? ["to"] : (p.scope === "call" ? ["mk"] : (p.scope === "both" ? ["mc", "mk"] : ["mc"]));
      var rec;
      kinds.forEach(function (k) { rec = { kind: k, until: until, dur: dur, by: by, reason: reason, tname: tname, ts: now }; setSanc(tgt, k, rec); });
      var what = act === "timeout" ? "timed out" : (kinds.length === 2 ? "muted in chat and calls" : (kinds[0] === "mk" ? "muted in calls" : "muted in chat"));
      pushSys(tname + " was " + what + " by " + by + " (" + durLabel(dur) + "). Reason: " + reason, true);
      if (me) {
        notice(act === "timeout" ? "You've been timed out" : "You've been " + what,
          [["By", by], ["Duration", durLabel(dur)], ["Time left", remTxt(until), "left"], ["Reason", reason]]);
        enforce();
      }
    } else if (act === "clear") {
      if (S.sanc[tgt]) { delete S.sanc[tgt]; }
      if (me) persistSanc();
      pushSys(by + " removed the restrictions on " + tname, true);
      if (me) { notice("Restrictions lifted", [["By", by], ["Status", "You can chat and call again"]], "gold"); updateComposer(); }
    } else if (act === "rename") {
      if (tgtAdmin) return;
      var nn = clean(p.newName, 20).replace(/\s+/g, " ").trim();
      if (nn.length < 2 || reserved(nn)) return;
      pushSys(by + " changed " + tname + "'s name to " + nn, true);
      if (me) {
        var old = S.name;
        S.name = nn; lsSet("mwc-name", nn); trackPresence();
        renderHead(); renderGate();
        notice("Your name was changed", [["By", by], ["Old name", old], ["New name", nn], ["Reason", reason]], "gold");
      }
    }
    renderSide(); updateComposer();
  }
  function enforce() {
    var s = mySanc();
    if (active(s.to) && (S.inCall || S.joining)) leaveCall();
    if ((active(s.to) || active(s.mk)) && S.room) { try { S.room.localParticipant.setMicrophoneEnabled(false).then(renderCall); } catch (e) {} }
    updateComposer();
  }
  function sendSync() {
    if (!S.admin || !S.ready) return;
    var list = [];
    Object.keys(S.sanc).forEach(function (d) {
      ["to", "mc", "mk"].forEach(function (k) {
        var r = S.sanc[d][k];
        if (active(r) && list.length < 40) list.push({ target: d, kind: k, until: r.until, by: r.by, reason: r.reason, tname: r.tname, dur: r.dur });
      });
    });
    if (list.length) S.ch.send({ type: "broadcast", event: "modsync", payload: { proof: ADMIN_HASH, list: list } });
  }
  function onSync(p) {
    if (!p || p.proof !== ADMIN_HASH || !Array.isArray(p.list)) return;
    p.list.slice(0, 40).forEach(function (x) {
      var t = clean(x.target, 32), k = x.kind;
      if (!t || (k !== "to" && k !== "mc" && k !== "mk")) return;
      if (t === S.did && S.admin) return;
      var until = +x.until || 0;
      if (until && until <= Date.now()) return;
      var had = !!(S.sanc[t] && active(S.sanc[t][k]));
      setSanc(t, k, { kind: k, until: until, dur: +x.dur || 0, by: clean(x.by, 24) || "an admin", reason: clean(x.reason, 120) || "No reason given", tname: clean(x.tname, 24), ts: Date.now() });
      if (t === S.did && !had) {
        notice(k === "to" ? "You're timed out" : (k === "mc" ? "You're muted in chat" : "You're muted in calls"),
          [["By", clean(x.by, 24) || "an admin"], ["Time left", remTxt(until), "left"], ["Reason", clean(x.reason, 120) || "No reason given"]]);
        enforce();
      }
    });
    updateComposer();
  }

  /* admin dialog */
  function modDialog(did, name) {
    if (!S.admin || !did) return;
    var card = $("div", "mwc-card");
    var ic = $("div", "mwc-gicon gold"); ic.appendChild(icon(P.shield, 26));
    card.appendChild(ic);
    card.appendChild($("h3", "", "Moderate " + name));
    function fld(label, el) { var l = $("label", "mwc-fld", label); l.appendChild(el); card.appendChild(l); return l; }
    var act = $("select");
    [["timeout", "Timeout (chat + calls)"], ["mute-chat", "Force mute in chat"], ["mute-call", "Force mute in calls"], ["mute-both", "Force mute in chat + calls"], ["rename", "Force change name"], ["clear", "Remove restrictions"]].forEach(function (o) {
      var op = $("option", "", o[1]); op.value = o[0]; act.appendChild(op);
    });
    var dur = $("select");
    [[60000, "1 minute"], [300000, "5 minutes"], [600000, "10 minutes"], [1800000, "30 minutes"], [3600000, "1 hour"], [21600000, "6 hours"], [DAY, "1 day"], [0, "Until I remove it"]].forEach(function (o) {
      var op = $("option", "", o[1]); op.value = String(o[0]); dur.appendChild(op);
    });
    dur.value = "300000";
    var reason = $("input"); reason.type = "text"; reason.maxLength = 120; reason.placeholder = "Reason (they will see this)";
    var nn = $("input"); nn.type = "text"; nn.maxLength = 20; nn.placeholder = "New name";
    var fa = fld("Action", act), fd = fld("Duration", dur), fr = fld("Reason", reason), fn = fld("New name", nn);
    function sync() {
      var a = act.value;
      fd.style.display = (a === "rename" || a === "clear") ? "none" : "";
      fn.style.display = a === "rename" ? "" : "none";
      fr.style.display = a === "clear" ? "none" : "";
    }
    act.addEventListener("change", sync); sync();
    var row = $("div", "mwc-btnrow");
    var cancel = $("button", "mwc-primary ghost", "Cancel"); cancel.type = "button";
    var ok = $("button", "mwc-primary red", "Apply"); ok.type = "button";
    row.appendChild(cancel); row.appendChild(ok); card.appendChild(row);
    var ov = overlay(card);
    cancel.addEventListener("click", function () { closeOv(ov); });
    ok.addEventListener("click", function () {
      var a = act.value, o = { target: did, tname: name, reason: reason.value.trim() };
      if (a === "timeout") { o.act = "timeout"; o.dur = +dur.value; }
      else if (a.indexOf("mute-") === 0) { o.act = "mute"; o.scope = a.slice(5); o.dur = +dur.value; }
      else if (a === "rename") {
        var n = clean(nn.value.replace(/\s+/g, " ").trim(), 20);
        if (n.length < 2 || reserved(n)) { shake(nn); return; }
        o.act = "rename"; o.newName = n;
      } else o.act = "clear";
      sendMod(o); closeOv(ov);
    });
  }

  /* ---------- presence ---------- */
  function trackPresence() {
    if (S.ch && S.ready) { try { S.ch.track({ did: S.did, name: S.name || "", adm: S.admin ? ADMIN_HASH : 0, inCall: S.inCall, dm: S.callIsDm }); } catch (e) {} }
  }
  function onPresence() {
    var st = S.ch.presenceState(), peers = {}, tabDid = {}, dids = {}, cc = 0;
    Object.keys(st).forEach(function (k) {
      var m = st[k] && st[k][0];
      if (!m) return;
      var did = clean(m.did, 32) || k;
      tabDid[k] = did; dids[did] = 1;
      if (m.inCall && !m.dm) cc++;
      var nm = clean(m.name, 24);
      if (did === S.did || !nm) return;
      var adm = m.adm === ADMIN_HASH;
      if (!adm && reserved(nm)) nm += " (not admin)";
      peers[did] = { did: did, name: nm, adm: adm, inCall: !!m.inCall };
    });
    S.peers = peers; S.tabDid = tabDid;
    S.online = Object.keys(dids).length; S.callCount = cc;
    Object.keys(peers).forEach(function (d) { var t = S.threads["dm:" + d]; if (t) t.name = peers[d].name; });
    renderHead(); renderSide(); updateComposer();
    if (S.inCall && S.sheetOpen) renderCall();
  }
  function connect() {
    if (!cfgOK()) return;
    loadScript(SUPABASE_JS, function () { return !!window.supabase; }).then(function () {
      S.sb = window.supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey, { realtime: { params: { eventsPerSecond: 10 } } });
      S.ch = S.sb.channel(CONFIG.channel, { config: { broadcast: { self: false }, presence: { key: S.id } } });
      S.ch.on("broadcast", { event: "msg" }, function (m) { onMsg(m.payload); })
        .on("broadcast", { event: "dm" }, function (m) { onDm(m.payload); })
        .on("broadcast", { event: "ring" }, function (m) { onRing(m.payload); })
        .on("broadcast", { event: "mod" }, function (m) { applyMod(m.payload); })
        .on("broadcast", { event: "modsync" }, function (m) { onSync(m.payload); })
        .on("presence", { event: "sync" }, onPresence)
        .on("presence", { event: "join" }, function () { clearTimeout(S.syncTimer); S.syncTimer = setTimeout(sendSync, 1200); })
        .subscribe(function (status) {
          if (status === "SUBSCRIBED") { S.ready = true; trackPresence(); }
          else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") { S.ready = false; }
          renderMeta(); renderSide();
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
    if (p.to && p.to !== S.did) return;
    if (!S.name || callBlock()) return;
    var fd = clean(p.fromDid, 32);
    if (fd && blockedSender(fd)) return;
    var id = clean(p.id, 64);
    if (!id || S.dismissed[id]) return;
    var name = clean(p.name, 24) || "Someone";
    var dm = !!p.to;
    var room = null;
    if (dm) {
      room = String(p.room || "");
      if (!/^dm-[a-z0-9]{12,24}-[a-z0-9]{12,24}$/.test(room) || room.indexOf(S.did) < 0) return;
    }
    S.ring = { id: id, name: name, dm: dm, room: room, did: fd };
    paintAvatar(E.ringAv, name);
    E.ringName.textContent = name;
    E.ringSub.textContent = dm ? "is calling you" : "Minason Chat call";
    pushSys(name + (dm ? " is calling you" : " started a call"));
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
    var r = S.ring;
    endRing();
    if (!r) return;
    if (!S.name) { S.name = "Guest " + Math.floor(1000 + Math.random() * 9000); lsSet("mwc-name", S.name); renderGate(); renderMeta(); }
    joinCall(false, r.dm ? { dm: true, room: r.room, peer: r.did, peerName: r.name } : {});
  }

  /* ---------- calls (LiveKit) ---------- */
  function blockedNotice() {
    var r = callBlock();
    notice("You're timed out", [["By", r.by || "an admin"], ["Time left", remTxt(r.until), "left"], ["Reason", r.reason || "No reason given"]]);
  }
  function startCall() {
    if (!cfgOK() || !callOK()) { openPanel(); return; }
    if (!S.name) { if (!S.open) openPanel(); renderGate(); return; }
    if (callBlock()) { blockedNotice(); return; }
    joinCall(S.callCount === 0, {});
  }
  function startDm(did) {
    if (!cfgOK() || !callOK()) { openPanel(); return; }
    if (!S.name) { if (!S.open) openPanel(); renderGate(); return; }
    if (callBlock()) { blockedNotice(); return; }
    var peer = S.peers[did];
    if (!peer) { toast("They went offline"); return; }
    var room = "dm-" + [S.did, did].sort().join("-");
    joinCall(true, { dm: true, room: room, to: did, peer: did, peerName: peer.name });
  }
  function joinCall(ringOthers, opts) {
    opts = opts || {};
    if (S.inCall || S.joining) return;
    if (!callOK()) { pushSys("Calls aren't set up yet."); openPanel(); return; }
    if (callBlock()) { blockedNotice(); return; }
    S.joining = true;
    E.sheetTime.textContent = "Connecting\u2026";
    E.sheetTitle.textContent = opts.dm ? (opts.peerName || "Direct call") : "Minason Chat";
    loadScript(LIVEKIT_JS, function () { return !!window.LivekitClient; })
      .then(function () {
        if (!S.sb) throw new Error("Chat isn't connected yet");
        var body = { identity: S.id, name: S.name };
        if (opts.dm) body.room = opts.room;
        return S.sb.functions.invoke(CONFIG.tokenFunction, { body: body });
      })
      .then(function (res) {
        if (res.error || !res.data || !res.data.token) throw new Error("Couldn't get a call token");
        if (opts.dm && res.data.room !== opts.room) throw new Error("Direct calls need the updated livekit-token function (see README)");
        var LK = window.LivekitClient;
        var room = new LK.Room({ adaptiveStream: true, dynacast: true, audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
        S.room = room;
        var rd = function () { if (S.room === room) renderCall(); };
        room.on(LK.RoomEvent.TrackSubscribed, function (track) {
          if (track.kind === "audio") { var el = track.attach(); el.className = "mwc-audio"; el.style.display = "none"; document.body.appendChild(el); }
          rd();
        });
        room.on(LK.RoomEvent.TrackUnsubscribed, function (track) { track.detach().forEach(function (el) { if (el.parentNode) el.parentNode.removeChild(el); }); rd(); });
        room.on(LK.RoomEvent.ParticipantConnected, function (pt) { if (!opts.dm) pushSys((pt.name || "Someone") + " joined the call"); rd(); });
        room.on(LK.RoomEvent.ParticipantDisconnected, function (pt) { if (!opts.dm) pushSys((pt.name || "Someone") + " left the call"); rd(); });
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
          var s = mySanc();
          if (active(s.mk) || active(s.to)) return room.localParticipant.setMicrophoneEnabled(false);
          return room.localParticipant.setMicrophoneEnabled(true).catch(function () { pushSys("Microphone access was blocked, so you're muted."); });
        }).then(function () {
          try { room.startAudio().catch(function () {}); } catch (e) {}
          S.inCall = true; S.joining = false; S.callIsDm = !!opts.dm;
          S.callStart = Date.now();
          clearInterval(S.timer);
          S.timer = setInterval(tick, 1000); tick();
          trackPresence();
          if (ringOthers && S.ready) {
            S.ch.send({ type: "broadcast", event: "ring", payload: { id: uid(), from: S.id, fromDid: S.did, name: S.name, to: opts.to || null, room: opts.dm ? opts.room : null } });
          }
          renderCall(); renderMeta(); openSheet();
          if (callBlock()) enforce();
        });
      })
      .catch(function (err) {
        S.joining = false;
        var r = S.room; S.room = null;
        if (r) { try { r.disconnect(); } catch (e) {} }
        pushSys("Couldn't join the call: " + clean(err && err.message ? err.message : err, 100));
        E.sheetTime.textContent = "";
        if (!S.open) openPanel();
      });
  }
  function leaveCall() {
    var r = S.room; S.room = null;
    if (r) { try { r.disconnect(); } catch (e) {} }
    var as = document.querySelectorAll("audio.mwc-audio");
    for (var i = 0; i < as.length; i++) if (as[i].parentNode) as[i].parentNode.removeChild(as[i]);
    S.inCall = false; S.joining = false; S.sheetOpen = false; S.needAudio = false; S.callIsDm = false;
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
    var s = mySanc();
    if (active(s.mk) || active(s.to)) {
      var r = active(s.mk) ? s.mk : s.to;
      notice("You're muted by an admin", [["By", r.by || "an admin"], ["Time left", remTxt(r.until), "left"], ["Reason", r.reason || "No reason given"]]);
      return;
    }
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
      var did = p === lp ? S.did : S.tabDid[p.identity];
      var peer = did && S.peers[did];
      var isAdm = p === lp ? S.admin : !!(peer && peer.adm);
      var canMod = S.admin && p !== lp && !isAdm && !!did;
      var t = $("div", "mwc-tile" + (p.isSpeaking ? " speaking" : "") + (isAdm ? " isadm" : "") + (canMod ? " modable" : ""));
      var av = $("div", "mwc-av"); paintAvatar(av, nm);
      if (!p.isMicrophoneEnabled) { var mu = $("span", "mwc-muted"); mu.appendChild(icon(P.mic, 14, P.slash)); av.appendChild(mu); }
      t.appendChild(av);
      t.appendChild($("div", "mwc-nm", p === lp ? "You" : nm));
      if (isAdm) { var tg = $("div", "mwc-hint"); tg.appendChild(adminTag()); t.appendChild(tg); }
      else if (canMod) t.appendChild($("div", "mwc-hint", "Tap to moderate"));
      if (canMod) t.addEventListener("click", function () { modDialog(did, nm); });
      E.grid.appendChild(t);
    });
    E.liveCnt.textContent = String(ps.length);
    setMuteUI(!lp.isMicrophoneEnabled);
  }

  /* ---------- 1s ticker: sanction expiry + live countdowns ---------- */
  function secTick() {
    var s = S.sanc[S.did], changed = false, now = Date.now();
    if (s) {
      [["to", "Your timeout has ended. You can chat and call again."], ["mc", "Your chat mute has ended."], ["mk", "Your call mute has ended."]].forEach(function (p) {
        var r = s[p[0]];
        if (r && r.until && r.until <= now) { delete s[p[0]]; changed = true; pushSys(p[1]); toast(p[1]); }
      });
      if (changed) { persistSanc(); }
      if (S.room && (active(s.mk) || active(s.to))) {
        try { if (S.room.localParticipant.isMicrophoneEnabled) S.room.localParticipant.setMicrophoneEnabled(false).then(renderCall); } catch (e) {}
      }
    }
    if (lockInfo() || changed) updateComposer();
    var live = document.querySelectorAll('.mwc-ov [data-live="left"]');
    if (live.length) {
      var r2 = s && (s.to || s.mc || s.mk);
      for (var i = 0; i < live.length; i++) {
        var rec = (s && (active(s.to) ? s.to : (active(s.mc) ? s.mc : s.mk))) || r2;
        live[i].textContent = rec && active(rec) ? remTxt(rec.until) : "Finished";
      }
    }
  }

  /* ---------- init ---------- */
  function init() {
    if (!document.body) { setTimeout(init, 100); return; }
    build();
    ensureButton();
    setInterval(ensureButton, 1200);
    setInterval(secTick, 1000);
    connect();
    window.minasonChat = {
      open: openPanel, close: closePanel, config: CONFIG,
      openSide: function () { S.sideOpen = true; renderSide(); },
      closeSide: function () { S.sideOpen = false; renderSide(); },
      isOpen: function () { return S.open; },
      el: function (n) { return E[n] || null; }
    };
    try {
      var base = window.__MW_ASSET_BASE__ || "./app/";
      loadScript(base + "classic/minason-welcome.js?v=1", function () { return !!window.__mwWelcomeLoaded; }).catch(function () {});
    } catch (e) {}
  }
  init();
})();
