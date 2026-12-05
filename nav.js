/* Header: highlights the section in view, and folds the links into a menu on phones. Works without the press kit. */
(function () {
  "use strict";
  var bar = document.querySelector(".bar"), list = document.getElementById("nav-list"), btn = document.querySelector(".bar__menu");
  if (!bar || !list) return;

  // ── Menu on small screens
  var mq = matchMedia("(max-width: 760px)");
  function setOpen(open) { btn.setAttribute("aria-expanded", String(open)); bar.classList.toggle("bar--open", open); }
  if (btn) {
    btn.hidden = false; bar.classList.add("bar--js");
    btn.addEventListener("click", function () { setOpen(btn.getAttribute("aria-expanded") !== "true"); });
    list.addEventListener("click", function (e) { if (e.target.closest("a") && mq.matches) setOpen(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && bar.classList.contains("bar--open")) { setOpen(false); btn.focus(); } });
    document.addEventListener("click", function (e) { if (!bar.contains(e.target)) setOpen(false); });
    (mq.addEventListener ? mq.addEventListener("change", function () { setOpen(false); }) : 0);
  }

  // ── Active link for the section in view
  function links() { return Array.prototype.slice.call(list.querySelectorAll('a[href^="#"]')); }
  var ticking = false;
  function mark() {
    ticking = false;
    // the last section whose top has passed a line a third of the way down; a section with no link (the hero, about) lights nothing
    var line = bar.offsetHeight + innerHeight * 0.3, here = null;
    document.querySelectorAll("main > section[id]").forEach(function (sec) { if (sec.getBoundingClientRect().top <= line) here = sec.id; });
    links().forEach(function (a) { if (here && a.getAttribute("href") === "#" + here) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current"); });
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(mark); } }
  addEventListener("scroll", onScroll, { passive: true }); addEventListener("resize", onScroll); addEventListener("load", mark);
  mark();
})();
