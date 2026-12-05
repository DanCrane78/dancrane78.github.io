/*
  ───────────────────────────────────────────────────────────────
  DAN CRANE — FAN SITE: the few things only this site needs.

  Everything else (album, bio, music, videos, shows, photos, links,
  the free-song text and Kit form) comes from the press kit's
  content.js at dancrane78.github.io/epk/, so edit it there once
  and both sites update.

  Rules of thumb: keep the quotes "..." and the commas. Save, done.
  ───────────────────────────────────────────────────────────────
*/
window.FAN = {
  // Line under the album title at the top of the page.
  tagline: "Music for the quiet parts of the day. The new album is coming in spring 2027.",

  // When the album is out, in your words. While this has text, it replaces the press kit's
  // release date at the top of the page and the countdown is hidden.
  // Set it to "" to go back to the press kit's date and countdown once there's a firm date.
  release: "coming spring 2027",

  // Show the free-song sign-up? Set to false once the 250 are gone.
  // (Its text and the Kit form number come from the press kit's content.js → giveaway.)
  freeSong: true,

  // Where to buy. Leave a url as "" to hide it.
  shop: [
    { title: "Vinyl and CD", note: "Carnival, pressed to order on elasticStage", url: "https://elasticstage.com/carnival" },
    { title: "Downloads", note: "Albums and the Kensal Green EP on Bandcamp", url: "https://massive-cranes.bandcamp.com" },
  ],

  // Short line in the "about" section that links to the full press kit.
  pressLine: "Writing about the record? Bios, hi-res photos and the press sheet are in the press kit.",
};
