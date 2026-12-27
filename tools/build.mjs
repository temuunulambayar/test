// Packt alles in eine einzige HTML-Datei (dist/fish-io.html), die ohne Server per Doppelklick läuft.
// Bewusst winzig: Jedes ES-Modul wird zu einer Funktion, Schriften werden eingebettet. Nichts wird minifiziert.
import { readFileSync as read, writeFileSync, mkdirSync, cpSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve, relative } from 'node:path';
const root = resolve(import.meta.dirname, '..'), IMP = /^import\s+(?:(\{[^}]*\})|\*\s+as\s+(\w+))\s+from\s+'([^']+)';/gm, mods = new Map(), order = [];
const visit = (file, stack = []) => {
  if (stack.includes(file)) throw new Error('Zirkulärer Import: ' + [...stack, file].map((f) => relative(root, f)).join(' → ')); if (mods.has(file)) return;
  const src = read(file, 'utf8'), m = { file, src, need: new Set() }; mods.set(file, m); for (const [, , , p] of src.matchAll(IMP)) visit(resolve(dirname(file), p), [...stack, file]); m.i = order.push(m) - 1;
};
visit(resolve(root, 'src/main.js'));
for (const m of order) for (const [, names, star, p] of m.src.matchAll(IMP)) { const t = mods.get(resolve(dirname(m.file), p)); if (star) for (const [, n] of t.src.matchAll(/^export (?:const|let|function|class|async function)\s+(\w+)/gm)) t.need.add(n); else for (const n of names.slice(1, -1).split(',')) if (n.trim()) t.need.add(n.trim().split(/\s+as\s+/)[0]); }
const js = order.map((m) => { const body = m.src.replace(IMP, (_, names, star, p) => { const id = 'M' + mods.get(resolve(dirname(m.file), p)).i; return star ? `const ${star} = ${id};` : `const ${names.replace(/\s+as\s+/g, ': ')} = ${id};`; }).replace(/^export \{[^}]*\};?$/gm, '').replace(/^export (?=const|let|function|class|async)/gm, ''); if (/^(import|export)\s/m.test(body)) throw new Error('Nicht umgesetzt in ' + m.file); return `// ─── ${relative(root, m.file)}\nconst M${m.i} = (() => {\n${body}\nreturn { ${[...m.need].join(', ')} };\n})();`; }).join('\n\n');
const css = read(resolve(root, 'css/style.css'), 'utf8').replace(/url\(\.\.\/(assets\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${read(resolve(root, f)).toString('base64')})`);
const html = read(resolve(root, 'index.html'), 'utf8').replace('<link rel="stylesheet" href="css/style.css">', () => `<style>\n${css}</style>`).replace('<script type="module" src="src/main.js"></script>', () => `<script type="module">\n${js.replace(/<\/script/g, '<\\/script')}\n</script>`);
mkdirSync(resolve(root, 'dist'), { recursive: true }); writeFileSync(resolve(root, 'dist/fish-io.html'), html); console.log(`dist/fish-io.html · ${order.length} Module · ${(html.length / 1024).toFixed(0)} KB`);

// App-Fassung für einen Webserver (z. B. GitHub Pages, Ordner /docs): dieselbe Datei plus Symbol, Startbilder und Offline-Modus
const app = resolve(root, 'app'), docs = resolve(root, 'docs'), head = `<meta name="description" content="Vom winzigen Fisch zum Apex Predator: 2D-Unterwasser-Survival-Spiel im Browser.">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" sizes="48x48" href="icons/icon-48.png">
<link rel="apple-touch-icon" href="icons/apple-180.png">
<meta name="apple-mobile-web-app-title" content="FISH.IO">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
${read(resolve(app, 'splash.html'), 'utf8')}`, tail = `<script>if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => r.update()).catch(() => {}));</script>\n`;
const page = html.replace(/<meta name="claude:search"[^>]*>\n/, '').replace('</head>', () => head + '</head>').replace(/<\/body>\s*<\/html>\s*$/, () => tail + '</body>\n</html>\n'), manifest = read(resolve(app, 'manifest.webmanifest'), 'utf8'), sw = read(resolve(app, 'sw.js'), 'utf8');
if (!sw.includes("'fishio-__VERSION__'") || !page.includes('sw.js') || !page.includes('manifest.webmanifest')) throw new Error('App-Teile fehlen in der Seite');
for (const d of ['icons', 'splash']) cpSync(resolve(app, d), resolve(docs, d), { recursive: true });
const hash = createHash('sha256').update(page).update(manifest).update(sw); for (const f of readdirSync(resolve(app, 'icons')).sort()) hash.update(read(resolve(app, 'icons', f)));
const version = hash.digest('hex').slice(0, 12); for (const [f, t] of [['index.html', page], ['manifest.webmanifest', manifest], ['sw.js', sw.replace("'fishio-__VERSION__'", `'fishio-${version}'`)], ['.nojekyll', '']]) writeFileSync(resolve(docs, f), t);
console.log(`docs/ · App-Fassung ${version}`);
