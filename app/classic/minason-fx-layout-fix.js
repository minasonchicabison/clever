/* Minason FX layout hotfix: keep particles from creating a viewport-sized overlay. */
(function () {
  "use strict";
  if (window.__minasonFxLayoutFixLoaded) return;
  window.__minasonFxLayoutFixLoaded = true;

  var style = document.createElement("style");
  style.setAttribute("data-mw-fx-layout-fix", "1");
  style.textContent = [
    ".fx-layer{position:fixed!important;inset:auto!important;top:0!important;left:0!important;width:0!important;height:0!important;min-width:0!important;min-height:0!important;overflow:visible!important;pointer-events:none!important;background:transparent!important;z-index:2147483600!important}",
    ".fx-layer>i{display:none!important}"
  ].join("\n");
  (document.head || document.documentElement).appendChild(style);
})();