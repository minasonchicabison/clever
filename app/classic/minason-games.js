(function () {
  "use strict";

  if (window.__mwGamesInstalled) return;

  // The site is served as SVG/XML, so every element must be created in the XHTML namespace
  // and the UI is built with DOM calls (never innerHTML, which would use the XML parser).
  const XHTML_NS = "http://www.w3.org/1999/xhtml";
  function createHtmlElement(tag) { return document.createElementNS(XHTML_NS, tag); }
  function el(tag, className, text) {
    const node = createHtmlElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  // ---------------------------------------------------------------------------
  // Configuration
  // ---------------------------------------------------------------------------
  const PAGE_SIZE = 48;
  const LUMIN_SCRIPT_URL = "https://cdn.jsdelivr.net/gh/luminsdk/script@latest/lumin.min.js";
  const LUMIN_PAGE_SIZE = 96;

  // GN-Math library (853 games) from the LuminSDK portal repo. The list is read at runtime so
  // it stays in sync with that repo. Game files and covers come from public mirrors.
  const GNMATH_DATA_URLS = [
    "https://cdn.jsdelivr.net/gh/SuckingUpToesSry/LuminSDK@main/assets/data/gnmath-games.json",
    "https://raw.githubusercontent.com/SuckingUpToesSry/LuminSDK/main/assets/data/gnmath-games.json"
  ];
  const GNMATH_HTML_MIRRORS = [
    "https://cdn.jsdelivr.net/gh/freebuisness/html@main/",
    "https://raw.githubusercontent.com/freebuisness/html/main/",
    "https://raw.githack.com/freebuisness/html/main/",
    "https://cdn.statically.io/gh/freebuisness/html/main/"
  ];
  const GNMATH_COVER_MIRRORS = [
    "https://cdn.jsdelivr.net/gh/freebuisness/covers@main/",
    "https://raw.githubusercontent.com/freebuisness/covers/main/",
    "https://cdn.statically.io/gh/freebuisness/covers/main/"
  ];
  const GNMATH_MAX_HTML = 160 * 1024 * 1024;
  const GNMATH_FILE_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
  const GNMATH_TAG_LABELS = {
    port: "Ports", flash: "Flash", emulator: "Emulator", fnf: "Rhythm", nds: "Nintendo DS",
    dos: "DOS", psx: "PlayStation", gba: "Game Boy Adv.", nes: "NES", n64: "Nintendo 64"
  };

  const CATEGORIES = [
    ["casual", "Casual", "✨"], ["hypercasual", "Casual", "⚡"], ["puzzle", "Puzzle", "🧩"],
    ["racing", "Racing", "🏎️"], ["sports", "Sports", "🏅"], ["sport", "Sports", "🏅"],
    ["arcade", "Arcade", "🕹️"], ["simulation", "Simulation", "🏙️"], ["simulator", "Simulation", "🏙️"],
    ["educational", "Learning", "📚"], ["education", "Learning", "📚"], ["kids", "Kids", "🧸"],
    ["music", "Music", "🎵"], ["drawing", "Drawing", "🎨"], ["cooking", "Cooking", "🍳"],
    ["board", "Board", "♟️"], ["logic", "Logic", "🧠"], ["match3", "Match 3", "💎"],
    ["idle", "Idle", "⏳"], ["clicker", "Clicker", "👆"], ["adventure", "Adventure", "🗺️"],
    ["strategy", "Strategy", "♟️"], ["memory", "Memory", "🧠"], ["word", "Word", "🔤"],
    ["math", "Math", "➗"], ["platformer", "Platformer", "🕹️"], ["trivia", "Trivia", "❓"],
    ["skill", "Skill", "🎯"]
  ];

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------
  function normalize(value) {
    return String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  }

  const SAFE_CATEGORIES = CATEGORIES.map(function (item) { return item[0]; });
  const BLOCKED_TEXT = /\b(gun|guns|weapon|weapons|shooter|shooting|war|battle|combat|fight|fighting|casino|gambling|betting|poker|roulette|blackjack|slots)\b/i;
  const BLOCKED_CATEGORY = /(action|shooter|shooting|combat|weapon|gun|war|battle|fight|casino|gambling|betting|poker|roulette|blackjack|slots)/i;

  function categoriesOf(game) {
    const source = Array.isArray(game.genres) && game.genres.length ? game.genres
      : (Array.isArray(game.categories) ? game.categories : []);
    const result = [];
    source.forEach(function (raw) {
      const key = normalize(raw);
      const match = CATEGORIES.find(function (item) { return item[0] === key; });
      if (match && !result.some(function (item) { return item[1] === match[1]; })) result.push(match);
    });
    return result;
  }

  function isSuitableGame(game) {
    if (!game || typeof game.slug !== "string" || !/^[a-z0-9-]+$/i.test(game.slug)) return false;
    if (game.min_age != null && Number(game.min_age) > 13) return false;

    const metadata = [].concat(
      Array.isArray(game.categories) ? game.categories : [],
      Array.isArray(game.genres) ? game.genres : [],
      typeof game.category === "string" ? [game.category] : []
    );
    const all = metadata.concat(Array.isArray(game.tags) ? game.tags : []);
    const keys = all.map(normalize);

    if (keys.some(function (key) { return BLOCKED_CATEGORY.test(key); })) return false;
    if (BLOCKED_TEXT.test([game.name, game.description].concat(all).join(" "))) return false;

    const known = keys.some(function (key) {
      return SAFE_CATEGORIES.some(function (safe) { return key === safe || key.indexOf(safe) !== -1; });
    });
    // Category is optional; uncategorised games pass once restricted terms are rejected.
    if (keys.length && !known) return false;

    if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches &&
        game.platforms && game.platforms.mobile === false) return false;
    return true;
  }

  function safeImageUrl(value) {
    try {
      const url = new URL(String(value || ""), window.location.href);
      if (url.protocol === "blob:" || url.protocol === "https:") return url.href;
      if (url.protocol === "data:" && /^data:image\//i.test(url.href)) return url.href;
      return "";
    } catch (error) { return ""; }
  }

  function hashHue(text) {
    let h = 0;
    const s = String(text || "");
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
    return h;
  }

  function readStore(key, fallback) {
    try {
      const value = JSON.parse(window.localStorage.getItem(key));
      return value && typeof value === "object" ? value : fallback;
    } catch (error) { return fallback; }
  }
  function writeStore(key, value) {
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch (error) {}
  }

  function fetchWithTimeout(url, options, ms) {
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timer = window.setTimeout(function () { if (controller) controller.abort(); }, ms);
    const init = Object.assign({}, options || {});
    if (controller) init.signal = controller.signal;
    return fetch(url, init).finally(function () { window.clearTimeout(timer); });
  }

  function escapeHtmlAttribute(value) {
    return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  }

  function isTouchDevice() {
    return !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  }

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------
  const state = {
    catalog: [],
    slugs: new Set(),
    names: new Set(),
    search: "",
    chip: "all",
    shown: PAGE_SIZE,
    gn: "idle",      // idle | loading | ok | error
    lumin: "idle",
    luminMessage: ""
  };

  let favorites = [].concat(readStore("mw-games-favorites", []));
  let recent = [].concat(readStore("mw-games-recent", []));
  let gameStats = readStore("mw-games-playtime", {});
  let saveSlug = "";
  let gameLoadToken = 0;
  let lastGame = null;

  function bySlug(slug) {
    return state.catalog.find(function (game) { return game.slug === slug; });
  }
  function playTime(slug) { return Math.max(0, Math.floor(Number(gameStats[slug]) || 0)); }
  function formatPlayTime(seconds) {
    if (seconds < 60) return seconds + "s played";
    if (seconds < 3600) return Math.floor(seconds / 60) + "m played";
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return hours + "h" + (minutes ? " " + minutes + "m" : "") + " played";
  }
  function mostPlayed(limit) {
    return state.catalog.filter(function (game) { return playTime(game.slug) > 0; })
      .sort(function (a, b) { return playTime(b.slug) - playTime(a.slug); })
      .slice(0, limit || 12);
  }

  function addGame(game, labels, author) {
    game._labels = labels;
    game._author = author || "";
    game._search = [game.name].concat(labels, author ? [author] : []).map(normalize).join(" ");
    state.catalog.push(game);
    state.slugs.add(game.slug);
    state.names.add(normalize(game.name));
  }

  // ---------------------------------------------------------------------------
  // Catalog: GN-Math
  // ---------------------------------------------------------------------------
  function mergeGnMath(games) {
    if (!Array.isArray(games)) return 0;
    let added = 0;
    games.forEach(function (entry) {
      if (!entry || !Number.isInteger(entry.id) || typeof entry.n !== "string" || typeof entry.f !== "string") return;
      const name = entry.n.trim();
      const nameKey = normalize(name);
      const slug = "gnmath-" + entry.id;
      if (!nameKey || state.names.has(nameKey) || state.slugs.has(slug)) return;
      if (!GNMATH_FILE_RE.test(entry.f) || entry.f.indexOf("..") !== -1) return;
      const tags = Array.isArray(entry.t) ? entry.t.filter(function (tag) { return typeof tag === "string"; }) : [];
      if (tags.indexOf("tools") !== -1) return;
      if (BLOCKED_TEXT.test(name)) return;

      const game = {
        slug: slug, name: name, description: "", categories: [], genres: [], tags: [],
        cover: typeof entry.c === "string" && GNMATH_FILE_RE.test(entry.c) && entry.c.indexOf("..") === -1 ? entry.c : "",
        gnFile: entry.f, sourceType: "gnmath"
      };
      if (!isSuitableGame(game)) return;
      game.tags = tags;
      const labels = [];
      tags.forEach(function (tag) {
        const label = GNMATH_TAG_LABELS[tag];
        if (label && labels.indexOf(label) === -1) labels.push(label);
      });
      addGame(game, labels, typeof entry.a === "string" ? entry.a.trim() : "");
      added++;
    });
    return added;
  }

  let gnPromise = null;
  function loadGnMath() {
    if (gnPromise) return gnPromise;
    state.gn = "loading";
    gnPromise = (async function () {
      for (let i = 0; i < GNMATH_DATA_URLS.length; i++) {
        try {
          const response = await fetchWithTimeout(GNMATH_DATA_URLS[i], { credentials: "omit", cache: "default" }, 20000);
          if (!response.ok) throw new Error("HTTP " + response.status);
          const payload = await response.json();
          if (!mergeGnMath(payload && payload.games)) throw new Error("Empty catalog");
          state.gn = "ok";
          scheduleRender();
          return;
        } catch (error) { /* try the next address */ }
      }
      state.gn = "error";
      gnPromise = null; // allow retry
      scheduleRender();
    })();
    return gnPromise;
  }

  async function fetchGnMathHtml(game, token, onProgress) {
    const file = encodeURI(game.gnFile);
    for (let i = 0; i < GNMATH_HTML_MIRRORS.length; i++) {
      const url = GNMATH_HTML_MIRRORS[i] + file;
      try {
        const response = await fetchWithTimeout(url, { mode: "cors", credentials: "omit", cache: "default" }, 20000);
        if (!response.ok) throw new Error("HTTP " + response.status);
        const total = Number(response.headers.get("content-length")) || 0;
        let text = "";
        if (response.body && response.body.getReader && typeof TextDecoder !== "undefined") {
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          const parts = [];
          let bytes = 0;
          while (true) {
            const part = await reader.read();
            if (part.done) break;
            if (token !== gameLoadToken) { try { await reader.cancel(); } catch (e) {} return null; }
            bytes += part.value.byteLength;
            if (bytes > GNMATH_MAX_HTML) { try { await reader.cancel(); } catch (e) {} throw new Error("Game file is too large"); }
            parts.push(decoder.decode(part.value, { stream: true }));
            onProgress(bytes, total);
          }
          parts.push(decoder.decode());
          text = parts.join("");
        } else {
          text = await response.text();
          if (text.length > GNMATH_MAX_HTML) throw new Error("Game file is too large");
        }
        if (token !== gameLoadToken) return null;
        if (!text || text.length < 40) throw new Error("Empty game file");
        return { html: text, url: url };
      } catch (error) {
        if (token !== gameLoadToken) return null;
      }
    }
    throw new Error("No game server responded");
  }

  function prepareGnMathHtml(html, sourceUrl, slug) {
    const folder = sourceUrl.substring(0, sourceUrl.lastIndexOf("/") + 1);
    const declared = html.match(/<base\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s">]+))[^>]*>/i);
    let base = folder;
    if (declared) {
      const value = declared[1] !== undefined ? declared[1] : declared[2] !== undefined ? declared[2] : declared[3];
      try { if (value) base = new URL(value, folder).href; } catch (error) {}
    }
    const inject = '<base href="' + escapeHtmlAttribute(base) + '">' + saveShim(slug);
    html = html.replace(/<base\b[^>]*>/i, "");
    if (/<head\b[^>]*>/i.test(html)) {
      return html.replace(/<head\b[^>]*>/i, function (match) { return match + inject; });
    }
    if (/<html\b[^>]*>/i.test(html)) {
      return html.replace(/<html\b[^>]*>/i, function (match) { return match + "<head>" + inject + "</head>"; });
    }
    return "<!doctype html><html><head>" + inject + "</head><body>" + html + "</body></html>";
  }

  function saveShim(slug) {
    const data = JSON.stringify(readStore("mw-save:" + slug, {})).replace(/</g, "\\u003c");
    // Sandboxed games have no localStorage, so give them one that reports back here.
    return "<script>try{document.cookie}catch(e){Object.defineProperty(document,'cookie',{configurable:true,get:function(){return ''},set:function(){}})}<\/script>" +
      "<script>(function(d){try{window.localStorage.length;return}catch(e){}" +
      "var m=new Map(Object.entries(d)),t;function save(){clearTimeout(t);t=setTimeout(function(){parent.postMessage({mwSave:Object.fromEntries(m)},'*')},0)}" +
      "var a={getItem:function(k){k=String(k);return m.has(k)?m.get(k):null},setItem:function(k,v){m.set(String(k),String(v));save()}," +
      "removeItem:function(k){m.delete(String(k));save()},clear:function(){m.clear();save()},key:function(i){return Array.from(m.keys())[i]||null},get length(){return m.size}};" +
      "var p=new Proxy(a,{get:function(o,k){return k in o?o[k]:m.get(k)},set:function(o,k,v){o.setItem(k,v);return true},deleteProperty:function(o,k){o.removeItem(k);return true}," +
      "ownKeys:function(){return Array.from(m.keys())},getOwnPropertyDescriptor:function(o,k){return m.has(k)?{value:m.get(k),writable:true,enumerable:true,configurable:true}:undefined}});" +
      "Object.defineProperty(window,'localStorage',{configurable:true,value:p})})(" + data + ")<\/script>";
  }


  // ---------------------------------------------------------------------------
  // Catalog: LuminSDK
  // ---------------------------------------------------------------------------
  let luminScriptPromise = null;
  let luminInitPromise = null;
  let luminPromise = null;
  const luminImageCache = new Map();

  function loadLuminSDK() {
    if (window.Lumin && typeof window.Lumin.getGames === "function") return Promise.resolve(window.Lumin);
    if (luminScriptPromise) return luminScriptPromise;
    luminScriptPromise = new Promise(function (resolve, reject) {
      const script = createHtmlElement("script");
      const timeout = window.setTimeout(function () { reject(new Error("LuminSDK script timed out")); }, 20000);
      script.async = true;
      script.src = LUMIN_SCRIPT_URL;
      script.onload = function () {
        window.clearTimeout(timeout);
        if (window.Lumin && typeof window.Lumin.getGames === "function") resolve(window.Lumin);
        else reject(new Error("LuminSDK did not initialize"));
      };
      script.onerror = function () {
        window.clearTimeout(timeout);
        reject(new Error("LuminSDK could not be downloaded"));
      };
      (document.head || document.documentElement).appendChild(script);
    }).catch(function (error) { luminScriptPromise = null; throw error; });
    return luminScriptPromise;
  }

  async function ensureLuminReady() {
    const sdk = await loadLuminSDK();
    if (!luminInitPromise) {
      const initPromise = Promise.resolve(sdk.init({
        headless: true,
        onReady: function () {},
        onError: function (error) {
          state.luminMessage = error && error.message ? error.message : "SDK connection failed";
        }
      }));
      const timeoutPromise = new Promise(function (_, reject) {
        window.setTimeout(function () { reject(new Error("LuminSDK initialization timed out")); }, 35000);
      });
      luminInitPromise = Promise.race([initPromise, timeoutPromise]).then(function () { return sdk; })
        .catch(function (error) { luminInitPromise = null; throw error; });
    }
    return luminInitPromise;
  }

  function mergeLumin(games) {
    if (!Array.isArray(games)) return 0;
    let added = 0;
    games.forEach(function (entry) {
      if (!entry || entry.id == null || !entry.name) return;
      const sdkId = String(entry.id);
      const name = String(entry.name).trim();
      const nameKey = normalize(name);
      const slugPart = sdkId.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
      if (!nameKey || !slugPart || state.names.has(nameKey)) return;
      const slug = "lumin-" + slugPart;
      if (state.slugs.has(slug)) return;

      const category = typeof entry.category === "string" ? entry.category.trim() : "";
      const game = {
        slug: slug, name: name,
        description: typeof entry.description === "string" ? entry.description : "",
        category: category,
        categories: Array.isArray(entry.categories) ? entry.categories : (category ? [category] : []),
        genres: Array.isArray(entry.genres) ? entry.genres : (category ? [category] : []),
        tags: Array.isArray(entry.tags) ? entry.tags : [],
        thumbnail: "", image_token: typeof entry.image_token === "string" ? entry.image_token : "",
        sourceType: "lumin", sdkId: sdkId
      };
      if (!isSuitableGame(game)) return;
      addGame(game, categoriesOf(game).map(function (item) { return item[1]; }), "");
      added++;
    });
    return added;
  }

  function loadLumin() {
    if (luminPromise) return luminPromise;
    state.lumin = "loading";
    luminPromise = (async function () {
      try {
        const sdk = await ensureLuminReady();
        const first = await sdk.getGames({ page: 1, limit: LUMIN_PAGE_SIZE });
        if (!first || !Array.isArray(first.games) || !first.games.length) {
          throw new Error("LuminSDK returned an empty catalog");
        }
        mergeLumin(first.games);
        scheduleRender();
        const totalPages = Math.max(1, Math.min(60, Number(first.pages) || 1));
        for (let start = 2; start <= totalPages; start += 3) {
          const end = Math.min(totalPages, start + 2);
          const batch = await Promise.all(Array.from({ length: end - start + 1 }, function (_, index) {
            return sdk.getGames({ page: start + index, limit: LUMIN_PAGE_SIZE });
          }));
          batch.forEach(function (result) { if (result && Array.isArray(result.games)) mergeLumin(result.games); });
          scheduleRender();
        }
        state.lumin = "ok";
        state.luminMessage = "";
      } catch (error) {
        state.lumin = "error";
        state.luminMessage = error && error.message ? error.message : "Connection failed";
        luminPromise = null; // allow retry
      }
      scheduleRender();
    })();
    return luminPromise;
  }

  function resolveLuminImage(game) {
    const token = String(game && game.image_token || "");
    if (game.thumbnail) return Promise.resolve(game.thumbnail);
    if (!token || !window.Lumin || typeof window.Lumin.getImageUrl !== "function") return Promise.resolve("");
    if (!luminImageCache.has(token)) {
      luminImageCache.set(token, Promise.resolve(window.Lumin.getImageUrl(token))
        .then(function (url) { return typeof url === "string" ? url : ""; })
        .catch(function () { return ""; }));
    }
    return luminImageCache.get(token).then(function (url) {
      if (url) game.thumbnail = url;
      return url;
    });
  }

  function loadCatalog() { loadGnMath(); loadLumin(); }

  // ---------------------------------------------------------------------------
  // Styles
  // ---------------------------------------------------------------------------
  const CSS = `
#mw-games-toggle{appearance:none;-webkit-appearance:none;flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;gap:7px;height:30px;margin:0 5px 0 4px;padding:0 13px;border:1px solid var(--mw-line,rgba(255,255,255,.12));border-radius:999px;color:var(--mw-fg,#f4f2ff);background:linear-gradient(180deg,color-mix(in srgb,var(--mw-accent,#8f7cff) 20%,transparent),var(--mw-glass,rgba(255,255,255,.06)));box-shadow:inset 0 1px 0 rgba(255,255,255,.12);cursor:pointer;font:700 11px/1 var(--mw-font,Manrope,system-ui,sans-serif);white-space:nowrap;transition:transform .2s ease,border-color .2s ease,background .2s ease}
#mw-games-toggle:hover{border-color:var(--mw-accent,#8f7cff)}
#mw-games-toggle:active{transform:scale(.96)}
#mw-games-toggle .mw-games-icon{font-size:14px;line-height:1}
#mw-games-toggle.mw-games-floating{position:fixed!important;top:max(12px,env(safe-area-inset-top))!important;right:max(12px,env(safe-area-inset-right))!important;z-index:2147483647!important;margin:0!important}
#mw-games-toggle.mw-games-toolbar-fallback{align-self:flex-end;margin:0 10px 8px auto!important}
@media(max-width:700px){#mw-games-toggle{height:29px;padding:0 10px;margin-right:4px;gap:5px;font-size:10px}}
@media(max-width:420px){#mw-games-toggle{width:32px;min-width:32px;padding:0;margin:0 2px;gap:0}#mw-games-toggle .mw-games-label{display:none}}

#mw-games-panel,#mw-games-panel *{box-sizing:border-box}
#mw-games-panel{--a:var(--mw-accent,#8f7cff);--fg:#f3f2ff;--mut:rgba(228,226,248,.62);--line:rgba(255,255,255,.1);--card:rgba(255,255,255,.065);
position:fixed!important;inset:0!important;z-index:2147483000!important;display:none;align-items:stretch;justify-content:center;
color:var(--fg);background:rgba(6,7,14,.88);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);
font-family:var(--mw-font,Manrope,system-ui,-apple-system,"Segoe UI",sans-serif);-webkit-text-size-adjust:100%;text-size-adjust:100%}
#mw-games-panel.is-open{display:flex}
#mw-games-panel [hidden]{display:none!important}
#mw-games-panel button{font-family:inherit;color:inherit;margin:0;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
#mw-games-panel button:focus-visible,#mw-games-panel input:focus-visible{outline:2px solid var(--a);outline-offset:2px}

.mwg-shell{width:100%;height:100%;min-height:0;display:flex;flex-direction:column;overflow:hidden;background:linear-gradient(160deg,#181829,#0a0b14);padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right)}
.mwg-browser{flex:1 1 auto;min-height:0;display:flex;flex-direction:column}

.mwg-head{flex:0 0 auto;display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:max(12px,env(safe-area-inset-top)) 14px 6px;background:linear-gradient(100deg,rgba(143,124,255,.16),transparent 70%)}
.mwg-brand{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:10px}
.mwg-logo{flex:0 0 auto;width:38px;height:38px;display:grid;place-items:center;border-radius:12px;font-size:20px;background:linear-gradient(135deg,var(--a),#4cc9ff);box-shadow:0 6px 18px rgba(80,120,255,.3)}
.mwg-title{margin:0;font-size:18px;line-height:1.1;font-weight:800;letter-spacing:-.01em;color:#fff}
.mwg-count{display:block;margin-top:2px;font-size:11px;font-weight:600;color:var(--mut)}
.mwg-btn{flex:0 0 auto;width:42px;height:42px;display:grid;place-items:center;padding:0;border:1px solid var(--line);border-radius:13px;background:var(--card);color:#fff;font-size:18px;line-height:1;cursor:pointer;transition:background .15s,border-color .15s}
.mwg-btn:hover{background:rgba(255,255,255,.13)}
.mwg-btn:active{transform:scale(.95)}
.mwg-search-wrap{order:3;flex:1 1 100%;position:relative}
.mwg-search-icon{position:absolute;left:13px;top:50%;transform:translateY(-50%);font-size:15px;opacity:.6;pointer-events:none}
#mw-games-panel .mwg-search{display:block;width:100%;height:44px;margin:0;padding:0 42px 0 38px!important;border:1px solid var(--line)!important;border-radius:14px!important;outline:none!important;color:#fff!important;background:rgba(255,255,255,.075)!important;font:600 14px var(--mw-font,Manrope,system-ui,sans-serif)!important;-webkit-appearance:none;appearance:none;box-shadow:none!important}
#mw-games-panel .mwg-search:focus{border-color:var(--a)!important;background:rgba(255,255,255,.1)!important}
#mw-games-panel .mwg-search::placeholder{color:rgba(228,226,248,.42)}
#mw-games-panel .mwg-search::-webkit-search-cancel-button{display:none}
.mwg-clear{position:absolute;right:5px;top:50%;transform:translateY(-50%);width:34px;height:34px;display:grid;place-items:center;padding:0;border:0;border-radius:50%;background:transparent;color:var(--mut);font-size:20px;line-height:1;cursor:pointer}

.mwg-chips{flex:0 0 auto;display:flex;gap:8px;overflow-x:auto;padding:8px 14px 10px;scrollbar-width:none;-webkit-overflow-scrolling:touch;border-bottom:1px solid var(--line)}
.mwg-chips::-webkit-scrollbar{display:none}
.mwg-chip{flex:0 0 auto;height:36px;padding:0 15px;border:1px solid var(--line);border-radius:999px;background:var(--card);color:rgba(240,238,255,.85);font-size:12.5px;font-weight:700;white-space:nowrap;cursor:pointer;transition:background .15s,border-color .15s}
.mwg-chip:hover{border-color:rgba(255,255,255,.25)}
.mwg-chip[aria-pressed="true"]{border-color:transparent;background:var(--a);color:#fff;box-shadow:0 4px 14px rgba(120,100,255,.35)}

.mwg-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:10px 14px calc(22px + env(safe-area-inset-bottom));scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.2) transparent}
.mwg-banner{display:flex;align-items:center;gap:10px;margin:0 0 12px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--mut);font-size:12px;font-weight:600;line-height:1.4}
.mwg-banner span{flex:1 1 auto;min-width:0}
.mwg-banner.is-error{border-color:rgba(255,120,120,.35);background:rgba(255,90,90,.08);color:#ffd5d5}
.mwg-mini-spin{flex:0 0 auto;width:16px;height:16px;border-radius:50%;border:2px solid rgba(255,255,255,.18);border-top-color:var(--a);animation:mwg-spin .8s linear infinite}
.mwg-link-btn{flex:0 0 auto;height:32px;padding:0 13px;border:1px solid var(--line);border-radius:999px;background:rgba(255,255,255,.1);color:#fff;font-size:12px;font-weight:700;cursor:pointer}

.mwg-section{margin:0 0 18px}
.mwg-sec-head{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:2px 2px 10px}
.mwg-sec-title{margin:0;font-size:15px;font-weight:800;color:#fff}
.mwg-sec-note{font-size:11px;font-weight:600;color:var(--mut)}
.mwg-rail{display:flex;gap:12px;overflow-x:auto;margin:0 -14px;padding:2px 14px 8px;scroll-snap-type:x proximity;scroll-padding-left:14px;scrollbar-width:none;-webkit-overflow-scrolling:touch}
.mwg-rail::-webkit-scrollbar{display:none}
.mwg-rail .mwg-item{flex:0 0 var(--rail-w,148px);scroll-snap-align:start}
.mwg-rail.is-hero{--rail-w:min(74vw,280px)}
.mwg-rail.is-hero .mwg-cover{aspect-ratio:16/10}
.mwg-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}

.mwg-item{position:relative;min-width:0}
.mwg-card{display:flex;flex-direction:column;width:100%;min-width:0;padding:0;overflow:hidden;text-align:left;cursor:pointer;border:1px solid var(--line);border-radius:16px;background:var(--card);transition:transform .18s ease,border-color .18s ease,box-shadow .18s ease}
.mwg-card:hover{transform:translateY(-2px);border-color:rgba(160,145,255,.55);box-shadow:0 12px 26px rgba(0,0,0,.28)}
.mwg-card:active{transform:scale(.98)}
.mwg-cover{position:relative;display:block;width:100%;aspect-ratio:4/3;overflow:hidden}
.mwg-cover img{position:absolute;inset:0;width:100%;height:100%;display:block;object-fit:cover;transition:transform .3s ease}
.mwg-card:hover .mwg-cover img{transform:scale(1.05)}
.mwg-letter{position:absolute;inset:0;display:grid;place-items:center;font-size:34px;font-weight:800;color:rgba(255,255,255,.82);text-shadow:0 2px 12px rgba(0,0,0,.35)}
.mwg-cover.has-image .mwg-letter{display:none}
.mwg-meta{display:block;padding:9px 11px 11px}
.mwg-name{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:2.6em;font-size:13px;font-weight:800;line-height:1.3;color:#fff;overflow-wrap:anywhere}
.mwg-sub{display:block;margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;font-weight:600;color:var(--mut)}
.mwg-star{position:absolute;top:6px;right:6px;width:38px;height:38px;display:grid;place-items:center;padding:0;border:0;border-radius:50%;background:rgba(8,9,18,.62);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);color:#ffd766;font-size:19px;line-height:1;cursor:pointer;transition:transform .15s}
.mwg-star:active{transform:scale(.88)}
.mwg-skel{display:block;aspect-ratio:4/3.5;border-radius:16px;background:linear-gradient(100deg,rgba(255,255,255,.05) 30%,rgba(255,255,255,.11) 50%,rgba(255,255,255,.05) 70%);background-size:200% 100%;animation:mwg-shimmer 1.3s linear infinite}
.mwg-empty{padding:42px 16px;text-align:center;color:var(--mut);font-size:13px;font-weight:600;line-height:1.5}
.mwg-empty strong{display:block;margin-bottom:4px;font-size:15px;color:#fff}
.mwg-sentinel{height:2px}

.mwg-player{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;background:#06070d}
.mwg-pbar{flex:0 0 auto;display:flex;align-items:center;gap:8px;padding:max(8px,env(safe-area-inset-top)) 10px 8px;border-bottom:1px solid var(--line);background:rgba(14,15,28,.96)}
.mwg-pill{flex:0 0 auto;height:40px;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 14px;border:1px solid var(--line);border-radius:999px;background:var(--card);color:#fff;font-size:12.5px;font-weight:700;white-space:nowrap;cursor:pointer}
.mwg-pill:hover{background:rgba(255,255,255,.13)}
.mwg-ptitle{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px;font-weight:800;color:#fff}
.mwg-stage{position:relative;flex:1 1 auto;min-height:0;background:#000;overflow:hidden}
.mwg-frame{position:absolute;inset:0;display:block;width:100%;height:100%;border:0;background:#000}
.mwg-loader{position:absolute;inset:0;z-index:3;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px;text-align:center;background:radial-gradient(ellipse at 50% 35%,rgba(143,124,255,.2),transparent 58%),#0b0c15}
.mwg-spinner{width:46px;height:46px;border-radius:50%;border:3px solid rgba(255,255,255,.14);border-top-color:var(--a);animation:mwg-spin .8s linear infinite}
.mwg-loader.is-error .mwg-spinner{display:none}
.mwg-lt{margin:0;max-width:92%;font-size:16px;font-weight:800;color:#fff;overflow-wrap:anywhere}
.mwg-ld{margin:0;max-width:340px;font-size:12px;font-weight:600;line-height:1.5;color:var(--mut)}
.mwg-bar{width:min(320px,80%);height:6px;overflow:hidden;border-radius:99px;background:rgba(255,255,255,.1)}
.mwg-bar i{display:block;width:10%;height:100%;border-radius:99px;background:linear-gradient(90deg,var(--a),#56d6ff);transition:width .3s ease}
.mwg-bar.is-ind i{width:38%;animation:mwg-slide 1.15s ease-in-out infinite}
.mwg-loader.is-error .mwg-bar{display:none}
.mwg-lbtns{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:4px}
.mwg-player.is-fs .mwg-pbar{position:absolute;top:0;right:0;left:auto;z-index:6;gap:0;padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) 0 0;border:0;background:transparent;pointer-events:none}
.mwg-player.is-fs .mwg-pbar>*{display:none}
.mwg-player.is-fs .mwg-pbar .mwg-fs-btn{display:inline-flex;pointer-events:auto;opacity:.55;background:rgba(8,9,18,.7)}
.mwg-player.is-fs .mwg-pbar .mwg-fs-btn:hover,.mwg-player.is-fs .mwg-pbar .mwg-fs-btn:focus-visible{opacity:1}
.mwg-player:fullscreen{width:100vw;height:100vh;background:#000}
.mwg-player:-webkit-full-screen{width:100vw;height:100vh;background:#000}
#mw-games-panel.is-pfs{padding:0!important}
#mw-games-panel.is-pfs .mwg-shell{max-width:none!important;border:0!important;border-radius:0!important;padding:0}

#mw-games-panel button{-webkit-appearance:none;appearance:none;text-transform:none;letter-spacing:normal;text-shadow:none;line-height:1.2}
#mw-games-panel .mwg-card{padding:0!important;border:1px solid var(--line)!important;border-radius:16px!important;background:var(--card)!important;color:#fff!important;box-shadow:none}
#mw-games-panel .mwg-card:hover{border-color:rgba(160,145,255,.55)!important;box-shadow:0 12px 26px rgba(0,0,0,.28)}
#mw-games-panel .mwg-chip{padding:0 15px!important;border:1px solid var(--line)!important;border-radius:999px!important;background:var(--card)!important;color:rgba(240,238,255,.9)!important}
#mw-games-panel .mwg-chip[aria-pressed="true"]{border-color:transparent!important;background:var(--a)!important;color:#fff!important}
#mw-games-panel .mwg-btn,#mw-games-panel .mwg-pill,#mw-games-panel .mwg-link-btn{border:1px solid var(--line)!important;background:var(--card)!important;color:#fff!important}
#mw-games-panel .mwg-btn{padding:0!important;border-radius:13px!important}
#mw-games-panel .mwg-pill{padding:0 14px!important;border-radius:999px!important}
#mw-games-panel .mwg-link-btn{padding:0 13px!important;border-radius:999px!important;background:rgba(255,255,255,.12)!important}
#mw-games-panel .mwg-star{padding:0!important;border:0!important;border-radius:50%!important;background:rgba(8,9,18,.62)!important;color:#ffd766!important}
#mw-games-panel .mwg-clear{padding:0!important;border:0!important;background:transparent!important;color:var(--mut)!important}
#mw-games-panel .mwg-player.is-fs .mwg-fs-btn{background:rgba(8,9,18,.7)!important}
@keyframes mwg-spin{to{transform:rotate(360deg)}}
@keyframes mwg-shimmer{to{background-position:-200% 0}}
@keyframes mwg-slide{0%{transform:translateX(-110%)}100%{transform:translateX(280%)}}

@media(min-width:520px){.mwg-grid{grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}}
@media(min-width:760px){
#mw-games-panel{padding:18px}
.mwg-shell{max-width:1360px;border:1px solid rgba(255,255,255,.13);border-radius:22px;box-shadow:0 26px 90px rgba(0,0,0,.55)}
.mwg-head{flex-wrap:nowrap;gap:14px;padding:16px 22px 10px}
.mwg-search-wrap{order:0;flex:0 1 420px}
.mwg-brand{flex:1 1 220px}
.mwg-chips{padding:8px 22px 12px}
.mwg-scroll{padding:14px 22px 26px}
.mwg-rail{margin:0 -22px;padding:2px 22px 8px;scroll-padding-left:22px;--rail-w:190px}
.mwg-rail.is-hero{--rail-w:300px}
}
@media(min-width:1000px){.mwg-grid{grid-template-columns:repeat(auto-fill,minmax(178px,1fr));gap:16px}.mwg-name{font-size:13.5px}}
@media(min-width:760px) and (max-height:820px){
#mw-games-panel{padding:8px}
.mwg-shell{border-radius:16px}
.mwg-head{padding:9px 16px 5px;gap:10px}
.mwg-logo{width:30px;height:30px;font-size:16px;border-radius:9px}
.mwg-title{font-size:16px}
.mwg-count{margin-top:1px;font-size:10px}
.mwg-btn{width:36px;height:36px;font-size:16px}
#mw-games-panel .mwg-search{height:36px;font-size:13px!important}
.mwg-search-wrap{flex-basis:380px}
.mwg-chips{padding:6px 16px 8px;gap:6px}
.mwg-chip{height:30px;font-size:12px}
#mw-games-panel .mwg-chip{padding:0 12px!important}
.mwg-scroll{padding:8px 16px 16px}
.mwg-section{margin-bottom:10px}
.mwg-sec-head{margin:0 2px 6px}
.mwg-sec-title{font-size:14px}
.mwg-rail{--rail-w:160px;gap:10px;margin:0 -16px;padding:2px 16px 6px;scroll-padding-left:16px}
.mwg-rail.is-hero{--rail-w:190px}
.mwg-rail.is-hero .mwg-cover{aspect-ratio:16/10}
.mwg-grid{grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:10px}
.mwg-cover{aspect-ratio:16/10}
.mwg-letter{font-size:28px}
.mwg-meta{padding:6px 9px 8px}
.mwg-name{font-size:12px;min-height:2.6em}
.mwg-sub{margin-top:2px;font-size:10px}
.mwg-star{width:30px;height:30px;top:4px;right:4px;font-size:15px}
.mwg-card{border-radius:13px!important}
.mwg-pbar{padding:5px 10px}
.mwg-pill{height:32px;font-size:12px}
}
@media(min-width:760px) and (max-height:640px){
.mwg-count{display:none}
.mwg-rail.is-hero{--rail-w:170px}
.mwg-rail{--rail-w:148px}
.mwg-grid{grid-template-columns:repeat(auto-fill,minmax(136px,1fr))}
}
#mw-games-panel.is-playing{padding:0!important}
#mw-games-panel.is-playing .mwg-shell{max-width:none!important;border:0!important;border-radius:0!important;box-shadow:none!important}
@media(max-width:380px){.mwg-title{font-size:16px}.mwg-pill .mwg-pill-text{display:none}.mwg-pill{padding:0 12px}}
@media(max-height:520px) and (orientation:landscape){
.mwg-head{flex-wrap:nowrap;padding:max(6px,env(safe-area-inset-top)) 12px 4px}
.mwg-search-wrap{order:0;flex:1 1 220px}
.mwg-count{display:none}
.mwg-logo{width:32px;height:32px;font-size:17px}
.mwg-chips{padding-top:6px;padding-bottom:7px}
.mwg-chip{height:32px}
.mwg-grid{grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}
.mwg-pbar{padding-top:max(4px,env(safe-area-inset-top));padding-bottom:4px}
.mwg-pill,.mwg-btn{height:36px}
.mwg-btn{width:38px}
}
@media(prefers-reduced-motion:reduce){#mw-games-panel *,#mw-games-toggle{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}}
`;

  // ---------------------------------------------------------------------------
  // DOM
  // ---------------------------------------------------------------------------
  const panel = el("div");
  panel.id = "mw-games-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-label", "Minason Play");
  panel.setAttribute("aria-hidden", "true");

  const shell = el("div", "mwg-shell");

  // Browser view
  const browserView = el("section", "mwg-browser");
  const head = el("header", "mwg-head");
  const brand = el("div", "mwg-brand");
  brand.appendChild(el("span", "mwg-logo", "🎮"));
  const brandText = el("div");
  brandText.appendChild(el("h2", "mwg-title", "Minason Play"));
  const countLabel = el("span", "mwg-count", "Loading games…");
  brandText.appendChild(countLabel);
  brand.appendChild(brandText);

  const randomButton = el("button", "mwg-btn", "🎲");
  randomButton.type = "button";
  randomButton.title = "Surprise me";
  randomButton.setAttribute("aria-label", "Play a random game");
  const closeButton = el("button", "mwg-btn", "✕");
  closeButton.type = "button";
  closeButton.title = "Close";
  closeButton.setAttribute("aria-label", "Close Minason Play");
  closeButton.style.fontSize = "16px";

  const searchWrap = el("div", "mwg-search-wrap");
  searchWrap.appendChild(el("span", "mwg-search-icon", "🔍"));
  const searchInput = el("input", "mwg-search");
  searchInput.type = "search";
  searchInput.placeholder = "Search games";
  searchInput.setAttribute("aria-label", "Search games");
  searchInput.setAttribute("autocomplete", "off");
  searchInput.setAttribute("autocapitalize", "off");
  searchInput.setAttribute("autocorrect", "off");
  searchInput.setAttribute("spellcheck", "false");
  searchInput.setAttribute("enterkeyhint", "search");
  const clearButton = el("button", "mwg-clear", "×");
  clearButton.type = "button";
  clearButton.hidden = true;
  clearButton.setAttribute("aria-label", "Clear search");
  searchWrap.appendChild(searchInput);
  searchWrap.appendChild(clearButton);

  head.appendChild(brand);
  head.appendChild(randomButton);
  head.appendChild(closeButton);
  head.appendChild(searchWrap);

  const chipsBar = el("div", "mwg-chips");
  chipsBar.setAttribute("role", "toolbar");
  chipsBar.setAttribute("aria-label", "Game filters");

  const scroller = el("div", "mwg-scroll");
  const bannerBox = el("div");
  const railsBox = el("div");
  const gridSection = el("section", "mwg-section");
  const gridHead = el("div", "mwg-sec-head");
  const gridTitle = el("h3", "mwg-sec-title", "All games");
  const gridNote = el("span", "mwg-sec-note");
  gridHead.appendChild(gridTitle);
  gridHead.appendChild(gridNote);
  const grid = el("div", "mwg-grid");
  grid.setAttribute("role", "list");
  const emptyBox = el("div");
  const sentinel = el("div", "mwg-sentinel");
  gridSection.appendChild(gridHead);
  gridSection.appendChild(grid);
  gridSection.appendChild(emptyBox);
  gridSection.appendChild(sentinel);
  scroller.appendChild(bannerBox);
  scroller.appendChild(railsBox);
  scroller.appendChild(gridSection);

  browserView.appendChild(head);
  browserView.appendChild(chipsBar);
  browserView.appendChild(scroller);

  // Player view
  const playerView = el("section", "mwg-player");
  playerView.hidden = true;
  const pbar = el("div", "mwg-pbar");
  const backButton = el("button", "mwg-pill");
  backButton.type = "button";
  backButton.appendChild(el("span", null, "←"));
  backButton.appendChild(el("span", "mwg-pill-text", "All games"));
  backButton.setAttribute("aria-label", "Back to all games");
  const playerTitle = el("div", "mwg-ptitle");
  const reloadButton = el("button", "mwg-pill");
  reloadButton.type = "button";
  reloadButton.appendChild(el("span", null, "↻"));
  reloadButton.appendChild(el("span", "mwg-pill-text", "Reload"));
  reloadButton.setAttribute("aria-label", "Reload game");
  const fullscreenButton = el("button", "mwg-pill mwg-fs-btn");
  fullscreenButton.type = "button";
  pbar.appendChild(backButton);
  pbar.appendChild(playerTitle);
  pbar.appendChild(reloadButton);
  pbar.appendChild(fullscreenButton);

  const stage = el("div", "mwg-stage");
  const frame = el("iframe", "mwg-frame");
  frame.setAttribute("title", "Game player");
  frame.setAttribute("allow", "autoplay; fullscreen; gamepad; pointer-lock; clipboard-write");
  frame.setAttribute("allowfullscreen", "allowfullscreen");
  frame.setAttribute("referrerpolicy", "no-referrer");

  const loader = el("div", "mwg-loader");
  loader.setAttribute("role", "status");
  loader.setAttribute("aria-live", "polite");
  const loaderSpinner = el("div", "mwg-spinner");
  const loaderTitle = el("p", "mwg-lt", "Loading game…");
  const loaderDetail = el("p", "mwg-ld");
  const loaderBar = el("div", "mwg-bar");
  const loaderFill = el("i");
  loaderBar.appendChild(loaderFill);
  const loaderButtons = el("div", "mwg-lbtns");
  const retryButton = el("button", "mwg-pill", "Try again");
  retryButton.type = "button";
  retryButton.hidden = true;
  const loaderBack = el("button", "mwg-pill", "All games");
  loaderBack.type = "button";
  loaderBack.hidden = true;
  loaderButtons.appendChild(retryButton);
  loaderButtons.appendChild(loaderBack);
  [loaderSpinner, loaderTitle, loaderDetail, loaderBar, loaderButtons].forEach(function (node) { loader.appendChild(node); });

  stage.appendChild(frame);
  stage.appendChild(loader);
  playerView.appendChild(pbar);
  playerView.appendChild(stage);

  shell.appendChild(browserView);
  shell.appendChild(playerView);
  panel.appendChild(shell);

  const styleEl = el("style");
  styleEl.id = "mw-games-styles";
  styleEl.textContent = CSS;

  const pageBodyHost = document.body || document.querySelector("body") || document.documentElement;
  const pageHeadHost = document.head || document.querySelector("head") || pageBodyHost;
  if (!pageBodyHost) throw new Error("Minason Play could not find a page container.");
  if (pageHeadHost) pageHeadHost.appendChild(styleEl);
  pageBodyHost.appendChild(panel);

  // ---------------------------------------------------------------------------
  // Cards
  // ---------------------------------------------------------------------------
  function subtitleOf(game) {
    return (game._labels && game._labels[0]) || game._author || "Game";
  }

  function makeCover(game) {
    const cover = el("span", "mwg-cover");
    const hue = hashHue(game.name);
    cover.style.background = "linear-gradient(135deg,hsl(" + hue + ",55%,34%),hsl(" + ((hue + 40) % 360) + ",55%,15%))";
    const cat = categoriesOf(game)[0];
    const initial = String(game.name || "?").trim().charAt(0).toUpperCase() || "?";
    cover.appendChild(el("span", "mwg-letter", cat ? cat[2] : initial));

    function show(url, onFail) {
      const clean = safeImageUrl(url);
      if (!clean) { if (onFail) onFail(); return; }
      const img = createHtmlElement("img");
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      img.referrerPolicy = "no-referrer";
      img.addEventListener("load", function () { cover.classList.add("has-image"); });
      img.addEventListener("error", function () { img.remove(); if (onFail) onFail(); });
      img.src = clean;
      cover.appendChild(img);
    }
    function tryMirror(index) {
      if (index >= GNMATH_COVER_MIRRORS.length) return;
      show(GNMATH_COVER_MIRRORS[index] + encodeURI(game.cover), function () { tryMirror(index + 1); });
    }

    if (game.sourceType === "gnmath" && game.cover) {
      tryMirror(0);
    } else if (game.sourceType === "lumin") {
      resolveLuminImage(game).then(function (url) { if (url) show(url); });
    }
    return cover;
  }

  function paintStar(star, game) {
    const on = favorites.indexOf(game.slug) !== -1;
    star.textContent = on ? "★" : "☆";
    star.setAttribute("aria-pressed", String(on));
    star.setAttribute("aria-label", (on ? "Remove from favorites: " : "Add to favorites: ") + game.name);
  }

  function makeCard(game, showPlaytime) {
    const item = el("div", "mwg-item");
    item.setAttribute("role", "listitem");
    const card = el("button", "mwg-card");
    card.type = "button";
    card.setAttribute("aria-label", "Play " + game.name);
    const meta = el("span", "mwg-meta");
    meta.appendChild(el("span", "mwg-name", String(game.name || "Untitled game")));
    const seconds = playTime(game.slug);
    meta.appendChild(el("span", "mwg-sub", showPlaytime && seconds ? formatPlayTime(seconds) : subtitleOf(game)));
    card.appendChild(makeCover(game));
    card.appendChild(meta);
    card.addEventListener("click", function () { playGame(game); });

    const star = el("button", "mwg-star");
    star.type = "button";
    star.setAttribute("data-slug", game.slug);
    paintStar(star, game);
    star.addEventListener("click", function (event) {
      event.preventDefault();
      event.stopPropagation();
      favorites = favorites.indexOf(game.slug) === -1
        ? [game.slug].concat(favorites)
        : favorites.filter(function (slug) { return slug !== game.slug; });
      writeStore("mw-games-favorites", favorites);
      panel.querySelectorAll(".mwg-star").forEach(function (other) {
        if (other.getAttribute("data-slug") === game.slug) paintStar(other, game);
      });
      renderRails();
      if (state.chip === "@fav") renderGrid();
      buildChips();
    });
    item.appendChild(card);
    item.appendChild(star);
    return item;
  }

  // ---------------------------------------------------------------------------
  // Views
  // ---------------------------------------------------------------------------
  function isHome() { return state.chip === "all" && !normalize(state.search); }

  function currentList() {
    const query = normalize(state.search);
    let list = state.catalog;
    if (state.chip === "@fav") list = favorites.map(bySlug).filter(Boolean);
    else if (state.chip === "@recent") list = recent.map(bySlug).filter(Boolean);
    else if (state.chip === "@played") list = mostPlayed(60);
    else if (state.chip !== "all") list = list.filter(function (game) { return game._labels.indexOf(state.chip) !== -1; });
    if (query) list = list.filter(function (game) { return game._search.indexOf(query) !== -1; });
    return list;
  }

  let chipSignature = "";
  function buildChips() {
    const counts = new Map();
    state.catalog.forEach(function (game) {
      game._labels.forEach(function (label) { counts.set(label, (counts.get(label) || 0) + 1); });
    });
    const items = [["all", "All"], ["@fav", "★ Favorites"]];
    if (recent.some(bySlug)) items.push(["@recent", "Recent"]);
    if (mostPlayed(1).length) items.push(["@played", "Most played"]);
    Array.from(counts.entries())
      .filter(function (entry) { return entry[1] >= 3; })
      .sort(function (a, b) { return b[1] - a[1]; })
      .slice(0, 16)
      .forEach(function (entry) { items.push([entry[0], entry[0]]); });
    const signature = items.map(function (item) { return item[0]; }).join("|") + "#" + state.chip;
    if (signature === chipSignature) return;
    chipSignature = signature;
    chipsBar.replaceChildren.apply(chipsBar, items.map(function (item) {
      const chip = el("button", "mwg-chip", item[1]);
      chip.type = "button";
      chip.setAttribute("aria-pressed", String(state.chip === item[0]));
      chip.addEventListener("click", function () { setChip(item[0]); });
      return chip;
    }));
    const active = chipsBar.querySelector('[aria-pressed="true"]');
    if (active && active.scrollIntoView) {
      try { active.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch (error) {}
    }
  }

  function setChip(key) {
    state.chip = key;
    state.shown = PAGE_SIZE;
    scroller.scrollTop = 0;
    chipSignature = "";
    renderAll();
  }

  function featuredGames() {
    const pool = state.catalog.filter(function (game) {
      return game.sourceType === "gnmath" ? !!game.cover : !!game.image_token;
    }).slice(0, 120);
    if (pool.length < 4) return pool;
    const hour = Math.floor(Date.now() / 3600000);
    const count = Math.min(6, pool.length);
    const out = [];
    let offset = (hour * 7) % pool.length;
    while (out.length < count) {
      out.push(pool[offset % pool.length]);
      offset += 5;
    }
    return out.filter(function (game, index) { return out.indexOf(game) === index; });
  }

  function makeRailSection(title, note, games, hero, playtime) {
    const section = el("section", "mwg-section");
    const sectionHead = el("div", "mwg-sec-head");
    sectionHead.appendChild(el("h3", "mwg-sec-title", title));
    if (note) sectionHead.appendChild(el("span", "mwg-sec-note", note));
    const rail = el("div", hero ? "mwg-rail is-hero" : "mwg-rail");
    rail.setAttribute("role", "list");
    games.forEach(function (game) { rail.appendChild(makeCard(game, playtime)); });
    section.appendChild(sectionHead);
    section.appendChild(rail);
    return section;
  }

  function renderRails() {
    const sections = [];
    if (isHome() && state.catalog.length) {
      const featured = featuredGames();
      if (featured.length) sections.push(makeRailSection("Featured", "Refreshes hourly", featured, true, false));
      const recentGames = recent.map(bySlug).filter(Boolean).slice(0, 12);
      if (recentGames.length) sections.push(makeRailSection("Continue playing", "", recentGames, false, false));
      const favGames = favorites.map(bySlug).filter(Boolean);
      if (favGames.length) sections.push(makeRailSection("Favorites", favGames.length + " saved", favGames, false, false));
      const played = mostPlayed(12);
      if (played.length) sections.push(makeRailSection("Most played", "By your playtime", played, false, true));
    }
    railsBox.replaceChildren.apply(railsBox, sections);
  }

  function renderBanner() {
    const nodes = [];
    const loading = state.gn === "loading" || state.lumin === "loading";
    const failed = state.gn === "error" || state.lumin === "error";
    if (failed) {
      const banner = el("div", "mwg-banner is-error");
      const what = state.gn === "error" && state.lumin === "error" ? "The game library"
        : state.gn === "error" ? "The GN-Math library" : "The Lumin library";
      banner.appendChild(el("span", null, what + " couldn’t load" + (state.catalog.length ? " — showing what’s available." : ". Check your connection and try again.")));
      const retry = el("button", "mwg-link-btn", "Try again");
      retry.type = "button";
      retry.addEventListener("click", function () {
        if (state.gn === "error") { state.gn = "idle"; gnPromise = null; }
        if (state.lumin === "error") { state.lumin = "idle"; luminPromise = null; }
        loadCatalog();
        scheduleRender();
      });
      banner.appendChild(retry);
      nodes.push(banner);
    } else if (loading && state.catalog.length) {
      const banner = el("div", "mwg-banner");
      banner.appendChild(el("div", "mwg-mini-spin"));
      banner.appendChild(el("span", null, "Loading more games…"));
      nodes.push(banner);
    }
    bannerBox.replaceChildren.apply(bannerBox, nodes);
  }

  let observer = null;
  function appendNext() {
    const list = currentList();
    if (state.shown >= list.length) return;
    const next = list.slice(state.shown, state.shown + PAGE_SIZE);
    const fragment = document.createDocumentFragment();
    next.forEach(function (game) { fragment.appendChild(makeCard(game, state.chip === "@played")); });
    grid.appendChild(fragment);
    state.shown += next.length;
  }

  function renderGrid() {
    const list = currentList();
    const loading = state.gn === "loading" || state.lumin === "loading";
    state.shown = Math.min(Math.max(PAGE_SIZE, state.shown), Math.max(list.length, PAGE_SIZE));
    const slice = list.slice(0, state.shown);
    state.shown = slice.length;

    const titles = { all: "All games", "@fav": "Favorites", "@recent": "Recently played", "@played": "Most played" };
    gridTitle.textContent = normalize(state.search) ? "Results" : (titles[state.chip] || state.chip);
    gridNote.textContent = list.length ? list.length + (list.length === 1 ? " game" : " games") : "";

    if (!slice.length && loading && !state.catalog.length) {
      const skeletons = [];
      for (let i = 0; i < 12; i++) skeletons.push(el("span", "mwg-skel"));
      grid.replaceChildren.apply(grid, skeletons);
      emptyBox.replaceChildren();
    } else {
      grid.replaceChildren.apply(grid, slice.map(function (game) { return makeCard(game, state.chip === "@played"); }));
      if (!slice.length) {
        const empty = el("div", "mwg-empty");
        if (state.chip === "@fav") {
          empty.appendChild(el("strong", null, "No favorites yet"));
          empty.appendChild(createTextNode("Tap the ☆ on any game to keep it here."));
        } else if (state.chip === "@recent" || state.chip === "@played") {
          empty.appendChild(el("strong", null, "Nothing here yet"));
          empty.appendChild(createTextNode("Games you play will show up here."));
        } else if (loading) {
          empty.appendChild(el("strong", null, "Still loading…"));
          empty.appendChild(createTextNode("Games will appear in a moment."));
        } else if (state.catalog.length || state.search) {
          empty.appendChild(el("strong", null, "No games found"));
          empty.appendChild(createTextNode("Try a different search or filter."));
        }
        emptyBox.replaceChildren(empty);
      } else {
        emptyBox.replaceChildren();
      }
    }

    if (observer) { observer.unobserve(sentinel); observer.observe(sentinel); }
  }

  function createTextNode(text) { return document.createTextNode(text); }

  function updateCount() {
    countLabel.textContent = state.catalog.length
      ? state.catalog.length + " games"
      : (state.gn === "error" && state.lumin === "error" ? "Offline" : "Loading games…");
  }

  function renderAll() {
    buildChips();
    renderBanner();
    renderRails();
    renderGrid();
    updateCount();
  }

  let renderQueued = false;
  function scheduleRender() {
    if (renderQueued) return;
    renderQueued = true;
    const run = function () {
      renderQueued = false;
      const top = scroller.scrollTop;
      renderAll();
      scroller.scrollTop = top;
    };
    if (typeof window.requestAnimationFrame === "function" && document.visibilityState !== "hidden") window.requestAnimationFrame(run);
    else window.setTimeout(run, 16);
  }

  if (typeof IntersectionObserver === "function") {
    observer = new IntersectionObserver(function (entries) {
      if (entries.some(function (entry) { return entry.isIntersecting; })) appendNext();
    }, { root: scroller, rootMargin: "700px 0px" });
    observer.observe(sentinel);
  } else {
    scroller.addEventListener("scroll", function () {
      if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 600) appendNext();
    }, { passive: true });
  }

  window.setInterval(function () {
    if (panel.classList.contains("is-open") && playerView.hidden && isHome()) renderRails();
  }, 3600000);

  // ---------------------------------------------------------------------------
  // Player
  // ---------------------------------------------------------------------------
  let playSessionTimer = null;
  let activePlaySession = null;
  let armedToken = 0;
  let slowTimer = null;
  let failTimer = null;

  function stopPlaySession() {
    if (playSessionTimer !== null) window.clearInterval(playSessionTimer);
    playSessionTimer = null;
    activePlaySession = null;
  }
  function startPlaySession(slug) {
    stopPlaySession();
    activePlaySession = { slug: slug, lastTick: Date.now() };
    playSessionTimer = window.setInterval(function () {
      if (!activePlaySession) return;
      const now = Date.now();
      if (document.visibilityState === "hidden" || !panel.classList.contains("is-open") || playerView.hidden) {
        activePlaySession.lastTick = now;
        return;
      }
      const elapsed = Math.floor((now - activePlaySession.lastTick) / 1000);
      if (elapsed < 1) return;
      activePlaySession.lastTick += elapsed * 1000;
      gameStats[slug] = playTime(slug) + elapsed;
      writeStore("mw-games-playtime", gameStats);
    }, 1000);
  }
  document.addEventListener("visibilitychange", function () {
    if (activePlaySession) activePlaySession.lastTick = Date.now();
  });

  function clearWatchdogs() {
    if (slowTimer) window.clearTimeout(slowTimer);
    if (failTimer) window.clearTimeout(failTimer);
    slowTimer = failTimer = null;
  }

  function setLoader(title, detail, progress) {
    loader.hidden = false;
    loader.classList.remove("is-error");
    loaderTitle.textContent = title;
    loaderDetail.textContent = detail || "";
    const indeterminate = progress == null;
    loaderBar.classList.toggle("is-ind", indeterminate);
    if (!indeterminate) loaderFill.style.width = Math.max(6, Math.min(100, progress)) + "%";
    retryButton.hidden = true;
    loaderBack.hidden = true;
  }

  function showLoadError(title, detail) {
    clearWatchdogs();
    loader.hidden = false;
    loader.classList.add("is-error");
    loaderTitle.textContent = title || "This game couldn’t load";
    loaderDetail.textContent = detail || "Check your connection and try again.";
    retryButton.hidden = false;
    loaderBack.hidden = false;
  }

  function armWatchdogs(token) {
    clearWatchdogs();
    slowTimer = window.setTimeout(function () {
      if (token !== gameLoadToken || loader.hidden || loader.classList.contains("is-error")) return;
      loaderDetail.textContent = "Still working — large games can take a while on slow connections.";
      retryButton.hidden = false;
      loaderBack.hidden = false;
    }, 25000);
    failTimer = window.setTimeout(function () {
      if (token !== gameLoadToken || loader.hidden) return;
      showLoadError("This is taking too long", "The game server didn’t respond. Try again or pick another game.");
    }, 120000);
  }

  function onGameReady(token, slug) {
    if (token !== gameLoadToken) return;
    clearWatchdogs();
    loaderFill.style.width = "100%";
    loader.hidden = true;
    startPlaySession(slug);
    try { frame.focus(); } catch (error) {}
  }

  frame.addEventListener("load", function () {
    if (!armedToken || armedToken !== gameLoadToken || !lastGame) return;
    const token = armedToken;
    armedToken = 0;
    onGameReady(token, lastGame.slug);
  });

  function touchRecent(slug) {
    recent = [slug].concat(recent.filter(function (item) { return item !== slug; })).slice(0, 24);
    writeStore("mw-games-recent", recent);
  }

  function resetFrame() {
    armedToken = 0;
    frame.removeAttribute("src");
    frame.removeAttribute("srcdoc");
    frame.removeAttribute("sandbox");
    try { frame.src = "about:blank"; } catch (error) {}
  }

  async function playGame(game) {
    if (!game || !/^[a-z0-9-]+$/i.test(String(game.slug || ""))) return;
    const isGn = game.sourceType === "gnmath" && typeof game.gnFile === "string" && GNMATH_FILE_RE.test(game.gnFile);
    const isLumin = game.sourceType === "lumin" && typeof game.sdkId === "string";
    if (!isGn && !isLumin) return;

    const token = ++gameLoadToken;
    lastGame = game;
    saveSlug = "";
    stopPlaySession();
    const name = String(game.name || "game");
    playerTitle.textContent = name;
    frame.title = name;
    resetFrame();
    browserView.hidden = true;
    playerView.hidden = false;
    panel.classList.add("is-playing");
    setLoader("Loading " + name + "…", "Connecting…", 10);
    armWatchdogs(token);

    try {
      if (isGn) {
        setLoader("Loading " + name + "…", "Finding a game server…", null);
        const found = await fetchGnMathHtml(game, token, function (bytes, total) {
          if (token !== gameLoadToken) return;
          const mb = (bytes / 1048576).toFixed(1);
          if (total > 0) {
            const pct = Math.round(bytes / total * 100);
            setLoader("Loading " + name + "…", "Downloading · " + pct + "% (" + mb + " MB)", 12 + pct * 0.7);
          } else {
            setLoader("Loading " + name + "…", "Downloading · " + mb + " MB", null);
          }
        });
        if (!found || token !== gameLoadToken) return;
        if (/ytgame/i.test(found.html)) {
          showLoadError("This game can’t run here", "It needs YouTube Playables, which doesn’t work inside an embedded player.");
          retryButton.hidden = true;
          return;
        }
        setLoader("Starting " + name + "…", "Setting up the game window.", 92);
        saveSlug = game.slug;
        touchRecent(game.slug);
        frame.setAttribute("sandbox", "allow-scripts allow-forms allow-pointer-lock allow-modals allow-presentation");
        armedToken = token;
        frame.srcdoc = prepareGnMathHtml(found.html, found.url, game.slug);
        return;
      }

      if (!window.Lumin || typeof window.Lumin.getGameUrl !== "function") throw new Error("LuminSDK is unavailable");
      setLoader("Loading " + name + "…", "Connecting to the game host…", 45);
      const launch = await window.Lumin.getGameUrl(game.sdkId);
      if (token !== gameLoadToken) return;
      const launchUrl = new URL(String(launch && launch.url || ""));
      if (launchUrl.protocol !== "https:") throw new Error("Invalid game URL");
      setLoader("Starting " + name + "…", "Opening the game window.", 90);
      touchRecent(game.slug);
      frame.setAttribute("sandbox", "allow-scripts allow-forms allow-pointer-lock allow-modals allow-presentation allow-same-origin");
      armedToken = token;
      frame.src = launchUrl.href;
    } catch (error) {
      if (token !== gameLoadToken) return;
      resetFrame();
      showLoadError("This game couldn’t load", "Check your connection and try again.");
    }
  }

  // Fullscreen: real API where available, CSS fallback for iPhone/iPad Safari.
  function realFullscreenActive() {
    return document.fullscreenElement === playerView || document.webkitFullscreenElement === playerView;
  }
  function isFullscreen() { return realFullscreenActive() || panel.classList.contains("is-pfs"); }
  function updateFullscreenUi() {
    const active = isFullscreen();
    playerView.classList.toggle("is-fs", active);
    fullscreenButton.replaceChildren(
      el("span", null, active ? "⤡" : "⛶"),
      el("span", "mwg-pill-text", active ? "Exit" : "Fullscreen")
    );
    fullscreenButton.setAttribute("aria-label", active ? "Exit fullscreen" : "Enter fullscreen");
  }
  function lockLandscape(lock) {
    try {
      if (!isTouchDevice() || !window.screen || !window.screen.orientation) return;
      if (lock && window.screen.orientation.lock) {
        const result = window.screen.orientation.lock("landscape");
        if (result && result.catch) result.catch(function () {});
      } else if (!lock && window.screen.orientation.unlock) {
        window.screen.orientation.unlock();
      }
    } catch (error) {}
  }
  function enterPseudoFullscreen() {
    panel.classList.add("is-pfs");
    updateFullscreenUi();
  }
  function enterFullscreen() {
    const request = playerView.requestFullscreen || playerView.webkitRequestFullscreen;
    if (request) {
      try {
        const result = request.call(playerView);
        if (result && typeof result.then === "function") {
          result.then(function () { lockLandscape(true); }).catch(enterPseudoFullscreen);
        } else {
          lockLandscape(true);
        }
        return;
      } catch (error) { /* fall through */ }
    }
    enterPseudoFullscreen();
  }
  function exitFullscreen() {
    if (realFullscreenActive()) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) {
        try {
          const result = exit.call(document);
          if (result && result.catch) result.catch(function () {});
        } catch (error) {}
      }
    }
    panel.classList.remove("is-pfs");
    lockLandscape(false);
    updateFullscreenUi();
  }
  document.addEventListener("fullscreenchange", updateFullscreenUi);
  document.addEventListener("webkitfullscreenchange", updateFullscreenUi);
  updateFullscreenUi();

  function backToCatalog() {
    clearWatchdogs();
    stopPlaySession();
    gameLoadToken++;
    saveSlug = "";
    exitFullscreen();
    resetFrame();
    loader.hidden = true;
    playerView.hidden = true;
    panel.classList.remove("is-playing");
    browserView.hidden = false;
    scheduleRender();
  }

  function openPanel() {
    panel.classList.add("is-open");
    panel.setAttribute("aria-hidden", "false");
    const toggle = document.getElementById("mw-games-toggle");
    if (toggle) {
      toggle.style.setProperty("pointer-events", "none", "important");
      toggle.style.setProperty("z-index", "2147482000", "important");
    }
    loadCatalog();
    scheduleRender();
    // Don't pop the on-screen keyboard open on phones and tablets.
    if (!isTouchDevice()) window.setTimeout(function () { searchInput.focus(); }, 40);
  }

  function closePanel() {
    panel.classList.remove("is-open");
    panel.setAttribute("aria-hidden", "true");
    backToCatalog();
    const toggle = document.getElementById("mw-games-toggle");
    if (toggle) {
      toggle.style.setProperty("pointer-events", "auto", "important");
      toggle.style.setProperty("z-index", "2147483647", "important");
      try { toggle.focus(); } catch (error) {}
    }
  }

  closeButton.addEventListener("click", closePanel);
  backButton.addEventListener("click", backToCatalog);
  loaderBack.addEventListener("click", backToCatalog);
  fullscreenButton.addEventListener("click", function () { if (isFullscreen()) exitFullscreen(); else enterFullscreen(); });
  retryButton.addEventListener("click", function () { if (lastGame) playGame(lastGame); });
  reloadButton.addEventListener("click", function () { if (lastGame) playGame(lastGame); });

  randomButton.addEventListener("click", function () {
    let list = currentList();
    if (!list.length) list = state.catalog;
    if (list.length) playGame(list[Math.floor(Math.random() * list.length)]);
  });

  let searchTimer = null;
  searchInput.addEventListener("input", function () {
    clearButton.hidden = !searchInput.value;
    if (searchTimer) window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(function () {
      state.search = searchInput.value;
      state.shown = PAGE_SIZE;
      scroller.scrollTop = 0;
      renderAll();
    }, 120);
  });
  searchInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter") searchInput.blur();
  });
  clearButton.addEventListener("click", function () {
    searchInput.value = "";
    clearButton.hidden = true;
    state.search = "";
    state.shown = PAGE_SIZE;
    renderAll();
    if (!isTouchDevice()) searchInput.focus();
  });

  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape" || !panel.classList.contains("is-open")) return;
    if (realFullscreenActive()) return; // the browser exits fullscreen itself
    if (panel.classList.contains("is-pfs")) { exitFullscreen(); return; }
    if (!playerView.hidden) { backToCatalog(); return; }
    closePanel();
  });

  window.addEventListener("message", function (event) {
    if (!saveSlug || event.source !== frame.contentWindow) return;
    const data = event.data && event.data.mwSave;
    if (data && typeof data === "object" && JSON.stringify(data).length < 500000) writeStore("mw-save:" + saveSlug, data);
  });

  // ---------------------------------------------------------------------------
  // Toolbar button (unchanged integration with the site's omnibox)
  // ---------------------------------------------------------------------------
  function bindToggle(button) {
    if (!button) return;
    button.type = "button";
    button.disabled = false;
    const panelOpen = panel.classList.contains("is-open");
    button.style.setProperty("pointer-events", panelOpen ? "none" : "auto", "important");
    button.style.setProperty("z-index", panelOpen ? "2147482000" : "2147483647", "important");
  }

  // Capture the click at the window before toolbar handlers or page overlays can swallow it.
  window.addEventListener("click", function (event) {
    let target = event.target;
    if (target && target.nodeType !== 1) target = target.parentElement;
    const button = target && target.closest ? target.closest("#mw-games-toggle") : null;
    if (!button) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    openPanel();
  }, true);

  function mountButton() {
    const pageBody = document.body || document.documentElement;
    if (!pageBody) return false;

    let button = pageBody.querySelector("#mw-games-toggle");
    if (!button) {
      button = createHtmlElement("button");
      button.type = "button";
      button.id = "mw-games-toggle";
      button.setAttribute("aria-haspopup", "dialog");
      button.setAttribute("aria-label", "Open Minason Games");
      button.title = "Games";
      button.innerHTML = '<span class="mw-games-icon">🎮</span><span class="mw-games-label">Games</span>';
    }
    bindToggle(button);
    const shell = pageBody.querySelector(".browser-omnibox-shell");
    const urlWrap = shell && shell.querySelector(".url-wrap");
    if (shell && urlWrap) {
      if (urlWrap.nextElementSibling !== button) {
        urlWrap.insertAdjacentElement("afterend", button);
      }
      button.classList.remove("mw-games-floating", "mw-games-toolbar-fallback");
      return true;
    }

    const toolbar = pageBody.querySelector(".top-bar");
    if (toolbar) {
      if (button.parentElement !== toolbar) toolbar.appendChild(button);
      button.classList.remove("mw-games-floating");
      button.classList.add("mw-games-toolbar-fallback");
      return true;
    }

    if (button.parentElement !== pageBody) pageBody.appendChild(button);
    button.classList.remove("mw-games-toolbar-fallback");
    button.classList.add("mw-games-floating");
    return true;
  }
  let mountQueued = false;
  const mountObserver = new MutationObserver(function () {
    if (mountQueued) return;
    mountQueued = true;
    window.requestAnimationFrame(function () { mountQueued = false; mountButton(); });
  });
  const observerTarget = document.documentElement || document.body;
  if (observerTarget) mountObserver.observe(observerTarget, { childList: true, subtree: true });
  mountButton();

  window.minasonGames = { open: openPanel, close: closePanel, back: backToCatalog };
  window.__mwGamesInstalled = true;
})();
