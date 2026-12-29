/* gig bag, inside dep.: tonight, pack, levels, check and panic.
   the supplied page as it was, in its own box (a shadow root) so nothing in it can touch the rest of dep. or the stage.
   changed on the way in: it reads dep.'s real set instead of asking for the files again, suggested levels go to the little desk
   after you confirm, and the page header, the merge pack and google's copy of the font are gone. dep. loads this the first time
   you open it; nothing on stage needs it. */
(function(){
var CSS = `
  :host{display:block;text-transform:none;
    --paper:#e8e2d8; --ink:#231a15; --brick:#8a5240;
    --bg:var(--paper); --fg:var(--ink); --card:#efe9df; --line:var(--ink);
    --muted:rgba(35,26,21,.68); --soft:rgba(35,26,21,.10);
  }
  @media (prefers-color-scheme: dark){
    :host{ --bg:var(--ink); --fg:var(--paper); --card:#2c211b; --line:var(--paper);
      --muted:rgba(232,226,216,.70); --soft:rgba(232,226,216,.12); }
  }
  *{box-sizing:border-box}
  @media (prefers-reduced-motion: reduce){ *{transition:none!important} }
  .gb{margin:0;background:var(--bg);color:var(--fg);
    font-family:"Jost",system-ui,sans-serif;font-size:17px;line-height:1.45;
    padding-bottom:max(env(safe-area-inset-bottom,0px),var(--bottom-padding,0px));}
  button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;min-height:2.25rem}
  button:focus-visible,a:focus-visible{outline:3px solid var(--brick);outline-offset:2px}
  .wrap{max-width:1080px;margin:0 auto;padding:0 18px 64px}

  nav.tabs{position:sticky;top:var(--toph,0px);z-index:20;background:var(--bg);display:flex;flex-wrap:wrap;gap:0;
    border-bottom:2px solid var(--line);margin:0 -18px;padding:0 18px}
  nav.tabs a{color:var(--fg);text-decoration:none;font-weight:600;font-size:1.05rem;
    padding:13px 6px 11px 0;margin-right:18px;min-height:44px;display:inline-flex;align-items:center}
  @media (max-width:480px){ nav.tabs a{font-size:.92rem;margin-right:10px;padding-right:2px}
    nav.tabs a .n{margin-right:4px} }
  nav.tabs a:hover{color:var(--brick)}
  nav.tabs a .n{color:var(--brick);margin-right:7px}

  section{padding-top:42px;scroll-margin-top:calc(var(--toph,0px) + 64px)}
  h2{font-size:clamp(1.7rem,4.5vw,2.4rem);font-weight:600;margin:0 0 6px;line-height:1.1}
  .lede{margin:0 0 24px;color:var(--muted);max-width:38em}
  h3{font-size:1.02rem;font-weight:600;margin:0 0 10px;letter-spacing:.02em}

  /* pack layout */
  .pack-grid{display:grid;grid-template-columns:340px 1fr;gap:34px;align-items:start}
  @media (max-width:820px){ .pack-grid{grid-template-columns:1fr;gap:26px} }
  .controls{position:sticky;top:calc(var(--toph,0px) + 74px)}
  @media (max-width:820px){ .controls{position:static} }
  .ctl{margin-bottom:24px}
  .chips{display:flex;flex-wrap:wrap;gap:8px}
  .chip{border:2px solid var(--line);padding:8px 14px;font-weight:500;background:transparent;transition:background .12s,color .12s}
  .chip:hover{border-color:var(--brick);color:var(--brick)}
  .chip[aria-pressed="true"]{background:var(--ink);color:var(--paper);border-color:var(--ink)}
  @media (prefers-color-scheme: dark){ .chip[aria-pressed="true"]{background:var(--paper);color:var(--ink);border-color:var(--paper)} }
  .chip.brick[aria-pressed="true"]{background:var(--brick);border-color:var(--brick);color:var(--paper)}
  .hint{font-size:.9rem;color:var(--muted);margin:8px 0 0}

  /* tonight: scrape + leave home + calendar */
  .gig-grid{display:grid;grid-template-columns:1fr 1fr;gap:34px;align-items:start}
  @media (max-width:860px){ .gig-grid{grid-template-columns:1fr} }
  label.f{display:block;margin-bottom:16px}
  label.f>span{display:block;font-weight:600;margin-bottom:6px}
  input[type="text"],input[type="tel"],input[type="email"],input[type="date"],
  input[type="time"],input[type="number"],textarea{
    width:100%;font:inherit;color:var(--fg);background:var(--card);
    border:2px solid var(--line);border-radius:0;padding:10px 12px;min-height:44px}
  textarea{resize:vertical;line-height:1.4}
  input:focus-visible,textarea:focus-visible{outline:3px solid var(--brick);outline-offset:2px}
  .paste-box{border:2px dashed var(--brick);padding:16px}
  .paste-box.drag{background:var(--soft)}
  .paste-box textarea{background:var(--bg);min-height:150px}
  .found{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
  .found span{border:1.5px solid var(--line);padding:4px 10px;font-size:.9rem;color:var(--muted)}
  .found span.yes{border-color:var(--brick);color:var(--brick);font-weight:600}
  .pair{display:grid;grid-template-columns:1fr 1fr;gap:14px}
  @media (max-width:480px){ .pair{grid-template-columns:1fr} }
  .leave-card{border:2px solid var(--line);background:var(--ink);color:var(--paper);padding:18px;margin:4px 0 18px}
  @media (prefers-color-scheme: dark){ .leave-card{background:var(--paper);color:var(--ink)} }
  .leave-card .when{font-size:clamp(2.6rem,8vw,3.6rem);font-weight:600;line-height:1;font-variant-numeric:tabular-nums}
  .leave-card .when .b{color:#c08a72}
  .leave-card p{margin:10px 0 0;opacity:.88}
  .quick{display:flex;flex-wrap:wrap;gap:10px;margin:0 0 6px}
  .quick a{border:2px solid var(--line);padding:9px 16px;font-weight:600;color:var(--fg);
    text-decoration:none;display:inline-flex;align-items:center;min-height:44px}
  .quick a:hover{border-color:var(--brick);color:var(--brick)}
  .btn[disabled]{opacity:.45;cursor:not-allowed}
  .btn[disabled]:hover{border-color:var(--line);color:inherit}
  .btn.solid[disabled]:hover{color:var(--paper);opacity:.45}
  .gcal{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
  .gcal a{color:var(--brick);font-weight:600;padding:8px 2px;min-height:44px;display:inline-flex;align-items:center}

  .bag-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:10px 18px;border:2px solid var(--line);padding:16px 18px;background:var(--card)}
  .bag-head .count{font-size:1.9rem;font-weight:600;line-height:1}
  .bag-head .verdict{color:var(--brick);font-weight:600}
  .bar{flex-basis:100%;height:10px;border:2px solid var(--line);position:relative}
  .bar i{position:absolute;inset:0;width:0;background:var(--brick);transition:width .25s}
  .group{margin-top:28px}
  .group h3{display:flex;justify-content:space-between;border-bottom:2px solid var(--line);padding-bottom:6px}
  .group h3 span{color:var(--muted);font-weight:400}
  .item{display:flex;gap:14px;width:100%;text-align:left;align-items:flex-start;
    padding:12px 6px;border-bottom:1px solid var(--soft)}
  .item .box{flex:0 0 auto;width:24px;height:24px;border:2px solid var(--line);margin-top:2px;position:relative}
  .item[aria-pressed="true"] .box{background:var(--brick);border-color:var(--brick)}
  .item[aria-pressed="true"] .box::after{content:"";position:absolute;left:7px;top:3px;width:6px;height:12px;
    border:solid var(--paper);border-width:0 3px 3px 0;transform:rotate(42deg)}
  .item .what{font-weight:500}
  .item[aria-pressed="true"] .what{text-decoration:line-through;text-decoration-thickness:2px;text-decoration-color:var(--brick)}
  .item .why{display:block;color:var(--muted);font-size:.93rem;font-weight:400}
  .item .wt{margin-left:auto;color:var(--muted);font-size:.9rem;white-space:nowrap;padding-top:3px}
  .leave{margin-top:28px;border:2px dashed var(--brick);padding:16px 18px}
  .leave h3{color:var(--brick)}
  .leave ul{margin:0;padding-left:20px}
  .leave li{margin:3px 0}
  .actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:24px}
  .btn{border:2px solid var(--line);padding:10px 18px;font-weight:600}
  .btn:hover{border-color:var(--brick);color:var(--brick)}
  .btn.solid{background:var(--brick);border-color:var(--brick);color:var(--paper)}
  .btn.solid:hover{color:var(--paper);opacity:.9}
  .toast{margin-top:12px;color:var(--brick);font-weight:600;min-height:1.4em}

  /* check */
  .check-grid{display:grid;grid-template-columns:1fr 1fr;gap:34px;align-items:start}
  @media (max-width:820px){ .check-grid{grid-template-columns:1fr} }
  .timer{border:2px solid var(--line);background:var(--card);padding:18px}
  .timer .clock{font-size:3.2rem;font-weight:600;line-height:1;font-variant-numeric:tabular-nums}
  .timer .now{margin:10px 0 0;font-size:1.08rem;min-height:3.1em}
  .timer .now b{color:var(--brick)}
  .steps{margin:22px 0 0;padding:0;list-style:none}
  .steps li{display:flex;gap:14px;padding:11px 8px;border-bottom:1px solid var(--soft)}
  .steps li.on{background:var(--soft);box-shadow:inset 4px 0 0 var(--brick)}
  .steps .t{font-weight:600;font-variant-numeric:tabular-nums;color:var(--brick);flex:0 0 3.2em}
  .say{border:2px solid var(--line);padding:18px;background:var(--card)}
  .say p{margin:0 0 14px}
  .say p:last-child{margin-bottom:0}
  .say .q{font-size:1.14rem;font-weight:500}
  .say .q::before{content:"“";color:var(--brick);font-weight:600}
  .say .q::after{content:"”";color:var(--brick);font-weight:600}
  .plot{margin-top:26px;border:2px solid var(--line);padding:18px}
  .plot svg{width:100%;height:auto;display:block}
  .plot figcaption{color:var(--muted);font-size:.93rem;margin-top:10px}

  /* dep: loudest part of the set */
  .dep-grid{display:grid;grid-template-columns:380px 1fr;gap:34px;align-items:start}
  @media (max-width:860px){ .dep-grid{grid-template-columns:1fr} }
  .connect{border:2px solid var(--line);background:var(--card);padding:18px;margin-bottom:22px}
  .connect p{margin:0 0 14px}
  .connect p:last-child{margin-bottom:0}
  .dep-drop{border:2px dashed var(--brick);padding:20px 16px;text-align:left;margin-bottom:22px}
  .dep-drop.drag{background:var(--soft)}
  .dep-drop .big{font-size:1.35rem;font-weight:600;margin:0 0 6px}
  .dep-drop p{margin:0 0 14px;color:var(--muted)}
  .loud-card{border:2px solid var(--line);background:var(--ink);color:var(--paper);padding:20px}
  @media (prefers-color-scheme: dark){ .loud-card{background:var(--paper);color:var(--ink)} }
  .loud-card h3{margin-bottom:6px}
  .loud-card .song{font-size:clamp(1.7rem,5vw,2.5rem);font-weight:600;line-height:1.08;overflow-wrap:anywhere}
  .loud-card .cue{font-size:clamp(1.15rem,3.5vw,1.5rem);margin-top:8px;font-variant-numeric:tabular-nums}
  .loud-card .cue .b{color:#c08a72;font-weight:600}
  .loud-card p{margin:10px 0 0;opacity:.88}
  .loud-card .actions{margin-top:18px}
  .loud-card .btn{border-color:currentColor}
  .loud-card .btn.solid{background:var(--brick);border-color:var(--brick);color:var(--paper)}
  .stat-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-top:14px}
  .stat{border:2px solid var(--line);padding:12px 14px;background:var(--card)}
  .stat .v{font-size:1.45rem;font-weight:600;line-height:1.1;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
  .stat .k{color:var(--muted);font-size:.92rem;margin-top:3px}
  .arc{display:flex;align-items:flex-end;gap:6px;height:150px;border:2px solid var(--line);
    padding:16px 14px 10px;margin-top:22px;background:var(--card)}
  .arc .col{flex:1 1 0;min-width:0;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:6px}
  .arc .barwrap{position:relative;width:100%;max-width:54px;flex:1;display:flex;align-items:flex-end}
  .arc .fill{width:100%;background:var(--fg);min-height:3px}
  .arc .col.loudest .fill{background:var(--brick)}
  .arc .peak{position:absolute;left:-3px;right:-3px;height:3px;background:var(--brick)}
  .arc .col.loudest .peak{background:var(--fg)}
  .arc .num{font-weight:600;font-variant-numeric:tabular-nums}
  .arc-note{color:var(--muted);font-size:.93rem;margin:8px 0 0}
  .warn{border:2px dashed var(--brick);padding:16px 18px;margin-top:22px}
  .warn h3{color:var(--brick)}
  .warn ul{margin:0;padding-left:20px}
  .warn li{margin:5px 0}
  .track{border:2px solid var(--line);padding:16px 18px;margin-top:16px;background:var(--card)}
  .track-head{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:baseline}
  .track-head .no{font-size:1.5rem;font-weight:600;color:var(--brick);font-variant-numeric:tabular-nums}
  .track-head input{flex:1 1 180px;font:inherit;font-weight:600;font-size:1.18rem;color:var(--fg);
    background:transparent;border:0;border-bottom:2px solid transparent;border-radius:0;padding:4px 2px;min-height:40px}
  .track-head input:hover,.track-head input:focus-visible{border-bottom-color:var(--brick);outline:none}
  .track-head .dur{color:var(--muted);font-variant-numeric:tabular-nums}
  .track canvas{width:100%;height:58px;display:block;margin-top:10px}
  .track-stats{display:flex;flex-wrap:wrap;gap:6px 22px;margin-top:10px;font-variant-numeric:tabular-nums}
  .track-stats span b{color:var(--brick)}
  .track .flags{margin:10px 0 0;padding-left:20px;color:var(--muted)}
  .track .flags li{margin:3px 0}
  .track .actions{margin-top:14px}
  .btn.small{padding:7px 13px;font-size:.95rem;min-height:40px}
  .play-status{color:var(--brick);font-weight:600;min-height:1.4em;margin:14px 0 0}

  /* panic */
  .panic-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}
  .panic-btn{border:2px solid var(--line);padding:16px;text-align:left;font-weight:600;font-size:1.05rem;line-height:1.25}
  .panic-btn small{display:block;font-weight:400;color:var(--muted);font-size:.9rem;margin-top:4px}
  .panic-btn:hover{border-color:var(--brick)}
  .panic-btn[aria-pressed="true"]{background:var(--brick);border-color:var(--brick);color:var(--paper)}
  .panic-btn[aria-pressed="true"] small{color:rgba(232,226,216,.85)}
  .fix{margin-top:22px;border:2px solid var(--line);background:var(--card);padding:20px}
  .fix h3{font-size:1.3rem}
  .fix .calm{color:var(--brick);font-weight:600;margin:0 0 14px}
  .fix ol{margin:0;padding-left:24px}
  .fix li{margin:8px 0}
  .fix .buy{margin:16px 0 0;border-top:1px solid var(--soft);padding-top:14px}
  footer{margin-top:64px;border-top:2px solid var(--line);padding-top:20px;color:var(--muted)}
  footer b{color:var(--fg)}

  /* the architectural skin: brick only for what is live, everything else ink on paper. looks only, nothing moves */
  .gb{--live:#8a5240;--brick:var(--fg);--card:var(--bg);--muted:color-mix(in srgb,var(--fg) 74%,var(--bg));--soft:color-mix(in srgb,var(--fg) 30%,var(--bg))}
  button:focus-visible,a:focus-visible,input:focus-visible,textarea:focus-visible{outline:3px solid currentColor;outline-offset:3px}
  nav.tabs a{font-weight:500}
  h2{font-weight:500;font-size:clamp(34px,9.6vw,60px);letter-spacing:-.045em;line-height:.96;margin-bottom:14px}
  section{border-top:2px solid var(--line);margin-top:56px;padding-top:14px}
  nav.tabs+section{border-top:0;margin-top:0;padding-top:28px}
  h3{font-weight:500;font-size:20px;letter-spacing:-.015em}
  .btn,.quick a{font-weight:500}.btn:hover,.chip:hover,.quick a:hover,.panic-btn:hover{background:var(--fg);color:var(--bg)}
  .btn[disabled]:hover{background:transparent;color:inherit}.panic-btn:hover small{color:inherit}
  .btn.solid,.loud-card .btn.solid,.btn.solid:hover,.btn.solid[disabled]:hover{background:var(--fg);border-color:var(--fg);color:var(--bg)}
  .loud-card .btn.solid{background:var(--bg);border-color:var(--bg);color:var(--fg)}
  .chip.brick[aria-pressed="true"],.panic-btn[aria-pressed="true"]{background:var(--fg);border-color:var(--fg);color:var(--bg)}
  .panic-btn[aria-pressed="true"] small{color:inherit}
  .chips,.panic-grid,.stat-row{gap:0;padding:0 2px 2px 0}.chip,.panic-btn,.stat{margin:0 -2px -2px 0}
  .actions,.quick{gap:8px 0;padding-left:2px}.actions .btn,.quick a{margin-left:-2px}.chip[aria-pressed="true"]{box-shadow:inset 0 0 0 1px var(--bg)}
  .item[aria-pressed="true"] .box::after{border-color:var(--bg)}
  .paste-box,.dep-drop{border-style:solid}
  .leave,.warn,.conflicts{border:0;border-left:6px solid var(--fg);padding:4px 0 4px 18px}
  .leave-card .when{font-size:clamp(72px,24vw,132px);font-weight:500;letter-spacing:-.06em;line-height:.8}
  .leave-card .when .b,.loud-card .cue .b{color:inherit}
  .bag-head .count{font-size:44px;font-weight:500;letter-spacing:-.04em}
  .steps li.on{background:none;box-shadow:inset 8px 0 0 var(--live);padding-left:20px}
  .timer .clock{font-size:clamp(84px,26vw,150px);font-weight:500;letter-spacing:-.06em;line-height:.82}
  .panic-btn{font-weight:500;font-size:20px;letter-spacing:-.015em;min-height:120px;display:flex;flex-direction:column;justify-content:space-between}
  .panic-btn small{letter-spacing:0}
  .arc .col:not(.loudest) .fill{background:var(--soft)}
  .loud-card .song{font-weight:500;letter-spacing:-.035em}
  [hidden]{display:none!important}
  .conflicts{border:2px solid var(--brick);padding:14px 16px;margin-top:14px}
  .conflicts h3{color:var(--brick)}
  .conflict{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;padding:9px 0;border-top:1px solid var(--soft)}
  .conflict .vals{flex:1 1 220px;overflow-wrap:anywhere}
  .save-note{font-weight:600;color:var(--brick)}
  @media print{
    nav.tabs,.controls,.actions,.timer .actions,.panic-grid,.paste-box,.quick,.gcal,
    .connect,.dep-drop,.dep-opts{display:none!important}
    .pack-grid,.check-grid,.gig-grid,.dep-grid{grid-template-columns:1fr}
    .gb{background:#fff;color:#000}
  }
`;
var HTML = `
<div class="gb"><div class="wrap">
  <nav class="tabs" aria-label="sections">
    <a href="#tonight"><span class="n">1.</span>tonight.</a>
    <a href="#pack"><span class="n">2.</span>pack.</a>
    <a href="#dep"><span class="n">3.</span>levels.</a>
    <a href="#check"><span class="n">4.</span>check.</a>
    <a href="#panic"><span class="n">5.</span>panic.</a>
  </nav>

  <!-- ============ TONIGHT ============ -->
  <section id="tonight">
    <h2>where. when. who.</h2>
    <p class="lede">paste the promoter's email, or drop the document in. it pulls out the venue, the address, the contact and the times — then tells you when to leave home and puts the whole evening in your calendar.</p>
    <div class="gig-grid">
      <div>
        <div class="paste-box" id="dropBox">
          <label class="f" style="margin-bottom:10px">
            <span>the email or document.</span>
            <textarea id="pasteText" rows="7" placeholder="paste the promoter's email here — venue, address, load-in, stage time, phone number, all of it."></textarea>
          </label>
          <div class="actions" style="margin-top:0">
            <button class="btn solid" id="scrapeBtn" type="button">read it.</button>
            <button class="btn" id="fileBtn" type="button">open a file.</button>
            <button class="btn" id="clearGigBtn" type="button">clear.</button>
            <button class="btn" id="undoGigBtn" type="button" hidden>undo clear.</button>
            <input type="file" id="fileInput" hidden accept=".txt,.eml,.ics,.md,.html,.htm,.docx,.pdf,text/plain,message/rfc822,text/calendar,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document">
          </div>
          <p class="hint">.txt, .eml, .ics, .docx and .pdf files work too — or drag one onto the box. saved on this device only, so a reload or a discarded tab keeps the gig. nothing is sent anywhere. reading a new email never overwrites boxes you have corrected — differences are offered below for you to pick.</p>
          <div class="found" id="foundRow" aria-live="polite"></div>
          <div class="conflicts" id="conflictBox" hidden aria-live="polite"></div>
          <p class="toast" id="gigToast" role="status"></p>
        </div>
        <div class="leave-card" style="margin-top:22px">
          <h3 style="margin-bottom:8px">leave home at.</h3>
          <div class="when" id="leaveTime">--:--</div>
          <p id="leaveWhy">add a date and a load-in or stage time, and this works itself out.</p>
        </div>
        <div class="pair">
          <label class="f"><span>travel, minutes.</span>
            <input type="number" id="gi-travel" min="0" max="600" step="5" value="45" inputmode="numeric"></label>
          <label class="f"><span>spare, minutes.</span>
            <input type="number" id="gi-buffer" min="0" max="240" step="5" value="15" inputmode="numeric"></label>
        </div>
        <p class="hint" style="margin-top:-6px">spare is for parking, petrol and the one road that is always closed.</p>
        <p class="hint save-note" id="saveNote" role="status">saving on this device is on. gig, bag, check, panic and cue restore after a reload.</p>
        <div class="actions" style="margin-top:10px">
          <button class="btn" id="backupBtn" type="button">export a backup.</button>
          <button class="btn" id="restoreBtn" type="button">restore a backup.</button>
          <button class="btn solid" id="restoreConfirmBtn" type="button" hidden>replace current with that backup.</button>
          <input type="file" id="restoreInput" hidden accept=".json,application/json">
        </div>
        <p class="hint">the backup is a small file with the gig, bag and cue times — no audio in it. keep it in files for another device, or if this browser ever clears its storage.</p>
      </div>

      <div>
        <h3>check it. fix anything it got wrong.</h3>
        <label class="f"><span>venue.</span>
          <input type="text" id="gi-venue" autocomplete="off" placeholder="the name over the door."></label>
        <label class="f"><span>venue address.</span>
          <textarea id="gi-address" rows="2" placeholder="street, town, postcode."></textarea></label>
        <div class="pair">
          <label class="f"><span>promoter.</span>
            <input type="text" id="gi-promoter" autocomplete="off" placeholder="who booked you."></label>
          <label class="f"><span>their phone.</span>
            <input type="tel" id="gi-phone" autocomplete="off" placeholder="07…"></label>
        </div>
        <label class="f"><span>their email.</span>
          <input type="email" id="gi-email" autocomplete="off" placeholder="name@venue…"></label>
        <div class="pair">
          <label class="f"><span>date.</span>
            <input type="date" id="gi-date"></label>
          <label class="f"><span>load-in / soundcheck.</span>
            <input type="time" id="gi-loadin"></label>
        </div>
        <label class="f"><span>stage time.</span>
          <input type="time" id="gi-stage"></label>
        <label class="f"><span>anything else. parking, fee, backline.</span>
          <textarea id="gi-notes" rows="2" placeholder="the bits future dan will ask about in the car park."></textarea></label>

        <div class="quick" id="quickLinks"></div>

        <h3 style="margin-top:22px">into the calendar.</h3>
        <p class="hint" style="margin:0 0 12px" id="calHint">leave home, load-in and stage time — three events with alarms. the .ics file carries venue address and promoter; google links are minimised unless you switch details on below.</p>
        <div class="actions" style="margin-top:0">
          <button class="btn solid" id="calBtn" type="button" disabled>add all three.</button>
          <button class="btn" id="icsBtn" type="button" disabled>download .ics.</button>
        </div>
        <div class="actions" style="margin-top:14px">
          <button class="chip" id="shareDetailsBtn" type="button" aria-pressed="false">promoter details in google links.</button>
        </div>
        <div class="gcal" id="gcalLinks"></div>
        <p class="hint" id="calPrivacyHint">google links carry the venue name and times only — no promoter phone, email or notes — unless you switch that on above. directions sends the venue address to google maps. the .ics file keeps everything, because it is a file you control. one tap, then your calendar asks you to confirm; a web page can't add events silently, and honestly, it shouldn't.</p>
      </div>
    </div>
  </section>

  <!-- ============ PACK ============ -->
  <section id="pack">
    <h2>pack the bag.</h2>
    <p class="lede">answer four things. the list rebuilds itself. tap each thing as it goes in — packed is packed.</p>
    <div class="pack-grid">
      <div class="controls">
        <div class="ctl">
          <h3>the gig.</h3>
          <div class="chips" id="gigChips" role="group" aria-label="the gig"></div>
        </div>
        <div class="ctl">
          <h3>backing plays from.</h3>
          <div class="chips" id="devChips" role="group" aria-label="backing device"></div>
        </div>
        <div class="ctl">
          <h3>getting there.</h3>
          <div class="chips" id="travelChips" role="group" aria-label="getting there"></div>
        </div>
        <div class="ctl">
          <h3>the venue already has.</h3>
          <div class="chips" id="venueChips" role="group" aria-label="venue provides"></div>
          <p class="hint">only tick what they have actually confirmed. “should be fine” is not a mic stand.</p>
        </div>
      </div>

      <div>
        <div class="bag-head">
          <span class="count" id="count">0 of 0</span>
          <span>in the bag.</span>
          <span class="verdict" id="verdict"></span>
          <div class="bar" aria-hidden="true"><i id="barFill"></i></div>
        </div>
        <div id="bag"></div>
        <div class="leave" id="leaveBox">
          <h3>leave behind.</h3>
          <ul id="leaveList"></ul>
        </div>
        <div class="actions">
          <button class="btn solid" id="copyBtn" type="button">copy the list.</button>
          <button class="btn" id="dlBtn" type="button">download it.</button>
          <button class="btn" id="resetBtn" type="button">empty the bag.</button>
          <button class="btn" id="undoPackBtn" type="button" hidden>undo emptying.</button>
        </div>
        <p class="toast" id="toast" role="status"></p>
      </div>
    </div>
  </section>

  <!-- ============ DEP ============ -->
  <section id="dep">
    <h2>find the loud bit.</h2>
    <p class="lede">soundcheck level should be set on the loudest moment of the whole set, not on whichever chorus you remember. this listens to every song in the set — loudest bit, quiet bit, level jumps between songs, the lot.</p>
    <div class="dep-grid">
      <div>
        <div class="connect">
          <h3>tonight's set.</h3>
          <p id="setLine"></p>
          <div class="actions" style="margin-top:0">
            <button class="btn solid" id="setBtn" type="button">listen to the set.</button>
          </div>
          <p class="hint">measured as dep. plays it: the loudness evening and each song's level are counted in. it listens on this device only. songs, words and timings aren't touched.</p>
          <p class="toast" id="setToast" role="status"></p>
        </div>
        <div class="dep-drop" id="depDrop">
          <p class="big">or bring files.</p>
          <p>in set order, if you can — you can shuffle them afterwards. mp3, wav, m4a, ogg or flac, or one zip containing the set. limits, to keep a phone alive: 30 tracks, 100 mb a track, 15 minutes a track, two hours of set, zip up to 250 mb. big wavs are decoded one at a time and can still make a phone warm — mp3s are kinder.</p>
          <div class="actions" style="margin-top:0">
            <button class="btn solid" id="depAddBtn" type="button">add the tracks.</button>
            <button class="btn" id="depClearBtn" type="button" disabled>clear the set.</button>
            <button class="btn" id="undoDepBtn" type="button" hidden>undo clear.</button>
            <input type="file" id="depInput" hidden multiple
              accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.oga,.flac,.aif,.aiff,.zip,application/zip">
          </div>
          <p class="toast" id="depToast" role="status"></p>
        </div>
        <div class="ctl dep-opts">
          <h3>measure the loud bit over.</h3>
          <div class="chips" id="winChips" role="group" aria-label="loudest window length"></div>
          <p class="hint">five seconds is a chorus hitting its stride. levels are in dbfs — 0 is the ceiling, closer to 0 is hotter. “average” is the whole song's rms level, silence at the ends trimmed off.</p>
        </div>
      </div>
      <div>
        <div id="depSummary" aria-live="polite"></div>
        <p class="play-status" id="playStatus" role="status"></p>
        <div id="depArc"></div>
        <div id="depWarn"></div>
        <div id="depTrims"></div>
      </div>
    </div>
    <div id="depTracks"></div>
    <div class="actions">
      <button class="btn solid" id="cueCopyBtn" type="button" disabled>copy the engineer cue sheet.</button>
      <button class="btn" id="cueDlBtn" type="button" disabled>download it.</button>
    </div>
    <p class="toast" id="cueToast" role="status"></p>
  </section>

  <!-- ============ CHECK ============ -->
  <section id="check">
    <h2>the two-minute check.</h2>
    <p class="lede">support slots do not get an hour. press start when you step up, follow the line, be done before anyone gets bored.</p>
    <div class="check-grid">
      <div>
        <div class="timer">
          <div class="clock" id="clock">2:00</div>
          <p class="now" id="nowLine"><b>ready when you are.</b> device in hand, cable in the other.</p>
          <div class="actions" style="margin-top:14px">
            <button class="btn solid" id="timerBtn" type="button">start the check.</button>
            <button class="btn" id="timerReset" type="button">back to 2:00.</button>
          </div>
        </div>
        <ol class="steps" id="steps"></ol>
      </div>
      <div>
        <h3>say this to the engineer.</h3>
        <div class="say">
          <p class="q">hi, i'm dan. one voice, one stereo backing track. that's the whole band.</p>
          <p class="q">backing on two channels, panned left and right. voice on one. no reverb to start, we'll add a little once it's balanced.</p>
          <p class="q" id="sayLoud">i'll play the loudest chorus first so you can set the level, then sing the quietest bit over it.</p>
          <p class="q">in the monitor i just need my voice a bit above the track. if i point up, more voice. point down, less.</p>
        </div>

        <figure class="plot" style="margin-left:0;margin-right:0">
          <h3>the whole stage plot.</h3>
          <svg viewBox="0 0 520 250" role="img" aria-label="stage plot: dan centre with mic, device on a small stand to his left, one monitor wedge in front, two cables running to the desk">
            <rect x="8" y="8" width="504" height="234" fill="none" stroke="currentColor" stroke-width="2"/>
            <text x="260" y="34" text-anchor="middle" font-family="Jost,sans-serif" font-size="14" fill="currentColor">back of stage.</text>
            <!-- device stand -->
            <rect x="118" y="96" width="64" height="44" fill="none" stroke="#8a5240" stroke-width="3"/>
            <line x1="150" y1="140" x2="150" y2="182" stroke="#8a5240" stroke-width="3"/>
            <line x1="126" y1="182" x2="174" y2="182" stroke="#8a5240" stroke-width="3"/>
            <text x="150" y="86" text-anchor="middle" font-family="Jost,sans-serif" font-size="14" fill="currentColor">device.</text>
            <!-- dan -->
            <circle cx="300" cy="96" r="17" fill="none" stroke="currentColor" stroke-width="3"/>
            <line x1="300" y1="113" x2="300" y2="168" stroke="currentColor" stroke-width="3"/>
            <line x1="300" y1="168" x2="280" y2="196" stroke="currentColor" stroke-width="3"/>
            <line x1="300" y1="168" x2="320" y2="196" stroke="currentColor" stroke-width="3"/>
            <line x1="300" y1="128" x2="338" y2="106" stroke="currentColor" stroke-width="3"/>
            <circle cx="344" cy="102" r="7" fill="#8a5240"/>
            <text x="300" y="66" text-anchor="middle" font-family="Jost,sans-serif" font-size="14" fill="currentColor">dan. voice.</text>
            <!-- monitor -->
            <path d="M264 234 L336 234 L322 212 L278 212 Z" fill="none" stroke="currentColor" stroke-width="3"/>
            <text x="348" y="230" font-family="Jost,sans-serif" font-size="14" fill="currentColor">one wedge.</text>
            <!-- cables -->
            <path d="M182 118 C 400 118, 440 150, 470 150" fill="none" stroke="#8a5240" stroke-width="2" stroke-dasharray="6 5"/>
            <path d="M348 108 C 420 108, 440 128, 470 132" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="6 5"/>
            <rect x="470" y="118" width="34" height="48" fill="#8a5240"/>
            <text x="487" y="186" text-anchor="middle" font-family="Jost,sans-serif" font-size="13" fill="currentColor">desk.</text>
            <text x="420" y="100" font-family="Jost,sans-serif" font-size="13" fill="currentColor">voice ×1</text>
            <text x="392" y="172" font-family="Jost,sans-serif" font-size="13" fill="#8a5240">backing L + R</text>
          </svg>
          <figcaption>three channels total. if a venue asks for a stage plot, this is genuinely it — screenshot it and send it.</figcaption>
        </figure>
      </div>
    </div>
  </section>

  <!-- ============ PANIC ============ -->
  <section id="panic">
    <h2>something's wrong.</h2>
    <p class="lede">it happens to everyone. pick the problem, work down the list in order, keep smiling like it is part of the show.</p>
    <div class="panic-grid" id="panicGrid"></div>
    <div class="fix" id="fixBox" aria-live="polite"></div>
  </section>

  <footer>
    <p><b>pack the night before.</b> future dan, standing in a car park in the rain, says thanks.</p>
  </footer>

</div></div>
`;
window.depGigBag = function(host, dep){
  "use strict";
  var root = host.shadowRoot || host.attachShadow({ mode:"open" });
  root.innerHTML = "<style>" + CSS + "</style>" + HTML;
  function $id(id){ return root.getElementById(id); }
  var state = {
    gig: "support",
    device: "phone",
    travel: "car",
    venue: { pa:true, mic:true, monitor:true, di:false, engineer:true },
    packed: {},
    info: { venue:"", address:"", promoter:"", phone:"", email:"",
            date:"", loadin:"", stage:"", notes:"", travel:45, buffer:15 },
    edited: {}, pasteText: "", shareDetails: false,
    panicId: "silent", checkElapsed: 0
  };
  var restoredDep = null, restoreWarning = "";

  var GIGS = [
    {id:"support", label:"support slot. 20 min."},
    {id:"headline", label:"headline. 45 min."},
    {id:"festival", label:"festival. 30 min."},
    {id:"school", label:"school hall."},
    {id:"session", label:"radio / session."}
  ];
  var DEVICES = [
    {id:"phone", label:"phone.", wt:0.2, name:"phone"},
    {id:"tablet", label:"tablet.", wt:0.5, name:"tablet"},
    {id:"laptop", label:"laptop.", wt:1.6, name:"laptop"}
  ];
  var TRAVEL = [
    {id:"car", label:"car."},
    {id:"train", label:"train."},
    {id:"walk", label:"on foot."}
  ];
  var VENUE = [
    {id:"pa", label:"pa + speakers."},
    {id:"mic", label:"mic + stand."},
    {id:"monitor", label:"monitor wedge."},
    {id:"di", label:"di box."},
    {id:"engineer", label:"house engineer."}
  ];

  function dev(){ return DEVICES.filter(function(d){return d.id===state.device;})[0]; }

  /* ---------- local save / restore ----------
     gig, pack, check, panic and the dep cue summary live in this
     browser's local storage, on this device only. audio blobs are
     never stored. a corrupt save is copied aside, never silently
     overwritten, and an exportable backup file covers the day the
     browser clears its storage. */
  var SAVE_KEY = "gig-bag:v1";
  var saveTimer = null, saveFailed = false;
  function num(v, lo, hi, dflt){
    v = +v; return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : dflt;
  }
  function str(v, max){ return typeof v === "string" ? v.slice(0, max || 2000) : ""; }
  function serialiseTrack(t, withBlocks){
    var o = { title:str(t.title, 300) || "untitled", num:(t.num == null ? null : num(t.num, 0, 999, null)),
      dur:num(t.dur, 0, 900, 0), channels:num(t.channels, 1, 8, 2),
      firstBlock:num(t.firstBlock, 0, 9000, 0), lastBlock:num(t.lastBlock, 0, 9000, 0),
      headSilence:num(t.headSilence, 0, 900, 0), tailSilence:num(t.tailSilence, 0, 900, 0),
      peak:num(t.peak, 0, 4, 0), peakDb:num(t.peakDb, -90, 12, -90),
      peakAt:num(t.peakAt, 0, 900, 0), avgDb:num(t.avgDb, -90, 12, -90),
      balanceDb:num(t.balanceDb, -60, 60, 0), corr:num(t.corr, -1, 1, 1),
      silentSide:!!t.silentSide,
      sid:str(t.sid, 80), gain:num(t.gain, -60, 60, 0),
      loud:t.loud ? { start:num(t.loud.start,0,900,0), end:num(t.loud.end,0,900,0),
                      db:num(t.loud.db,-90,12,-90), peakDb:num(t.loud.peakDb,-90,12,-90) } : null,
      quiet:t.quiet ? { start:num(t.quiet.start,0,900,0), end:num(t.quiet.end,0,900,0),
                      db:num(t.quiet.db,-90,12,-90), peakDb:num(t.quiet.peakDb,-90,12,-90) } : null };
    if(withBlocks && t.blocksMS && t.blocksMS.length && t.blocksMS.length <= 9000){
      o.blocksMS = Array.prototype.map.call(t.blocksMS, function(v){ return +(+v).toFixed(6); });
      o.blocksPeak = Array.prototype.map.call(t.blocksPeak, function(v){ return +(+v).toFixed(4); });
    }
    return o;
  }
  function serialise(withBlocks){
    var tracks = [];
    if(typeof depState !== "undefined" && depState && depState.tracks)
      tracks = depState.tracks.slice(0, 30).map(function(t){ return serialiseTrack(t, withBlocks); });
    else if(restoredDep && restoredDep.tracks) tracks = restoredDep.tracks;
    return { version:1, savedAt:new Date().toISOString(),
      gig:state.gig, device:state.device, travel:state.travel,
      venue:state.venue, packed:state.packed, info:state.info,
      edited:state.edited, pasteText:state.pasteText,
      shareDetails:state.shareDetails, panicId:state.panicId,
      checkElapsed:(typeof elapsed !== "undefined" && isFinite(elapsed)) ? elapsed : state.checkElapsed,
      dep:{ win:(typeof depState !== "undefined" && depState) ? depState.win
                  : (restoredDep ? restoredDep.win : 5), tracks:tracks } };
  }
  function saveNote(msg, warn){
    var el = $id("saveNote");
    if(el) el.textContent = msg;
  }
  function saveNow(){
    if(saveTimer){ window.clearTimeout(saveTimer); saveTimer = null; }
    try{
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(serialise(true)));
      var wasFailed = saveFailed; saveFailed = false;
      var noteEl = $id("saveNote");
      if(wasFailed || !noteEl || /^saving on/.test(noteEl.textContent))
        saveNote("saved on this device. gig, bag, check, panic and cue restore after a reload — export a backup for another device.");
    }catch(e){
      try{ /* quota: keep everything except the waveform blocks */
        window.localStorage.setItem(SAVE_KEY, JSON.stringify(serialise(false)));
        saveNote("saved on this device, cue summary only — storage was full, so waveforms were left out. export a backup to be safe.");
      }catch(e2){
        saveFailed = true;
        saveNote("could not save on this device — storage is full or blocked. export a backup now, or a reload will lose this gig.");
      }
    }
  }
  function scheduleSave(){
    if(saveTimer) window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(saveNow, 300);
  }
  window.addEventListener("beforeunload", saveNow);
  document.addEventListener("visibilitychange", function(){
    if(document.visibilityState === "hidden") saveNow();
  });

  function cleanTrack(o){
    if(!o || typeof o !== "object") return null;
    var t = serialiseTrack(o, false);
    t.id = 0; t.blob = null; t.restored = true;
    t.blocksMS = new Float32Array(0); t.blocksPeak = new Float32Array(0);
    if(Array.isArray(o.blocksMS) && Array.isArray(o.blocksPeak) &&
       o.blocksMS.length === o.blocksPeak.length && o.blocksMS.length <= 9000){
      t.blocksMS = Float32Array.from(o.blocksMS.map(function(v){ return num(v, 0, 16, 0); }));
      t.blocksPeak = Float32Array.from(o.blocksPeak.map(function(v){ return num(v, 0, 4, 0); }));
    }
    if(!t.loud) t.loud = { start:0, end:Math.min(5, t.dur), db:t.avgDb, peakDb:t.peakDb };
    if(!t.quiet) t.quiet = t.loud;
    return t.dur > 0 ? t : null;
  }
  function applySaved(d){
    if(!d || typeof d !== "object" || d.version !== 1) return false;
    if(GIGS.some(function(g){ return g.id === d.gig; })) state.gig = d.gig;
    if(DEVICES.some(function(x){ return x.id === d.device; })) state.device = d.device;
    if(TRAVEL.some(function(x){ return x.id === d.travel; })) state.travel = d.travel;
    if(d.venue && typeof d.venue === "object")
      VENUE.forEach(function(v){ state.venue[v.id] = !!d.venue[v.id]; });
    state.packed = {};
    if(d.packed && typeof d.packed === "object")
      Object.keys(d.packed).slice(0, 200).forEach(function(k){
        if(d.packed[k]) state.packed[str(k, 60)] = true;
      });
    if(d.info && typeof d.info === "object"){
      ["venue","address","promoter","phone","email","date","loadin","stage","notes"]
        .forEach(function(f){ state.info[f] = str(d.info[f], 2000); });
      state.info.travel = num(d.info.travel, 0, 600, 45);
      state.info.buffer = num(d.info.buffer, 0, 240, 15);
    }
    state.edited = {};
    if(d.edited && typeof d.edited === "object")
      Object.keys(d.edited).slice(0, 50).forEach(function(k){
        if(d.edited[k]) state.edited[str(k, 60)] = true;
      });
    state.pasteText = str(d.pasteText, 500000);
    state.shareDetails = !!d.shareDetails;
    state.panicId = str(d.panicId, 40) || "silent";
    state.checkElapsed = num(d.checkElapsed, 0, 120, 0);
    restoredDep = null;
    if(d.dep && typeof d.dep === "object"){
      var tracks = (Array.isArray(d.dep.tracks) ? d.dep.tracks : [])
        .slice(0, 30).map(cleanTrack).filter(Boolean);
      restoredDep = { win:[3,5,10].indexOf(d.dep.win) >= 0 ? d.dep.win : 5, tracks:tracks };
    }
    return true;
  }
  (function restore(){
    var raw = null;
    try{ raw = window.localStorage.getItem(SAVE_KEY); }catch(e){ raw = null; }
    if(!raw) return;
    try{
      if(!applySaved(JSON.parse(raw))) throw new Error("bad shape");
    }catch(e){
      try{
        if(!window.localStorage.getItem(SAVE_KEY + ":unreadable"))
          window.localStorage.setItem(SAVE_KEY + ":unreadable", raw);
      }catch(e2){ /* nothing more we can do */ }
      restoreWarning = "the saved gig on this device could not be read, so nothing was restored. " +
        "the unreadable copy was kept aside, not overwritten. restore a backup file if you have one.";
    }
  })();

  /* two-tap confirm for destructive buttons: first tap arms, second acts */
  function makeConfirm(btn, confirmLabel, fn){
    var label = btn.textContent, armed = false, timer = null;
    btn.addEventListener("click", function(){
      if(!armed){
        armed = true;
        btn.textContent = confirmLabel;
        timer = window.setTimeout(function(){
          armed = false; btn.textContent = label;
        }, 4000);
        return;
      }
      window.clearTimeout(timer);
      armed = false; btn.textContent = label;
      fn();
    });
  }
  function showUndo(btn, fn){
    btn.hidden = false;
    btn.onclick = function(){ btn.hidden = true; btn.onclick = null; fn(); };
  }

  /* item: id, group, what (fn ok), why, wt, when(state)->bool */
  var ITEMS = [
    {id:"dev", g:"play the songs.", wt:function(){return dev().wt;},
     what:function(){return dev().name+" with the set loaded in dep., offline.";},
     why:"open it at home with wifi off. if it plays there, it plays anywhere."},
    {id:"backup", g:"play the songs.", wt:0.2,
     what:"backup device, same set loaded.",
     why:"the second phone in the bag is the difference between a story and a disaster."},
    {id:"split", g:"play the songs.", wt:0.1,
     what:"3.5mm to two jack plugs. stereo split cable.",
     why:"left and right into two desk channels. this is the cable that gets forgotten."},
    {id:"dongle", g:"play the songs.", wt:0.05,
     what:"headphone dongle. two of them.",
     why:"one lives on the cable, one lives in the bag. they cost nothing and save everything."},
    {id:"adapters", g:"play the songs.", wt:0.15,
     what:"adapter pouch. rca, jack-to-xlr, spare 3.5mm lead.",
     why:"every venue's desk is a surprise. be ready for all of them."},
    {id:"di", g:"play the songs.", wt:0.4,
     what:"stereo di box.",
     why:"venue has not confirmed one. yours kills the hum and keeps the desk happy.",
     when:function(s){return !s.venue.di;}},
    {id:"loudcue", g:"play the songs.", wt:0.01,
     what:"the loud bit, found and noted.",
     why:"run the set through the dep. section below. song and timecode for the engineer, before you leave."},
    {id:"stand", g:"play the songs.", wt:0.6,
     what:"small stand or clamp for the "+ "device.",
     why:"words at eye level, hands free, no crouching between songs.",
     when:function(s){return s.gig!=="session";}},

    {id:"mic", g:"hear yourself.", wt:0.35,
     what:"your own mic.",
     why:"venue has not confirmed one, and yours is the one your voice knows.",
     when:function(s){return !s.venue.mic;}},
    {id:"micstand", g:"hear yourself.", wt:1.8,
     what:"mic stand.",
     why:"no stand confirmed. holding a mic for a whole set changes how you sing.",
     when:function(s){return !s.venue.mic;}},
    {id:"windscreen", g:"hear yourself.", wt:0.02,
     what:"your own mic windscreen.",
     why:"house mics have lived a life. yours has only lived yours.",
     when:function(s){return s.venue.mic;}},
    {id:"xlr", g:"hear yourself.", wt:0.4,
     what:"xlr cable, 5 metres.",
     why:"even with a house mic, a spare xlr fixes half of all stage problems."},
    {id:"ears", g:"hear yourself.", wt:0.05,
     what:"in-ears or headphones.",
     why:"line-check the backing in your ears before it ever hits the room."},
    {id:"wedge", g:"hear yourself.", wt:9,
     what:"small powered speaker as your monitor.",
     why:"no wedge confirmed. singing blind over your own track is nobody's idea of fun.",
     when:function(s){return !s.venue.monitor && s.travel==="car" && s.gig!=="session";}},
    {id:"nowedge", g:"hear yourself.", wt:0.05,
     what:"earplugs, and a plan to stand where you can hear the pa.",
     why:"no wedge confirmed and no room to carry one. position is your monitor.",
     when:function(s){return !s.venue.monitor && !(s.travel==="car" && s.gig!=="session");}},

    {id:"charger", g:"power.", wt:0.15,
     what:function(){return dev().name+" charger and cable.";},
     why:"plugged in on stage if you can. a dying battery dims, throttles and lies."},
    {id:"bank", g:"power.", wt:0.3,
     what:"power bank, charged.",
     why:"for the train home as much as the gig.",
     when:function(s){return s.travel!=="car";}},
    {id:"extension", g:"power.", wt:0.8,
     what:"four-way extension lead.",
     why:"the one socket is always behind something heavy.",
     when:function(s){return s.travel==="car";}},
    {id:"gaffer", g:"power.", wt:0.25,
     what:"gaffer tape.",
     why:"tape the cable run down. nobody trips, nobody unplugs the show."},

    {id:"setlist", g:"paper.", wt:0.02,
     what:"setlist, printed twice.",
     why:"one for the floor, one for the engineer. phones die, paper does not."},
    {id:"words", g:"paper.", wt:0.05,
     what:"the words, printed.",
     why:"autocue backup for the one verse that leaves your head under lights."},
    {id:"plot", g:"paper.", wt:0.01,
     what:"stage plot, one page. voice ×1, backing L + R.",
     why:"hand it over, soundcheck halves. it is drawn for you further down this page."},
    {id:"pen", g:"paper.", wt:0.02,
     what:"pen and a marker.",
     why:"setlist changes, signing things, labelling the cable that is actually yours."},
    {id:"merch", g:"paper.", wt:1.2,
     what:"merch and a card reader.",
     why:"your crowd, your table. charged reader, prices written down where people can see them.",
     when:function(s){return s.gig==="headline"||s.gig==="festival";}},
    {id:"flyers", g:"paper.", wt:0.2,
     what:"a small stack of cards or flyers.",
     why:"support slot rules: leave something behind that is not just a memory.",
     when:function(s){return s.gig==="support";}},

    {id:"water", g:"look after the singer.", wt:0.6,
     what:"water bottle, filled.",
     why:"venue water is a rumour until you are holding it."},
    {id:"sweets", g:"look after the singer.", wt:0.05,
     what:"throat sweets.",
     why:"twenty minutes of talking over a bar before you sing is the real vocal warm-down."},
    {id:"shirt", g:"look after the singer.", wt:0.25,
     what:"spare shirt.",
     why:"load-in sweat is not a look. change before, feel like a different person.",
     when:function(s){return s.gig==="headline"||s.gig==="festival";}},
    {id:"snack", g:"look after the singer.", wt:0.15,
     what:"something to eat afterwards.",
     why:"kitchens close, service stations are sad. future dan again.",
     when:function(s){return s.travel!=="walk";}},

    {id:"ties", g:"just in case.", wt:0.03,
     what:"cable ties and velcro straps.",
     why:"a tidy cable run reads as professional before you play a note."},
    {id:"torch", g:"just in case.", wt:0.08,
     what:"small torch.",
     why:"backstage is always darker than the stage. always."},
    {id:"plasters", g:"just in case.", wt:0.02,
     what:"plasters.",
     why:"guitarists bleed for their art. you will do it on a flight case latch."},
    {id:"cash", g:"just in case.", wt:0.02,
     what:"a bit of cash.",
     why:"car parks, door splits and the one card machine in the building being down."}
  ];

  var LEAVE = [
    {what:"mic stand and spare mic.", when:function(s){return s.venue.mic;}, why:"venue has them confirmed"},
    {what:"di box.", when:function(s){return s.venue.di;}, why:"venue has one confirmed"},
    {what:"your own speaker.", when:function(s){return s.venue.pa && s.venue.monitor;}, why:"pa and wedge confirmed"},
    {what:"extension lead and the heavy stuff.", when:function(s){return s.travel!=="car";}, why:"you are carrying this"},
    {what:"merch boxes.", when:function(s){return s.gig==="school"||s.gig==="session";}, why:"not that kind of room"},
    {what:"the good headphones.", when:function(){return true;}, why:"in-ears do the job and nobody cries if they vanish"}
  ];

  function visibleItems(){
    return ITEMS.filter(function(it){ return !it.when || it.when(state); });
  }
  function text(v){ return typeof v==="function" ? v() : v; }
  function fmtWt(w){ return w>=1 ? w.toFixed(1)+" kg" : Math.round(w*1000)+" g"; }

  function chipRow(elId, options, get, set, brick){
    var el = $id(elId);
    el.innerHTML = "";
    options.forEach(function(o){
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip" + (brick ? " brick" : "");
      b.textContent = o.label;
      b.setAttribute("aria-pressed", get(o.id) ? "true" : "false");
      b.addEventListener("click", function(){ set(o.id); render(); });
      el.appendChild(b);
    });
  }

  function renderControls(){
    chipRow("gigChips", GIGS,
      function(id){return state.gig===id;},
      function(id){state.gig=id;});
    chipRow("devChips", DEVICES,
      function(id){return state.device===id;},
      function(id){state.device=id;});
    chipRow("travelChips", TRAVEL,
      function(id){return state.travel===id;},
      function(id){state.travel=id;});
    chipRow("venueChips", VENUE,
      function(id){return !!state.venue[id];},
      function(id){state.venue[id]=!state.venue[id];}, true);
  }

  function renderBag(){
    var items = visibleItems();
    var bag = $id("bag");
    bag.innerHTML = "";
    var groups = [];
    items.forEach(function(it){
      if(groups.indexOf(it.g)===-1) groups.push(it.g);
    });
    var totalWt = 0, packedCount = 0;
    items.forEach(function(it){
      totalWt += text(it.wt);
      if(state.packed[it.id]) packedCount++;
    });
    groups.forEach(function(g){
      var inGroup = items.filter(function(it){return it.g===g;});
      var done = inGroup.filter(function(it){return state.packed[it.id];}).length;
      var sec = document.createElement("div");
      sec.className = "group";
      var h = document.createElement("h3");
      h.innerHTML = "";
      h.appendChild(document.createTextNode(g));
      var sp = document.createElement("span");
      sp.textContent = done + " / " + inGroup.length;
      h.appendChild(sp);
      sec.appendChild(h);
      inGroup.forEach(function(it){
        var b = document.createElement("button");
        b.type = "button";
        b.className = "item";
        b.setAttribute("aria-pressed", state.packed[it.id] ? "true" : "false");
        b.setAttribute("aria-label", (state.packed[it.id] ? "packed: " : "pack: ") + text(it.what));
        var box = document.createElement("span"); box.className = "box";
        var mid = document.createElement("span");
        var what = document.createElement("span"); what.className = "what"; what.textContent = text(it.what);
        var why = document.createElement("span"); why.className = "why"; why.textContent = it.why;
        mid.appendChild(what); mid.appendChild(why);
        var wt = document.createElement("span"); wt.className = "wt"; wt.textContent = fmtWt(text(it.wt));
        b.appendChild(box); b.appendChild(mid); b.appendChild(wt);
        b.addEventListener("click", function(){
          state.packed[it.id] = !state.packed[it.id];
          renderBag();
        });
        sec.appendChild(b);
      });
      bag.appendChild(sec);
    });

    $id("count").textContent = packedCount + " of " + items.length;
    $id("barFill").style.width =
      (items.length ? (packedCount/items.length*100) : 0) + "%";
    var verdict;
    if(packedCount === items.length && items.length) verdict = "bag shut. go and be brilliant.";
    else if(totalWt >= 8) verdict = fmtWt(totalWt) + " all in. trolley weather.";
    else if(state.travel==="walk") verdict = fmtWt(totalWt) + " on your shoulder. manageable.";
    else if(state.travel==="train") verdict = fmtWt(totalWt) + ". one bag, one hand free for coffee.";
    else verdict = fmtWt(totalWt) + " all in. one trip from the car.";
    $id("verdict").textContent = verdict;

    var leave = LEAVE.filter(function(l){return l.when(state);});
    var ul = $id("leaveList");
    ul.innerHTML = "";
    leave.forEach(function(l){
      var li = document.createElement("li");
      li.textContent = l.what + " — " + l.why + ".";
      ul.appendChild(li);
    });
    $id("leaveBox").style.display = leave.length ? "" : "none";
    scheduleSave();
  }

  function listText(){
    var gig = GIGS.filter(function(g){return g.id===state.gig;})[0].label;
    var lines = ["gig bag. — " + gig, "backing from the " + dev().name + ". getting there by " +
      (state.travel==="walk" ? "foot" : state.travel) + ".", ""];
    var info = gigInfoLines();
    if(info.length) lines = lines.concat(info, [""]);
    var items = visibleItems(), lastG = "";
    items.forEach(function(it){
      if(it.g !== lastG){ lines.push(it.g); lastG = it.g; }
      lines.push((state.packed[it.id] ? "[x] " : "[ ] ") + text(it.what));
    });
    lines.push("", "stage plot: voice x1 (centre), backing L + R from the " + dev().name +
      ", one monitor wedge. three channels total.",
      "soundcheck: loudest chorus first for level, quietest verse over it, voice a bit above the track in the wedge.");
    var cue = depCueLines();
    if(cue.length) lines = lines.concat([""], cue);
    return lines.join("\n");
  }

  function toast(msg){
    var t = $id("toast");
    t.textContent = msg;
    window.setTimeout(function(){ if(t.textContent===msg) t.textContent=""; }, 3200);
  }

  $id("copyBtn").addEventListener("click", function(){
    var txt = listText();
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(txt).then(
        function(){ toast("copied. paste it anywhere."); },
        function(){ toast("copy blocked here. use download instead."); });
    } else toast("copy blocked here. use download instead.");
  });
  $id("dlBtn").addEventListener("click", function(){
    var blob = new Blob([listText()], {type:"text/plain"});
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "gig-bag.txt";
    document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(function(){ URL.revokeObjectURL(a.href); }, 2000);
    toast("download started. check downloads or files for gig-bag.txt — this page cannot see whether it landed.");
  });
  makeConfirm($id("resetBtn"), "tap again to empty it.", function(){
    var before = Object.assign({}, state.packed);
    state.packed = {}; renderBag();
    showUndo($id("undoPackBtn"), function(){
      state.packed = before; renderBag(); toast("bag back as it was.");
    });
    toast("bag emptied. undo is there if that was a mistake.");
  });

  /* ---------- tonight: scrape, leave home, calendar ---------- */
  var INFO_FIELDS = ["venue","address","promoter","phone","email","date","loadin","stage","notes"];
  var SET_MINS = { support:20, headline:45, festival:30, school:45, session:60 };

  function gigToast(msg){
    var t = $id("gigToast");
    t.textContent = msg;
    window.setTimeout(function(){ if(t.textContent===msg) t.textContent=""; }, 4200);
  }
  function pad2(n){ return ("0"+n).slice(-2); }
  function fmtTime(d){ return pad2(d.getHours()) + ":" + pad2(d.getMinutes()); }
  function fmtDay(d){
    return ["sunday","monday","tuesday","wednesday","thursday","friday","saturday"][d.getDay()] +
      " " + d.getDate() + " " +
      ["january","february","march","april","may","june","july","august","september","october","november","december"][d.getMonth()];
  }
  function dateTime(dateStr, timeStr){
    if(!dateStr || !timeStr) return null;
    var dp = dateStr.split("-"), tp = timeStr.split(":");
    if(dp.length!==3 || tp.length<2) return null;
    var d = new Date(+dp[0], +dp[1]-1, +dp[2], +tp[0], +tp[1], 0, 0);
    return isNaN(d.getTime()) ? null : d;
  }
  function arrivalTarget(){
    return dateTime(state.info.date, state.info.loadin) ||
           (function(){ var s = dateTime(state.info.date, state.info.stage);
             return s ? new Date(s.getTime() - 60*60000) : null; })();
  }
  function leaveDate(){
    var t = arrivalTarget();
    if(!t) return null;
    return new Date(t.getTime() - (state.info.travel + state.info.buffer)*60000);
  }
  function venueLine(){
    return [state.info.venue, state.info.address].filter(Boolean).join(", ");
  }
  function promoterLine(){
    return [state.info.promoter, state.info.phone, state.info.email].filter(Boolean).join(" · ");
  }
  function gigInfoLines(){
    var i = state.info, out = [], leave = leaveDate();
    if(i.venue || i.address) out.push("venue: " + venueLine());
    if(i.date) out.push("date: " + fmtDay(dateTime(i.date, "12:00") || new Date()));
    if(leave) out.push("leave home: " + fmtTime(leave) + " (" + fmtDay(leave) + ").");
    if(i.loadin) out.push("load-in / soundcheck: " + i.loadin + ".");
    if(i.stage) out.push("stage time: " + i.stage + ".");
    if(promoterLine()) out.push("promoter: " + promoterLine());
    if(i.notes) out.push("notes: " + i.notes);
    return out;
  }

  /* the three calendar events, built from whatever is filled in */
  function calEvents(){
    var i = state.info, evs = [], leave = leaveDate(), target = arrivalTarget();
    var loadin = dateTime(i.date, i.loadin), stage = dateTime(i.date, i.stage);
    var where = venueLine();
    var desc = [];
    if(promoterLine()) desc.push("promoter: " + promoterLine());
    if(i.loadin) desc.push("load-in / soundcheck " + i.loadin + ".");
    if(i.stage) desc.push("stage time " + i.stage + ".");
    if(i.notes) desc.push(i.notes);
    desc.push("voice x1, backing L + R. three channels total.");
    var cueShort = depCueShort();
    if(cueShort) desc.push(cueShort);
    var description = desc.join("\n");
    /* minimised version for google links: no promoter, no notes */
    var descMin = [];
    if(i.loadin) descMin.push("load-in / soundcheck " + i.loadin + ".");
    if(i.stage) descMin.push("stage time " + i.stage + ".");
    descMin.push("voice x1, backing L + R. three channels total.");
    if(cueShort) descMin.push(cueShort);
    var descriptionMin = descMin.join("\n");
    var whereMin = i.venue || "";
    if(leave && target) evs.push({
      key:"leave", title:"leave home." + (i.venue ? " " + i.venue + "." : ""),
      start:leave, end:target, alarm:15, location:where, description:description,
      locationMin:whereMin, descriptionMin:descriptionMin,
      gcal:"leave home → google." });
    if(loadin){
      var loadEnd = new Date(loadin.getTime() + 45*60000);
      if(stage && stage > loadin && stage < loadEnd) loadEnd = stage;
      evs.push({ key:"loadin", title:"load-in / soundcheck." + (i.venue ? " " + i.venue + "." : ""),
        start:loadin, end:loadEnd, alarm:30, location:where, description:description,
        locationMin:whereMin, descriptionMin:descriptionMin,
        gcal:"load-in → google." });
    }
    if(stage) evs.push({
      key:"stage", title:"on stage." + (i.venue ? " " + i.venue + "." : ""),
      start:stage, end:new Date(stage.getTime() + (SET_MINS[state.gig]||30)*60000),
      alarm:15, location:where, description:description,
      locationMin:whereMin, descriptionMin:descriptionMin,
      gcal:"stage time → google." });
    return evs;
  }
  function icsStamp(d){
    return d.getFullYear() + pad2(d.getMonth()+1) + pad2(d.getDate()) + "T" +
           pad2(d.getHours()) + pad2(d.getMinutes()) + "00";
  }
  function icsEscape(s){
    return String(s||"").replace(/\\/g,"\\\\").replace(/;/g,"\\;")
      .replace(/,/g,"\\,").replace(/\r?\n/g,"\\n");
  }
  function icsFold(line){
    var out = [];
    while(line.length > 73){ out.push(line.slice(0,73)); line = " " + line.slice(73); }
    out.push(line);
    return out.join("\r\n");
  }
  function buildIcs(evs){
    var now = new Date();
    var stamp = now.getUTCFullYear() + pad2(now.getUTCMonth()+1) + pad2(now.getUTCDate()) +
      "T" + pad2(now.getUTCHours()) + pad2(now.getUTCMinutes()) + pad2(now.getUTCSeconds()) + "Z";
    var lines = ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//gig bag//dan crane//EN","CALSCALE:GREGORIAN"];
    evs.forEach(function(ev){
      lines.push("BEGIN:VEVENT");
      lines.push("UID:gigbag-" + ev.key + "-" + icsStamp(ev.start) + "@gig-bag");
      lines.push("DTSTAMP:" + stamp);
      lines.push("DTSTART:" + icsStamp(ev.start));
      lines.push("DTEND:" + icsStamp(ev.end));
      lines.push(icsFold("SUMMARY:" + icsEscape(ev.title)));
      if(ev.location) lines.push(icsFold("LOCATION:" + icsEscape(ev.location)));
      lines.push(icsFold("DESCRIPTION:" + icsEscape(ev.description)));
      lines.push("BEGIN:VALARM","ACTION:DISPLAY",
        "DESCRIPTION:" + icsEscape(ev.title),
        "TRIGGER:-PT" + ev.alarm + "M","END:VALARM");
      lines.push("END:VEVENT");
    });
    lines.push("END:VCALENDAR");
    return lines.join("\r\n") + "\r\n";
  }
  function gcalUrl(ev){
    var full = state.shareDetails;
    var details = full ? ev.description : (ev.descriptionMin || "");
    var loc = full ? ev.location : (ev.locationMin || "");
    return "https://calendar.google.com/calendar/render?action=TEMPLATE" +
      "&text=" + encodeURIComponent(ev.title) +
      "&dates=" + icsStamp(ev.start) + "/" + icsStamp(ev.end) +
      "&details=" + encodeURIComponent(details) +
      (loc ? "&location=" + encodeURIComponent(loc) : "");
  }

  function renderGig(){
    var i = state.info, leave = leaveDate(), target = arrivalTarget();
    var when = $id("leaveTime");
    var why = $id("leaveWhy");
    if(leave){
      when.textContent = fmtTime(leave);
      var sameDay = target && leave.getDate()===target.getDate() && leave.getMonth()===target.getMonth();
      why.textContent = (sameDay ? "" : fmtDay(leave) + ". ") +
        i.travel + " min travel + " + i.buffer + " min spare, to arrive " + fmtTime(target) +
        (i.loadin ? " for load-in." : ", an hour before stage time.");
    } else {
      when.textContent = "--:--";
      why.textContent = "add a date and a load-in or stage time, and this works itself out.";
    }
    /* quick links */
    var q = $id("quickLinks");
    q.innerHTML = "";
    function quick(label, href){
      var a = document.createElement("a");
      a.textContent = label; a.href = href; a.target = "_blank"; a.rel = "noopener";
      q.appendChild(a);
    }
    if(venueLine()) quick("directions.", "https://www.google.com/maps/search/?api=1&query=" +
      encodeURIComponent(venueLine()));
    if(i.phone) quick("call " + (i.promoter || "the promoter") + ".",
      "tel:" + i.phone.replace(/[^\d+]/g,""));
    if(i.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(i.email))
      quick("email " + (i.promoter || "the promoter") + ".",
        "mailto:" + encodeURIComponent(i.email));
    /* calendar */
    var evs = calEvents();
    $id("calBtn").disabled = !evs.length;
    $id("icsBtn").disabled = !evs.length;
    $id("calHint").textContent = evs.length
      ? evs.length + (evs.length===1 ? " event" : " events") +
        " ready, alarms set. full details in the .ics; google links minimised unless switched on below."
      : "leave home, load-in and stage time — three events with alarms. add a date and a time first.";
    var g = $id("gcalLinks");
    g.innerHTML = "";
    evs.forEach(function(ev){
      var a = document.createElement("a");
      a.textContent = ev.gcal; a.href = gcalUrl(ev); a.target = "_blank"; a.rel = "noopener";
      g.appendChild(a);
    });
    var sd = $id("shareDetailsBtn");
    if(sd) sd.setAttribute("aria-pressed", state.shareDetails ? "true" : "false");
    scheduleSave();
  }

  /* fields <-> state */
  INFO_FIELDS.forEach(function(f){
    $id("gi-" + f).addEventListener("input", function(e){
      state.info[f] = e.target.value.trim();
      state.edited[f] = true; /* a correction: scraping must not overwrite it */
      renderGig();
    });
  });
  $id("pasteText").addEventListener("input", function(e){
    state.pasteText = e.target.value.slice(0, 500000);
    scheduleSave();
  });
  $id("shareDetailsBtn").addEventListener("click", function(){
    state.shareDetails = !state.shareDetails;
    renderGig();
    gigToast(state.shareDetails
      ? "google links will now carry promoter phone, email and notes. only open them if you mean to share those with google."
      : "google links back to venue name and times only.");
  });
  ["travel","buffer"].forEach(function(f){
    $id("gi-" + f).addEventListener("input", function(e){
      var v = parseInt(e.target.value, 10);
      state.info[f] = isNaN(v) ? 0 : Math.max(0, v);
      renderGig();
    });
  });
  function pushInfoToFields(){
    INFO_FIELDS.forEach(function(f){
      $id("gi-" + f).value = state.info[f] || "";
    });
    $id("gi-travel").value = state.info.travel;
    $id("gi-buffer").value = state.info.buffer;
  }

  /* ---------- scraping ---------- */
  function decodeEntities(s){
    var ta = document.createElement("textarea");
    ta.innerHTML = s;
    return ta.value;
  }
  function cleanRaw(raw){
    var s = String(raw||"").replace(/\r\n?/g, "\n");
    /* quoted-printable (most .eml bodies) */
    if(/=[0-9A-F]{2}/.test(s) || /=\n/.test(s)){
      s = s.replace(/=\n/g, "").replace(/=([0-9A-F]{2})/gi, function(m, hex){
        return String.fromCharCode(parseInt(hex, 16));
      });
      try{ s = decodeURIComponent(escape(s)); }catch(e){ /* keep as-is */ }
    }
    if(/<\/?(html|body|div|p|br|table|span|a|li|ul|ol|h\d|tr|td|strong|em|b|i)\b[^>]*>/i.test(s)){
      s = s.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|tr|h\d)>/gi, "\n")
           .replace(/<[^>]+>/g, " ");
      s = decodeEntities(s);
    }
    return s.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n");
  }
  var MONTHS = { jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,sept:9,oct:10,nov:11,dec:12,
    january:1,february:2,march:3,april:4,june:6,july:7,august:8,september:9,october:10,november:11,december:12 };
  function isoDate(y, m, d){
    if(!y || !m || !d || m>12 || d>31) return "";
    return y + "-" + pad2(m) + "-" + pad2(d);
  }
  function findDate(text){
    var m;
    m = text.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);
    if(m) return isoDate(+m[1], +m[2], +m[3]);
    m = text.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\.?(?:\s+(20\d{2}))?\b/i);
    if(m) return isoDate(m[3] ? +m[3] : new Date().getFullYear(), MONTHS[m[2].toLowerCase()], +m[1]);
    m = text.match(/\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(20\d{2}))?\b/i);
    if(m) return isoDate(m[3] ? +m[3] : new Date().getFullYear(), MONTHS[m[1].toLowerCase()], +m[2]);
    m = text.match(/\b(\d{1,2})\/(\d{1,2})\/(20\d{2})\b/); /* uk day/month/year */
    if(m) return isoDate(+m[3], +m[2], +m[1]);
    return "";
  }
  function parseTimeToken(tok){
    var m = String(tok).match(/(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?/i);
    if(!m) return "";
    var h = +m[1], min = m[2] ? +m[2] : 0, ap = (m[3]||"").toLowerCase();
    if(h > 23 || min > 59) return "";
    if(ap === "pm" && h < 12) h += 12;
    else if(ap === "am" && h === 12) h = 0;
    else if(!ap && h >= 1 && h <= 7) h += 12; /* "load in 5" means 5pm, not 5am */
    return pad2(h) + ":" + pad2(min);
  }
  function findTimeNear(lines, keywords){
    var timeRe = /\b\d{1,2}(?:[:.]\d{2})\s*(?:am|pm)?\b|\b\d{1,2}\s*(?:am|pm)\b/i;
    for(var i=0;i<lines.length;i++){
      var low = lines[i].toLowerCase(), hit = -1;
      keywords.forEach(function(k){ var p = low.indexOf(k); if(p>=0 && (hit<0 || p<hit)) hit = p; });
      if(hit < 0) continue;
      var after = lines[i].slice(hit).match(timeRe);
      if(after) return parseTimeToken(after[0]);
      var whole = lines[i].match(timeRe);
      if(whole) return parseTimeToken(whole[0]);
      if(lines[i+1]){
        var next = lines[i+1].match(timeRe);
        if(next && lines[i+1].length < 40) return parseTimeToken(next[0]);
      }
    }
    return "";
  }
  function labelValue(lines, labels){
    for(var i=0;i<lines.length;i++){
      for(var j=0;j<labels.length;j++){
        var re = new RegExp("^\\s*(?:[-*•]\\s*)?" + labels[j] + "\\s*[:\\-]\\s*(.+)$", "i");
        var m = lines[i].match(re);
        if(m && m[1].trim()) return m[1].trim();
      }
    }
    return "";
  }
  function parseGigText(raw){
    var text = cleanRaw(raw);
    var found = {};
    /* .ics files: unfold, then read the fields directly */
    if(/BEGIN:VEVENT/.test(text)){
      var unfolded = text.replace(/\n[ \t]/g, "");
      var grab = function(name){
        var m = unfolded.match(new RegExp("^" + name + "[^:\\n]*:(.+)$", "im"));
        return m ? m[1].trim() : "";
      };
      var dt = grab("DTSTART").match(/(20\d{2})(\d{2})(\d{2})T(\d{2})(\d{2})/);
      if(dt){ found.date = isoDate(+dt[1], +dt[2], +dt[3]); found.stage = dt[4] + ":" + dt[5]; }
      var loc = grab("LOCATION").replace(/\\,/g, ",").replace(/\\n/g, ", ");
      if(loc){
        var parts = loc.split(",").map(function(p){ return p.trim(); }).filter(Boolean);
        if(parts.length > 1){ found.venue = parts[0]; found.address = parts.slice(1).join(", "); }
        else found.address = loc;
      }
      var desc = grab("DESCRIPTION").replace(/\\n/g, "\n").replace(/\\,/g, ",");
      if(desc){
        var inner = parseGigText(desc);
        Object.keys(inner).forEach(function(k){ if(!found[k]) found[k] = inner[k]; });
      }
      if(found.date || found.address) return found;
    }
    var lines = text.split("\n").map(function(l){ return l.trim(); }).filter(Boolean);

    var venue = labelValue(lines, ["venue","where"]);
    var location = labelValue(lines, ["location","address","venue address"]);
    if(location && !venue){
      var lp = location.split(",").map(function(p){ return p.trim(); }).filter(Boolean);
      if(lp.length > 2 && !/^\d/.test(lp[0])){ venue = lp[0]; location = lp.slice(1).join(", "); }
    }
    if(venue && venue.indexOf(",") > -1 && !location){
      var vp = venue.split(",").map(function(p){ return p.trim(); }).filter(Boolean);
      venue = vp[0]; location = vp.slice(1).join(", ");
    }
    /* postcode line anchors the address */
    var pcRe = /\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/i;
    if(!location || !pcRe.test(location)){
      for(var i=0;i<lines.length;i++){
        if(!pcRe.test(lines[i]) || /@/.test(lines[i])) continue;
        var bits = [];
        var prev = lines[i-1] || "";
        if(prev && /\d/.test(prev) && prev.length < 60 &&
           !/^(venue|date|time|load|sound|stage|doors|promoter|contact)/i.test(prev)) bits.push(prev);
        bits.push(lines[i]);
        var addr = bits.join(", ")
          .replace(/^.*?\b(?:venue address|address|location)\s*[:\-]\s*/i, "");
        if(!location || addr.length > location.length) location = addr;
        break;
      }
    }
    if(location && !venue){
      var lp2 = location.split(",").map(function(p){ return p.trim(); }).filter(Boolean);
      if(lp2.length > 2 && !/^\d/.test(lp2[0])){ venue = lp2[0]; location = lp2.slice(1).join(", "); }
    }
    if(!venue){
      for(var v=0;v<lines.length;v++){
        if(!/\b(gig|show|live|playing|headline|support)\b/i.test(lines[v])) continue;
        var vm = lines[v].match(/\bat\s+(?:the\s+)?([A-Z][\w'&.-]+(?:\s+(?:[A-Z][\w'&.-]+|of|the|and)){0,4})/);
        if(vm && !/^(home|least|once|first)$/i.test(vm[1])){ venue = vm[1].replace(/\s+(on|in|at)$/i,""); break; }
      }
    }
    if(venue) found.venue = venue.replace(/[.\s]+$/,"");
    if(location) found.address = location.replace(/[.\s]+$/,"");

    var promoter = labelValue(lines, ["promoter","promoted by","booker","organiser","organizer","contact"]);
    if(promoter) promoter = promoter.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g,"")
      .replace(/(\+44|0)[\d\s-]{9,}/g,"").replace(/[\s,·|]+$/,"").trim();
    if(!promoter){
      var from = text.match(/^From:\s*"?([^"<\n]{2,40}?)"?\s*</im);
      if(from && !/no-?reply|notifications?|mailer/i.test(from[1])) promoter = from[1].trim();
    }
    if(!promoter){
      var sign = text.match(/\b(?:[Tt]hanks|[Tt]hank you|[Bb]est|[Cc]heers|[Rr]egards|[Mm]any thanks|[Aa]ll the best)[,!]?\s*\n\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})\s*$/m);
      if(sign) promoter = sign[1];
    }
    if(promoter) found.promoter = promoter;

    var emails = text.match(/[\w.+-]+@[\w-]+\.[\w.]{2,}/g) || [];
    emails = emails.filter(function(e){ return !/no-?reply|example\.|@gmail\.com$/i.test(e) || emails.length===1; });
    if(emails.length) found.email = emails[0].replace(/[.,;]+$/,"");
    var phone = text.match(/(?:\+44[\s-]?|0)(?:7\d{3}|\d{3,4})[\s-]?\d{3}[\s-]?\d{3,4}\b/);
    if(phone && phone[0].replace(/\D/g,"").length >= 10) found.phone = phone[0].trim();

    var dateLine = labelValue(lines, ["date","gig date","show date"]);
    found.date = findDate(dateLine) || findDate(text);
    if(!found.date) delete found.date;

    var loadin = findTimeNear(lines, ["load-in","load in","soundcheck","sound check","call time","arrive","arrival"]);
    if(loadin) found.loadin = loadin;
    var stage = findTimeNear(lines, ["stage time","on stage","onstage","set time","set starts","you play","playing at","performance"]);
    if(stage && stage !== loadin) found.stage = stage;

    var notes = lines.filter(function(l){
      return /\b(parking|fee|payment|invoice|backline|guest ?list|load(ing)? bay)\b/i.test(l) && l.length < 140;
    }).slice(0,3);
    if(notes.length) found.notes = notes.join(" ");
    return found;
  }

  var FOUND_LABELS = { venue:"venue", address:"address", promoter:"promoter", phone:"phone",
    email:"email", date:"date", loadin:"load-in", stage:"stage time", notes:"notes" };
  function showFound(found){
    var row = $id("foundRow");
    row.innerHTML = "";
    Object.keys(FOUND_LABELS).forEach(function(k){
      var s = document.createElement("span");
      var yes = !!found[k];
      s.className = yes ? "yes" : "";
      s.textContent = (yes ? "found " : "no ") + FOUND_LABELS[k] + ".";
      row.appendChild(s);
    });
  }
  function renderConflicts(conflicts){
    var box = $id("conflictBox");
    box.innerHTML = "";
    if(!conflicts.length){ box.hidden = true; return; }
    box.hidden = false;
    var h = document.createElement("h3");
    h.textContent = "kept your version.";
    box.appendChild(h);
    var intro = document.createElement("p");
    intro.className = "hint"; intro.style.marginTop = "0";
    intro.textContent = "the email said something different from boxes you had already filled or corrected. nothing was overwritten — pick per line.";
    box.appendChild(intro);
    conflicts.forEach(function(c){
      var row = document.createElement("div");
      row.className = "conflict";
      var vals = document.createElement("span");
      vals.className = "vals";
      var b = document.createElement("b");
      b.textContent = (FOUND_LABELS[c.key] || c.key) + ". ";
      vals.appendChild(b);
      vals.appendChild(document.createTextNode(
        "yours: " + (c.current || "(blank)") + " · email: " + c.scraped));
      var btn = document.createElement("button");
      btn.type = "button"; btn.className = "btn small";
      btn.textContent = "use the email's.";
      btn.addEventListener("click", function(){
        state.info[c.key] = c.scraped;
        state.edited[c.key] = true;
        pushInfoToFields(); renderGig();
        row.remove();
        if(!box.querySelector(".conflict")) box.hidden = true;
        gigToast("swapped in the email's " + (FOUND_LABELS[c.key] || c.key) + ".");
      });
      row.appendChild(vals); row.appendChild(btn);
      box.appendChild(row);
    });
  }
  function applyScrape(raw, source){
    raw = String(raw || "");
    if(!raw.trim()){ gigToast("nothing to read yet. paste the email first."); return; }
    var truncated = raw.length > 500000;
    if(truncated) raw = raw.slice(0, 500000);
    state.pasteText = raw;
    var found = parseGigText(raw);
    var applied = [], conflicts = [];
    Object.keys(found).forEach(function(k){
      if(!found[k]) return;
      var current = state.info[k] || "";
      if(current === found[k]) return;
      if(!current && !state.edited[k]){
        state.info[k] = found[k]; applied.push(k);
      } else {
        conflicts.push({ key:k, current:current, scraped:found[k] });
      }
    });
    pushInfoToFields();
    showFound(found);
    renderConflicts(conflicts);
    renderGig();
    var msg;
    if(!Object.keys(found).length)
      msg = "couldn't find gig details in that. fill the boxes in by hand.";
    else if(conflicts.length)
      msg = "read " + source + ". filled " + applied.length +
        (applied.length === 1 ? " box" : " boxes") + ", kept your version of " +
        conflicts.length + " — pick below if the email was right.";
    else
      msg = "read " + source + ". check the boxes — it guesses, you decide.";
    if(truncated) msg += " that text was very long, so only the first part was read.";
    gigToast(msg);
  }
  $id("scrapeBtn").addEventListener("click", function(){
    applyScrape($id("pasteText").value, "it");
  });
  $id("pasteText").addEventListener("paste", function(){
    window.setTimeout(function(){
      applyScrape($id("pasteText").value, "the paste");
    }, 60);
  });
  makeConfirm($id("clearGigBtn"), "tap again to clear it all.", function(){
    var before = { info:Object.assign({}, state.info),
      edited:Object.assign({}, state.edited), pasteText:state.pasteText };
    $id("pasteText").value = "";
    state.pasteText = "";
    INFO_FIELDS.forEach(function(f){ state.info[f] = ""; });
    state.edited = {};
    pushInfoToFields();
    $id("foundRow").innerHTML = "";
    renderConflicts([]);
    renderGig();
    showUndo($id("undoGigBtn"), function(){
      state.info = before.info; state.edited = before.edited;
      state.pasteText = before.pasteText;
      $id("pasteText").value = before.pasteText;
      pushInfoToFields(); renderGig();
      gigToast("gig back as it was.");
    });
    gigToast("cleared. undo is there if that was a mistake.");
  });

  /* files: txt / eml / ics / html as text, docx + pdf best-effort, all on-device */
  function inflate(bytes, format, cap){
    cap = cap || 20000000;
    if(typeof DecompressionStream === "undefined") return Promise.reject(new Error("no inflate"));
    var ds = new DecompressionStream(format);
    var reader = new Blob([bytes]).stream().pipeThrough(ds).getReader();
    var chunks = [], total = 0;
    function step(){
      return reader.read().then(function(r){
        if(r.done){
          var out = new Uint8Array(total), at = 0;
          chunks.forEach(function(c){ out.set(c, at); at += c.length; });
          return out.buffer;
        }
        total += r.value.length;
        if(total > cap){
          try{ reader.cancel(); }catch(e){ /* already done */ }
          throw new Error("inflated past " + Math.round(cap / 1000000) + " mb limit");
        }
        chunks.push(r.value);
        return step();
      });
    }
    return step();
  }
  function docxText(buf){
    var view = new DataView(buf), bytes = new Uint8Array(buf);
    var entries = [];
    for(var i=0;i+30<bytes.length;i++){
      if(view.getUint32(i, true) !== 0x04034b50) continue;
      var method = view.getUint16(i+8, true);
      var compSize = view.getUint32(i+18, true);
      var nameLen = view.getUint16(i+26, true);
      var extraLen = view.getUint16(i+28, true);
      var name = new TextDecoder().decode(bytes.slice(i+30, i+30+nameLen));
      var start = i+30+nameLen+extraLen;
      entries.push({ name:name, method:method, data:bytes.slice(start, start+compSize) });
      if(compSize) i = start + compSize - 1;
    }
    var doc = entries.filter(function(e){ return e.name === "word/document.xml"; })[0];
    if(!doc || !doc.data.length) return Promise.reject(new Error("no document.xml"));
    if(doc.data.length > 10000000) return Promise.reject(new Error("document too big"));
    var raw = doc.method === 8 ? inflate(doc.data, "deflate-raw", 20000000)
            : Promise.resolve(doc.data.buffer);
    return raw.then(function(ab){
      var xml = new TextDecoder().decode(ab);
      return decodeEntities(xml.replace(/<\/w:p>/g, "\n").replace(/<w:tab[^>]*\/>/g, " ")
        .replace(/<[^>]+>/g, ""));
    });
  }
  function pdfText(buf){
    var bytes = new Uint8Array(buf), latin = "";
    for(var i=0;i<bytes.length;i += 8192)
      latin += String.fromCharCode.apply(null, bytes.subarray(i, i+8192));
    var streams = [], re = /stream\r?\n([\s\S]*?)\r?\nendstream/g, m;
    while((m = re.exec(latin)) !== null){
      var s = m[1], arr = new Uint8Array(s.length);
      for(var j=0;j<s.length;j++) arr[j] = s.charCodeAt(j) & 0xff;
      streams.push(arr);
    }
    function stringsFrom(content){
      var out = [], sm, sre = /\((?:\\.|[^\\()])*\)\s*(?:Tj|TJ|'|")/g;
      while((sm = sre.exec(content)) !== null){
        out.push(sm[0].replace(/\s*(?:Tj|TJ|'|")$/,"").slice(1,-1)
          .replace(/\\([()\\])/g,"$1").replace(/\\n/g,"\n"));
      }
      var are = /\[((?:\\.|[^\]])*)\]\s*TJ/g;
      while((sm = are.exec(content)) !== null){
        var parts = sm[1].match(/\((?:\\.|[^\\()])*\)/g) || [];
        out.push(parts.map(function(p){ return p.slice(1,-1).replace(/\\([()\\])/g,"$1"); }).join(""));
      }
      return out.join("\n");
    }
    if(streams.length > 200) streams = streams.slice(0, 200);
    var jobs = streams.map(function(arr){
      if(arr.length > 10000000) return Promise.resolve("");
      return inflate(arr, "deflate", 10000000).then(function(ab){
        return stringsFrom(new TextDecoder("latin1").decode(ab));
      }).catch(function(){ return stringsFrom(new TextDecoder("latin1").decode(arr)); });
    });
    return Promise.all(jobs).then(function(texts){
      var joined = texts.join("\n").trim();
      if(joined.length < 40) throw new Error("no text layer");
      return joined;
    });
  }
  function readFile(file){
    if(!file) return;
    if(file.size > 10000000){
      gigToast("that file is over 10 mb — too big to read safely here. open it, copy the text, paste it in.");
      return;
    }
    var name = (file.name || "").toLowerCase();
    var done = function(text){ $id("pasteText").value = text;
      applyScrape(text, file.name || "the file"); };
    var fail = function(){ gigToast("couldn't read that file here. open it, copy the text, paste it in."); };
    if(/\.docx$/.test(name)) file.arrayBuffer().then(docxText).then(done).catch(fail);
    else if(/\.pdf$/.test(name)) file.arrayBuffer().then(pdfText).then(done).catch(fail);
    else file.text().then(done).catch(fail);
  }
  var fileInput = $id("fileInput");
  $id("fileBtn").addEventListener("click", function(){ fileInput.click(); });
  fileInput.addEventListener("change", function(){
    readFile(fileInput.files[0]); fileInput.value = "";
  });
  var dropBox = $id("dropBox");
  ["dragenter","dragover"].forEach(function(ev){
    dropBox.addEventListener(ev, function(e){ e.preventDefault(); dropBox.classList.add("drag"); });
  });
  ["dragleave","drop"].forEach(function(ev){
    dropBox.addEventListener(ev, function(e){ e.preventDefault(); dropBox.classList.remove("drag"); });
  });
  dropBox.addEventListener("drop", function(e){
    if(e.dataTransfer && e.dataTransfer.files.length) readFile(e.dataTransfer.files[0]);
  });

  /* calendar buttons */
  function downloadIcs(evs){
    var blob = new Blob([buildIcs(evs)], { type:"text/calendar" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "gig.ics";
    document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(function(){ URL.revokeObjectURL(a.href); }, 2000);
  }
  $id("icsBtn").addEventListener("click", function(){
    var evs = calEvents();
    if(!evs.length) return;
    downloadIcs(evs);
    gigToast("download started. check downloads or files for gig.ics, open it, and confirm in your calendar.");
  });
  $id("calBtn").addEventListener("click", function(){
    var evs = calEvents();
    if(!evs.length) return;
    var file = null;
    try{ file = new File([buildIcs(evs)], "gig.ics", { type:"text/calendar" }); }catch(e){ file = null; }
    if(file && navigator.share && navigator.canShare && navigator.canShare({ files:[file] })){
      navigator.share({ files:[file], title:"gig." }).then(function(){
        gigToast("share sheet closed. nothing is in your calendar until you picked it there and confirmed — check it landed.");
      }).catch(function(err){
        if(err && err.name === "AbortError") return;
        downloadIcs(evs);
        gigToast("share sheet said no, so a download started instead. check downloads or files for gig.ics.");
      });
    } else {
      downloadIcs(evs);
      gigToast("download started. check downloads or files for gig.ics, open it, and confirm in your calendar.");
    }
  });

  /* ---------- backup file: export / restore ---------- */
  var pendingRestore = null;
  $id("backupBtn").addEventListener("click", function(){
    var payload = { kind:"gig-bag-backup", version:1, saved:serialise(true) };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type:"application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "gig-bag-backup.json";
    document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(function(){ URL.revokeObjectURL(a.href); }, 2000);
    gigToast("backup download started. check downloads or files for gig-bag-backup.json and keep it somewhere safe.");
  });
  var restoreInput = $id("restoreInput");
  $id("restoreBtn").addEventListener("click", function(){ restoreInput.click(); });
  restoreInput.addEventListener("change", function(){
    var file = restoreInput.files[0];
    restoreInput.value = "";
    if(!file) return;
    if(file.size > 5000000){ gigToast("that backup is over 5 mb. a gig bag backup is small — that is probably the wrong file."); return; }
    file.text().then(function(text){
      var data = JSON.parse(text);
      if(!data || data.kind !== "gig-bag-backup" || !data.saved || data.saved.version !== 1)
        throw new Error("not a gig bag backup");
      pendingRestore = data.saved;
      var btn = $id("restoreConfirmBtn");
      btn.hidden = false;
      btn.textContent = "replace current with backup from " +
        String(data.saved.savedAt || "an unknown date").slice(0, 10) + ".";
      gigToast("backup read. nothing replaced yet — tap the brick button to swap it in, or ignore it to keep the current gig.");
    }).catch(function(){
      pendingRestore = null;
      $id("restoreConfirmBtn").hidden = true;
      gigToast("couldn't read that as a gig bag backup. nothing was changed.");
    });
  });
  $id("restoreConfirmBtn").addEventListener("click", function(){
    if(!pendingRestore) return;
    var before = serialise(true);
    if(!applySaved(pendingRestore)){
      gigToast("that backup did not check out. nothing was changed.");
      return;
    }
    pendingRestore = null;
    $id("restoreConfirmBtn").hidden = true;
    $id("pasteText").value = state.pasteText;
    pushInfoToFields();
    if(typeof depState !== "undefined" && depState && restoredDep){
      stopPlay();
      depState.win = restoredDep.win;
      depState.tracks = restoredDep.tracks;
      depState.tracks.forEach(function(t){ t.id = depState.nextId++; });
      decodedCache = { id:null, buffer:null };
      Array.prototype.forEach.call($id("winChips").children, function(c, i){
        c.setAttribute("aria-pressed", [3,5,10][i] === depState.win ? "true" : "false");
      });
    }
    render();
    showUndo($id("undoGigBtn"), function(){
      applySaved(before);
      $id("pasteText").value = state.pasteText;
      pushInfoToFields();
      if(typeof depState !== "undefined" && depState && restoredDep){
        depState.win = restoredDep.win;
        depState.tracks = restoredDep.tracks;
        depState.tracks.forEach(function(t){ t.id = depState.nextId++; });
      }
      render();
      gigToast("back to the gig you had before the restore.");
    });
    gigToast("backup restored. undo is there if that was the wrong file.");
  });

  /* ---------- soundcheck timer ---------- */
  var STEPS = [
    {at:0,   t:"0:00", head:"plug in.", body:"airplane mode on, dep. open, set loaded. cable into the desk, device on its stand."},
    {at:20,  t:"0:20", head:"backing, loudest bit.", body:"play the loudest chorus you have. let the engineer set the level on that, not on a quiet intro."},
    {at:45,  t:"0:45", head:"voice, gig volume.", body:"sing at the volume you will actually sing at. “check one two” in a mumble sets nothing."},
    {at:70,  t:"1:10", head:"quietest bit over the track.", body:"the soft verse, backing underneath. if the words survive this, the whole set works."},
    {at:95,  t:"1:35", head:"one monitor ask.", body:"voice a bit above the track in the wedge. one clear ask beats five vague ones."},
    {at:110, t:"1:50", head:"lock it down.", body:"photo of the desk settings, cable taped, water placed, setlist on the floor. done."}
  ];
  var stepsEl = $id("steps");
  STEPS.forEach(function(s, i){
    var li = document.createElement("li");
    li.id = "step-" + i;
    var t = document.createElement("span"); t.className="t"; t.textContent = s.t;
    var d = document.createElement("span");
    var b = document.createElement("b"); b.textContent = s.head + " ";
    var bodySpan = document.createElement("span");
    bodySpan.id = "step-body-" + i; bodySpan.textContent = s.body;
    d.appendChild(b); d.appendChild(bodySpan);
    li.appendChild(t); li.appendChild(d);
    stepsEl.appendChild(li);
  });

  var TOTAL = 120, elapsed = state.checkElapsed || 0, ticking = null, lastTick = 0, lastSavedSecond = -1;
  function fmtClock(sec){
    sec = Math.max(0, Math.ceil(sec));
    return Math.floor(sec/60) + ":" + ("0" + (sec%60)).slice(-2);
  }
  function paintTimer(){
    $id("clock").textContent = fmtClock(TOTAL - elapsed);
    state.checkElapsed = elapsed;
    if(Math.floor(elapsed) !== lastSavedSecond){
      lastSavedSecond = Math.floor(elapsed);
      scheduleSave();
    }
    var cur = -1;
    STEPS.forEach(function(s,i){ if(elapsed >= s.at) cur = i; });
    STEPS.forEach(function(s,i){
      $id("step-"+i).className = (i===cur && elapsed>0) ? "on" : "";
    });
    var now = $id("nowLine");
    if(elapsed >= TOTAL){
      now.innerHTML = "<b>that's the check.</b> anything else is tweaking. go and get a drink of water.";
    } else if(cur >= 0 && elapsed > 0){
      now.innerHTML = "";
      var b = document.createElement("b"); b.textContent = STEPS[cur].head + " ";
      now.appendChild(b);
      var bodyEl = $id("step-body-" + cur);
      now.appendChild(document.createTextNode(bodyEl ? bodyEl.textContent : STEPS[cur].body));
    }
  }
  var timerBtn = $id("timerBtn");
  timerBtn.addEventListener("click", function(){
    if(ticking){
      window.clearInterval(ticking); ticking = null;
      timerBtn.textContent = "keep going.";
      return;
    }
    if(elapsed >= TOTAL) elapsed = 0;
    state.checkElapsed = elapsed;
    lastTick = Date.now();
    timerBtn.textContent = "pause.";
    ticking = window.setInterval(function(){
      var nowMs = Date.now();
      elapsed += (nowMs - lastTick)/1000;
      lastTick = nowMs;
      if(elapsed >= TOTAL){
        elapsed = TOTAL;
        window.clearInterval(ticking); ticking = null;
        timerBtn.textContent = "run it again.";
      }
      paintTimer();
    }, 200);
    if(elapsed === 0) elapsed = 0.01;
    paintTimer();
  });
  $id("timerReset").addEventListener("click", function(){
    if(ticking){ window.clearInterval(ticking); ticking = null; }
    elapsed = 0;
    timerBtn.textContent = "start the check.";
    $id("nowLine").innerHTML =
      "<b>ready when you are.</b> device in hand, cable in the other.";
    paintTimer();
  });
  paintTimer();
  if(elapsed > 0 && elapsed < TOTAL) timerBtn.textContent = "keep going.";
  if(elapsed >= TOTAL) timerBtn.textContent = "run it again.";

  /* ---------- dep: listen to the set, find the loud bit ---------- */
  var depState = { tracks:(restoredDep ? restoredDep.tracks : []),
    win:(restoredDep ? restoredDep.win : 5), busy:false, nextId:1 };
  depState.tracks.forEach(function(t){
    t.id = depState.nextId++;
    if(t.blocksMS && t.blocksMS.length) { /* windows recomputed below, once defined */ }
  });
  /* phone-memory limits: decode is the spike, zip inflation the trap */
  var MAX_TRACKS = 30, MAX_FILE_BYTES = 100000000, WARN_FILE_BYTES = 50000000,
      MAX_ZIP_BYTES = 250000000, MAX_ZIP_ENTRIES = 80,
      MAX_TOTAL_UNCOMP = 400000000, MAX_TRACK_SECONDS = 900,
      MAX_SET_SECONDS = 7200;
  function mb(bytes){ return Math.round(bytes / 1000000) + " mb"; }
  var audioCtx = null, playSource = null, playTrackId = null, decodedCache = { id:null, buffer:null };
  var SAY_DEFAULT = "i'll play the loudest chorus first so you can set the level, then sing the quietest bit over it.";
  var STEP1_DEFAULT = "play the loudest chorus you have. let the engineer set the level on that, not on a quiet intro.";

  function depEl(tag, cls, txt){
    var e = document.createElement(tag);
    if(cls) e.className = cls;
    if(txt != null) e.textContent = txt;
    return e;
  }
  function fmtMS(sec){
    sec = Math.max(0, Math.round(sec));
    return Math.floor(sec/60) + ":" + pad2(sec%60);
  }
  function dbOfMs(ms){ return ms > 0 ? Math.max(-90, 10*Math.log10(ms)) : -90; }
  function dbOfPeak(p){ return p > 0 ? Math.max(-90, 20*Math.log10(p)) : -90; }
  function fmtDb(db){ return (db >= -0.05 ? "0.0" : db.toFixed(1)) + " db"; }
  function fmtSigned(db){ return (db > 0 ? "+" : "") + db.toFixed(1) + " db"; }
  function depToast(msg){
    var t = $id("depToast");
    t.textContent = msg;
  }
  function playStatus(msg){ $id("playStatus").textContent = msg || ""; }

  var AUDIO_RE = /\.(mp3|wav|wave|m4a|aac|ogg|oga|flac|aif|aiff)$/i;
  function mimeFor(name){
    var ext = (name.split(".").pop() || "").toLowerCase();
    return { mp3:"audio/mpeg", wav:"audio/wav", wave:"audio/wav", m4a:"audio/mp4",
      aac:"audio/aac", ogg:"audio/ogg", oga:"audio/ogg", flac:"audio/flac",
      aif:"audio/aiff", aiff:"audio/aiff" }[ext] || "audio/*";
  }
  function cleanTitle(name){
    var base = String(name || "untitled").split(/[\\/]/).pop().replace(/\.[^.]+$/, "");
    var num = null, m = base.match(/^\s*(\d{1,2})\s*[-._)]\s*/);
    if(m){ num = +m[1]; base = base.slice(m[0].length); }
    base = base.replace(/_/g, " ").replace(/\s+/g, " ").trim();
    return { title: base || "untitled", num: num };
  }

  function getCtx(){
    if(!audioCtx){
      var AC = window.AudioContext || window.webkitAudioContext;
      if(!AC) return null;
      audioCtx = new AC();
    }
    return audioCtx;
  }
  function decodeBlob(blob){
    var ctx = getCtx();
    if(!ctx) return Promise.reject(new Error("no webaudio"));
    return blob.arrayBuffer().then(function(buf){
      if(buf.byteLength < 16) throw new Error("empty file"); // safari never answers for one
      return new Promise(function(resolve, reject){
        var done = false;
        var ok = function(b){ if(!done){ done = true; resolve(b); } };
        var bad = function(e){ if(!done){ done = true; reject(e || new Error("decode failed")); } };
        try{
          var p = ctx.decodeAudioData(buf, ok, bad);
          if(p && p.then) p.then(ok, bad);
        }catch(e){ bad(e); }
      });
    });
  }

  /* measure one decoded track: 0.1s blocks of mean-square + peak, channel balance, phase */
  function analyseBuffer(buffer, title, num, blob){
    var sr = buffer.sampleRate, len = buffer.length;
    var chUsed = Math.min(2, buffer.numberOfChannels);
    var data = [];
    for(var c = 0; c < chUsed; c++) data.push(buffer.getChannelData(c));
    var blockSize = Math.max(1, Math.round(sr * 0.1));
    var nBlocks = Math.max(1, Math.ceil(len / blockSize));
    var blocksMS = new Float32Array(nBlocks);
    var blocksPeak = new Float32Array(nBlocks);
    var sumL = 0, sumR = 0, sumLR = 0, peak = 0, peakAt = 0;
    for(var b = 0; b < nBlocks; b++){
      var start = b * blockSize, end = Math.min(len, start + blockSize);
      var blockSum = 0, blockPeak = 0, i, l, r, a;
      if(chUsed === 1){
        var d0 = data[0];
        for(i = start; i < end; i++){
          l = d0[i]; blockSum += l*l; sumL += l*l;
          a = l < 0 ? -l : l;
          if(a > blockPeak) blockPeak = a;
          if(a > peak){ peak = a; peakAt = i; }
        }
      } else {
        var dL = data[0], dR = data[1];
        for(i = start; i < end; i++){
          l = dL[i]; r = dR[i];
          blockSum += l*l + r*r; sumL += l*l; sumR += r*r; sumLR += l*r;
          a = l < 0 ? -l : l; if(a > blockPeak) blockPeak = a;
          a = r < 0 ? -r : r; if(a > blockPeak) blockPeak = a;
          if(blockPeak > peak){ peak = blockPeak; peakAt = i; }
        }
      }
      blocksMS[b] = blockSum / ((end - start) * chUsed);
      blocksPeak[b] = blockPeak;
    }
    var thresh = 0.00316; /* -50 dbfs: above this counts as sound, not silence */
    var firstBlock = 0, lastBlock = nBlocks - 1;
    while(firstBlock < nBlocks && blocksPeak[firstBlock] <= thresh) firstBlock++;
    while(lastBlock > firstBlock && blocksPeak[lastBlock] <= thresh) lastBlock--;
    if(firstBlock >= nBlocks){ firstBlock = 0; lastBlock = nBlocks - 1; }
    var activeMS = 0, activeCount = 0;
    for(var k = firstBlock; k <= lastBlock; k++){ activeMS += blocksMS[k]; activeCount++; }
    var track = {
      id: depState.nextId++, title: title, num: num, blob: blob,
      dur: buffer.duration, channels: buffer.numberOfChannels,
      blocksMS: blocksMS, blocksPeak: blocksPeak,
      firstBlock: firstBlock, lastBlock: lastBlock,
      headSilence: firstBlock * 0.1,
      tailSilence: Math.max(0, buffer.duration - (lastBlock + 1) * 0.1),
      peak: peak, peakDb: dbOfPeak(peak), peakAt: peakAt / sr,
      avgDb: dbOfMs(activeCount ? activeMS / activeCount : 0),
      balanceDb: chUsed === 2 ? dbOfMs(sumL / len) - dbOfMs(sumR / len) : 0,
      corr: (chUsed === 2 && sumL > 0 && sumR > 0) ? sumLR / Math.sqrt(sumL * sumR) : 1,
      silentSide: chUsed === 2 && (sumL === 0 || sumR === 0 ||
        Math.abs(dbOfMs(sumL / len) - dbOfMs(sumR / len)) > 18),
      loud: null, quiet: null
    };
    computeWindows(track);
    return track;
  }

  function computeWindows(track){
    if(!track.blocksMS || !track.blocksMS.length) return; /* restored cue summary: keep its times */
    var winBlocks = Math.max(1, Math.round(depState.win / 0.1));
    var n = track.blocksMS.length;
    var starts = Math.max(1, n - winBlocks + 1);
    var winDb = new Float32Array(starts);
    var sum = 0, i;
    for(i = 0; i < Math.min(winBlocks, n); i++) sum += track.blocksMS[i];
    for(i = 0; i < starts; i++){
      if(i > 0){
        sum -= track.blocksMS[i - 1];
        if(i + winBlocks - 1 < n) sum += track.blocksMS[i + winBlocks - 1];
      }
      winDb[i] = dbOfMs(sum / winBlocks);
    }
    var loudStart = 0;
    for(i = 1; i < starts; i++) if(winDb[i] > winDb[loudStart]) loudStart = i;
    function windowPeak(s){
      var p = 0;
      for(var j = s; j < Math.min(n, s + winBlocks); j++)
        if(track.blocksPeak[j] > p) p = track.blocksPeak[j];
      return p;
    }
    function makeWindow(s){
      return { start: s * 0.1, end: Math.min(track.dur, (s + winBlocks) * 0.1),
        db: winDb[s], peakDb: dbOfPeak(windowPeak(s)) };
    }
    track.loud = makeWindow(loudStart);
    /* quietest bit that is still music: inside the sounding part, not a silent gap */
    var quietStart = -1;
    for(i = 0; i < starts; i++){
      if(i < track.firstBlock || i + winBlocks - 1 > track.lastBlock) continue;
      if(winDb[i] < -45 || winDb[i] > track.loud.db - 2) continue;
      if(windowPeak(i) <= 0.01) continue;
      if(quietStart < 0 || winDb[i] < winDb[quietStart]) quietStart = i;
    }
    if(quietStart < 0){
      for(i = 0; i < starts; i++){
        if(i < track.firstBlock || i + winBlocks - 1 > track.lastBlock) continue;
        if(quietStart < 0 || winDb[i] < winDb[quietStart]) quietStart = i;
      }
    }
    track.quiet = makeWindow(quietStart < 0 ? loudStart : quietStart);
  }

  function setStats(){
    var tracks = depState.tracks;
    if(!tracks.length) return null;
    var loudTrack = tracks[0], quietSong = tracks[0], total = 0, topPeak = tracks[0];
    tracks.forEach(function(t){
      total += t.dur;
      if(t.loud.db > loudTrack.loud.db) loudTrack = t;
      if(t.avgDb < quietSong.avgDb) quietSong = t;
      if(t.peakDb > topPeak.peakDb) topPeak = t;
    });
    var avgs = tracks.map(function(t){ return t.avgDb; }).sort(function(a, b){ return a - b; });
    var median = avgs.length % 2 ? avgs[(avgs.length - 1) / 2]
      : (avgs[avgs.length / 2 - 1] + avgs[avgs.length / 2]) / 2;
    var trims = {};
    tracks.forEach(function(t){
      var trim = Math.round((median - t.avgDb) * 2) / 2;
      trims[t.id] = Math.max(-6, Math.min(6, trim));
    });
    return { loudTrack: loudTrack, quietSong: quietSong, total: total,
      topPeak: topPeak, median: median, trims: trims,
      spread: avgs[avgs.length - 1] - avgs[0] };
  }

  function trackFlags(t, trim){
    var flags = [];
    if(t.peakDb >= -0.3) flags.push("peaks at the ceiling (" + fmtDb(t.peakDb) +
      "). no headroom — if the desk adds anything, it clips. turn it down a touch in dep.");
    else if(t.peakDb < -9) flags.push("quiet file, peak only " + fmtDb(t.peakDb) +
      ". the engineer will push the gain up, hiss and all. raising it in dep. is cleaner.");
    if(t.channels === 1) flags.push("mono file. fine, but it will sit in the middle while everything else is wide.");
    else if(t.silentSide) flags.push("one side is silent or near it. check the export — half the track may be missing.");
    else if(Math.abs(t.balanceDb) > 3) flags.push("leans " + (t.balanceDb > 0 ? "left" : "right") +
      " by " + Math.abs(t.balanceDb).toFixed(1) + " db. deliberate, or a mix accident?");
    if(t.channels > 1 && t.corr < 0) flags.push("left and right are fighting (out of phase). summed to mono, parts of this can vanish.");
    if(t.headSilence > 2) flags.push(fmtMS(t.headSilence) + " of silence before it starts. trim it in dep., or count it in so it doesn't feel like a mistake.");
    if(t.tailSilence > 4) flags.push(fmtMS(t.tailSilence) + " of silence at the end. dead air while the room decides whether to clap.");
    if(t.loud.db - t.quiet.db > 16) flags.push("big swing inside the song: loud bit " + fmtDb(t.loud.db) +
      ", quiet bit " + fmtDb(t.quiet.db) + ". the engineer can't set one level that flatters both.");
    if(Math.abs(trim) >= 1) flags.push("sits " + Math.abs(t.avgDb - setStats().median).toFixed(1) +
      " db " + (trim > 0 ? "under" : "over") + " the middle of the set. in dep., " +
      (trim > 0 ? "turn it up " : "turn it down ") + Math.abs(trim).toFixed(1) + " db to sit with the rest" +
      (Math.abs(t.avgDb - setStats().median) > 6.5
        ? " — and even that is capped, so listen before you commit to it." : "."));
    return flags;
  }

  function setWarnings(stats){
    var tracks = depState.tracks, out = [];
    if(stats.spread > 6) out.push("song levels spread over " + stats.spread.toFixed(1) +
      " db from quietest to loudest average. that's a lot of fader-riding for one engineer — the trims on each song below even it out.");
    for(var i = 1; i < tracks.length; i++){
      var jump = tracks[i].avgDb - tracks[i - 1].avgDb;
      if(Math.abs(jump) >= 4) out.push("“" + tracks[i - 1].title + "” into “" + tracks[i].title +
        "” " + (jump > 0 ? "jumps up " : "drops ") + Math.abs(jump).toFixed(1) +
        " db. the room will feel that as a lurch, not a dynamic.");
    }
    /* the real set's slot and talking time are dep.'s own sum, so that one is used and this guess isn't */
    var slot = tracks.some(function(t){ return t.sid; }) ? 0 : { support:20, headline:45, festival:30 }[state.gig];
    if(slot && tracks.length > 1){
      var withGaps = stats.total + 30 * (tracks.length - 1);
      if(withGaps > slot * 60 + 60) out.push("the music alone is " + fmtMS(stats.total) +
        ", about " + fmtMS(withGaps) + " with half-minute gaps. that's over a " + slot +
        "-minute slot before you've said a word. something has to go, or get shorter.");
    }
    var ceiling = tracks.filter(function(t){ return t.peakDb >= -0.3; });
    if(ceiling.length) out.push(ceiling.length + (ceiling.length === 1 ? " track peaks" : " tracks peak") +
      " at the ceiling. set the desk gain on the loud bit below and there's still nowhere for a stray peak to go.");
    var phase = tracks.filter(function(t){ return t.channels > 1 && (t.corr < 0 || t.silentSide); });
    if(phase.length) out.push("check the stereo on: " + phase.map(function(t){ return "“" + t.title + "”"; }).join(", ") +
      ". details on the song cards below.");
    return out;
  }

  function depCueShort(){
    var stats = setStats();
    if(!stats) return "";
    return "soundcheck cue: “" + stats.loudTrack.title + "” from " + fmtMS(stats.loudTrack.loud.start) +
      " is the loudest " + depState.win + " seconds of the set. set the backing level on that.";
  }
  function depCueLines(){
    var stats = setStats();
    if(!stats) return [];
    var lt = stats.loudTrack, qs = stats.quietSong;
    var lines = ["dep. cue sheet.",
      "loudest bit of the set: “" + lt.title + "”, " + fmtMS(lt.loud.start) + "–" + fmtMS(lt.loud.end) +
        " (average " + fmtDb(lt.loud.db) + "fs, peaks " + fmtDb(lt.loud.peakDb) + "fs). set the backing level on this.",
      "quietest song: “" + qs.title + "”, average " + fmtDb(qs.avgDb) + "fs, about " +
        Math.max(0, lt.avgDb - qs.avgDb).toFixed(1) + " db under the loudest song. it may need a push.",
      "set: " + depState.tracks.length + (depState.tracks.length === 1 ? " song" : " songs") +
        ", " + fmtMS(stats.total) + " of music. levels spread " + stats.spread.toFixed(1) + " db.",
      ""];
    depState.tracks.forEach(function(t, i){
      var trim = stats.trims[t.id];
      lines.push((i + 1) + ". " + t.title + " — " + fmtMS(t.dur) +
        ". loud bit " + fmtMS(t.loud.start) + " (" + fmtDb(t.loud.db) + ")" +
        ". quiet bit " + fmtMS(t.quiet.start) + " (" + fmtDb(t.quiet.db) + ")" +
        ". peak " + fmtDb(t.peakDb) + ". average " + fmtDb(t.avgDb) +
        (Math.abs(trim) >= 1 ? ". trim in dep: " + fmtSigned(trim) : "") + ".");
      trackFlags(t, trim).forEach(function(f){ lines.push("   - " + f); });
    });
    var warns = setWarnings(stats);
    if(warns.length){
      lines.push("", "worth knowing.");
      warns.forEach(function(w){ lines.push("- " + w); });
    }
    return lines;
  }

  /* playback: decode the one track again, play just the cue with a short run-up */
  function stopPlay(){
    if(playSource){
      try{ playSource.onended = null; playSource.stop(); }catch(e){ /* already stopped */ }
      playSource = null; playTrackId = null;
    }
    playStatus("");
  }
  function playCue(track, kind){
    if(!track.blob && !track.sid){
      var w = kind === "quiet" ? track.quiet : track.loud;
      playStatus("cue restored from last time — re-add \u201c" + track.title +
        "\u201d to hear it. the " + (kind === "quiet" ? "quiet" : "loud") +
        " bit is at " + fmtMS(w.start) + ".");
      return;
    }
    var ctx = getCtx();
    if(!ctx){ playStatus("this browser won't play audio here. the timecodes still work in dep."); return; }
    stopPlay();
    var win = kind === "quiet" ? track.quiet : track.loud;
    var from = Math.max(0, win.start - 2);
    var dur = Math.min(track.dur - from, depState.win + 4);
    playStatus("loading “" + track.title + "”…");
    var got = (decodedCache.id === track.id && decodedCache.buffer)
      ? Promise.resolve(decodedCache.buffer)
      : (track.sid ? dep.audio(track.sid) : decodeBlob(track.blob)).then(function(buf){
          decodedCache = { id: track.id, buffer: buf };
          return buf;
        });
    got.then(function(buffer){
      if(ctx.state === "suspended") return ctx.resume().then(function(){ return buffer; });
      return buffer;
    }).then(function(buffer){
      var src = ctx.createBufferSource();
      src.buffer = buffer;
      var gain = ctx.createGain(); gain.gain.value = 0.9 * Math.min(1, Math.pow(10, (track.gain || 0) / 20));
      src.connect(gain); gain.connect(ctx.destination);
      playSource = src; playTrackId = track.id;
      src.onended = function(){
        if(playSource === src){ playSource = null; playTrackId = null; playStatus(""); }
      };
      src.start(0, from, dur);
      playStatus("playing the " + (kind === "quiet" ? "quiet" : "loud") + " bit of “" + track.title +
        "” — it lands at " + fmtMS(win.start) + ". " +
        (kind === "quiet" ? "" : "mind your ears, this is the loudest part of the set at near full level."));
    }).catch(function(){
      playStatus("couldn't play that file here. open it in dep. and jump to " + fmtMS(win.start) + ".");
    });
  }

  function drawWave(canvas, track){
    var g = canvas.getContext("2d");
    if(!g) return;
    var W = canvas.width, H = canvas.height, mid = H / 2;
    var styles = getComputedStyle(host);
    var fg = styles.getPropertyValue("--fg").trim() || "#231a15";
    var brick = styles.getPropertyValue("--brick").trim() || "#8a5240";
    g.clearRect(0, 0, W, H);
    var loudX = track.dur ? track.loud.start / track.dur * W : 0;
    var loudW = track.dur ? Math.max(3, (track.loud.end - track.loud.start) / track.dur * W) : 3;
    g.globalAlpha = 0.28; g.fillStyle = brick;
    g.fillRect(loudX, 0, loudW, H);
    g.globalAlpha = 1; g.fillStyle = fg;
    var n = track.blocksPeak.length;
    for(var x = 0; x < W; x++){
      var b0 = Math.floor(x / W * n), b1 = Math.max(b0 + 1, Math.floor((x + 1) / W * n));
      var p = 0;
      for(var b = b0; b < b1 && b < n; b++) if(track.blocksPeak[b] > p) p = track.blocksPeak[b];
      var h = Math.max(2, p * (H - 8));
      g.fillRect(x, mid - h / 2, 1, h);
    }
    g.fillStyle = brick;
    g.fillRect(loudX, 0, 2, H);
  }

  function renderDepSummary(){
    var box = $id("depSummary");
    var arcBox = $id("depArc");
    var warnBox = $id("depWarn");
    if(!box) return;
    box.innerHTML = ""; arcBox.innerHTML = ""; warnBox.innerHTML = "";
    $id("depTrims").innerHTML = "";
    var stats = setStats();
    $id("setBtn").disabled = depState.busy;
    $id("depClearBtn").disabled = !depState.tracks.length || depState.busy;
    $id("cueCopyBtn").disabled = !stats;
    $id("cueDlBtn").disabled = !stats;
    var say = $id("sayLoud");
    var stepBody = $id("step-body-1");
    if(!stats){
      var empty = depEl("div", "loud-card");
      empty.appendChild(depEl("h3", null, "loudest part of the set."));
      empty.appendChild(depEl("div", "song", "nothing loaded yet."));
      empty.appendChild(depEl("p", null,
        "listen to the set and this names the song, the exact timecode and the level — the bit to hand the engineer first."));
      box.appendChild(empty);
      if(say) say.textContent = SAY_DEFAULT;
      if(stepBody) stepBody.textContent = STEP1_DEFAULT;
      return;
    }
    var lt = stats.loudTrack, qs = stats.quietSong;
    var card = depEl("div", "loud-card");
    card.appendChild(depEl("h3", null, "loudest part of the set."));
    card.appendChild(depEl("div", "song", lt.title + "."));
    var cue = depEl("div", "cue");
    cue.appendChild(document.createTextNode("play from "));
    var b = depEl("span", "b", fmtMS(lt.loud.start));
    cue.appendChild(b);
    cue.appendChild(document.createTextNode(" — the loudest " + depState.win +
      " seconds, averaging " + fmtDb(lt.loud.db) + "fs, peaking " + fmtDb(lt.loud.peakDb) + "fs."));
    card.appendChild(cue);
    card.appendChild(depEl("p", null,
      "set the backing level on that and nothing later in the set can surprise the desk. " +
      "quietest song is “" + qs.title + "”, about " + Math.max(0, lt.avgDb - qs.avgDb).toFixed(1) +
      " db under it on average — warn the engineer it may need a push."));
    var acts = depEl("div", "actions");
    var playLoud = depEl("button", "btn solid", "play the loud bit.");
    playLoud.type = "button";
    playLoud.addEventListener("click", function(){ playCue(lt, "loud"); });
    var playQuiet = depEl("button", "btn", "play its quiet bit.");
    playQuiet.type = "button";
    playQuiet.addEventListener("click", function(){ playCue(lt, "quiet"); });
    var stop = depEl("button", "btn", "stop.");
    stop.type = "button";
    stop.addEventListener("click", stopPlay);
    acts.appendChild(playLoud); acts.appendChild(playQuiet); acts.appendChild(stop);
    card.appendChild(acts);
    box.appendChild(card);

    var slot = depState.tracks.some(function(t){ return t.sid; }) ? 0 : { support:20, headline:45, festival:30 }[state.gig];
    var row = depEl("div", "stat-row");
    [[fmtMS(stats.total), "of music" + (depState.tracks.length > 1
        ? ", about " + fmtMS(stats.total + 30 * (depState.tracks.length - 1)) + " with gaps" : "") +
        (slot ? ". slot is " + slot + " min" : "") + "."],
     [stats.spread.toFixed(1) + " db", "between the quietest and loudest song averages."],
     [fmtDb(stats.topPeak.peakDb), "highest peak anywhere, in “" + stats.topPeak.title + "”. 0 is the ceiling."],
     [fmtDb(qs.avgDb), "quietest song average. “" + qs.title + "”."]
    ].forEach(function(pair){
      var s = depEl("div", "stat");
      s.appendChild(depEl("div", "v", pair[0]));
      s.appendChild(depEl("div", "k", pair[1]));
      row.appendChild(s);
    });
    box.appendChild(row);

    /* set arc: average level per song, peak tick, loudest song in brick */
    if(depState.tracks.length > 1){
      var avgs = depState.tracks.map(function(t){ return t.avgDb; });
      var top = Math.max(-6, Math.ceil(Math.max.apply(null, avgs) + 2));
      var bottom = Math.min(-30, Math.floor(Math.min.apply(null, avgs) - 4));
      var arc = depEl("div", "arc");
      arc.setAttribute("role", "img");
      arc.setAttribute("aria-label", "average level of each song in set order. brick bar is the song with the loudest moment.");
      depState.tracks.forEach(function(t, i){
        var col = depEl("div", "col" + (t === lt ? " loudest" : ""));
        col.title = (i + 1) + ". " + t.title + " — average " + fmtDb(t.avgDb) + ", peak " + fmtDb(t.peakDb);
        col.style.cursor = "pointer";
        col.addEventListener("click", function(){
          var target = $id("track-" + t.id);
          if(target) target.scrollIntoView({ behavior: "smooth", block: "center" });
        });
        var wrap = depEl("div", "barwrap");
        var fill = depEl("div", "fill");
        fill.style.height = Math.max(3, (t.avgDb - bottom) / (top - bottom) * 100) + "%";
        var tick = depEl("div", "peak");
        var peakPct = Math.max(0, Math.min(100, (t.peakDb - bottom) / (top - bottom) * 100));
        tick.style.bottom = "calc(" + peakPct + "% - 1px)";
        wrap.appendChild(fill); wrap.appendChild(tick);
        col.appendChild(wrap);
        col.appendChild(depEl("div", "num", String(i + 1)));
        arc.appendChild(col);
      });
      arcBox.appendChild(arc);
      arcBox.appendChild(depEl("p", "arc-note",
        "the shape of the set. bars are each song's average level in order, ticks are peaks, brick is the song holding the loudest moment. tap a bar to jump to that song."));
    }

    var warns = setWarnings(stats);
    var warn = depEl("div", "warn");
    warn.appendChild(depEl("h3", null, "worth knowing."));
    var ul = depEl("ul");
    (warns.length ? warns : ["levels sit together, nothing peaks at the ceiling, no stereo gremlins. this set will soundcheck itself."])
      .forEach(function(w){ ul.appendChild(depEl("li", null, w)); });
    warn.appendChild(ul);
    warnBox.appendChild(warn);

    renderTrims(stats);
    if(say) say.textContent = "i'll play “" + lt.title + "” from " + fmtMS(lt.loud.start) +
      " first — that's the loudest " + depState.win + " seconds of the whole set, set the level on that. " +
      "the quietest song is “" + qs.title + "”, about " + Math.max(0, lt.avgDb - qs.avgDb).toFixed(1) +
      " db under it, so it may need a push.";
    if(stepBody) stepBody.textContent = "in dep., jump to “" + lt.title + "” at " + fmtMS(lt.loud.start) +
      " — the loudest " + depState.win + " seconds of the set. let the engineer set the level on that, not on a quiet intro.";
  }

  function renderDepTracks(){
    var box = $id("depTracks");
    box.innerHTML = "";
    var stats = setStats();
    if(!stats) return;
    depState.tracks.forEach(function(t, i){
      var card = depEl("div", "track");
      card.id = "track-" + t.id;
      var head = depEl("div", "track-head");
      head.appendChild(depEl("span", "no", (i + 1) + "."));
      var titleInput = document.createElement("input");
      titleInput.type = "text"; titleInput.value = t.title;
      titleInput.setAttribute("aria-label", "song " + (i + 1) + " title");
      titleInput.addEventListener("change", function(){
        t.title = titleInput.value.trim() || t.title;
        titleInput.value = t.title;
        renderDepSummary(); scheduleSave();
      });
      head.appendChild(titleInput);
      head.appendChild(depEl("span", "dur", fmtMS(t.dur) + " · " +
        (t.channels === 1 ? "mono" : "stereo")));
      card.appendChild(head);

      var canvas = document.createElement("canvas");
      canvas.width = 900; canvas.height = 116;
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", "waveform of " + t.title +
        ". shaded part is the loudest " + depState.win + " seconds, from " + fmtMS(t.loud.start) + ".");
      card.appendChild(canvas);

      var trim = stats.trims[t.id];
      var statsRow = depEl("div", "track-stats");
      [["loud bit ", fmtMS(t.loud.start) + "–" + fmtMS(t.loud.end) + " · " + fmtDb(t.loud.db)],
       ["quiet bit ", fmtMS(t.quiet.start) + " · " + fmtDb(t.quiet.db)],
       ["peak ", fmtDb(t.peakDb) + " at " + fmtMS(t.peakAt)],
       ["average ", fmtDb(t.avgDb)],
       ["balance ", t.channels === 1 ? "mono" :
         t.silentSide ? "one side silent" :
         Math.abs(t.balanceDb) < 0.5 ? "centred" :
         (t.balanceDb > 0 ? "left +" : "right +") + Math.abs(t.balanceDb).toFixed(1) + " db"],
       ["trim in dep ", Math.abs(trim) < 1 ? "leave it" : fmtSigned(trim)]
      ].forEach(function(pair){
        var s = depEl("span");
        s.appendChild(depEl("b", null, pair[0]));
        s.appendChild(document.createTextNode(pair[1] + "."));
        statsRow.appendChild(s);
      });
      card.appendChild(statsRow);

      var flags = trackFlags(t, trim);
      if(!t.blob && !t.sid) flags.unshift("restored cue. levels and timecodes kept from last time; re-add the file to play it or re-measure it.");
      if(flags.length){
        var ul = depEl("ul", "flags");
        flags.forEach(function(f){ ul.appendChild(depEl("li", null, f)); });
        card.appendChild(ul);
      }

      var acts = depEl("div", "actions");
      function smallBtn(label, fn, disabled){
        var btn = depEl("button", "btn small", label);
        btn.type = "button"; btn.disabled = !!disabled;
        btn.addEventListener("click", fn);
        acts.appendChild(btn);
        return btn;
      }
      smallBtn("play loud bit.", function(){ playCue(t, "loud"); });
      smallBtn("play quiet bit.", function(){ playCue(t, "quiet"); });
      smallBtn("move up.", function(){
        var j = depState.tracks.indexOf(t);
        if(j > 0){ depState.tracks.splice(j, 1); depState.tracks.splice(j - 1, 0, t); renderDep(); }
      }, i === 0);
      smallBtn("move down.", function(){
        var j = depState.tracks.indexOf(t);
        if(j < depState.tracks.length - 1){
          depState.tracks.splice(j, 1); depState.tracks.splice(j + 1, 0, t); renderDep();
        }
      }, i === depState.tracks.length - 1);
      smallBtn("remove.", function(){
        if(playTrackId === t.id) stopPlay();
        depState.tracks = depState.tracks.filter(function(x){ return x !== t; });
        renderDep();
      });
      card.appendChild(acts);
      box.appendChild(card);
      drawWave(canvas, t);
    });
  }
  function renderDep(){ renderDepSummary(); renderDepTracks(); scheduleSave(); }

  /* zip / export pack: read the central directory, pull the audio out, order by any manifest */
  function zipEntries(buf){
    var view = new DataView(buf), bytes = new Uint8Array(buf);
    var eocd = -1;
    for(var i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--){
      if(view.getUint32(i, true) === 0x06054b50){ eocd = i; break; }
    }
    if(eocd < 0) return Promise.reject(new Error("not a zip"));
    var count = view.getUint16(eocd + 10, true);
    if(count > MAX_ZIP_ENTRIES)
      return Promise.reject(new Error("zip has " + count + " entries, over the " + MAX_ZIP_ENTRIES + " limit"));
    var cdOff = view.getUint32(eocd + 16, true);
    var entries = [], pos = cdOff;
    for(var n = 0; n < count && pos + 46 <= bytes.length; n++){
      if(view.getUint32(pos, true) !== 0x02014b50) break;
      var method = view.getUint16(pos + 10, true);
      var compSize = view.getUint32(pos + 20, true);
      var uncompSize = view.getUint32(pos + 24, true);
      var nameLen = view.getUint16(pos + 28, true);
      var extraLen = view.getUint16(pos + 30, true);
      var commentLen = view.getUint16(pos + 32, true);
      var localOff = view.getUint32(pos + 42, true);
      var name = new TextDecoder().decode(bytes.slice(pos + 46, pos + 46 + nameLen));
      entries.push({ name: name, method: method, compSize: compSize, uncompSize: uncompSize, localOff: localOff });
      pos += 46 + nameLen + extraLen + commentLen;
    }
    function entryBytes(entry){
      if(entry.compSize === 0xffffffff || entry.uncompSize === 0xffffffff)
        return Promise.reject(new Error("zip64 not supported"));
      if(entry.uncompSize > MAX_FILE_BYTES)
        return Promise.reject(new Error("entry inflates past " + mb(MAX_FILE_BYTES)));
      var lo = entry.localOff;
      if(lo + 30 > bytes.length || view.getUint32(lo, true) !== 0x04034b50)
        return Promise.reject(new Error("bad zip entry"));
      var ln = view.getUint16(lo + 26, true), le = view.getUint16(lo + 28, true);
      var start = lo + 30 + ln + le;
      if(start + entry.compSize > bytes.length)
        return Promise.reject(new Error("zip entry runs past the end of the file"));
      var data = bytes.slice(start, start + entry.compSize);
      if(entry.method === 0){
        if(data.length > entry.uncompSize && entry.uncompSize > 0)
          return Promise.reject(new Error("zip entry bigger than it claimed"));
        return Promise.resolve(data);
      }
      if(entry.method === 8)
        return inflate(data, "deflate-raw",
          Math.max(1024, entry.uncompSize || MAX_FILE_BYTES))
          .then(function(ab){ return new Uint8Array(ab); });
      return Promise.reject(new Error("zip method " + entry.method));
    }
    var audio = entries.filter(function(e){ return AUDIO_RE.test(e.name) && !/\/$/.test(e.name); });
    if(audio.length > MAX_TRACKS)
      return Promise.reject(new Error("zip holds " + audio.length + " tracks, over the " + MAX_TRACKS + " limit"));
    var totalUncomp = audio.reduce(function(sum, e){ return sum + e.uncompSize; }, 0);
    if(totalUncomp > MAX_TOTAL_UNCOMP)
      return Promise.reject(new Error("zip inflates to " + mb(totalUncomp) + ", over the " + mb(MAX_TOTAL_UNCOMP) + " limit"));
    var bomb = audio.filter(function(e){
      return e.uncompSize > 1000000 && e.uncompSize / Math.max(1, e.compSize) > 120;
    })[0];
    if(bomb) return Promise.reject(new Error("zip entry \u201c" + bomb.name + "\u201d inflates suspiciously far; refused"));
    var manifests = entries.filter(function(e){
      return /\.(json|txt|md)$/i.test(e.name) && e.uncompSize < 2000000;
    });
    var manifestText = Promise.all(manifests.map(function(e){
      return entryBytes(e).then(function(b){ return new TextDecoder().decode(b); })
        .catch(function(){ return ""; });
    })).then(function(texts){ return texts.join("\n").toLowerCase(); });
    return manifestText.then(function(manifest){
      /* one entry at a time: inflating the whole zip at once is how
         a phone tab dies */
      var found = [], chain = Promise.resolve();
      audio.forEach(function(entry, idx){
        chain = chain.then(function(){
          return entryBytes(entry).then(function(b){
            var base = entry.name.split("/").pop().toLowerCase();
            var stem = base.replace(/\.[^.]+$/, "");
            var at = manifest.indexOf(base);
            if(at < 0) at = manifest.indexOf(stem);
            found.push({ name: entry.name, order: at >= 0 ? at : 1e9 + idx,
              blob: new Blob([b], { type: mimeFor(entry.name) }) });
          }).catch(function(){ /* one bad entry does not sink the set */ });
        });
      });
      return chain.then(function(){
        return found.sort(function(a, b){ return a.order - b.order; });
      });
    });
  }

  function expandFile(file){
    var name = file.name || "";
    if(/\.zip$/i.test(name) || file.type === "application/zip"){
      if(file.size > MAX_ZIP_BYTES)
        return Promise.reject(new Error("zip is " + mb(file.size) + ", over the " + mb(MAX_ZIP_BYTES) + " limit"));
      return file.arrayBuffer().then(zipEntries).then(function(found){
        if(!found.length) throw new Error("no audio in zip");
        return found.map(function(f){
          var c = cleanTitle(f.name);
          return { title: c.title, num: c.num, blob: f.blob };
        });
      });
    }
    if(AUDIO_RE.test(name) || /^audio\//.test(file.type || "")){
      if(file.size > MAX_FILE_BYTES)
        return Promise.reject(new Error("over the " + mb(MAX_FILE_BYTES) + " per-track limit"));
      var c = cleanTitle(name);
      return Promise.resolve([{ title: c.title, num: c.num, blob: file }]);
    }
    return Promise.resolve([]);
  }

  function addFiles(files){
    if(depState.busy || !files.length) return;
    if(depState.tracks.length >= MAX_TRACKS){
      depToast("set is full at " + MAX_TRACKS + " tracks. remove some before adding more.");
      return;
    }
    depState.busy = true;
    $id("depAddBtn").disabled = true;
    renderDepSummary();
    var added = [], failed = [], skipped = 0, warnings = [], limitSkipped = 0;
    var setSeconds = depState.tracks.reduce(function(s, t){ return s + t.dur; }, 0);
    var chain = Promise.resolve();
    Array.prototype.forEach.call(files, function(file){
      chain = chain.then(function(){
        depToast("opening " + (file.name || "file") + "…");
        return expandFile(file).then(function(items){
          if(!items.length){ skipped++; return; }
          var inner = Promise.resolve();
          items.forEach(function(item){
            inner = inner.then(function(){
              if(depState.tracks.length + added.length >= MAX_TRACKS){
                limitSkipped++; return;
              }
              if(item.blob.size > MAX_FILE_BYTES){
                failed.push(item.title + " (over the " + mb(MAX_FILE_BYTES) + " limit)");
                return;
              }
              if(item.blob.size > WARN_FILE_BYTES)
                warnings.push("\u201c" + item.title + "\u201d is " + mb(item.blob.size) +
                  " — decoding it may make the phone warm or slow for a bit");
              depToast("listening to \u201c" + item.title + "\u201d\u2026");
              return decodeBlob(item.blob).then(function(buffer){
                if(buffer.duration > MAX_TRACK_SECONDS){
                  failed.push(item.title + " (" + fmtMS(buffer.duration) +
                    ", over the 15-minute per-track limit)");
                  return;
                }
                if(setSeconds + buffer.duration > MAX_SET_SECONDS){
                  limitSkipped++;
                  return;
                }
                setSeconds += buffer.duration;
                added.push(analyseBuffer(buffer, item.title, item.num, item.blob));
              }).catch(function(){ failed.push(item.title); });
            });
          });
          return inner;
        }).catch(function(err){
          failed.push((file.name || "that file") +
            (err && err.message ? " (" + err.message + ")" : ""));
        });
      });
    });
    chain.then(function(){
      depState.busy = false;
      $id("depAddBtn").disabled = false;
      if(added.length && added.every(function(t){ return t.num != null; }))
        added.sort(function(a, b){ return a.num - b.num; });
      depState.tracks = depState.tracks.concat(added);
      renderDep();
      var stats = setStats();
      var msg = added.length
        ? "listened to " + added.length + (added.length === 1 ? " track" : " tracks") +
          ". loudest bit: “" + stats.loudTrack.title + "” at " + fmtMS(stats.loudTrack.loud.start) + "."
        : "nothing added.";
      if(failed.length) msg += " couldn't read: " + failed.join(", ") +
        " — try wav or mp3 versions of those.";
      if(skipped) msg += " skipped " + skipped + (skipped === 1 ? " file" : " files") + " that weren't audio or a zip.";
      if(limitSkipped) msg += " " + limitSkipped + " not added: set limits are " +
        MAX_TRACKS + " tracks and two hours of music.";
      if(warnings.length) msg += " heads up: " + warnings.join("; ") + ".";
      depToast(msg);
      scheduleSave();
    });
  }

  var depInput = $id("depInput");
  $id("depAddBtn").addEventListener("click", function(){ depInput.click(); });
  depInput.addEventListener("change", function(){
    addFiles(depInput.files); depInput.value = "";
  });
  var depDrop = $id("depDrop");
  ["dragenter", "dragover"].forEach(function(ev){
    depDrop.addEventListener(ev, function(e){ e.preventDefault(); depDrop.classList.add("drag"); });
  });
  ["dragleave", "drop"].forEach(function(ev){
    depDrop.addEventListener(ev, function(e){ e.preventDefault(); depDrop.classList.remove("drag"); });
  });
  depDrop.addEventListener("drop", function(e){
    if(e.dataTransfer && e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
  });
  makeConfirm($id("depClearBtn"), "tap again to clear the set.", function(){
    var before = depState.tracks.slice();
    stopPlay();
    depState.tracks = [];
    decodedCache = { id: null, buffer: null };
    renderDep();
    showUndo($id("undoDepBtn"), function(){
      depState.tracks = before;
      renderDep();
      depToast("set back as it was.");
    });
    depToast("set cleared. undo is there if that was a mistake.");
  });

  var winChips = $id("winChips");
  [3, 5, 10].forEach(function(sec){
    var btn = depEl("button", "chip", sec + " seconds.");
    btn.type = "button";
    btn.setAttribute("aria-pressed", depState.win === sec ? "true" : "false");
    btn.addEventListener("click", function(){
      depState.win = sec;
      Array.prototype.forEach.call(winChips.children, function(c){
        c.setAttribute("aria-pressed", c === btn ? "true" : "false");
      });
      depState.tracks.forEach(computeWindows);
      renderDep();
    });
    winChips.appendChild(btn);
  });

  function cueSheetText(){
    var lines = [];
    var info = gigInfoLines();
    if(info.length) lines = lines.concat(info, [""]);
    lines = lines.concat(depCueLines());
    lines.push("", "stage plot: voice x1 (centre), backing L + R, one monitor wedge. three channels total.",
      "in the wedge: voice a bit above the track.");
    return lines.join("\n");
  }
  $id("cueCopyBtn").addEventListener("click", function(){
    var t = $id("cueToast");
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(cueSheetText()).then(
        function(){ t.textContent = "copied. send it to the engineer before you arrive."; },
        function(){ t.textContent = "copy blocked here. use download instead."; });
    } else t.textContent = "copy blocked here. use download instead.";
  });
  $id("cueDlBtn").addEventListener("click", function(){
    var blob = new Blob([cueSheetText()], { type: "text/plain" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "dep-cue-sheet.txt";
    document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(function(){ URL.revokeObjectURL(a.href); }, 2000);
    $id("cueToast").textContent = "download started. check downloads or files for dep-cue-sheet.txt.";
  });

  /* ---------- panic ---------- */
  var PANICS = [
    {id:"silent", title:"no backing sound.", sub:"track playing, room silent.",
     calm:"keep the mic in your hand and smile. silence with confidence reads as a pause.",
     fixes:[
       "device volume. all the way up, then check the mute switch and airplane mode notifications.",
       "dongle seated properly? pull it out, push it back until it clicks. swap to the spare dongle.",
       "is dep. actually playing? look at the screen, not your memory of pressing play.",
       "ask the engineer: “are my two channels unmuted?” half the time, that is the whole fix.",
       "still nothing: backup device, same cable. thirty seconds, no apology needed."],
     buy:"“while that wakes up — i'm dan crane, this next one is called…” talk like a headline act, fix like a roadie."},
    {id:"oneside", title:"backing in one speaker.", sub:"half the track is missing.",
     calm:"the song still works in mono. do not stop the show for stereo.",
     fixes:[
       "one plug of the split cable is half out. push both jacks fully home at the desk end.",
       "swap left and right plugs. if the dead side moves, it is your cable. if it stays, it is their channel.",
       "ask for both channels panned centre until it is sorted. mono backing beats half backing.",
       "adapter pouch: rebuild the run with the spare 3.5mm lead."],
     buy:"finish the song first. fix cables between songs, never during a chorus."},
    {id:"hum", title:"buzz or hum.", sub:"the room is droning along.",
     calm:"hum is a grounding problem, not a you problem. it has a short list of causes.",
     fixes:[
       "unplug the device charger. charging while playing is hum's favourite trick. run on battery.",
       "di box ground-lift switch. flip it and listen.",
       "move the audio cable away from power cables and the extension lead.",
       "swap to the spare xlr. a damaged shield hums exactly like this."],
     buy:"if it is quiet under the music, play through it and fix it in the gap."},
    {id:"feedback", title:"feedback squeal.", sub:"the mic is screaming.",
     calm:"step back from the wedge first. distance fixes more feedback than any knob.",
     fixes:[
       "move. one step back, mic pointed away from the monitor, hand off the mic head — cupping it makes it worse.",
       "point at the wedge, thumb down. the engineer knows. less monitor, problem gone.",
       "if it is the room, not the wedge: angle yourself so the mic is not facing a speaker.",
       "sing slightly across the mic rather than straight down it for the rest of the set."],
     buy:"a quick “the room is singing along” gets a laugh and buys the engineer five seconds."},
    {id:"buried", title:"voice buried.", sub:"track loud, words lost.",
     calm:"the words are the show. everything else can come down.",
     fixes:[
       "ask for the backing down 3db before asking for voice up. down is cleaner than up.",
       "mic closer. two fingers from your mouth, consistently, every line.",
       "in the wedge, voice above track. if you cannot hear yourself, you will push and tire.",
       "check you are on the loud part of the mic — sing across it and the level drops away."],
     buy:"between songs, one sentence to the desk: “words over track, please.” they will ride it from there."},
    {id:"dead", title:"device dies or freezes.", sub:"screen black, heart loud.",
     calm:"this is why the backup device is in the bag, loaded and charged.",
     fixes:[
       "backup device out, cable swapped, same song if you can, next song if you cannot.",
       "while it loads, talk. tell them what the next song is about. nobody minds.",
       "if both devices are dead: one song with just voice and the room clapping the beat. it has worked for a century.",
       "afterwards: find out why before the next gig. battery, heat or storage — it is always one of three."],
     buy:"“technology. anyway.” then sing. the room is on your side the second you do not panic."},
    {id:"forgot", title:"forgot a cable.", sub:"the split lead is at home.",
     calm:"every venue has a drawer of cables and a person who knows where it is.",
     fixes:[
       "ask the engineer and the other acts, in that order. someone has a 3.5mm lead.",
       "single jack lead into one channel, panned centre. mono tonight, fine tonight.",
       "adapter pouch earns its keep: rca and xlr adapters cover most desks.",
       "bluetooth to the pa is the last resort, not the first. latency will fight your timing all set."],
     buy:"write it on the setlist in marker so tonight-you tells tomorrow-you. then add it to this bag list permanently."},
    {id:"late", title:"running late.", sub:"five minutes to stage.",
     calm:"a short calm check beats a long panicked one. cut to the essentials.",
     fixes:[
       "plug in, airplane mode, loudest chorus for level. that is the soundcheck now.",
       "voice over it once, gig volume, one monitor ask: voice above track.",
       "setlist on the floor, water down, cable taped if there is tape, walked-around if there is not.",
       "skip the merch table setup until after. songs first, always."],
     buy:"walk on like you have been there for hours. the audience believes whatever you believe."}
  ];
  var grid = $id("panicGrid");
  var fixBox = $id("fixBox");
  function showPanic(p){
    state.panicId = p.id;
    scheduleSave();
    Array.prototype.forEach.call(grid.children, function(btn){
      btn.setAttribute("aria-pressed", btn.dataset.id===p.id ? "true" : "false");
    });
    fixBox.innerHTML = "";
    var h = document.createElement("h3"); h.textContent = p.title;
    var calm = document.createElement("p"); calm.className="calm"; calm.textContent = p.calm;
    var ol = document.createElement("ol");
    p.fixes.forEach(function(f){
      var li = document.createElement("li"); li.textContent = f; ol.appendChild(li);
    });
    var buy = document.createElement("p"); buy.className="buy";
    var b = document.createElement("b"); b.textContent = "buying time. ";
    buy.appendChild(b); buy.appendChild(document.createTextNode(p.buy));
    fixBox.appendChild(h); fixBox.appendChild(calm); fixBox.appendChild(ol); fixBox.appendChild(buy);
  }
  PANICS.forEach(function(p){
    var btn = document.createElement("button");
    btn.type = "button"; btn.className = "panic-btn"; btn.dataset.id = p.id;
    btn.setAttribute("aria-pressed", "false");
    btn.appendChild(document.createTextNode(p.title));
    var sm = document.createElement("small"); sm.textContent = p.sub;
    btn.appendChild(sm);
    btn.addEventListener("click", function(){ showPanic(p); });
    grid.appendChild(btn);
  });
  showPanic(PANICS.filter(function(p){ return p.id === state.panicId; })[0] || PANICS[0]);

  /* ---------- inside dep.: the real set, and levels written back only when you say so ---------- */
  /* a track is measured from its file, then moved by the level dep. plays it at (the loudness evening plus its own level) */
  function setGain(t, gain){
    var d = gain - (t.gain || 0); if(Math.abs(d) < 0.01) return false;
    var a = Math.pow(10, d / 20), p = a * a, i;
    for(i = 0; i < t.blocksMS.length; i++){ t.blocksMS[i] *= p; t.blocksPeak[i] *= a; }
    t.peak *= a; t.peakDb = Math.max(-90, t.peakDb + d); t.avgDb = Math.max(-90, t.avgDb + d);
    [t.loud, t.quiet].forEach(function(w, k){
      if(w && !(k && w === t.loud)){ w.db = Math.max(-90, w.db + d); w.peakDb = Math.max(-90, w.peakDb + d); }
    });
    t.gain = gain; computeWindows(t);
    return true;
  }
  function setToast(msg){ $id("setToast").textContent = msg; }
  function setLine(){
    var its = dep.items(), here = depState.tracks.filter(function(t){ return t.sid; }),
      same = here.length === its.length && here.length === depState.tracks.length && its.every(function(s){ return here.some(function(t){ return t.sid === s.id; }); });
    $id("setLine").textContent = !its.length ? "no songs in the set yet. add some in the set list."
      : its.length + (its.length === 1 ? " song" : " songs") + " in " + dep.setName() + ". " + (same ? "all listened to." : here.length ? "the set has changed since this listened." : "not listened to yet.");
    $id("setBtn").textContent = same ? "listen again." : "listen to the set.";
    $id("setBtn").disabled = !its.length || depState.busy;
  }
  function listenToSet(){
    var its = dep.items(); if(depState.busy || !its.length) return;
    var over = Math.max(0, its.length - MAX_TRACKS); its = its.slice(0, MAX_TRACKS);
    depState.busy = true; stopPlay(); renderDepSummary();
    var out = [], bad = [], chain = Promise.resolve();
    its.forEach(function(s, i){
      chain = chain.then(function(){
        setToast("listening to \u201c" + s.name + "\u201d. " + (i + 1) + " of " + its.length + ".");
        return dep.audio(s.id).then(function(buffer){
          if(buffer.duration > MAX_TRACK_SECONDS){ bad.push(s.name + " (over 15 minutes)"); return; }
          var t = analyseBuffer(buffer, s.name, null, null); t.sid = s.id; setGain(t, dep.gain(s.id)); out.push(t);
        }).catch(function(){ bad.push(s.name + " (its audio wouldn't open)"); });
      });
    });
    chain.then(function(){
      depState.busy = false;
      if(out.length){ depState.tracks = out; decodedCache = { id:null, buffer:null }; }
      renderDep(); setLine();
      var quiet = out.filter(function(t){ return t.peakDb <= -60; }).map(function(t){ return t.title; }), st = setStats();
      setToast((out.length ? "listened to " + out.length + (out.length === 1 ? " song" : " songs") + ". loudest bit: \u201c" + st.loudTrack.title + "\u201d at " + fmtMS(st.loudTrack.loud.start) + "." : "nothing could be listened to.") +
        (quiet.length ? " silent, or as good as: " + quiet.join(", ") + "." : "") + (bad.length ? " left out: " + bad.join(", ") + "." : "") + (over ? " the first " + MAX_TRACKS + " only." : ""));
    });
  }
  $id("setBtn").addEventListener("click", listenToSet);
  var UNDO_KEY = "gig-bag:trims", trimsOpen = false;
  function lastTrims(){ try{ var u = JSON.parse(window.localStorage.getItem(UNDO_KEY) || "null"); return u && Array.isArray(u.was) && u.was.length ? u : null; }catch(e){ return null; } }
  function trimPlan(stats){
    return depState.tracks.filter(function(t){ return t.sid && dep.has(t.sid) && t.peakDb > -60 && Math.abs(stats.trims[t.id]) >= 1; })
      .map(function(t){ var now = dep.trim(t.sid), to = Math.max(-12, Math.min(12, now + stats.trims[t.id])); return { sid:t.sid, title:t.title, now:now, to:to }; })
      .filter(function(r){ return r.now !== r.to; });
  }
  function renderTrims(stats){
    var box = $id("depTrims"), plan = trimPlan(stats), undo = lastTrims();
    box.innerHTML = "";
    if(!depState.tracks.some(function(t){ return t.sid; }) || (!plan.length && !undo)) return;
    var card = depEl("div", "connect"); card.style.marginTop = "22px";
    card.appendChild(depEl("h3", null, "suggested levels."));
    card.appendChild(depEl("p", null, plan.length ? plan.length + (plan.length === 1 ? " song sits" : " songs sit") + " away from the rest. nothing changes until you say so. it only moves each song's level on the little desk." : "the songs sit together. nothing to change."));
    var acts = depEl("div", "actions"); acts.style.marginTop = "0";
    function btn(label, cls, fn){ var b = depEl("button", cls, label); b.type = "button"; b.addEventListener("click", fn); acts.appendChild(b); return b; }
    if(plan.length && trimsOpen){
      var ticks = [];
      plan.forEach(function(r){
        var l = depEl("label"); l.style.cssText = "display:flex;gap:12px;align-items:center;min-height:44px";
        var c = depEl("input"); c.type = "checkbox"; c.checked = true; c.style.cssText = "width:22px;height:22px;accent-color:#8a5240;flex:0 0 auto"; ticks.push(c);
        l.appendChild(c); l.appendChild(depEl("span", null, r.title + ". now " + fmtSigned(r.now) + ", would be " + fmtSigned(r.to) + ".")); card.appendChild(l);
      });
      btn("set these levels.", "btn solid", function(){
        var go = plan.filter(function(r, i){ return ticks[i].checked; }); if(!go.length){ setToast("none ticked. nothing changed."); return; }
        var was = go.map(function(r){ return { sid:r.sid, now:r.now, to:r.to }; });
        try{ window.localStorage.setItem(UNDO_KEY, JSON.stringify({ at:Date.now(), was:was })); }catch(e){ setToast("this device wouldn't keep the old levels, so nothing was changed."); return; }
        dep.setTrims(go.map(function(r){ return { id:r.sid, trim:r.to }; })).then(function(ok){ trimsOpen = false; levels(); setToast(ok ? go.length + (go.length === 1 ? " level" : " levels") + " set on the little desk. undo is there." : "changed for now, but this device couldn't save it."); });
      });
      btn("leave them.", "btn", function(){ trimsOpen = false; renderDepSummary(); });
    } else if(plan.length) btn("see them.", "btn", function(){ trimsOpen = true; renderDepSummary(); });
    if(undo && !trimsOpen) btn("undo the last levels.", "btn", function(){
      var back = undo.was.filter(function(r){ return dep.has(r.sid) && Math.abs(dep.trim(r.sid) - r.to) < 0.01; }), left = undo.was.length - back.length;
      dep.setTrims(back.map(function(r){ return { id:r.sid, trim:r.now }; })).then(function(){
        try{ window.localStorage.removeItem(UNDO_KEY); }catch(e){ /* it can be undone again, to the same place */ }
        levels(); setToast((back.length ? back.length + (back.length === 1 ? " level" : " levels") + " back where they were." : "nothing to put back.") + (left ? " " + left + " left alone: you've changed " + (left === 1 ? "it" : "them") + " since." : ""));
      });
    });
    card.appendChild(acts); box.appendChild(card);
  }
  /* levels may have moved on the little desk, and songs may have been renamed or deleted, since this was last open */
  function levels(){
    depState.tracks = depState.tracks.filter(function(t){ return !t.sid || dep.has(t.sid); });
    depState.tracks.forEach(function(t){ if(t.sid){ setGain(t, dep.gain(t.sid)); t.title = dep.name(t.sid); } });
    renderDep(); setLine();
  }
  Array.prototype.forEach.call(root.querySelectorAll("nav.tabs a"), function(a){
    a.addEventListener("click", function(e){ e.preventDefault(); var s = $id(a.getAttribute("href").slice(1)); s.scrollIntoView({ behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); });
  });
  function render(){ renderControls(); renderBag(); renderGig(); renderDepSummary(); }
  depState.tracks.forEach(function(t){
    if(t.blocksMS && t.blocksMS.length) computeWindows(t);
  });
  $id("pasteText").value = state.pasteText || "";
  pushInfoToFields();
  render();
  renderDepTracks();
  if(restoreWarning) saveNote(restoreWarning);
  else if(state.info.venue || depState.tracks.length || Object.keys(state.packed).length)
    saveNote("restored from this device. gig, bag, check, panic and cue are as you left them.");
  setLine();
  return {
    enter:levels,
    leave:function(){ stopPlay(); saveNow(); },
    listen:listenToSet,
    /* a gig from a song pack: only when asked, never over a box you've corrected without saying */
    put:function(info){ INFO_FIELDS.forEach(function(f){ if(info[f]) state.info[f] = info[f]; }); pushInfoToFields(); renderGig(); saveNow(); },
    parse:parseGigText, ics:function(){ return buildIcs(calEvents()); }
  };
};
})();
