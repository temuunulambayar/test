// Malt App-Symbole und iPhone-/iPad-Startbilder nach app/. Nur nötig, wenn sich das Aussehen ändern soll.
// Voraussetzung: `npm start` läuft und Playwright ist installiert.  node tools/appart.cjs [icons]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), out = path.join(__dirname, '../app');
// Breite, Höhe (Punkte, hochkant), Pixeldichte
const SCREENS = [[375, 667, 2], [375, 812, 3], [390, 844, 3], [393, 852, 3], [402, 874, 3], [414, 736, 3], [414, 896, 2], [414, 896, 3], [420, 912, 3], [428, 926, 3], [430, 932, 3], [440, 956, 3], [744, 1133, 2], [768, 1024, 2], [810, 1080, 2], [820, 1180, 2], [834, 1112, 2], [834, 1194, 2], [834, 1210, 2], [1024, 1366, 2], [1032, 1376, 2]];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] }), p = await b.newPage({ viewport: { width: 1400, height: 800 } });
  await p.goto('http://localhost:5173/'); await p.waitForFunction(() => window.__game?.state === 'menu', null, { timeout: 60000 });
  const paint = (sp, mouth) => p.evaluate(async ([sp, mouth]) => { const S = __game.scene, put = S.putFish, c = document.createElement('canvas'); c.style.cssText = 'position:fixed;left:0;top:0;width:640px'; document.body.append(c); S.putFish = function (o) { return put.call(this, o.L > 1.5 && o.L < 1.7 ? { ...o, mouth } : o); }; S.thumb(c, { sp, skin: 0, big: 1 }); while (S.thumbs.length) await new Promise((r) => requestAnimationFrame(r)); S.putFish = put; return c.toDataURL(); }, [sp, mouth]);
  const fish = await paint('clown', 0.95), prey = await paint('guppy', 0);
  const logo = await p.evaluate(async () => { const f = await fetch('/index.html').then((r) => r.text()), css = await fetch('/css/style.css').then((r) => r.text()); return { svg: f.match(/<svg width="0"[\s\S]*?<\/defs><\/svg>|<svg width="0"[\s\S]*?<\/svg>/)[0], font: css.match(/@font-face \{ font-family: Kanit;.*?\}/)[0].replace('../assets', '/assets') }; });
  // f = Größe des Fisches; beim maskierbaren Symbol muss alles in den inneren Kreis passen
  const icon = (s, f, round) => `<style>body{margin:0;background:transparent}</style><svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 512 512"><defs>
    <radialGradient id="w" cx=".5" cy=".08" r="1.05"><stop offset="0" stop-color="#9dfff2"/><stop offset=".28" stop-color="#1fc4ee"/><stop offset=".62" stop-color="#2a4fe0"/><stop offset="1" stop-color="#1a0b66"/></radialGradient>
    <linearGradient id="r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <radialGradient id="g"><stop offset="0" stop-color="#c8fff8" stop-opacity=".75"/><stop offset="1" stop-color="#c8fff8" stop-opacity="0"/></radialGradient>
    <radialGradient id="b" cx=".35" cy=".3"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".3" stop-color="#fff" stop-opacity=".12"/><stop offset=".8" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity=".8"/></radialGradient>
    <clipPath id="c"><rect width="512" height="512" rx="${round ? 112 : 0}"/></clipPath></defs><g clip-path="url(#c)">
    <rect width="512" height="512" fill="url(#w)"/><path d="M190-20L40 420h110L235-20zM262-20l10 470h95L300-20zM330-20l150 380 70-60L375-20z" fill="url(#r)" opacity=".6"/>
    <ellipse cx="256" cy="262" rx="235" ry="190" fill="url(#g)"/>
    <path d="M0 512V420q60-40 120-14t130-6 140 6 122-22V512z" fill="#1b0f6e" opacity=".75"/><path d="M0 512V462q80-34 170-10t190-6 152-10V512z" fill="#0f0747"/>
    <g transform="translate(256 256) scale(${f / 540})"><image href="${prey}" x="112" y="-150" width="150" height="75" transform="rotate(-20 187 -112)" style="filter:saturate(1.3) drop-shadow(0 6px 6px rgba(8,4,70,.5))"/>
    <image href="${fish}" x="-292" y="-122" width="540" height="270" transform="rotate(-17 -22 13)" style="filter:saturate(1.2) brightness(1.08) drop-shadow(0 12px 12px rgba(8,4,70,.55))"/>
    <circle cx="84" cy="-196" r="20" fill="url(#b)"/><circle cx="48" cy="-226" r="11" fill="url(#b)"/></g></g></svg>`;
  const shot = async (w, h, html, file, clear) => { await p.setViewportSize({ width: w, height: h }); await p.setContent(html); await p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode())); }); await p.waitForTimeout(60); await p.screenshot({ path: path.join(out, file), omitBackground: !!clear }); };
  await shot(512, 512, icon(512, 560, true), 'icons/icon-512.png', 1); await shot(192, 192, icon(192, 560, true), 'icons/icon-192.png', 1); await shot(48, 48, icon(48, 580, true), 'icons/icon-48.png', 1);
  await shot(512, 512, icon(512, 430), 'icons/maskable-512.png'); await shot(192, 192, icon(192, 430), 'icons/maskable-192.png'); await shot(180, 180, icon(180, 545), 'icons/apple-180.png');
  // Startbilder: gleicher Hintergrund und gleiches Logo wie der Ladebildschirm, damit der Übergang nahtlos wirkt
  if (process.argv[2] === 'icons') return b.close();
  const links = []; for (const [w, h, d] of SCREENS) for (const land of [0, 1]) {
    const W = (land ? h : w) * d, H = (land ? w : h) * d, f = `splash/${W}x${H}.png`, L = Math.min(W * 0.72, H * 0.9);
    await shot(W, H, `<style>${logo.font} body{margin:0;height:${H}px;display:grid;place-content:center;justify-items:center;background:linear-gradient(#4fe3f0,#17a6e0 32%,#2a36c0 68%,#160b56)} .l{width:${L}px;height:auto;overflow:visible} span{font:italic 800 ${L * 0.052}px Kanit;color:#fff;margin-top:${L * 0.01}px}</style>${logo.svg}<svg class="l" viewBox="0 0 361 126"><use href="#logo"/></svg><span>Evolution of the Ocean</span>`, f);
    links.push(`<link rel="apple-touch-startup-image" media="(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${d}) and (orientation: ${land ? 'landscape' : 'portrait'})" href="${f}">`); }
  fs.writeFileSync(path.join(out, 'splash.html'), links.join('\n') + '\n'); await b.close();
  // Farbpalette statt Vollfarbe: rund 35 statt 250 KB je Bild (braucht Python mit Pillow; sonst bleiben die Bilder größer)
  require('child_process').spawnSync('python3', ['-c', "import sys\nfrom PIL import Image\nfor f in sys.argv[1:]: Image.open(f).convert('RGB').quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(f, optimize=True)", ...fs.readdirSync(path.join(out, 'splash')).map((f) => path.join(out, 'splash', f))], { stdio: 'inherit' }); console.log(links.length + ' Startbilder, 6 Symbole');
})();
