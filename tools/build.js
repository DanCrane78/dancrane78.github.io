#!/usr/bin/env node
/*
  node tools/build.js

  1. Writes the lists that come from data/releases.js into the pages, between
     <!--#name--> and <!--/name--> markers, and fills data-fact / data-presave
     elements. The pages stay plain HTML that works without JavaScript.
  2. Rebuilds sitemap.xml.
  3. Checks every page for facts that disagree with the data file, for
     placeholder text and for links to the old address, and fails if it finds any.

  No dependencies. Safe to run any number of times.
*/
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const DC = require(path.join(ROOT, "data/releases.js"));
const SITE = DC.site;

const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const write = (f, s) => fs.writeFileSync(path.join(ROOT, f), s);
const get = (obj, p) => p.split(".").reduce((o, k) => (o == null ? o : o[k]), obj);
const today = new Date().toISOString().slice(0, 10);
const PLAY = '<svg width="14" height="14" viewBox="0 0 18 18" aria-hidden="true"><path d="M4 2 L16 9 L4 16 Z" fill="currentColor"/></svg>';
const LINKNAME = { spotify: "spotify", apple: "apple music", bandcamp: "bandcamp", deezer: "deezer", vinyl: "vinyl and cd" };

function region(html, name, body, file) {
  const re = new RegExp("(<!--#" + name + "-->)[\\s\\S]*?(<!--/" + name + "-->)");
  if (!re.test(html)) throw new Error(file + ": no <!--#" + name + "--> marker");
  return html.replace(re, "$1\n" + body + "\n$2");
}
function facts(html, onHome) {
  html = html.replace(/(<([a-z0-9]+)[^>]*\sdata-fact="([^"]+)"[^>]*>)[\s\S]*?(<\/\2>)/g, (m, open, tag, key, close) => {
    const v = get(DC, key);
    if (v == null) throw new Error("data-fact " + key + " is not in data/releases.js");
    return open + esc(v) + close;
  });
  html = html.replace(/(<a[^>]*\s)href="[^"]*"([^>]*\sdata-fact-href="([^"]+)")/g, (m, a, b, key) => a + 'href="' + esc(get(DC, key)) + '"' + b);
  // pre-save: the real link once there is one, the mailing list until then
  html = html.replace(/<a([^>]*)\shref="[^"]*"([^>]*)\sdata-presave="([^"]+)"([^>]*)>[\s\S]*?<\/a>/g, (m, a, b, what, c) => {
    const url = DC.next.presaveUrl;
    const href = url || (onHome ? "#stay-in" : "/#stay-in");
    const label = url ? "pre-save " + what : "hear it first.";
    return "<a" + a + ' href="' + esc(href) + '"' + b + ' data-presave="' + what + '"' + c + ">" + esc(label) + "</a>";
  });
  return html;
}

/* ── homepage pieces ─────────────────────────────────────────── */
function startHere() {
  return '<div class="start">\n' + DC.startHere.map((s, i) => {
    let act;
    if (s.play === "mp3") act = '<button type="button" data-track="' + esc(s.src) + '" aria-label="play ' + esc(s.title) + ' here"><span class="badge">' + PLAY + "</span></button>";
    else act = '<button type="button" data-embed="' + s.play + ":" + esc(s.id) + '" aria-label="play ' + esc(s.title) + ' here"><span class="badge">' + PLAY + "</span></button>";
    return '<article class="song"><div class="art"><img src="' + esc(s.cover) + '" alt="" loading="lazy">' + act + '</div>' +
      '<p class="info">' + (i + 1) + " · " + esc(s.from) + "</p><b>" + esc(s.title) + '</b><p class="why">' + esc(s.why) + "</p></article>";
  }).join("\n") + "\n</div>";
}
function toolCards() {
  return '<ul class="toolcards">\n' + DC.tools.map((t) => '<li><a href="/' + t.slug + '/"><b>' + esc(t.name) + "</b><span>" + esc(t.line) + "</span></a></li>").join("\n") + "\n</ul>";
}
function upcoming() { return DC.shows.filter((s) => s.date >= today); }
function live() {
  const up = upcoming();
  let out = "";
  if (up.length) {
    out += up.map((s) => '<div class="show"><p class="date">' + esc(DC.fmt(s.date, true)) + '</p><p class="venue">' + esc(s.venue) + " · " + esc(s.town) + "</p>" +
      (s.tickets ? '<a class="btn line" href="' + esc(s.tickets) + '">tickets</a>' : '<a class="btn line" href="#stay-in">get notified</a>') + "</div>").join("\n");
  } else {
    out += '<div class="booking"><p class="info">next shows</p><p class="big">' + esc(DC.bookingLine) + '</p><p class="muted">around the release of ' + esc(DC.next.title) + ' promoters and venues, get in touch. everyone else, join the list and hear about dates first.</p><div class="row"><a class="btn solid" href="mailto:' + DC.bookings + '?subject=booking">' + DC.bookings + '</a><a class="btn line" href="#stay-in">get dates first</a></div></div>';
  }
  out += '\n<div class="cols"><div class="stack"><p class="info">played</p><ul class="venues">' + DC.pastVenues.map((v) => "<li>" + esc(v) + "</li>").join("") + "</ul></div>" +
    '<div class="stack"><p class="info">for promoters</p><p class="setup">' + esc(DC.liveSetup) + "</p>";
  const yt = (DC.liveVideo.match(/(?:v=|youtu\.be\/|shorts\/)([\w-]{11})/) || [])[1];
  if (yt) out += '<div class="frame" data-yt="' + yt + '"><button type="button" class="yt-load" aria-label="play the live video"><img src="https://i.ytimg.com/vi/' + yt + '/hqdefault.jpg" alt="" loading="lazy"><span class="badge">' + PLAY + "</span></button></div>";
  out += "</div></div>";
  return out;
}
function albumMeta(a) {
  return [DC.fmt(a.date, true), a.tracks.length + " tracks", a.mins + " min", a.cat, a.debut ? "debut" : ""].filter(Boolean).join(" · ");
}
// catalogue numbers keep their capitals on pages that lowercase everything
function catSpan(html, a) { return a.cat ? html.replace(esc(a.cat), '<span class="cat">' + esc(a.cat) + "</span>") : html; }
function listenLinks(a) {
  return Object.keys(a.links).map((k) => '<a href="' + esc(a.links[k]) + '">' + LINKNAME[k] + "</a>").join(" · ");
}
function tracklist(a) {
  return '<details><summary>tracklist · ' + a.tracks.length + ' tracks</summary><ol class="tl">' +
    a.tracks.map((t, i) => '<li><span class="n">' + String(i + 1).padStart(2, "0") + '</span><span class="t">' + esc(t[0]) + '</span><span class="d">' + t[1] + "</span></li>").join("") + "</ol></details>";
}
function archive() {
  const albums = DC.albums.map((a) => {
    const first = a.links.spotify || a.links.apple || a.links.bandcamp;
    return '<article class="album"><a class="lift" href="' + esc(first) + '"><img src="' + esc(a.cover) + '" alt="' + esc(a.title) + ' cover" loading="lazy"></a>' +
      '<div><h4><a href="' + esc(first) + '">' + esc(a.title) + '</a></h4><p class="meta">' + catSpan(esc(albumMeta(a)), a) + "</p>" +
      a.credits.map((c) => '<p class="credit">' + esc(c) + "</p>").join("") +
      '<p class="credit">' + listenLinks(a) + (a.lyrics ? ' · <a href="' + esc(a.lyrics) + '">lyrics</a>' : "") + "</p></div>" + tracklist(a) + "</article>";
  }).join("\n");
  const singles = DC.singles.map((s) => '<a class="single lift" href="' + esc(s.url) + '"><img src="' + esc(s.cover) + '" alt="' + esc(s.title) + ' cover" loading="lazy"><b>' + esc(s.title) + "</b><span>" +
    esc([DC.fmt(s.date, true), s.note, s.also ? "also: " + s.also : ""].filter(Boolean).join(" · ")) + "</span></a>").join("\n");
  return '<div data-part="albums">\n<div class="head"><h3>albums and eps.</h3><a class="info accent" href="' + DC.profiles.vinyl + '">buy on vinyl and cd →</a></div>\n<div class="albums">\n' + albums +
    '\n</div>\n</div>\n<div data-part="singles">\n<h3>singles. ' + DC.singles.length + ' since ' + DC.year(DC.singles[DC.singles.length - 1].date) + '.</h3>\n<div class="singles">\n' + singles + "\n</div>\n</div>";
}

/* ── discography page (site.css styles) ──────────────────────── */
function discAlbums() {
  return '<ul class="disc">\n' + DC.albums.map((a) => {
    const first = a.links.apple || a.links.spotify || a.links.bandcamp;
    return '<li class="disc__item" id="' + a.id + '">\n  <a class="disc__art" href="' + esc(first) + '" aria-label="' + esc(a.title) + ' on ' + (a.links.apple ? "apple music" : "spotify") + '"><img src="' + esc(a.cover) + '" alt="' + esc(a.title) + ' cover" width="480" height="480" loading="lazy"></a>\n  <div>\n' +
      "    <h3>" + esc(a.title) + "</h3>\n" +
      '    <p class="soft">' + catSpan(esc([a.kind, DC.fmt(a.date), a.tracks.length + " tracks", a.mins + " min", a.with || "", a.cat ? "cat. " + a.cat : ""].filter(Boolean).join(" · ")), a) + "</p>\n" +
      a.credits.map((c) => '    <p class="disc__credit">' + esc(c) + "</p>\n").join("") +
      '    <p class="disc__links">' + listenLinks(a) + (a.lyrics ? ' · <a href="' + esc(a.lyrics) + '">lyrics</a>' : "") + "</p>\n" +
      '    <details class="disc__tracks"><summary>tracklist</summary><ol>' + a.tracks.map((t) => "<li><span>" + esc(t[0]) + '</span><span class="disc__dur">' + t[1] + "</span></li>").join("") + "</ol></details>\n  </div>\n</li>";
  }).join("\n") + "\n</ul>";
}
function discSingles() {
  return '<ul class="disc disc--singles">\n' + DC.singles.map((s) => '<li class="disc__item">\n  <a class="disc__art" href="' + esc(s.url) + '"><img src="' + esc(s.cover) + '" alt="' + esc(s.title) + ' cover" width="480" height="480" loading="lazy"></a>\n  <div>\n    <h3>' + esc(s.title) + '</h3>\n    <p class="soft">single · ' + esc(DC.fmt(s.date)) + "</p>\n" +
    '    <p class="disc__credit">' + esc(s.note) + (s.also ? " · also: " + esc(s.also) : "") + '</p>\n    <p class="disc__links"><a href="' + esc(s.url) + '">listen</a></p>\n  </div>\n</li>').join("\n") + "\n</ul>";
}
function discLd() {
  const items = DC.albums.map((a, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "MusicAlbum", name: a.title.replace(/\.$/, ""), datePublished: a.date, numTracks: a.tracks.length, byArtist: { "@type": "MusicGroup", name: "Massive Cranes" }, url: SITE + "/discography/#" + a.id } }));
  return '<script type="application/ld+json">' + JSON.stringify({ "@context": "https://schema.org", "@type": "ItemList", name: "dan crane of massive cranes: discography", itemListElement: items }) + "</script>";
}

/* ── links page ──────────────────────────────────────────────── */
function linkTools() {
  return "<ul>\n" + DC.tools.map((t) => '    <li><a class="row tool" href="/' + t.slug + '/">' + esc(t.name) + " <small>" + esc(t.line) + "</small></a></li>").join("\n") + "\n  </ul>";
}

/* ── run ─────────────────────────────────────────────────────── */
let home = read("index.html");
home = region(home, "start", startHere(), "index.html");
home = region(home, "tools", toolCards(), "index.html");
home = region(home, "live", live(), "index.html");
home = region(home, "archive", archive(), "index.html");
write("index.html", facts(home, true));

let disc = read("discography/index.html");
disc = region(disc, "albums", discAlbums(), "discography");
disc = region(disc, "singles", discSingles(), "discography");
disc = region(disc, "ld", discLd(), "discography");
write("discography/index.html", facts(disc, false));

let links = read("links/index.html");
links = region(links, "tools", linkTools(), "links");
write("links/index.html", facts(links, false));

for (const f of ["epk/index.html", "crumbs/index.html", "404.html"]) write(f, facts(read(f), false));

/* short links: GitHub Pages has no redirect rules, so each one is a tiny page that forwards at once */
const SHORT = {
  press: "/epk/", presskit: "/epk/", tools: "/crumbs/",
  "free-song": "/#stay-in", signup: "/#stay-in", "hear-it-first": "/#stay-in", listen: "/#start",
  shop: DC.profiles.vinyl, vinyl: DC.profiles.vinyl, youtube: DC.profiles.youtube,
  instagram: DC.profiles.instagram, spotify: DC.profiles.spotify,
};
for (const [from, to] of Object.entries(SHORT)) {
  fs.mkdirSync(path.join(ROOT, from), { recursive: true });
  const t = esc(to);
  write(from + "/index.html", '<!doctype html>\n<html lang="en-GB">\n<head>\n<meta charset="utf-8">\n<title>dan crane.</title>\n<meta name="robots" content="noindex">\n' +
    '<link rel="canonical" href="' + (to.startsWith("/") ? SITE + to.split("#")[0] : t) + '">\n<meta http-equiv="refresh" content="0; url=' + t + '">\n' +
    "<script>location.replace(" + JSON.stringify(to) + ")</script>\n</head>\n" +
    '<body style="font-family:Jost,system-ui,sans-serif;background:#e8e2d8;color:#231a15;padding:24px">\n<p><a href="' + t + '" style="color:inherit">this way →</a></p>\n</body>\n</html>\n');
}

/* sitemap: the pages people should land on */
const PAGES = [["/", "1.0"], ["/links/", "0.8"], ["/discography/", "0.8"], ["/epk/", "0.8"], ["/crumbs/", "0.9"], ["/crumbs/how/", "0.7"]]
  .concat(DC.tools.map((t) => ["/" + t.slug + "/", "0.7"]));
write("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  PAGES.map((p) => "  <url><loc>" + SITE + p[0] + "</loc><lastmod>" + today + "</lastmod><priority>" + p[1] + "</priority></url>").join("\n") + "\n</urlset>\n");

/* ── checks ──────────────────────────────────────────────────── */
const problems = [];
const BAD = [
  [/spring 2027/i, "stay home. is out " + DC.next.long + ", not spring 2027"],
  [/19 sep(tember)? 2024|2024-09-19/i, "monuments is " + DC.fmt(DC.albums.find((a) => a.id === "monuments").date)],
  [/\[(date|venue|photographer|tbc)[^\]]*\]|\btbc\b|lorem ipsum|TODO:/i, "placeholder text"],
  [/youtube\.com\/@massivecranes\b/i, "the youtube handle is @massive_cranes"],
  [/bookings@massivecranes\.com/i, "there is no bookings@ mailbox: use dan@massivecranes.com"],
  [/href="#(presave|presave-link|epk|private-stream|press-photos)"/, "dead anchor"],
  [/(canonical|og:url|og:image|twitter:image)"[^>]*dancrane78\.github\.io/i, "meta tag points at the old address"],
];
function walk(dir) {
  for (const n of fs.readdirSync(dir)) {
    if (n === ".git" || n === "node_modules") continue;
    const f = path.join(dir, n), st = fs.statSync(f);
    if (st.isDirectory()) walk(f);
    else if (/\.html$/.test(n)) {
      const s = fs.readFileSync(f, "utf8"), rel = path.relative(ROOT, f);
      for (const [re, why] of BAD) { const m = s.match(re); if (m) problems.push(rel + ': "' + m[0] + '": ' + why); }
      // every in-page anchor must exist
      for (const m of s.matchAll(/href="#([\w-]+)"/g)) if (!new RegExp('id="' + m[1] + '"').test(s)) problems.push(rel + ": #" + m[1] + " has nothing to land on");
    }
  }
}
walk(ROOT);
for (const a of DC.albums) for (const k of ["title", "date", "cover"]) if (!a[k]) problems.push("data: album " + a.id + " has no " + k);
if (problems.length) { console.error("build: " + problems.length + " problem(s)\n  " + problems.join("\n  ")); process.exit(1); }
console.log("build: ok · " + DC.albums.length + " albums, " + DC.singles.length + " singles, " + DC.tools.length + " tools, " + upcoming().length + " upcoming shows");
