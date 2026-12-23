// Full site: sync data, build the app, then export the original research tools under /research.
import { execFileSync } from 'node:child_process';
import { rm, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { UPSTREAM } from '../src/lib/feeds.js';
const web = path.resolve(import.meta.dirname, '..'), root = path.resolve(web, '..'), dist = path.join(web, 'dist'), research = path.join(dist, 'research');
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: ['ignore', 'ignore', 'inherit'] });
run(process.execPath, ['scripts/sync.mjs'], web);
run(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--logLevel', 'warn'], web);
// The exporter validates every dataset and model hash and refuses to write if anything is off.
run('python', ['scripts/build_pages.py', '--output', research], root);
for (const page of ['index.html', 'ftb-scout.html']) {
  const file = path.join(research, page), html = await readFile(file, 'utf8'), marker = 'window.__FTB_HOSTING__ = {';
  if (html.split(marker).length !== 2) throw Error('Hosting marker changed in ' + page);
  await writeFile(file, html.replace(/<script[^>]*scout_music\.js[^>]*><\/script>/, '').replace(marker, marker + '"seasonUrl": ' + JSON.stringify(UPSTREAM + 'data/seasons/2026-27.json') + ', '));
}
// The background tunes belong to other rights holders, so the tracks and their player are not republished here.
for (const f of await readdir(research)) if (f.endsWith('.mp3')) await rm(path.join(research, f));
await writeFile(path.join(dist, '.nojekyll'), '');
console.log('Site ready in web/dist');
