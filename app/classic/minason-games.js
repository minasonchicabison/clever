(function () {
  "use strict";

  // The site is served as SVG/XML, so dynamic UI must use the XHTML namespace.
  function createHtmlElement(tag) {
    return document.createElementNS("http://www.w3.org/1999/xhtml", tag);
  }

  if (window.__mwGamesInstalled) return;

  const loaderScript = document.currentScript;
  const offlineCatalogUrl = loaderScript && loaderScript.src
    ? new URL("../data/minason-offline-games.json", loaderScript.src).href
    : new URL("./app/data/minason-offline-games.json", window.location.href).href;
  const offlineGamesBaseUrl = new URL("https://raw.githubusercontent.com/minasonchicabison/clever/main/app/games/offline/");
  let gameLoadToken = 0;

  const PAGE_SIZE = 60;
  const LOCAL_GAMES = [];
  const FEATURED_ROTATION = [
    ["1-12", "geometry-dash", "1v1-lol", "among-us"],
    ["slope-3", "subway-surfers-san-francisco", "retro-bowl", "moto-x3m"],
    ["bloons-td-5", "drift-hunters-pro", "temple-run-2", "friday-night-funkin"],
    ["bad-ice-cream-3", "polytrack", "basketball-stars", "cut-the-rope-2"]
  ];
  const CATEGORIES = [
    { key: "casual", label: "Casual" },
    { key: "puzzle", label: "Puzzle" },
    { key: "racing", label: "Racing" },
    { key: "sports", label: "Sports" },
    { key: "sport", label: "Sports" },
    { key: "arcade", label: "Arcade" },
    { key: "simulation", label: "Simulation" },
    { key: "simulator", label: "Simulation" },
    { key: "educational", label: "Learning" },
    { key: "education", label: "Learning" },
    { key: "kids", label: "Kids" },
    { key: "music", label: "Music" },
    { key: "drawing", label: "Drawing" },
    { key: "cooking", label: "Cooking" },
    { key: "board", label: "Board" },
    { key: "logic", label: "Logic" },
    { key: "match3", label: "Match 3" },
    { key: "idle", label: "Idle" },
    { key: "clicker", label: "Clicker" },
    { key: "hypercasual", label: "Casual" },
    { key: "adventure", label: "Adventure" },
    { key: "strategy", label: "Strategy" },
    { key: "memory", label: "Memory" },
    { key: "word", label: "Word" },
    { key: "math", label: "Math" },
    { key: "platformer", label: "Platformer" },
    { key: "trivia", label: "Trivia" },
    { key: "skill", label: "Skill" }
  ];

  function normalize(value) {
    return String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  }

  const SAFE_CATEGORIES = new Set(CATEGORIES.map(function (item) {
    return normalize(item.key);
  }));

  function getCategories(game) {
    const source = Array.isArray(game.genres) ? game.genres : (Array.isArray(game.categories) ? game.categories : []);
    const result = [];
    source.forEach(function (raw) {
      const key = normalize(raw);
      let match = CATEGORIES.find(function (item) {
        return normalize(item.key) === key;
      });
      if (match) match = CATEGORIES.find(function (item) { return item.label === match.label; });
      if (match && !result.some(function (item) { return item.key === match.key; })) {
        result.push(match);
      }
    });
    return result;
  }

  function getCategoryIcon(game) {
    const category = getCategories(game)[0];
    const key = category ? normalize(category.key) : "";
    const icons = {
      casual: "✨", puzzle: "🧩", racing: "🏎️", sports: "🏅", arcade: "🕹️",
      simulation: "🏙️", educational: "📚", education: "📚", kids: "🧸",
      music: "🎵", drawing: "🎨", cooking: "🍳", board: "♟️", logic: "🧠",
      match3: "💎", idle: "⏳", clicker: "👆", hypercasual: "⚡",
      adventure: "🗺️", strategy: "♟️", memory: "🧠", word: "🔤",
      math: "➗", platformer: "🕹️", trivia: "❓", skill: "🎯"
    };
    return icons[key] || "🎮";
  }

  const BLOCKED_GAME_TEXT = /\\b(gun|guns|weapon|weapons|shooter|shooting|war|battle|combat|fight|fighting|casino|gambling|betting|poker|roulette|blackjack|slots)\\b/i;
  const BLOCKED_GAME_CATEGORY = /(action|shooter|shooting|combat|weapon|gun|war|battle|fight|casino|gambling|betting|poker|roulette|blackjack|slots)/i;

  function isSuitableGame(game) {
    if (!game || typeof game.slug !== "string" || !/^[a-z0-9-]+$/i.test(game.slug)) return false;
    if (game.min_age != null && Number(game.min_age) > 13) return false;

    const categories = Array.isArray(game.categories) ? game.categories : [];
    const genres = Array.isArray(game.genres) ? game.genres : [];
    const rawCategory = typeof game.category === "string" ? [game.category] : [];
    const tags = Array.isArray(game.tags) ? game.tags : [];
    const metadata = categories.concat(genres, rawCategory);
    const allMetadata = metadata.concat(tags);
    const normalizedMetadata = allMetadata.map(normalize);

    if (normalizedMetadata.some(function (key) { return BLOCKED_GAME_CATEGORY.test(key); })) return false;

    const searchableText = [game.name, game.description].concat(allMetadata).join(" ");
    if (BLOCKED_GAME_TEXT.test(searchableText)) return false;

    const hasKnownSafeCategory = normalizedMetadata.some(function (key) {
      return Array.from(SAFE_CATEGORIES).some(function (safeKey) {
        return key === safeKey || key.indexOf(safeKey) !== -1;
      });
    });

    // Lumin documents category as optional. Uncategorised games are allowed
    // only after rejecting restricted categories and obvious blocked terms.
    if (normalizedMetadata.length && !hasKnownSafeCategory) return false;

    if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches &&
        game.platforms && game.platforms.mobile === false) {
      return false;
    }
    return true;
  }

  function trustedImageUrl(value) {
    try {
      const url = new URL(value, window.location.href);
      if (url.protocol === "blob:") return url.href;
      if (GNMATH_COVER_MIRRORS.some(function (base) { return url.href.indexOf(base) === 0; })) return url.href;
      return url.origin === window.location.origin ? url.href : "";
    } catch (error) {
      return "";
    }
  }

  const state = {
    catalog: LOCAL_GAMES,
    catalogLoaded: false,
    catalogError: "",
    luminError: "",
    shown: PAGE_SIZE,
    error: "",
    search: "",
    category: ""
  };

  function readStore(key, fallback) {
    try {
      const value = JSON.parse(window.localStorage.getItem(key));
      return value && typeof value === "object" ? value : fallback;
    } catch (error) { return fallback; }
  }
  function writeStore(key, value) {
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch (error) {}
  }
  let favorites = [].concat(readStore("mw-games-favorites", []));
  let recent = [].concat(readStore("mw-games-recent", []));
  let gameStats = readStore("mw-games-playtime", {});
  let saveSlug = "";

  let offlineCatalogPromise = null;
  let luminCatalogPromise = null;
  let luminScriptPromise = null;
  let luminInitPromise = null;
  let luminLoading = false;
  const luminImageCache = new Map();
  const LUMIN_SCRIPT_URL = "https://cdn.jsdelivr.net/gh/luminsdk/script@latest/lumin.min.js";
  const LUMIN_PAGE_SIZE = 96;

  // GN-Math library (853 games) from the LuminSDK portal repo: SuckingUpToesSry/LuminSDK.
  // The list is read at runtime, so it stays in sync with that repo. Game files and
  // covers come from the public freebuisness repos, with fallback mirrors.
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
  const GNMATH_BLOCKED_NAME = /\b(gun|guns|weapon|weapons|shooter|shooting|war|battle|combat|fight|fighting|casino|gambling|betting|poker|roulette|blackjack|slots)\b/i;
  const GNMATH_TAG_LABELS = {
    port: "Port", flash: "Flash", emulator: "Emulator", fnf: "Rhythm", nds: "Nintendo DS",
    dos: "DOS", psx: "PS1", gba: "GBA", nes: "NES", n64: "N64"
  };
  const GNMATH_FILE_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
  let gnMathCatalogPromise = null;

  function gnMathLabel(game) {
    if (!game || game.sourceType !== "gnmath" || !Array.isArray(game.tags)) return "";
    for (let i = 0; i < game.tags.length; i++) {
      if (GNMATH_TAG_LABELS[game.tags[i]]) return GNMATH_TAG_LABELS[game.tags[i]];
    }
    return "";
  }

  function fetchWithTimeout(url, options, ms) {
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timer = window.setTimeout(function () { if (controller) controller.abort(); }, ms);
    const init = Object.assign({}, options || {});
    if (controller) init.signal = controller.signal;
    return fetch(url, init).finally(function () { window.clearTimeout(timer); });
  }

  function mergeGnMathGames(games) {
    if (!Array.isArray(games) || !games.length) return 0;
    const knownNames = new Set(state.catalog.map(function (game) { return normalize(game.name); }));
    const knownSlugs = new Set(state.catalog.map(function (game) { return game.slug; }));
    let added = 0;

    games.forEach(function (entry) {
      if (!entry || !Number.isInteger(entry.id) || typeof entry.n !== "string" || typeof entry.f !== "string") return;
      const name = entry.n.trim();
      const nameKey = normalize(name);
      const slug = "gnmath-" + entry.id;
      if (!nameKey || knownNames.has(nameKey) || knownSlugs.has(slug)) return;
      if (!GNMATH_FILE_RE.test(entry.f) || entry.f.indexOf("..") !== -1) return;
      const tags = Array.isArray(entry.t) ? entry.t.filter(function (tag) { return typeof tag === "string"; }) : [];
      if (tags.indexOf("tools") !== -1) return;
      if (GNMATH_BLOCKED_NAME.test(name)) return;

      const game = {
        slug: slug,
        name: name,
        description: "",
        categories: [],
        genres: [],
        tags: tags,
        thumbnail: "",
        cover: typeof entry.c === "string" && GNMATH_FILE_RE.test(entry.c) && entry.c.indexOf("..") === -1 ? entry.c : "",
        gnFile: entry.f,
        sourceType: "gnmath"
      };
      if (!isSuitableGame(game)) return;
      game.tags = tags;

      state.catalog.push(game);
      knownSlugs.add(slug);
      knownNames.add(nameKey);
      added++;
    });

    return added;
  }

  function loadGnMathCatalog() {
    if (gnMathCatalogPromise) return gnMathCatalogPromise;
    gnMathCatalogPromise = (async function () {
      for (let i = 0; i < GNMATH_DATA_URLS.length; i++) {
        try {
          const response = await fetchWithTimeout(GNMATH_DATA_URLS[i], { credentials: "omit", cache: "default" }, 20000);
          if (!response.ok) throw new Error("HTTP " + response.status);
          const payload = await response.json();
          const added = mergeGnMathGames(payload && payload.games);
          if (added) {
            fillCategories();
            render();
          }
          return added;
        } catch (error) {
          // try the next address
        }
      }
      gnMathCatalogPromise = null; // allow "Try again"
      return 0;
    })();
    return gnMathCatalogPromise;
  }

  async function fetchGnMathHtml(game, requestToken) {
    const file = encodeURI(game.gnFile);
    for (let i = 0; i < GNMATH_HTML_MIRRORS.length; i++) {
      const url = GNMATH_HTML_MIRRORS[i] + file;
      try {
        const response = await fetchWithTimeout(url, { mode: "cors", credentials: "omit", cache: "default" }, 25000);
        if (!response.ok) throw new Error("HTTP " + response.status);
        const text = await response.text();
        if (requestToken !== gameLoadToken) return null;
        if (!text || text.length < 40) throw new Error("Empty game file");
        if (text.length > GNMATH_MAX_HTML) throw new Error("Game file is too large");
        return { html: text, url: url };
      } catch (error) {
        if (requestToken !== gameLoadToken) return null;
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

  function loadLuminSDK() {
    if (window.Lumin && typeof window.Lumin.getGames === "function") {
      return Promise.resolve(window.Lumin);
    }
    if (luminScriptPromise) return luminScriptPromise;

    luminScriptPromise = new Promise(function (resolve, reject) {
      const script = createHtmlElement("script");
      const timeout = window.setTimeout(function () {
        reject(new Error("LuminSDK script timed out"));
      }, 20000);
      script.async = true;
      script.src = LUMIN_SCRIPT_URL;
      script.onload = function () {
        window.clearTimeout(timeout);
        if (window.Lumin && typeof window.Lumin.getGames === "function") {
          resolve(window.Lumin);
        } else {
          reject(new Error("LuminSDK did not initialize"));
        }
      };
      script.onerror = function () {
        window.clearTimeout(timeout);
        reject(new Error("LuminSDK could not be downloaded"));
      };
      (document.head || document.documentElement).appendChild(script);
    }).catch(function (error) {
      luminScriptPromise = null;
      throw error;
    });

    return luminScriptPromise;
  }

  async function ensureLuminReady() {
    const sdk = await loadLuminSDK();
    if (!luminInitPromise) {
      const initPromise = Promise.resolve(sdk.init({
        headless: true,
        onReady: function () { luminLoading = false; },
        onError: function (error) {
          state.luminError = error && error.message ? error.message : "SDK connection failed";
          render();
        }
      }));
      const timeoutPromise = new Promise(function (_, reject) {
        window.setTimeout(function () {
          reject(new Error("LuminSDK initialization timed out"));
        }, 35000);
      });
      luminInitPromise = Promise.race([initPromise, timeoutPromise]).then(function () {
        return sdk;
      }).catch(function (error) {
        luminInitPromise = null;
        throw error;
      });
    }
    return luminInitPromise;
  }

  function mergeLuminGames(games) {
    if (!Array.isArray(games) || !games.length) return 0;

    const knownNames = new Set(state.catalog.map(function (game) { return normalize(game.name); }));
    const knownIds = new Set(state.catalog.filter(function (game) {
      return game.sourceType === "lumin";
    }).map(function (game) { return String(game.sdkId); }));
    let added = 0;

    games.forEach(function (entry) {
      if (!entry || entry.id == null || !entry.name) return;
      const sdkId = String(entry.id);
      const name = String(entry.name).trim();
      const nameKey = normalize(name);
      if (!sdkId || !nameKey || knownIds.has(sdkId) || knownNames.has(nameKey)) return;

      const category = typeof entry.category === "string" ? entry.category.trim() : "";
      const categories = Array.isArray(entry.categories) ? entry.categories : (category ? [category] : []);
      const genres = Array.isArray(entry.genres) ? entry.genres : (category ? [category] : []);
      const tags = Array.isArray(entry.tags) ? entry.tags : [];
      const slugPart = sdkId.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
      if (!slugPart) return;

      const game = {
        slug: "lumin-" + slugPart,
        name: name,
        description: typeof entry.description === "string" ? entry.description : "",
        category: category,
        categories: categories,
        genres: genres,
        tags: tags,
        thumbnail: "",
        image_token: typeof entry.image_token === "string" ? entry.image_token : "",
        sourceType: "lumin",
        sdkId: sdkId
      };

      if (!isSuitableGame(game)) return;
      if (state.catalog.some(function (existing) { return existing.slug === game.slug; })) return;

      state.catalog.push(game);
      knownIds.add(sdkId);
      knownNames.add(nameKey);
      added++;
    });

    return added;
  }

  async function loadLuminCatalog() {
    if (luminCatalogPromise) return luminCatalogPromise;

    luminLoading = true;
    luminCatalogPromise = (async function () {
      const sdk = await ensureLuminReady();
      const firstPage = await sdk.getGames({ page: 1, limit: LUMIN_PAGE_SIZE });
      if (!firstPage || !Array.isArray(firstPage.games)) {
        throw new Error("LuminSDK returned an invalid game catalog");
      }

      mergeLuminGames(firstPage.games);
      const totalPages = Math.max(1, Math.min(60, Number(firstPage.pages) || 1));
      if (!firstPage.games.length) throw new Error("LuminSDK returned an empty first page");

      for (let start = 2; start <= totalPages; start += 3) {
        const end = Math.min(totalPages, start + 2);
        const batch = await Promise.all(Array.from({ length: end - start + 1 }, function (_, index) {
          return sdk.getGames({ page: start + index, limit: LUMIN_PAGE_SIZE });
        }));
        batch.forEach(function (result) {
          if (result && Array.isArray(result.games)) mergeLuminGames(result.games);
        });
      }

      state.catalogLoaded = true;
      state.catalogError = "";
      state.luminError = "";
      luminLoading = false;
      fillCategories();
      render();
      return state.catalog.length;
    })().catch(function (error) {
      luminLoading = false;
      state.catalogLoaded = true;
      state.luminError = error && error.message ? error.message : "Connection failed";
      if (!state.catalog.length) {
        state.catalogError = "LuminSDK couldn't connect. Check your connection and try again.";
      }
      render();
      luminCatalogPromise = null;
      return 0;
    });

    return luminCatalogPromise;
  }

  function resolveLuminImage(game) {
    const token = String(game && game.image_token || "");
    if (!token || !window.Lumin || typeof window.Lumin.getImageUrl !== "function") {
      return Promise.resolve("");
    }
    if (game.thumbnail) return Promise.resolve(game.thumbnail);
    if (!luminImageCache.has(token)) {
      const pending = window.Lumin.getImageUrl(token).then(function (url) {
        return typeof url === "string" ? url : "";
      }).catch(function () {
        return "";
      });
      luminImageCache.set(token, pending);
    }
    return luminImageCache.get(token).then(function (url) {
      if (url) game.thumbnail = url;
      return url;
    });
  }

  async function loadOfflineCatalog() {
    loadLuminCatalog();
    if (offlineCatalogPromise) return offlineCatalogPromise;

    offlineCatalogPromise = (async function () {
      try {
        const response = await fetch(offlineCatalogUrl, {
          credentials: "same-origin",
          cache: "no-cache"
        });
        if (!response.ok) throw new Error("Catalog request failed");

        const payload = await response.json();
        if (!payload || !Array.isArray(payload.games)) throw new Error("Invalid catalog");

        const known = new Set(state.catalog.map(function (game) {
          return normalize(game.slug);
        }));

        payload.games.forEach(function (game) {
          if (!isSuitableGame(game)) return;
          if (!/^[a-z0-9-]+\.html$/i.test(String(game.sourceUrl || ""))) return;
          let source;
          try {
            source = new URL(String(game.sourceUrl), offlineGamesBaseUrl);
          } catch (error) {
            return;
          }

          if (source.origin !== offlineGamesBaseUrl.origin ||
              !source.href.startsWith(offlineGamesBaseUrl.href) ||
              !/\.html$/i.test(source.pathname)) return;

          const key = normalize(game.slug);
          if (!key || known.has(key)) return;
          known.add(key);
          state.catalog.push(game);
        });

        state.catalogLoaded = true;
        state.catalogError = "";
        fillCategories();
        render();
      } catch (error) {
        state.catalogLoaded = true;
        state.catalogError = state.catalog.length
          ? ""
          : "Games couldn't load. Check your connection and try again.";
        offlineCatalogPromise = null; // allow "Try again"
        render();
      }
    })();

    // GN-Math loads after the offline pack so duplicate names are skipped cleanly.
    offlineCatalogPromise.then(function () { loadGnMathCatalog(); });

    return offlineCatalogPromise;
  }

  const panel = createHtmlElement("div");
  panel.id = "mw-games-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-label", "Minason Games");
  panel.setAttribute("aria-hidden", "true");
  panel.innerHTML =
    '<div class="mw-games-shell">' +
      '<header class="mw-games-header">' +
        '<div class="mw-games-brand">' +
          '<div class="mw-games-eyebrow">MINASON PLAY</div>' +
          '<h2>Games</h2>' +
          '<p>Browse and play games without leaving Minason.</p>' +
        '</div>' +
        '<button class="mw-games-close" type="button" data-action="close" aria-label="Close games">×</button>' +
      '</header>' +
      '<section class="mw-games-browser">' +
        '<div class="mw-games-tools">' +
          '<input class="mw-games-search" type="search" placeholder="Search games..." aria-label="Search games" autocomplete="off" />' +
          '<select class="mw-games-category" aria-label="Filter games by category">' +
            '<option value="">All categories</option>' +
          '</select>' +
          '<button class="mw-games-random" type="button">🎲 Surprise me</button>' +
        '</div>' +
        '<section class="mw-games-featured" aria-label="Featured games">' +
          '<div class="mw-games-featured-heading"><div><span>DISCOVER</span><strong>Featured games</strong></div><span class="mw-games-featured-caption">Refreshes every hour</span></div>' +
          '<div class="mw-games-featured-grid" role="list"></div>' +
        '</section>' +
        '<section class="mw-games-shelf mw-games-favorites-shelf" aria-label="Favorite games">' +
          '<div class="mw-games-featured-heading"><div><span>YOUR LIBRARY</span><strong>Favorites</strong></div><span class="mw-games-featured-caption">Your saved games</span></div>' +
          '<div class="mw-games-shelf-grid mw-games-favorites-grid" role="list"></div>' +
        '</section>' +
        '<section class="mw-games-shelf mw-games-mostplayed-shelf" aria-label="Most played games">' +
          '<div class="mw-games-featured-heading"><div><span>YOUR TOP PICKS</span><strong>Most played</strong></div><span class="mw-games-featured-caption">Based on your playtime</span></div>' +
          '<div class="mw-games-shelf-grid mw-games-mostplayed-grid" role="list"></div>' +
        '</section>' +
        '<div class="mw-games-status" role="status" aria-live="polite">Loading games...</div>' +
        '<button class="mw-games-catalog-retry" type="button" hidden="hidden">Try again</button>' +
        '<div class="mw-games-grid" role="list"></div>' +
        '<div class="mw-games-note">Favorites and game saves stay on this device.</div>' +
      '</section>' +
      '<section class="mw-games-player" hidden="hidden">' +
        '<div class="mw-games-player-head">' +
          '<button class="mw-games-back" type="button" data-action="back">← All games</button>' +
          '<div class="mw-games-current-title"></div>' +
          '<button class="mw-games-fullscreen" type="button" data-action="fullscreen" aria-label="Enter fullscreen" title="Fullscreen">⛶ <span>Fullscreen</span></button>' +
        '</div>' +
        '<div class="mw-games-frame-wrap">' +
          '<iframe class="mw-games-frame" title="Game player" allow="autoplay; fullscreen; gamepad; pointer-lock" allowfullscreen="allowfullscreen" loading="eager" referrerpolicy="strict-origin-when-cross-origin"></iframe>' +
          '<div class="mw-games-loading" role="status" aria-live="polite">' +
            '<div class="mw-games-loader-art" aria-hidden="true"><span class="mw-games-loader-orbit mw-games-loader-orbit-a"></span><span class="mw-games-loader-orbit mw-games-loader-orbit-b"></span><span class="mw-games-loader-core">🎮</span><span class="mw-games-loader-spark mw-games-loader-spark-a"></span><span class="mw-games-loader-spark mw-games-loader-spark-b"></span></div>' +
            '<div class="mw-games-loader-kicker">MINASON PLAY <span>•</span> GAME LAUNCHER</div>' +
            '<strong class="mw-games-loading-title">Loading game</strong>' +
            '<span class="mw-games-loading-detail">Getting everything ready for you.</span>' +
            '<div class="mw-games-loader-progress-head"><span class="mw-games-loader-phase">CONNECTING</span><span class="mw-games-loader-count">01 / 03</span></div>' +
            '<div class="mw-games-loader-track"><span class="mw-games-loader-fill"></span></div>' +
            '<div class="mw-games-loader-steps"><span data-load-step="1">Connect</span><span data-load-step="2">Prepare</span><span data-load-step="3">Launch</span></div>' +
            '<div class="mw-games-loader-tip">TIP <span class="mw-games-loader-tip-text">Your game progress stays saved on this device.</span></div>' +
            '<button class="mw-games-retry" type="button" data-action="retry" hidden="hidden">Try again</button>' +
          '</div>' +
        '</div>' +
      '</section>' +
    '</div>';

  const style = createHtmlElement("style");
  style.id = "mw-games-styles";
  style.textContent = "\n    #mw-games-toggle {\n      appearance: none; -webkit-appearance: none; flex: 0 0 auto; display: inline-flex;\n      align-items: center; justify-content: center; gap: 7px; height: 30px; margin: 0 5px 0 4px;\n      padding: 0 13px; border: 1px solid var(--mw-line, rgba(255,255,255,.12));\n      border-radius: 999px; color: var(--mw-fg, #f4f2ff);\n      background: linear-gradient(180deg, color-mix(in srgb, var(--mw-accent, #8f7cff) 20%, transparent), var(--mw-glass, rgba(255,255,255,.06)));\n      box-shadow: inset 0 1px 0 rgba(255,255,255,.12); cursor: pointer;\n      font: 700 11px/1 var(--mw-font, Manrope, system-ui, sans-serif); white-space: nowrap;\n      transition: transform .2s ease, border-color .2s ease, background .2s ease;\n    }\n    #mw-games-toggle:hover { border-color: var(--mw-accent, #8f7cff); }\n    #mw-games-toggle:active { transform: scale(.96); }\n    #mw-games-toggle .mw-games-icon { font-size: 14px; line-height: 1; }\n    #mw-games-panel, #mw-games-panel * { box-sizing: border-box; }\n    #mw-games-panel {\n      position: fixed !important; inset: 0 !important; z-index: 2147483000 !important;\n      display: none; align-items: center; justify-content: center;\n      padding: max(12px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right))\n        max(12px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left));\n      overflow: hidden; color: var(--mw-fg, #f2f1ff);\n      background: rgba(5,6,14,.82); -webkit-backdrop-filter: blur(18px) saturate(145%);\n      backdrop-filter: blur(18px) saturate(145%);\n      font-family: var(--mw-font, Manrope, system-ui, sans-serif);\n    }\n    #mw-games-panel.is-open { display: flex; }\n    #mw-games-panel [hidden] { display: none !important; }\n    .mw-games-shell {\n      width: 100%; max-width: 1480px; height: 100%; max-height: 100%;\n      display: flex; flex-direction: column; overflow: hidden;\n      border: 1px solid rgba(255,255,255,.13); border-radius: 23px;\n      background: linear-gradient(145deg, rgba(23,23,39,.98), rgba(9,10,19,.99));\n      box-shadow: 0 24px 90px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.1);\n    }\n    .mw-games-header {\n      flex: 0 0 auto; display: flex; align-items: center; justify-content: space-between;\n      gap: 15px; padding: 22px 25px 16px; border-bottom: 1px solid rgba(255,255,255,.08);\n      background: linear-gradient(100deg, color-mix(in srgb, var(--mw-accent, #8f7cff) 15%, transparent), transparent 72%);\n    }\n    .mw-games-eyebrow { color: var(--mw-accent, #a99cff); font-size: 9px; font-weight: 800; letter-spacing: .2em; }\n    .mw-games-brand h2 { margin: 5px 0 2px; color: #fff; font-size: 25px; line-height: 1.15; font-weight: 800; }\n    .mw-games-brand p { margin: 0; color: rgba(230,229,246,.62); font-size: 11px; }\n    .mw-games-close {\n      flex: 0 0 auto; width: 36px; height: 36px; display: grid; place-items: center;\n      padding: 0; border: 1px solid rgba(255,255,255,.12); border-radius: 50%;\n      color: #fff; background: rgba(255,255,255,.07); cursor: pointer; font-size: 23px; line-height: 1;\n    }\n    .mw-games-close:hover { background: rgba(255,255,255,.15); }\n    .mw-games-browser { flex: 1; min-height: 0; display: flex; flex-direction: column; padding: 15px 20px 12px; }\n    .mw-games-tools { flex: 0 0 auto; display: flex; gap: 9px; margin-bottom: 12px; }\n    .mw-games-search, .mw-games-category {\n      min-width: 0; height: 40px; border: 1px solid rgba(255,255,255,.13) !important;\n      border-radius: 12px !important; padding: 0 13px !important; outline: none !important;\n      color: #f7f6ff !important; background: rgba(255,255,255,.065) !important;\n      font: 600 12px var(--mw-font, Manrope, system-ui, sans-serif) !important;\n    }\n    .mw-games-search { flex: 1; }\n    .mw-games-category { flex: 0 0 170px; }\n    .mw-games-search::placeholder { color: rgba(230,229,246,.4); }\n    .mw-games-search:focus, .mw-games-category:focus { border-color: var(--mw-accent, #8f7cff) !important; }\n    .mw-games-category option { color: #111; background: #fff; }\n    .mw-games-status { flex: 0 0 auto; min-height: 20px; margin: 0 2px 8px; color: rgba(225,224,243,.62); font-size: 11px; }\n    .mw-games-grid {\n      flex: 1 1 auto; min-height: 0; overflow: auto; overscroll-behavior: contain;\n      display: grid; align-content: start; align-items: start;\n      grid-template-columns: repeat(auto-fill, minmax(205px, 1fr));\n      grid-auto-rows: max-content; gap: 16px; padding: 5px 5px 18px;\n      scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.2) transparent;\n    }\n    .mw-game-card {\n      appearance: none; -webkit-appearance: none; width: 100%; min-width: 0; min-height: 228px;\n      display: flex; flex-direction: column; overflow: hidden; padding: 0 !important;\n      text-align: left; cursor: pointer; border: 1px solid rgba(255,255,255,.1) !important;\n      border-radius: 16px !important; color: #f8f7ff !important;\n      background: linear-gradient(155deg, rgba(255,255,255,.085), rgba(255,255,255,.035)) !important;\n      box-shadow: inset 0 1px 0 rgba(255,255,255,.08), 0 8px 22px rgba(0,0,0,.14);\n      transition: transform .2s ease, border-color .2s ease, background .2s ease, box-shadow .2s ease;\n    }\n    .mw-game-card:hover {\n      transform: translateY(-3px); border-color: color-mix(in srgb, var(--mw-accent, #8f7cff) 70%, transparent) !important;\n      background: linear-gradient(155deg, rgba(143,124,255,.16), rgba(255,255,255,.055)) !important;\n      box-shadow: inset 0 1px 0 rgba(255,255,255,.1), 0 14px 30px rgba(0,0,0,.24);\n    }\n    .mw-game-card:focus-visible { outline: 2px solid var(--mw-accent, #a99cff); outline-offset: 3px; }\n    .mw-game-cover { width: 100%; aspect-ratio: 4 / 3; overflow: hidden; display: grid; place-items: center; background: linear-gradient(135deg, rgba(143,124,255,.24), rgba(75,65,130,.16)); }\n    .mw-game-cover img { width: 100%; height: 100%; display: block; object-fit: cover; transition: transform .3s ease; }\n    .mw-game-card:hover .mw-game-cover img { transform: scale(1.045); }\n    \n    .mw-game-meta { display: flex; flex: 1 0 auto; flex-direction: column; justify-content: center; gap: 6px; min-width: 0; padding: 11px 12px 13px; }\n    .mw-game-name { color: #f6f5ff; font-size: 12px; line-height: 1.4; font-weight: 800; overflow-wrap: anywhere; }\n    .mw-game-category { align-self: flex-start; color: var(--mw-accent, #b4a8ff) !important; font-size: 10px; font-weight: 750; }\n    .mw-games-note { flex: 0 0 auto; margin: 3px 2px 0; color: rgba(220,219,239,.4); font-size: 9px; text-align: center; }\n    .mw-games-player { flex: 1; min-height: 0; display: flex; flex-direction: column; }\n    .mw-games-player-head {\n      flex: 0 0 auto; min-height: 52px; display: flex; align-items: center; gap: 12px;\n      padding: 7px 15px; border-bottom: 1px solid rgba(255,255,255,.08);\n    }\n    .mw-games-back {\n      flex: 0 0 auto; padding: 8px 13px !important; border: 1px solid rgba(255,255,255,.12) !important;\n      border-radius: 999px !important; color: #fff !important; background: rgba(255,255,255,.07) !important;\n      font: 700 10px var(--mw-font, Manrope, system-ui, sans-serif) !important; cursor: pointer;\n    }\n    .mw-games-current-title { flex: 1; min-width: 0; color: #fff; font-size: 12px; font-weight: 800; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n    .mw-games-player-close { width: 32px; height: 32px; }\n    .mw-games-frame-wrap { flex: 1; min-height: 0; background: #000; }\n    .mw-games-frame { display: block; width: 100%; height: 100%; min-height: 300px; border: 0; background: #000; }\n    .mw-games-frame-wrap { position: relative; overflow: hidden; }\n    .mw-games-loading {\n      position: absolute; inset: 0; z-index: 3; display: flex; flex-direction: column;\n      align-items: center; justify-content: center; gap: 11px; padding: 24px;\n      text-align: center; color: #f7f6ff;\n      background: radial-gradient(ellipse at 50% 38%, rgba(143,124,255,.16), transparent 54%), #0b0c14;\n    }\n    .mw-games-loading[hidden] { display: none !important; }\n    .mw-games-loading-spinner {\n      width: 38px; height: 38px; margin-bottom: 5px; border-radius: 50%;\n      border: 3px solid rgba(255,255,255,.14); border-top-color: var(--mw-accent, #a99cff);\n      animation: mw-games-spin .8s linear infinite;\n    }\n    @keyframes mw-games-spin { to { transform: rotate(360deg); } }\n    .mw-games-loading-title { color: #fff; font-size: 14px; font-weight: 800; letter-spacing: .01em; }\n    .mw-games-loading-detail { max-width: 320px; color: rgba(230,229,246,.62); font-size: 11px; line-height: 1.5; }\n    .mw-games-loading.is-error .mw-games-loading-spinner { display: none; }\n    .mw-games-fullscreen {\n      flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; gap: 7px;\n      min-height: 32px; padding: 0 12px; border: 1px solid rgba(255,255,255,.14);\n      border-radius: 999px; color: #fff; background: rgba(255,255,255,.07);\n      font: 700 10px var(--mw-font, Manrope, system-ui, sans-serif); cursor: pointer;\n      transition: background .18s ease, border-color .18s ease;\n    }\n    .mw-games-fullscreen:hover { border-color: var(--mw-accent, #8f7cff); background: rgba(255,255,255,.12); }\n    .mw-games-retry {\n      margin-top: 7px; padding: 9px 16px; border: 1px solid color-mix(in srgb, var(--mw-accent, #8f7cff) 70%, transparent);\n      border-radius: 999px; color: #fff; background: color-mix(in srgb, var(--mw-accent, #8f7cff) 28%, transparent);\n      font: 700 11px var(--mw-font, Manrope, system-ui, sans-serif); cursor: pointer;\n    }\n    .mw-games-player:fullscreen, .mw-games-player:-webkit-full-screen {\n      width: 100vw; height: 100vh; min-height: 100vh; padding: 0;\n      background: #080810; display: flex; flex-direction: column;\n    }\n    .mw-games-player:fullscreen .mw-games-frame-wrap,\n    .mw-games-player:-webkit-full-screen .mw-games-frame-wrap { flex: 1; min-height: 0; }\n    .mw-games-player:fullscreen .mw-games-frame,\n    .mw-games-player:-webkit-full-screen .mw-games-frame { height: 100%; min-height: 0; }\n    @media (max-width: 700px) {\n      #mw-games-toggle { height: 29px; padding: 0 10px; margin-right: 4px; gap: 5px; font-size: 10px; }\n      .mw-games-shell { border-radius: 17px; }\n      .mw-games-header { padding: 16px 16px 12px; }\n      .mw-games-brand h2 { font-size: 21px; }\n      .mw-games-browser { padding: 12px 10px 9px; }\n      .mw-games-tools { gap: 7px; }\n      .mw-games-category { flex-basis: 122px; padding: 0 8px !important; font-size: 10px !important; }\n      .mw-games-grid { grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 11px; padding: 3px 2px 14px; }\n      .mw-game-card { min-height: 210px; }\n      .mw-game-meta { padding: 9px 10px 11px; }\n      .mw-game-name { font-size: 11px; }\n      .mw-games-note { line-height: 1.35; }\n      .mw-games-player-head { padding: 6px 9px; gap: 7px; }\n      .mw-games-back { padding: 7px 10px !important; font-size: 9px !important; }\n    }\n    @media (max-width: 420px) {\n      .mw-games-tools { flex-direction: column; }\n      .mw-games-category { flex-basis: 38px; width: 100%; }\n      .mw-games-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; }\n      .mw-game-card { min-height: 196px; }\n      .mw-game-cover { aspect-ratio: 5 / 4; }\n      #mw-games-toggle { width: 32px; min-width: 32px; padding: 0; margin: 0 2px; gap: 0; }\n      #mw-games-toggle .mw-games-label { display: none; }\n    }\n  ";
  style.textContent += "\n    #mw-games-toggle.mw-games-floating { position: fixed !important; top: max(12px, env(safe-area-inset-top)) !important; right: max(12px, env(safe-area-inset-right)) !important; z-index: 2147483647 !important; margin: 0 !important; }\n    #mw-games-toggle.mw-games-toolbar-fallback { align-self: flex-end; margin: 0 10px 8px auto !important; }\n  ";
  style.textContent += ".mw-game-item{position:relative;display:flex;min-width:0}.mw-game-star{position:absolute;top:7px;right:7px;width:32px;height:32px;padding:0;border:0;border-radius:50%;background:rgba(0,0,0,.6);color:#ffd766;font-size:18px;cursor:pointer}.mw-game-cover{position:relative}.mw-game-cover img{position:absolute;inset:0}.mw-games-random{flex:0 0 auto;height:40px;padding:0 13px;border:1px solid rgba(255,255,255,.13);border-radius:12px;background:rgba(255,255,255,.08);color:#fff;font:700 11px var(--mw-font,system-ui,sans-serif);cursor:pointer}@media (max-width:420px){.mw-games-random{flex-basis:36px;height:36px}.mw-games-search{flex:0 0 40px}}";
  style.textContent += "\n    .mw-games-header { padding: 15px 18px 10px; }\n    .mw-games-brand h2 { font-size: 22px; }\n    .mw-games-browser { padding: 10px 15px 8px; }\n    .mw-games-tools { gap: 8px; margin-bottom: 8px; }\n    .mw-games-search, .mw-games-category { height: 36px; }\n    .mw-games-status { min-height: 17px; margin-bottom: 5px; }\n    .mw-games-grid { grid-template-columns: repeat(auto-fill, minmax(172px, 1fr)); gap: 11px; padding: 3px 4px 12px; }\n    .mw-game-card { min-height: 184px; }\n    .mw-game-cover { aspect-ratio: 16 / 10; }\n    .mw-game-meta { gap: 4px; padding: 8px 10px 9px; }\n    .mw-game-name { font-size: 11px; }\n    .mw-game-category { font-size: 9px; }\n    \n    .mw-games-note { font-size: 8px; }\n    .mw-game-cover-icon { position: absolute; top: 7px; left: 7px; z-index: 2; display: grid; place-items: center; width: 29px; height: 29px; border: 1px solid rgba(255,255,255,.2); border-radius: 9px; background: rgba(8,9,18,.72); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); font-size: 16px; line-height: 1; pointer-events: none; }\n    @media (min-width: 701px) and (max-height: 800px) {\n      #mw-games-panel { padding: 6px !important; }\n      .mw-games-shell { border-radius: 15px; }\n      .mw-games-header { padding: 9px 14px 7px; }\n      .mw-games-brand h2 { margin: 3px 0 1px; font-size: 19px; }\n      .mw-games-brand p { font-size: 10px; }\n      .mw-games-browser { padding: 7px 12px 6px; }\n      .mw-games-tools { margin-bottom: 5px; }\n      .mw-games-search, .mw-games-category { height: 33px; }\n      .mw-games-status { min-height: 15px; margin: 0 2px 4px; }\n      .mw-games-grid { grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; padding: 2px 3px 9px; }\n      .mw-game-card { min-height: 154px; }\n      .mw-game-cover { aspect-ratio: 16 / 9; }\n      .mw-game-meta { gap: 3px; padding: 6px 8px 7px; }\n      .mw-game-name { font-size: 10px; line-height: 1.25; }\n      .mw-game-category { font-size: 8px; }\n      \n      .mw-games-note { font-size: 8px; }\n    }\n  ";
  style.textContent += ".mw-games-catalog-retry{flex:0 0 auto;align-self:center;margin:0 auto 8px;padding:8px 16px;border:1px solid rgba(255,255,255,.16);border-radius:999px;color:#fff;background:rgba(255,255,255,.08);font:700 11px var(--mw-font,system-ui,sans-serif);cursor:pointer}.mw-games-featured{flex:0 0 auto;margin:0 2px 5px}.mw-games-featured[hidden]{display:none!important}.mw-games-featured-heading{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 2px 5px}.mw-games-featured-heading div{display:flex;align-items:baseline;gap:8px}.mw-games-featured-heading div span{color:var(--mw-accent,#a99cff);font-size:8px;font-weight:850;letter-spacing:.16em}.mw-games-featured-heading strong{color:#fff;font-size:12px;font-weight:800}.mw-games-featured-caption{color:rgba(225,224,243,.42);font-size:9px}.mw-games-featured-grid{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(145px,1fr);gap:9px;overflow-x:auto;padding:2px 2px 7px;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.18) transparent}.mw-game-card-featured{min-height:112px!important;max-height:126px}.mw-game-card-featured .mw-game-cover{aspect-ratio:16/9}.mw-game-card-featured .mw-game-meta{gap:3px;padding:6px 8px}.mw-game-card-featured .mw-game-name{font-size:10px}.mw-game-card-featured .mw-game-category{display:none}.mw-game-playtime{color:rgba(220,219,239,.52);font-size:8px;font-weight:650}.mw-game-cover{position:relative}.mw-game-cover img{position:absolute;inset:0}.mw-game-cover.is-placeholder .mw-game-cover-icon{top:50%;left:50%;width:42px;height:42px;transform:translate(-50%,-50%);border-radius:14px;font-size:22px}.mw-game-cover.has-image .mw-game-cover-icon{top:7px;left:7px}.mw-game-item-featured .mw-game-star{top:5px;right:5px;width:27px;height:27px;font-size:15px}@media(max-width:700px){.mw-games-featured-grid{grid-auto-columns:minmax(132px,1fr)}.mw-games-featured-heading strong{font-size:11px}}@media(min-width:701px) and (max-height:800px){.mw-games-featured{margin-bottom:3px}.mw-games-featured-heading{margin-bottom:3px}.mw-games-featured-grid{grid-auto-columns:minmax(125px,1fr);gap:7px;padding-bottom:4px}.mw-game-card-featured{min-height:96px!important;max-height:108px}.mw-game-card-featured .mw-game-meta{padding:5px 7px}.mw-game-playtime{font-size:7px}}";

  style.textContent += `
    .mw-games-loader-art{position:relative;width:118px;height:118px;display:grid;place-items:center;margin:2px auto 5px}
    .mw-games-loader-core{position:relative;z-index:2;width:58px;height:58px;display:grid;place-items:center;border:1px solid rgba(255,255,255,.26);border-radius:19px;background:linear-gradient(145deg,rgba(150,129,255,.35),rgba(71,202,255,.14));box-shadow:0 0 32px rgba(143,124,255,.28),inset 0 1px 0 rgba(255,255,255,.22);font-size:27px;animation:mw-loader-float 2.4s ease-in-out infinite}
    .mw-games-loader-orbit{position:absolute;inset:5px;border:1px solid rgba(160,145,255,.4);border-radius:50%;animation:mw-loader-spin 5s linear infinite}
    .mw-games-loader-orbit-a{border-right-color:rgba(105,215,255,.9);border-bottom-color:rgba(105,215,255,.3)}
    .mw-games-loader-orbit-b{inset:17px;border-color:rgba(96,208,255,.42);border-left-color:rgba(96,208,255,.95);animation-duration:3.5s;animation-direction:reverse}
    .mw-games-loader-spark{position:absolute;width:5px;height:5px;border-radius:50%;background:#fff;box-shadow:0 0 12px #fff;animation:mw-loader-twinkle 1.7s ease-in-out infinite}
    .mw-games-loader-spark-a{top:4px;right:20px}.mw-games-loader-spark-b{bottom:12px;left:12px;animation-delay:.8s}
    @keyframes mw-loader-spin{to{transform:rotate(360deg)}}@keyframes mw-loader-float{50%{transform:translateY(-5px) scale(1.04)}}@keyframes mw-loader-twinkle{50%{opacity:.22;transform:scale(.5)}}
    .mw-games-loader-kicker{color:var(--mw-accent,#a99cff);font-size:8px;font-weight:850;letter-spacing:.2em}
    .mw-games-loader-kicker span{padding:0 5px;color:rgba(255,255,255,.35)}
    .mw-games-loader-progress-head{width:min(330px,88%);display:flex;justify-content:space-between;margin-top:5px;color:rgba(235,233,255,.72);font-size:8px;font-weight:800;letter-spacing:.13em}
    .mw-games-loader-count{color:rgba(235,233,255,.4);font-variant-numeric:tabular-nums}
    .mw-games-loader-track{width:min(330px,88%);height:6px;overflow:hidden;border:1px solid rgba(255,255,255,.1);border-radius:99px;background:rgba(255,255,255,.08)}
    .mw-games-loader-fill{display:block;width:12%;height:100%;border-radius:99px;background:linear-gradient(90deg,#8f7cff,#56d6ff);box-shadow:0 0 16px rgba(107,173,255,.6);transition:width .35s ease;position:relative}
    .mw-games-loader-fill.is-indeterminate{background:linear-gradient(90deg,#8f7cff,#56d6ff,#8f7cff);background-size:200% 100%;animation:mw-loader-flow 1.1s linear infinite}
    @keyframes mw-loader-flow{to{background-position:200% 0}}
    .mw-games-loader-steps{width:min(330px,88%);display:flex;justify-content:space-between;color:rgba(226,224,245,.35);font-size:9px;font-weight:750}
    .mw-games-loader-steps .is-active{color:#fff}.mw-games-loader-steps .is-complete{color:#8ee8d3}
    .mw-games-loader-tip{max-width:310px;margin-top:5px;padding:9px 13px;border:1px solid rgba(255,255,255,.09);border-radius:10px;background:rgba(255,255,255,.045);color:var(--mw-accent,#a99cff);font-size:8px;font-weight:850;letter-spacing:.1em}
    .mw-games-loader-tip-text{margin-left:5px;color:rgba(231,230,247,.55);font-size:9px;font-weight:550;letter-spacing:0}
    .mw-games-loading.is-error .mw-games-loader-art{opacity:.38;filter:grayscale(1)}
    .mw-games-shelf{flex:0 0 auto;margin:0 2px 6px}.mw-games-shelf[hidden]{display:none!important}
    .mw-games-shelf-grid{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(140px,1fr);gap:8px;overflow-x:auto;padding:2px 2px 6px;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.18) transparent}
    .mw-games-shelf .mw-game-card-featured{min-height:102px!important;max-height:116px}
    .mw-games-shelf .mw-game-card-featured .mw-game-meta{padding:5px 8px}
    .mw-games-shelf .mw-game-card-featured .mw-game-category{display:none}
    .mw-games-shelf .mw-game-star{top:5px;right:5px;width:27px;height:27px;font-size:15px}
    @media(max-width:700px){.mw-games-shelf-grid{grid-auto-columns:minmax(130px,1fr)}}
    @media(min-width:701px) and (max-height:800px){.mw-games-shelf{margin-bottom:3px}.mw-games-shelf-grid{grid-auto-columns:minmax(118px,1fr);gap:6px;padding-bottom:3px}.mw-games-shelf .mw-game-card-featured{min-height:85px!important;max-height:98px}.mw-games-loader-art{width:98px;height:98px}.mw-games-loader-core{width:49px;height:49px;font-size:23px}}
  `;
  const pageBodyHost = document.body || document.querySelector("body") || document.documentElement;
  const pageHeadHost = document.head || document.querySelector("head") || pageBodyHost;
  if (pageHeadHost) pageHeadHost.appendChild(style);
  if (!pageBodyHost) throw new Error("Minason Games could not find a page container.");
  pageBodyHost.appendChild(panel);

  const browserView = panel.querySelector(".mw-games-browser");
  const playerView = panel.querySelector(".mw-games-player");
  const searchInput = panel.querySelector(".mw-games-search");
  const categorySelect = panel.querySelector(".mw-games-category");
  const grid = panel.querySelector(".mw-games-grid");
  const featuredGrid = panel.querySelector(".mw-games-featured-grid");
  const featuredSection = panel.querySelector(".mw-games-featured");
  const favoritesShelf = panel.querySelector(".mw-games-favorites-shelf");
  const favoritesGrid = panel.querySelector(".mw-games-favorites-grid");
  const mostPlayedShelf = panel.querySelector(".mw-games-mostplayed-shelf");
  const mostPlayedGrid = panel.querySelector(".mw-games-mostplayed-grid");
  const status = panel.querySelector(".mw-games-status");
  const catalogRetryButton = panel.querySelector(".mw-games-catalog-retry");
  const frame = panel.querySelector(".mw-games-frame");
  const currentTitle = panel.querySelector(".mw-games-current-title");
  const playerFullscreenTarget = playerView;
  const loadingScreen = panel.querySelector(".mw-games-loading");
  const loadingTitle = panel.querySelector(".mw-games-loading-title");
  const loadingDetail = panel.querySelector(".mw-games-loading-detail");
  const loadingPhase = panel.querySelector(".mw-games-loader-phase");
  const loadingCount = panel.querySelector(".mw-games-loader-count");
  const loadingFill = panel.querySelector(".mw-games-loader-fill");
  const loadingSteps = Array.from(panel.querySelectorAll("[data-load-step]"));
  const loadingTip = panel.querySelector(".mw-games-loader-tip-text");
  const retryButton = panel.querySelector(".mw-games-retry");
  const fullscreenButton = panel.querySelector(".mw-games-fullscreen");
  let lastSelectedGame = null;
  let featuredHour = -1;
  let playSessionTimer = null;
  let activePlaySession = null;

  function getGamePlayTime(slug) {
    return Math.max(0, Math.floor(Number(gameStats[slug]) || 0));
  }

  function formatPlayTime(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    if (total < 60) return total + "s played";
    if (total < 3600) return Math.floor(total / 60) + "m played";
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    return hours + "h" + (minutes ? " " + minutes + "m" : "") + " played";
  }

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
      gameStats[slug] = getGamePlayTime(slug) + elapsed;
      writeStore("mw-games-playtime", gameStats);
    }, 1000);
  }

  document.addEventListener("visibilitychange", function () {
    if (activePlaySession) activePlaySession.lastTick = Date.now();
  });

  const LOADING_TIPS = [
    "Your game progress stays saved on this device.",
    "Use fullscreen for a bigger, cleaner view.",
    "Your playtime is tracked automatically."
  ];

  function setLoadingStage(stage, title, detail, progress) {
    const labels = ["CONNECTING", "PREPARING", "LAUNCHING"];
    loadingTitle.textContent = title;
    loadingDetail.textContent = detail;
    loadingPhase.textContent = labels[stage - 1] || "LOADING";
    loadingCount.textContent = "0" + stage + " / 03";
    loadingFill.style.width = progress === null ? "48%" : Math.max(8, Math.min(96, progress)) + "%";
    loadingFill.classList.toggle("is-indeterminate", stage === 2 && progress === null);
    loadingSteps.forEach(function (step) {
      const number = Number(step.getAttribute("data-load-step"));
      step.classList.toggle("is-complete", number < stage);
      step.classList.toggle("is-active", number === stage);
    });
    loadingTip.textContent = LOADING_TIPS[(stage - 1) % LOADING_TIPS.length];
  }

  function showGameLoading(title, detail) {
    loadingScreen.classList.remove("is-error");
    retryButton.hidden = true;
    setLoadingStage(1, title, detail, 12);
    loadingScreen.hidden = false;
  }

  function showGameError() {
    loadingScreen.classList.add("is-error");
    loadingPhase.textContent = "NEEDS ATTENTION";
    loadingCount.textContent = "—";
    loadingFill.style.width = "100%";
    loadingFill.classList.remove("is-indeterminate");
    loadingSteps.forEach(function (step) { step.classList.remove("is-active"); });
    loadingTitle.textContent = "This game couldn’t load";
    loadingDetail.textContent = "The game didn’t finish loading. Check your connection and try again.";
    retryButton.hidden = false;
    loadingScreen.hidden = false;
  }

  function toggleGameFullscreen() {
    const active = document.fullscreenElement || document.webkitFullscreenElement;
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (active) {
      if (exit) {
        const result = exit.call(document);
        if (result && typeof result.catch === "function") result.catch(function () {});
      }
      return;
    }

    const request = playerFullscreenTarget.requestFullscreen || playerFullscreenTarget.webkitRequestFullscreen;
    if (!request) {
      loadingDetail.textContent = "Fullscreen isn’t supported by this browser.";
      return;
    }
    try {
      const result = request.call(playerFullscreenTarget);
      if (result && typeof result.catch === "function") {
        result.catch(function () {
          loadingDetail.textContent = "Fullscreen couldn’t be started in this browser.";
        });
      }
    } catch (error) {
      loadingDetail.textContent = "Fullscreen couldn’t be started in this browser.";
    }
  }

  function updateFullscreenButton() {
    const active = document.fullscreenElement === playerFullscreenTarget ||
      document.webkitFullscreenElement === playerFullscreenTarget;
    fullscreenButton.innerHTML = active
      ? "⛶ <span>Exit fullscreen</span>"
      : "⛶ <span>Fullscreen</span>";
    fullscreenButton.setAttribute("aria-label", active ? "Exit fullscreen" : "Enter fullscreen");
  }
  document.addEventListener("fullscreenchange", updateFullscreenButton);
  document.addEventListener("webkitfullscreenchange", updateFullscreenButton);

  function fillCategories() {
    const counts = {};
    state.catalog.forEach(function (game) {
      getCategories(game).forEach(function (c) { counts[c.label] = (counts[c.label] || 0) + 1; });
    });
    categorySelect.replaceChildren();
    function add(value, label) {
      const option = createHtmlElement("option");
      option.value = value;
      option.textContent = label;
      categorySelect.appendChild(option);
    }
    add("", "All games (" + state.catalog.length + ")");
    add("@favorites", "★ Favorites");
    add("@mostplayed", "Most played");
    add("@recent", "Recently played");
    CATEGORIES.forEach(function (c, i) {
      const first = CATEGORIES.findIndex(function (o) { return o.label === c.label; }) === i;
      if (first && counts[c.label]) add(normalize(c.key), c.label + " (" + counts[c.label] + ")");
    });
    categorySelect.value = state.category;
  }

  function getMostPlayedGames() {
    return state.catalog.filter(function (game) {
      return favorites.indexOf(game.slug) === -1 && getGamePlayTime(game.slug) > 0;
    }).sort(function (a, b) {
      return getGamePlayTime(b.slug) - getGamePlayTime(a.slug);
    }).slice(0, 8);
  }

  function visibleGames() {
    const query = normalize(state.search);
    let list = state.catalog;
    if (state.category === "@favorites" || state.category === "@recent" || state.category === "@mostplayed") {
      const slugs = state.category === "@favorites" ? favorites : state.category === "@recent" ? recent : getMostPlayedGames().map(function (game) { return game.slug; });
      list = slugs.map(function (slug) { return state.catalog.find(function (game) { return game.slug === slug; }); }).filter(Boolean);
    }
    list = list.filter(function (game) {
      const categories = getCategories(game);
      if (state.category && state.category[0] !== "@" && !categories.some(function (c) { return normalize(c.key) === state.category; })) return false;
      return !query || normalize([game.name].concat(categories.map(function (c) { return c.label; }), game.tags || []).join(" ")).indexOf(query) !== -1;
    });
    if (!state.search && !state.category) {
      const pinned = new Set(favorites.concat(getMostPlayedGames().map(function (game) { return game.slug; })));
      list = list.filter(function (game) { return !pinned.has(game.slug); });
    }
    return list.sort(function (a, b) {
      const af = favorites.indexOf(a.slug), bf = favorites.indexOf(b.slug);
      if (af !== -1 || bf !== -1) return af === -1 ? 1 : bf === -1 ? -1 : af - bf;
      return getGamePlayTime(b.slug) - getGamePlayTime(a.slug);
    });
  }

  function makeCover(game) {
    const cover = createHtmlElement("span");
    const category = getCategories(game)[0];
    const key = category ? normalize(category.key) : "arcade";
    const categoryHues = {
      casual: 275, puzzle: 320, racing: 24, sports: 145, arcade: 215,
      simulation: 185, simulator: 185, educational: 48, education: 48,
      kids: 340, music: 292, drawing: 15, cooking: 35, board: 135,
      logic: 200, match3: 330, idle: 265, clicker: 230, hypercasual: 255
    };
    const hue = categoryHues[key] === undefined ? 215 : categoryHues[key];
    cover.className = "mw-game-cover is-placeholder";
    cover.style.background = "linear-gradient(135deg, hsl(" + hue + ",62%,36%), hsl(" + ((hue + 34) % 360) + ",58%,17%))";
    const categoryIcon = createHtmlElement("span");
    categoryIcon.className = "mw-game-cover-icon";
    categoryIcon.textContent = getCategoryIcon(game);
    cover.appendChild(categoryIcon);
    function attachCoverImage(value) {
      const imageUrl = trustedImageUrl(value);
      if (!imageUrl) return;
      const img = createHtmlElement("img");
      img.alt = "";
      img.loading = "lazy";
      img.addEventListener("error", function () {
        img.remove();
        cover.classList.remove("has-image");
        cover.classList.add("is-placeholder");
      });
      img.src = imageUrl;
      cover.insertBefore(img, categoryIcon);
      cover.classList.remove("is-placeholder");
      cover.classList.add("has-image");
    }

    function tryGnMathCover(index) {
      if (index >= GNMATH_COVER_MIRRORS.length) return;
      const imageUrl = trustedImageUrl(GNMATH_COVER_MIRRORS[index] + encodeURI(game.cover));
      if (!imageUrl) { tryGnMathCover(index + 1); return; }
      const img = createHtmlElement("img");
      img.alt = "";
      img.loading = "lazy";
      img.referrerPolicy = "no-referrer";
      img.addEventListener("error", function () {
        img.remove();
        cover.classList.remove("has-image");
        cover.classList.add("is-placeholder");
        tryGnMathCover(index + 1);
      });
      img.src = imageUrl;
      cover.insertBefore(img, categoryIcon);
      cover.classList.remove("is-placeholder");
      cover.classList.add("has-image");
    }

    const image = game.thumbnail ? trustedImageUrl(game.thumbnail) : "";
    if (image) {
      attachCoverImage(image);
    } else if (game.sourceType === "lumin" && game.image_token) {
      resolveLuminImage(game).then(attachCoverImage);
    } else if (game.sourceType === "gnmath" && game.cover) {
      tryGnMathCover(0);
    }
    return cover;
  }

  function makeCard(game, featured) {
    const item = createHtmlElement("div");
    item.className = featured ? "mw-game-item mw-game-item-featured" : "mw-game-item";
    item.setAttribute("role", "listitem");
    const card = createHtmlElement("button");
    card.type = "button";
    card.className = featured ? "mw-game-card mw-game-card-featured" : "mw-game-card";
    const meta = createHtmlElement("span");
    meta.className = "mw-game-meta";
    const name = createHtmlElement("span");
    name.className = "mw-game-name";
    name.textContent = String(game.name || "Untitled game");
    const category = createHtmlElement("span");
    category.className = "mw-game-category";
    category.textContent = getCategories(game)[0]?.label || gnMathLabel(game) || "Game";
    const playtime = createHtmlElement("span");
    playtime.className = "mw-game-playtime";
    playtime.textContent = formatPlayTime(getGamePlayTime(game.slug));
    meta.appendChild(name);
    meta.appendChild(category);
    meta.appendChild(playtime);
    card.appendChild(makeCover(game));
    card.appendChild(meta);
    card.addEventListener("click", function () { playGame(game); });

    const star = createHtmlElement("button");
    star.type = "button";
    star.className = "mw-game-star";
    function paint() {
      const on = favorites.indexOf(game.slug) !== -1;
      star.textContent = on ? "★" : "☆";
      star.setAttribute("aria-pressed", String(on));
      star.setAttribute("aria-label", (on ? "Remove from favorites: " : "Add to favorites: ") + game.name);
    }
    star.addEventListener("click", function (event) {
      event.preventDefault();
      event.stopPropagation();
      favorites = favorites.indexOf(game.slug) === -1
        ? [game.slug].concat(favorites)
        : favorites.filter(function (slug) { return slug !== game.slug; });
      writeStore("mw-games-favorites", favorites);
      render();
    });
    paint();
    item.appendChild(card);
    item.appendChild(star);
    return item;
  }

  function renderFeatured(force) {
    const hour = Math.floor(Date.now() / 3600000);
    if (!force && hour === featuredHour) return;
    featuredHour = hour;
    const slugs = FEATURED_ROTATION[((hour % FEATURED_ROTATION.length) + FEATURED_ROTATION.length) % FEATURED_ROTATION.length];
    const featured = slugs.map(function (slug) {
      return state.catalog.find(function (game) { return game.slug === slug; });
    }).filter(Boolean);
    if (featured.length < 4) {
      const pool = state.catalog.filter(function (game) {
        return game.sourceType === "lumin" && !featured.some(function (item) { return item.slug === game.slug; });
      });
      if (pool.length) {
        let offset = ((hour % pool.length) + pool.length) % pool.length;
        while (featured.length < 4 && featured.length < slugs.length) {
          featured.push(pool[offset % pool.length]);
          offset++;
          if (offset >= pool.length * 2) break;
        }
      }
    }
    featuredGrid.replaceChildren.apply(featuredGrid, featured.slice(0, 4).map(function (game) { return makeCard(game, true); }));
    featuredSection.hidden = !featured.length;
  }

  function updateStatus(games) {
    catalogRetryButton.hidden = !state.catalogError && !state.luminError;
    if (luminLoading && state.catalog.length) {
      status.textContent = "Loaded " + state.catalog.length + " games · connecting to LuminSDK…";
    } else if (!state.catalogLoaded || luminLoading) {
      status.textContent = "Connecting to LuminSDK game library…";
    } else if (state.error || state.catalogError) {
      status.textContent = state.error || state.catalogError;
    } else if (state.luminError) {
      status.textContent = "LuminSDK unavailable · showing " + state.catalog.length + " fallback games. Select Try again to reconnect.";
    } else if (games.length) {
      status.textContent = games.length + (games.length === 1 ? " game" : " games") + (favorites.length ? " · Favorites first" : "");
    } else {
      status.textContent = state.category === "@favorites" ? "Tap ☆ on a game to save it here." : "No games match that search.";
    }
  }

  function renderShelves() {
    const home = !state.search && !state.category;
    const favoriteGames = favorites.map(function (slug) { return state.catalog.find(function (game) { return game.slug === slug; }); }).filter(Boolean);
    const playedGames = getMostPlayedGames();
    favoritesShelf.hidden = !home || !favoriteGames.length;
    mostPlayedShelf.hidden = !home || !playedGames.length;
    favoritesGrid.replaceChildren.apply(favoritesGrid, favoriteGames.map(function (game) { return makeCard(game, true); }));
    mostPlayedGrid.replaceChildren.apply(mostPlayedGrid, playedGames.map(function (game) { return makeCard(game, true); }));
  }

  function render() {
    renderFeatured(true);
    renderShelves();
    const games = visibleGames();
    state.shown = Math.min(Math.max(PAGE_SIZE, state.shown), games.length);
    grid.replaceChildren.apply(grid, games.slice(0, state.shown).map(function (game) { return makeCard(game, false); }));
    updateStatus(games);
  }

  function appendNextGames() {
    if (!state.catalogLoaded || state.catalogError) return;
    const games = visibleGames();
    if (state.shown >= games.length) return;
    const next = games.slice(state.shown, state.shown + PAGE_SIZE);
    if (!next.length) return;
    const fragment = document.createDocumentFragment();
    next.forEach(function (game) { fragment.appendChild(makeCard(game, false)); });
    grid.appendChild(fragment);
    state.shown += next.length;
    updateStatus(games);
  }

  grid.addEventListener("scroll", function () {
    if (grid.scrollTop + grid.clientHeight >= grid.scrollHeight - 420) appendNextGames();
  }, { passive: true });

  catalogRetryButton.addEventListener("click", function () {
    state.catalogError = "";
    state.luminError = "";
    state.catalogLoaded = false;
    luminCatalogPromise = null;
    offlineCatalogPromise = null;
    gnMathCatalogPromise = null;
    render();
    loadOfflineCatalog();
  });

  window.setInterval(function () { renderFeatured(); }, 60000);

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

  window.addEventListener("message", function (event) {
    if (!saveSlug || event.source !== frame.contentWindow) return;
    const data = event.data && event.data.mwSave;
    if (data && typeof data === "object" && JSON.stringify(data).length < 500000) writeStore("mw-save:" + saveSlug, data);
  });

  function escapeHtmlAttribute(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;");
  }

  async function playGame(game) {
    if (!game || !/^[a-z0-9-]+$/i.test(String(game.slug || ""))) return;

    const expectedLocalPath = "./app/games/local/" + game.slug + "/index.html";
    const isLocal = game.path === expectedLocalPath;
    const isImportedOffline = typeof game.sourceUrl === "string" && /^[a-z0-9-]+\.html$/i.test(game.sourceUrl);
    const isLuminGame = game.sourceType === "lumin" && typeof game.sdkId === "string";
    const isGnMath = game.sourceType === "gnmath" && typeof game.gnFile === "string" && GNMATH_FILE_RE.test(game.gnFile);
    let contentUrl;

    try {
      if (isLuminGame || isGnMath) {
        contentUrl = null;
      } else if (isLocal) {
        contentUrl = new URL(game.path, window.location.href);
        if (contentUrl.origin !== window.location.origin) throw new Error("Invalid local game URL");
      } else if (isImportedOffline) {
        contentUrl = new URL(game.sourceUrl, offlineGamesBaseUrl);
        if (contentUrl.origin !== offlineGamesBaseUrl.origin ||
            !contentUrl.href.startsWith(offlineGamesBaseUrl.href) ||
            !/\.html$/i.test(contentUrl.pathname)) {
          throw new Error("Invalid imported game URL");
        }
      } else {
        contentUrl = new URL(String(game.sourceUrl || ""));
        const trustedPrefix = "https://raw.githubusercontent.com/CoolDude2349/Offline-HTML-Games-Pack/master/offline/";
        if (contentUrl.origin !== "https://raw.githubusercontent.com" ||
            !contentUrl.href.startsWith(trustedPrefix) ||
            !/\.(html?|htm)$/i.test(contentUrl.pathname)) {
          throw new Error("Invalid game source");
        }
      }
    } catch (error) {
      state.error = "This game could not be opened.";
      render();
      return;
    }

    const requestToken = ++gameLoadToken;
    lastSelectedGame = game;
    state.error = "";
    currentTitle.textContent = String(game.name || "Game");
    frame.title = String(game.name || "Game");
    frame.removeAttribute("src");
    frame.srcdoc = "";
    showGameLoading("Loading " + String(game.name || "game") + "…", "Preparing the game and its files.");

    if (isLocal) {
      frame.removeAttribute("sandbox");
      frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    } else if (isLuminGame) {
      frame.setAttribute("sandbox", "allow-scripts allow-forms allow-pointer-lock allow-modals allow-presentation allow-same-origin");
      frame.setAttribute("referrerpolicy", "no-referrer");
    } else {
      frame.setAttribute("sandbox", "allow-scripts allow-forms allow-pointer-lock allow-modals allow-presentation");
      frame.setAttribute("referrerpolicy", "no-referrer");
    }

    browserView.hidden = true;
    playerView.hidden = false;

    try {
      if (isGnMath) {
        const gameTitle = String(game.name || "game");
        setLoadingStage(2, "Preparing " + gameTitle, "Finding a game server.", 30);
        const found = await fetchGnMathHtml(game, requestToken);
        if (!found || requestToken !== gameLoadToken) return;
        if (/ytgame/i.test(found.html)) {
          showGameError();
          loadingTitle.textContent = "This game can\u2019t run here";
          loadingDetail.textContent = "It needs YouTube Playables, which doesn\u2019t work inside an embedded player.";
          return;
        }
        setLoadingStage(3, "Starting " + gameTitle + "\u2026", "Loading the game window and initializing its controls.", 88);
        frame.addEventListener("load", function () {
          if (requestToken !== gameLoadToken) return;
          loadingSteps.forEach(function (step) {
            step.classList.remove("is-active");
            step.classList.add("is-complete");
          });
          loadingFill.style.width = "100%";
          loadingCount.textContent = "03 / 03";
          loadingPhase.textContent = "READY";
          loadingScreen.hidden = true;
          loadingScreen.classList.remove("is-error");
          startPlaySession(game.slug);
        }, { once: true });
        saveSlug = game.slug;
        recent = [game.slug].concat(recent.filter(function (slug) { return slug !== game.slug; })).slice(0, 24);
        writeStore("mw-games-recent", recent);
        frame.srcdoc = prepareGnMathHtml(found.html, found.url, game.slug);
        frame.focus();
        return;
      }

      if (isLuminGame) {
        if (!window.Lumin || typeof window.Lumin.getGameUrl !== "function") {
          throw new Error("LuminSDK is unavailable");
        }
        setLoadingStage(2, "Preparing " + String(game.name || "game"), "Connecting to the LuminSDK game host.", 54);
        const launch = await window.Lumin.getGameUrl(game.sdkId);
        if (requestToken !== gameLoadToken) return;
        const launchUrl = new URL(String(launch && launch.url || ""));
        if (launchUrl.protocol !== "https:") throw new Error("Invalid LuminSDK game URL");

        setLoadingStage(3, "Starting " + String(game.name || "game") + "…", "Opening the game window and initializing its controls.", 88);
        frame.addEventListener("load", function () {
          if (requestToken !== gameLoadToken) return;
          loadingSteps.forEach(function (step) {
            step.classList.remove("is-active");
            step.classList.add("is-complete");
          });
          loadingFill.style.width = "100%";
          loadingCount.textContent = "03 / 03";
          loadingPhase.textContent = "READY";
          loadingScreen.hidden = true;
          loadingScreen.classList.remove("is-error");
          startPlaySession(game.slug);
        }, { once: true });

        saveSlug = "";
        recent = [game.slug].concat(recent.filter(function (slug) { return slug !== game.slug; })).slice(0, 24);
        writeStore("mw-games-recent", recent);
        frame.src = launchUrl.href;
        frame.focus();
        return;
      }

      const response = await fetch(contentUrl.href, {
        mode: isLocal ? "same-origin" : "cors",
        credentials: "omit",
        cache: "default"
      });
      if (!response.ok) throw new Error("HTTP " + response.status);

      const finalUrl = new URL(response.url || contentUrl.href);
      if (finalUrl.origin !== contentUrl.origin) throw new Error("Unexpected game redirect");

      setLoadingStage(2, "Preparing " + String(game.name || "game"), "Downloading the game page and checking its content.", null);
      let html;
      const contentLength = Number(response.headers.get("content-length"));
      if (response.body && response.body.getReader && typeof TextDecoder !== "undefined") {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let loadedBytes = 0;
        let output = "";
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          if (requestToken !== gameLoadToken) {
            try { await reader.cancel(); } catch (error) {}
            return;
          }
          loadedBytes += part.value.byteLength;
          output += decoder.decode(part.value, { stream: true });
          if (contentLength > 0) {
            const percent = Math.min(72, 24 + Math.round((loadedBytes / contentLength) * 48));
            setLoadingStage(2, "Preparing " + String(game.name || "game"), "Downloading game page · " + Math.min(100, Math.round(loadedBytes / contentLength * 100)) + "%", percent);
          }
        }
        html = output + decoder.decode();
      } else {
        html = await response.text();
        setLoadingStage(2, "Preparing " + String(game.name || "game"), "Game page downloaded. Setting up the launch.", 70);
      }
      if (!/<(?:!doctype\s+html|html\b|head\b|body\b)/i.test(html.slice(0, 5000))) {
        throw new Error("The source did not return an HTML game page");
      }

      const baseTag = '<base href="' + escapeHtmlAttribute(new URL(".", contentUrl.href).href) + '">';
      const inject = (/<base\b[^>]*\bhref\s*=/i.test(html) ? "" : baseTag) + (isLocal ? "" : saveShim(game.slug));
      if (inject) {
        if (/<head\b[^>]*>/i.test(html)) {
          html = html.replace(/<head\b[^>]*>/i, match => match + inject);
        } else if (/<html\b[^>]*>/i.test(html)) {
          html = html.replace(/<html\b[^>]*>/i, match => match + '<head>' + inject + '</head>');
        } else {
          html = '<!doctype html><html><head>' + inject + '</head><body>' + html + '</body></html>';
        }
      }

      if (requestToken !== gameLoadToken) return;
      setLoadingStage(3, "Starting " + String(game.name || "game") + "…", "Loading the game window and initializing its controls.", 88);
      frame.addEventListener("load", function () {
        if (requestToken !== gameLoadToken) return;
        loadingSteps.forEach(function (step) {
          step.classList.remove("is-active");
          step.classList.add("is-complete");
        });
        loadingFill.style.width = "100%";
        loadingCount.textContent = "03 / 03";
        loadingPhase.textContent = "READY";
        loadingScreen.hidden = true;
        loadingScreen.classList.remove("is-error");
        startPlaySession(game.slug);
      }, { once: true });
      saveSlug = game.slug;
      recent = [game.slug].concat(recent.filter(function (slug) { return slug !== game.slug; })).slice(0, 24);
      writeStore("mw-games-recent", recent);
      frame.srcdoc = html;
      frame.focus();
    } catch (error) {
      if (requestToken !== gameLoadToken) return;
      frame.srcdoc = "";
      showGameError();
    }
  }
  function backToCatalog() {
    stopPlaySession();
    gameLoadToken++;
    saveSlug = "";
    frame.srcdoc = "";
    frame.removeAttribute("sandbox");
    frame.src = "about:blank";
    loadingScreen.hidden = true;
    loadingScreen.classList.remove("is-error");
    playerView.hidden = true;
    browserView.hidden = false;
    render();
  }

  function closePanel() {
    panel.classList.remove("is-open");
    panel.setAttribute("aria-hidden", "true");
    backToCatalog();
    const toggle = document.getElementById("mw-games-toggle");
    if (toggle) {
      toggle.style.setProperty("pointer-events", "auto", "important");
      toggle.style.setProperty("z-index", "2147483647", "important");
      toggle.focus();
    }
  }

  function openPanel() {
    panel.classList.add("is-open");
    panel.setAttribute("aria-hidden", "false");
    const toggle = document.getElementById("mw-games-toggle");
    if (toggle) {
      toggle.style.setProperty("pointer-events", "none", "important");
      toggle.style.setProperty("z-index", "2147482000", "important");
    }
    loadOfflineCatalog();
    window.setTimeout(function () { searchInput.focus(); }, 40);
  }

  panel.querySelectorAll('[data-action="close"]').forEach(function (button) {
    button.addEventListener("click", closePanel);
  });
  panel.querySelector('[data-action="back"]').addEventListener("click", backToCatalog);
  fullscreenButton.addEventListener("click", toggleGameFullscreen);
  retryButton.addEventListener("click", function () {
    if (lastSelectedGame) playGame(lastSelectedGame);
  });

  panel.querySelector(".mw-games-random").addEventListener("click", function () {
    const games = visibleGames();
    if (games.length) playGame(games[Math.floor(Math.random() * games.length)]);
  });
  searchInput.addEventListener("input", function () {
    state.search = searchInput.value;
    state.shown = PAGE_SIZE;
    grid.scrollTop = 0;
    render();
  });
  categorySelect.addEventListener("change", function () {
    state.category = categorySelect.value;
    state.shown = PAGE_SIZE;
    grid.scrollTop = 0;
    render();
  });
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

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && (document.fullscreenElement || document.webkitFullscreenElement)) return;
    if (event.key === "Escape" && panel.classList.contains("is-open")) closePanel();
  });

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
  loadOfflineCatalog();
  window.minasonGames = { open: openPanel, close: closePanel, back: backToCatalog };
  window.__mwGamesInstalled = true;
})();