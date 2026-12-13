/* The frame round every crumbs. tool: a "dan crane." home link in the tool's header,
   a crumbs. link if the header has none, and one quiet footer line that says who made it
   and where the songs are. One file, so every tool says the same thing. */
(function () {
  "use strict";
  function css() {
    var s = document.createElement("style");
    s.textContent =
      ".dcf-home{margin-left:auto;display:inline-flex;align-items:center;min-height:44px;padding:0 4px;font:500 15px/1 Jost,Futura,'Century Gothic',system-ui,sans-serif;letter-spacing:-.01em;color:inherit;text-decoration:none;text-transform:lowercase;white-space:nowrap}" +
      ".dcf-home:hover{text-decoration:underline;text-underline-offset:4px}" +
      ".dcf-crumbs{font-size:.6em;font-weight:500;margin-left:.4em;color:inherit}" +
      ".dcf-foot{margin:48px 0 0;padding:20px max(16px,5vw) calc(28px + env(safe-area-inset-bottom,0px));border-top:1px solid;border-color:color-mix(in srgb,currentColor 18%,transparent);display:flex;flex-wrap:wrap;gap:8px 24px;align-items:baseline;justify-content:space-between;font:400 15px/1.5 Jost,Futura,'Century Gothic',system-ui,sans-serif;text-transform:lowercase}" +
      ".dcf-foot p{margin:0}.dcf-foot a{color:inherit;text-underline-offset:4px}.dcf-foot b{font-weight:500}" +
      ".dcf-foot nav{display:flex;flex-wrap:wrap;gap:4px 18px}.dcf-foot nav a{display:inline-flex;align-items:center;min-height:44px}" +
      ".dcf-listen{color:#8a5240}@media (prefers-color-scheme:dark){.dcf-listen{color:#d39a83}}" +
      "@media (max-width:640px){.dcf-home{margin-left:0;font-size:14px}}";
    document.head.appendChild(s);
  }
  function go() {
    css();
    var wrap = document.querySelector("header.top .wrap") || document.querySelector("header .wrap") || document.querySelector("header");
    if (wrap) {
      var brand = wrap.querySelector(".brand");
      if (brand && !brand.querySelector('a[href="/crumbs/"]') && !/^\/(crumbs)\//.test(location.pathname)) {
        var c = document.createElement("a"); c.href = "/crumbs/"; c.className = "dcf-crumbs"; c.textContent = "crumbs.";
        brand.appendChild(c);
      }
      if (!wrap.querySelector(".dcf-home")) {
        var h = document.createElement("a"); h.href = "https://massivecranes.com/"; h.className = "dcf-home"; h.textContent = "dan crane."; h.title = "dan crane of massive cranes: home";
        wrap.appendChild(h);
      }
    }
    if (!document.querySelector(".dcf-foot")) {
      var f = document.createElement("footer");
      f.className = "dcf-foot";
      f.innerHTML = "<p>made by <b>dan crane of massive cranes</b>. the tools are free; the songs are why they exist. <a class=\"dcf-listen\" href=\"https://massivecranes.com/#listen\">hear the music →</a></p>" +
        "<nav aria-label=\"site\"><a href=\"/crumbs/\">crumbs.</a><a href=\"https://massivecranes.com/\">home</a><a href=\"https://massivecranes.com/#stay-in\">hear it first</a></nav>";
      document.body.appendChild(f);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
})();
