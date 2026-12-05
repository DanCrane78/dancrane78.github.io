// Visit counter: GoatCounter. No cookies and nothing personal is stored; it counts page opens only.
// Dashboard: https://dancrane78.goatcounter.com. If the account uses another name, change CODE.
(function () {
  var CODE = 'dancrane78';
  if (location.protocol === 'file:' || /^(localhost|127\.|0\.0\.0\.0)/.test(location.hostname)) return;
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://gc.zgo.at/count.js';
  s.setAttribute('data-goatcounter', 'https://' + CODE + '.goatcounter.com/count');
  document.head.appendChild(s);
})();
