(function () {
  "use strict";
  if (window.__minasonAiV2Loader) return;
  window.__minasonAiV2Loader = true;
  (async function () {
    try {
      if (!("DecompressionStream" in window)) throw new Error("This browser does not support compressed AI assets.");
      var response = await fetch("./app/classic/minason-ai-v2.js.gz?v=2");
      if (!response.ok) throw new Error("AI asset download failed (" + response.status + ").");
      var stream = response.body.pipeThrough(new DecompressionStream("gzip"));
      var source = await new Response(stream).text();
      var url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
      var script = document.createElement("script");
      script.src = url;
      script.onload = function () { URL.revokeObjectURL(url); };
      script.onerror = function () { URL.revokeObjectURL(url); console.error("Minason AI V2 could not execute."); };
      document.head.appendChild(script);
    } catch (error) {
      console.error("Minason AI V2 failed to load:", error);
    }
  })();
})();
