/* Minason AI: private, on-device assistant powered by WebLLM (WebGPU). */
(function () {
  "use strict";
  if (window.__minasonAiLoaded) return;
  window.__minasonAiLoaded = true;

  var LIB = "https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm";
  var MODELS = [
    { key: "lite", name: "Lite", info: "Fastest, for older devices", size: "about 300 MB", id: "Qwen2.5-0.5B-Instruct" },
    { key: "standard", name: "Standard", info: "Best balance", size: "about 700 MB", id: "Llama-3.2-1B-Instruct" },
    { key: "pro", name: "Pro", info: "Smartest, needs a strong GPU", size: "about 1.8 GB", id: "Llama-3.2-3B-Instruct" }
  ];
  var SYSTEM = "You are Minason AI, the built-in assistant of Minason Web. Be friendly, clear and concise. Keep everything appropriate for all ages. If you are not sure about something, say so.";
  var HIST = "mw-ai-history", PICK = "mw-ai-model";
  var S = { open: false, engine: null, worker: null, loading: false, busy: false, stopped: false, job: 0, msgs: [] };
  var E = {};

  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; }
  try { S.msgs = JSON.parse(store(HIST) || "[]").filter(function (m) { return m && typeof m.content === "string"; }); } catch (e) { S.msgs = []; }
  var picked = MODELS.filter(function (m) { return m.key === store(PICK); })[0] || MODELS[1];

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function btn(cls, text, fn, label) {
    var b = el("button", cls, text);
    b.type = "button";
    if (label) { b.setAttribute("aria-label", label); b.title = label; }
    b.addEventListener("click", fn);
    return b;
  }

  var CSS = [
    "#mw-ai-btn{flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;height:30px;margin:0 5px;padding:0 13px;border-radius:999px;border:1px solid rgba(255,255,255,.16);background:linear-gradient(135deg,color-mix(in srgb,var(--mw-g1) 45%,#17161f),color-mix(in srgb,var(--mw-g2) 45%,#17161f));color:#fff;font:700 11.5px var(--mw-font,system-ui);cursor:pointer;white-space:nowrap}",
    "#mw-ai-btn.float{position:fixed;top:54px;right:12px;z-index:2147482900}",
    "@media(max-width:700px){#mw-ai-btn{padding:0 9px}#mw-ai-btn span+span{display:none}}",
    "#mw-ai{position:fixed;top:56px;right:12px;bottom:12px;width:430px;max-width:calc(100vw - 24px);display:flex;flex-direction:column;overflow:hidden;z-index:2147483050;border-radius:24px;border:1px solid rgba(255,255,255,.12);background:rgba(22,22,28,.96);color:#f4f4f8;font:14px/1.55 var(--mw-font,system-ui);box-shadow:0 30px 80px rgba(0,0,0,.55);opacity:0;visibility:hidden;transform:translateY(12px);transition:opacity .2s,transform .25s,visibility .25s}",
    "#mw-ai.open{opacity:1;visibility:visible;transform:none}",
    "#mw-ai *{box-sizing:border-box}",
    "#mw-ai button{font:600 13px var(--mw-font,system-ui);color:inherit;cursor:pointer;border:0;border-radius:12px;background:rgba(255,255,255,.08);padding:7px 12px}",
    "#mw-ai button:hover{background:rgba(255,255,255,.15)}",
    "#mw-ai button:disabled{opacity:.45;cursor:default}",
    "#mw-ai .hd{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid rgba(255,255,255,.08)}",
    "#mw-ai .ti{flex:1;min-width:0}#mw-ai .ti b{display:block;font-size:15px}#mw-ai .ti small{color:#a5a5b8;font-size:11.5px}",
    "#mw-ai .body{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:16px;display:flex;flex-direction:column;gap:12px}",
    "#mw-ai .body>*{flex:none}",
    "#mw-ai .msg{max-width:92%;overflow-wrap:anywhere;white-space:pre-wrap}",
    "#mw-ai .user{align-self:flex-end;padding:9px 14px;border-radius:18px 18px 5px 18px;background:color-mix(in srgb,var(--mw-accent,#8f7cff) 38%,#23222d)}",
    "#mw-ai .assistant{align-self:flex-start}",
    "#mw-ai pre{margin:8px 0;padding:11px;overflow-x:auto;border-radius:12px;background:#0b0b10;font:12.5px/1.5 ui-monospace,Consolas,monospace;white-space:pre}",
    "#mw-ai code{font-family:ui-monospace,Consolas,monospace;background:rgba(255,255,255,.1);border-radius:5px;padding:1px 4px}",
    "#mw-ai pre code{background:none;padding:0}",
    "#mw-ai .copy{display:block;margin:4px 0 0;padding:3px 9px;font-size:11px}",
    "#mw-ai .card{margin:auto 0;display:flex;flex-direction:column;gap:9px;text-align:center}",
    "#mw-ai .card h3{margin:0;font-size:20px}#mw-ai .card p{margin:0;color:#a5a5b8;font-size:13px}",
    "#mw-ai .opt{display:flex;justify-content:space-between;align-items:center;gap:10px;text-align:left;padding:11px 14px;border:1px solid transparent}",
    "#mw-ai .opt small{display:block;color:#a5a5b8;font-weight:500}#mw-ai .opt.on{border-color:var(--mw-accent,#8f7cff)}",
    "#mw-ai .card .go{padding:11px;background:var(--mw-accent,#8f7cff);color:#101018}",
    "#mw-ai .bar{height:6px;border-radius:9px;overflow:hidden;background:rgba(255,255,255,.1)}#mw-ai .bar i{display:block;height:100%;width:0;background:var(--mw-accent,#8f7cff);transition:width .3s}",
    "#mw-ai .ft{padding:10px 12px 8px;border-top:1px solid rgba(255,255,255,.08)}",
    "#mw-ai .row{display:flex;gap:8px;align-items:flex-end}",
    "#mw-ai textarea{flex:1;min-width:0;resize:none;max-height:130px;padding:9px 13px;border-radius:18px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:inherit;font:14px/1.45 var(--mw-font,system-ui);outline:none}",
    "#mw-ai textarea:focus{border-color:var(--mw-accent,#8f7cff)}",
    "#mw-ai .note{margin-top:6px;text-align:center;color:#85859a;font-size:10.5px}",
    "@media(max-width:600px){#mw-ai{top:auto;left:0;right:0;bottom:0;width:100%;max-width:100%;height:88vh;height:88dvh;border-radius:24px 24px 0 0;padding-bottom:env(safe-area-inset-bottom)}#mw-ai textarea{font-size:16px}}",
    "@media(prefers-reduced-motion:reduce){#mw-ai,#mw-ai .bar i{transition:none}}"
  ].join("\n");

  /* Renders fenced and inline code. Uses text nodes only, so model output is never parsed as markup. */
  function render(node, text) {
    node.textContent = "";
    text.split("```").forEach(function (part, i) {
      if (i % 2) {
        var code = part.replace(/^[\w+#.-]*\n/, "");
        var pre = el("pre");
        pre.appendChild(el("code", "", code));
        node.appendChild(pre);
        var copy = btn("copy", "Copy code", function () {
          navigator.clipboard.writeText(code).then(function () { copy.textContent = "Copied"; }, function () { copy.textContent = "Copy failed"; });
        });
        node.appendChild(copy);
      } else {
        part.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/).forEach(function (s) {
          if (/^`.+`$/.test(s)) node.appendChild(el("code", "", s.slice(1, -1)));
          else if (/^\*\*.+\*\*$/.test(s)) node.appendChild(el("b", "", s.slice(2, -2)));
          else if (s) node.appendChild(document.createTextNode(s));
        });
      }
    });
  }

  function save() { S.msgs = S.msgs.slice(-40); store(HIST, JSON.stringify(S.msgs)); }
  function bottom() { E.body.scrollTop = E.body.scrollHeight; }
  function status(t) { E.status.textContent = t; }
  function composer() {
    E.input.disabled = !S.engine;
    E.input.placeholder = S.engine ? "Message Minason AI" : "Start a model to chat";
    E.send.textContent = S.busy ? "Stop" : "Send";
    E.send.disabled = !S.engine;
  }

  function bubble(m) {
    var n = el("div", "msg " + m.role);
    if (m.role === "user") n.textContent = m.content; else render(n, m.content);
    E.body.appendChild(n);
    return n;
  }

  function showChat() {
    E.body.textContent = "";
    if (!S.msgs.length) {
      var c = el("div", "card");
      c.appendChild(el("h3", "", "How can I help?"));
      ["Explain something simply", "Help me study for a test", "Give me a story idea"].forEach(function (q) {
        c.appendChild(btn("", q, function () {
          if (!S.engine) return;
          E.input.value = q;
          E.input.focus();
        }));
      });
      E.body.appendChild(c);
    } else S.msgs.forEach(bubble);
    bottom();
  }

  function showSetup(error) {
    E.body.textContent = "";
    var c = el("div", "card");
    c.appendChild(el("h3", "", "Meet Minason AI"));
    c.appendChild(el("p", "", "It runs on your device, so your chats are not sent to an AI server. The model downloads once and is saved in this browser."));
    if (error) { var p = el("p", "", error); p.style.color = "#ff9d96"; p.setAttribute("role", "alert"); c.appendChild(p); }
    var opts = MODELS.map(function (m) {
      var o = btn("opt" + (m === picked ? " on" : ""), "", function () {
        picked = m;
        opts.forEach(function (x) { x.classList.toggle("on", x === o); });
      });
      var left = el("span", "", m.name);
      left.appendChild(el("small", "", m.info));
      o.appendChild(left);
      o.appendChild(el("small", "", m.size));
      c.appendChild(o);
      return o;
    });
    c.appendChild(btn("go", "Download and start", load));
    if (S.msgs.length) c.appendChild(btn("", "View last chat", showChat));
    E.body.appendChild(c);
    E.body.scrollTop = 0;
    status("Private, on-device assistant");
    composer();
  }

  function drop() {
    S.job++;
    if (S.worker) S.worker.terminate();
    S.worker = S.engine = null;
    S.loading = S.busy = false;
  }

  function load() {
    if (S.loading) return;
    drop();
    if (!navigator.gpu) return showSetup("This browser can’t run Minason AI because WebGPU is unavailable. Try an up-to-date Chrome or Edge on a computer.");
    S.loading = true;
    var job = S.job, model = picked, f16 = false, lib;
    E.body.textContent = "";
    var c = el("div", "card"), bar = el("div", "bar"), fill = el("i"), info = el("p", "", "Checking your device…");
    bar.appendChild(fill);
    c.appendChild(el("h3", "", "Getting " + model.name + " ready"));
    c.appendChild(bar);
    c.appendChild(info);
    c.appendChild(btn("", "Cancel", function () { drop(); showSetup(); }));
    E.body.appendChild(c);
    status("Loading…");
    composer();

    navigator.gpu.requestAdapter().then(function (adapter) {
      if (!adapter) throw new Error("No compatible graphics adapter was found.");
      f16 = adapter.features.has("shader-f16");
      return import(LIB);
    }).then(function (w) {
      lib = w;
      if (job !== S.job) return null;
      /* The model runs in a worker so the page stays responsive. */
      var src = "import{WebWorkerMLCEngineHandler as H}from'" + LIB + "';const h=new H();self.onmessage=m=>h.onmessage(m);self.postMessage({mwReady:1});";
      var url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
      S.worker = new Worker(url, { type: "module" });
      return new Promise(function (resolve, reject) {
        S.worker.onerror = function () { reject(new Error("The AI worker could not start.")); };
        var ready = function (ev) {
          if (!ev.data || !ev.data.mwReady) return;
          this.removeEventListener("message", ready);
          URL.revokeObjectURL(url);
          resolve();
        };
        S.worker.addEventListener("message", ready);
      });
    }).then(function () {
      if (job !== S.job) return null;
      return lib.CreateWebWorkerMLCEngine(S.worker, model.id + (f16 ? "-q4f16_1-MLC" : "-q4f32_1-MLC"), {
        initProgressCallback: function (r) {
          if (job !== S.job) return;
          fill.style.width = Math.round((r.progress || 0) * 100) + "%";
          info.textContent = r.text || "Loading…";
        }
      });
    }).then(function (engine) {
      if (job !== S.job || !engine) return;
      S.engine = engine;
      S.loading = false;
      store(PICK, model.key);
      status(model.name + " · on your device");
      composer();
      showChat();
      if (S.open) E.input.focus();
    }).catch(function (err) {
      if (job !== S.job) return;
      console.error("Minason AI:", err);
      drop();
      showSetup("Couldn’t start the model. Check your connection and free storage, or try Lite. (" + String((err && err.message) || err).slice(0, 140) + ")");
    });
  }

  function send() {
    if (!S.engine) return;
    if (S.busy) { S.stopped = true; S.engine.interruptGenerate(); return; }
    var text = E.input.value.trim().slice(0, 4000);
    if (!text) return;
    E.input.value = "";
    E.input.style.height = "auto";
    if (!S.msgs.length) E.body.textContent = "";
    var user = { role: "user", content: text };
    S.msgs.push(user);
    bubble(user);
    var reply = { role: "assistant", content: "" };
    var node = bubble({ role: "assistant", content: "Thinking…" });
    bottom();
    S.busy = true;
    S.stopped = false;
    composer();

    /* Send only recent turns so small models stay inside their context window. */
    var recent = [], used = 0;
    for (var i = S.msgs.length - 1; i >= 0 && recent.length < 10; i--) {
      used += S.msgs[i].content.length;
      if (recent.length && used > 6000) break;
      recent.unshift({ role: S.msgs[i].role, content: S.msgs[i].content });
    }
    while (recent.length && recent[0].role !== "user") recent.shift();

    var job = S.job, engine = S.engine, queued = false;
    function paint() {
      queued = false;
      if (job !== S.job) return;
      var stick = E.body.scrollHeight - E.body.scrollTop - E.body.clientHeight < 80;
      render(node, reply.content || "Thinking…");
      if (stick) bottom();
    }
    (async function () {
      try {
        var stream = await engine.chat.completions.create({
          messages: [{ role: "system", content: SYSTEM }].concat(recent),
          stream: true, temperature: 0.6, max_tokens: 800
        });
        for await (var chunk of stream) {
          if (job !== S.job) return;
          reply.content += (chunk.choices[0] && chunk.choices[0].delta.content) || "";
          if (!queued) { queued = true; requestAnimationFrame(paint); }
        }
      } catch (err) {
        if (job !== S.job) return;
        console.error("Minason AI:", err);
        if (!S.stopped) reply.content += "\n\nSomething went wrong. Try again, or switch to a smaller model.";
      }
      if (job !== S.job) return;
      if (!reply.content) reply.content = S.stopped ? "Stopped." : "I couldn’t come up with a reply. Try again.";
      S.msgs.push(reply);
      save();
      S.busy = false;
      paint();
      composer();
    })();
  }

  function newChat() {
    if (S.busy || S.loading) return;
    S.msgs = [];
    save();
    if (S.engine) showChat(); else showSetup();
  }

  function toggle(on) {
    S.open = on;
    E.panel.classList.toggle("open", on);
    if (on && S.engine) E.input.focus();
    if (!on) E.btn.focus();
  }

  function build() {
    document.head.appendChild(el("style", "", CSS));

    E.btn = btn("", "", function () { toggle(!S.open); }, "Open Minason AI");
    E.btn.id = "mw-ai-btn";
    E.btn.appendChild(el("span", "", "✦"));
    E.btn.appendChild(el("span", "", "Minason AI"));

    var p = E.panel = el("section");
    p.id = "mw-ai";
    p.setAttribute("role", "dialog");
    p.setAttribute("aria-label", "Minason AI");
    var hd = el("div", "hd"), ti = el("div", "ti");
    ti.appendChild(el("b", "", "✦ Minason AI"));
    E.status = el("small");
    ti.appendChild(E.status);
    hd.appendChild(ti);
    hd.appendChild(btn("", "New", newChat, "New chat"));
    hd.appendChild(btn("", "Model", function () { if (S.busy || S.loading) return; drop(); showSetup(); }, "Change model"));
    hd.appendChild(btn("", "✕", function () { toggle(false); }, "Close"));

    E.body = el("div", "body");
    var ft = el("div", "ft"), row = el("div", "row");
    E.input = el("textarea");
    E.input.rows = 1;
    E.input.setAttribute("aria-label", "Message");
    E.input.addEventListener("input", function () {
      this.style.height = "auto";
      this.style.height = this.scrollHeight + 2 + "px";
    });
    E.input.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing) {
        ev.preventDefault();
        if (!S.busy) send();
      }
    });
    E.send = btn("", "Send", send);
    row.appendChild(E.input);
    row.appendChild(E.send);
    ft.appendChild(row);
    ft.appendChild(el("div", "note", "AI can make mistakes. Check important facts. Built with Llama."));

    p.appendChild(hd);
    p.appendChild(E.body);
    p.appendChild(ft);
    p.addEventListener("keydown", function (ev) {
      ev.stopPropagation();
      if (ev.key === "Escape") toggle(false);
    });
    document.body.appendChild(p);
    showSetup();
  }

  /* Sits beside the Games button. Appends at the end so it never fights other toolbar buttons. */
  var waiting = Date.now();
  function mount() {
    if (document.getElementById("mw-boot-screen") && Date.now() - waiting < 8000) return;
    var games = document.getElementById("mw-games-toggle");
    var host = games && !games.classList.contains("mw-games-floating") ? games.parentElement : document.querySelector(".top-bar");
    if (host) {
      if (E.btn.parentElement !== host) { E.btn.classList.remove("float"); host.appendChild(E.btn); }
    } else if (!E.btn.isConnected && Date.now() - waiting > 8000) {
      E.btn.classList.add("float");
      document.body.appendChild(E.btn);
    }
  }

  function start() {
    build();
    mount();
    setInterval(mount, 1000);
    window.minasonAI = { open: function () { toggle(true); }, close: function () { toggle(false); } };
  }
  if (document.body) start(); else window.addEventListener("DOMContentLoaded", start, { once: true });
})();
