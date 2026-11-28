// Capture d'écran du jeu dans Chromium (vérification visuelle)
const { chromium } = require('playwright');
(async () => {
  const [url, out, actions] = [process.argv[2], process.argv[3], process.argv[4] || ''];
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: +(process.env.W || 1280), height: +(process.env.H || 720) }, deviceScaleFactor: 1 });
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
  await p.goto(url);
  await p.waitForTimeout(2600);
  for (const a of actions.split(';').filter(Boolean)) {
    const i = a.indexOf('='); const k = a.slice(0, i), v = a.slice(i + 1);
    if (k === 'click') await p.click(v);
    else if (k === 'wait') await p.waitForTimeout(+v);
    else if (k === 'hold') { await p.keyboard.down('Space'); await p.waitForTimeout(+v); await p.keyboard.up('Space'); }
    else if (k === 'eval') await p.evaluate(v);
    else if (k === 'bot') await p.evaluate(() => setInterval(() => { const g = NM.game; if (g.state === 'ready') g.state = 'play'; g.hold = NM.botInput(g.bike, g.track); }, 8));
    else if (k === 'shot') await p.screenshot({ path: v });
  }
  await p.screenshot({ path: out });
  console.log(errs.join('\n') || 'aucune erreur');
  await b.close();
})();
