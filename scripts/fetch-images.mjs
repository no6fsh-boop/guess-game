// Downloads one Wikipedia lead image per question into the app assets.
// Runs inside GitHub Actions (needs internet). Usage: node scripts/fetch-images.mjs
import fs from 'node:fs';
const UA = 'LamhaGameBuild/1.0 (https://github.com/no6fsh-boop/guess-game)';
const out = 'app/src/main/assets/img';
fs.mkdirSync(out, { recursive: true });
const rows = fs.readFileSync('data/questions.tsv', 'utf8').trim().split('\n').map(l => l.split('\t'));
const list = [], missing = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url) {
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(20000) }); if (r.ok) return r; console.log(r.status, url); if (r.status === 404 || r.status === 400) return null; } catch (e) {}
    await sleep(1500 * (i + 1));
  }
  return null;
}
for (const [i, [a, l, t]] of rows.entries()) {
  const [lang, page] = t.includes(':') ? t.split(':') : ['en', t];
  const r = await get(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${page}`);
  const j = r && await r.json();
  let src = j?.thumbnail?.source, w = j?.originalimage?.width || 0;
  if (!src) { missing.push(t); continue; }
  if (w > 960) src = src.replace(/\/\d+px-/, '/960px-');
  else if (j.originalimage && !/\.svg$/i.test(j.originalimage.source)) src = j.originalimage.source;
  const img = await get(src) || await get(j.thumbnail.source);
  if (!img) { missing.push(t); continue; }
  const ext = (img.headers.get('content-type') || '').includes('png') ? 'png' : 'jpg';
  const name = `q${i}.${ext}`;
  fs.writeFileSync(`${out}/${name}`, Buffer.from(await img.arrayBuffer()));
  list.push({ a, l, img: 'img/' + name });
  console.log(i, t, 'ok');
  await sleep(150);
}
fs.writeFileSync('app/src/main/assets/questions.js', 'window.Q=' + JSON.stringify(list) + ';\n');
console.log(`OK ${list.length}/${rows.length}`);
if (missing.length) console.log('MISSING: ' + missing.join(', '));
if (list.length < 30) process.exit(1);
