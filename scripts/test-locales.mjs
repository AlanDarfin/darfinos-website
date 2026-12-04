import { readFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

const routes = ['', 'docs/', 'controle/', 'labs/', 'ferramentas/', 'downloads/'];
let errors = 0;
const verify = (condition, message) => {
  if (!condition) { console.error('FAIL: ' + message); errors++; }
  else console.log('OK: ' + message);
};
for (const route of routes) {
  const enPath = join('dist', route, 'index.html');
  const ptPath = join('dist', 'pt-br', route, 'index.html');
  verify(existsSync(enPath), 'English route /' + route);
  verify(existsSync(ptPath), 'Brazilian Portuguese route /pt-br/' + route);
  if (!existsSync(enPath) || !existsSync(ptPath)) continue;
  const en = readFileSync(enPath, 'utf8');
  const pt = readFileSync(ptPath, 'utf8');
  verify(en.includes('lang="en"'), 'English HTML language: /' + route);
  verify(pt.includes('lang="pt-BR"'), 'Portuguese HTML language: /pt-br/' + route);
  for (const marker of ['hreflang="en"', 'hreflang="pt-BR"', 'data-lang-choice="en"', 'data-lang-choice="pt-BR"']) {
    verify(en.includes(marker) && pt.includes(marker), marker + ' on both routes: ' + route);
  }
  verify(en.includes('darfinos-language') && pt.includes('darfinos-language'),
    'persistent explicit language choice on both routes: ' + route);
}
const downloadEn = existsSync('dist/downloads/index.html') ? readFileSync('dist/downloads/index.html','utf8') : '';
const downloadPt = existsSync('dist/pt-br/downloads/index.html') ? readFileSync('dist/pt-br/downloads/index.html','utf8') : '';
verify(downloadEn.includes('/archive/refs/heads/main.zip'), 'English source download works without a release');
verify(downloadPt.includes('/archive/refs/heads/main.zip'), 'Portuguese source download works without a release');
verify(downloadEn.includes('/releases'), 'English release index remains available');
verify(downloadEn.includes('api.github.com/repos/AlanDarfin/DarfinOS/releases'), 'English page checks real released assets');
const labStages = ['i3', 'lab_chicago95', 'lab_nscde', 'lab_junest', 'lab_decman',
  'lab_metapac', 'lab_conty', 'lab_nix_portable', 'lab_trinity', 'lab_yserver',
  'lab_xomposite', 'lab_wayback', 'lab_booster'];
const newLabStages = ['windowmaker','notion','e16','xpra','opengamepadui','wmutils','pkgsrc',
  'pipeworld','chezmoi','matugen','autorandr','desktop_config','etckeeper','rustic','kvantum'].map(id => 'lab_' + id);
const allLabStages = [...labStages, ...newLabStages];
for (const [prefix, attribute] of [['', 'data-lab-card'], ['pt-br/', 'data-labs-card']]) {
  const path = join('dist', prefix, 'labs', 'index.html');
  const page = existsSync(path) ? readFileSync(path, 'utf8') : '';
  const cards = [...page.matchAll(new RegExp('<article[^>]*' + attribute + '[^>]*>([\\s\\S]*?)</article>', 'g'))];
  verify(cards.length === allLabStages.length && cards.every(([, card]) => /href="https:\/\//.test(card)),
    'All Labs cards retain an upstream link: /' + prefix + 'labs/');
  verify(allLabStages.every(stage => cards.some(([, card]) => card.includes('<code>' + stage + '</code>'))),
    'All Labs cards expose their installer stage: /' + prefix + 'labs/');
  const projectsWithoutMedia = allLabStages.filter(stage => {
    const id = stage.replace(/^lab_/, '');
    const card = cards.find(([, content]) => content.includes('<code>' + stage + '</code>'))?.[1] || '';
    const figure = card.match(new RegExp(`<figure[^>]*data-project-image="${id}"[^>]*>([\\s\\S]*?)</figure>`))?.[1] || '';
    const image = figure.match(/<img\b[^>]*>/)?.[0] || '';
    const attr = name => image.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] || '';
    const src = attr('src');
    const expectedPath = new RegExp(`^/screenshots/labs/${id}\\.(png|jpe?g|webp)$`);
    const caption = figure.match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/)?.[1] || '';
    const source = caption.match(/<a\b[^>]*href="(https:\/\/[^"]+)"/)?.[1];
    let externalSource = false;
    try { externalSource = new URL(source).hostname !== 'darfinos.vercel.app'; } catch {}
    if (!expectedPath.test(src) || !attr('alt').trim() ||
        !(Number(attr('width')) > 0 && Number(attr('height')) > 0) || !externalSource) return true;
    const asset = join('dist', src);
    if (!existsSync(asset)) return true;
    const built = statSync(asset);
    return !built.isFile() || built.size === 0;
  }).map(stage => stage.replace(/^lab_/, ''));
  verify(projectsWithoutMedia.length === 0,
    `All ${allLabStages.length} project images have alt text, dimensions, a source and a built asset: /${prefix}labs/` +
    (projectsWithoutMedia.length ? ' (missing or incomplete: ' + projectsWithoutMedia.join(', ') + ')' : ''));
  const home = readFileSync(join('dist', prefix, 'index.html'), 'utf8');
  verify(home.includes('/screenshots/labs/fastfetch.webp') &&
    home.includes('https://github.com/AlanDarfin/DarfinOS/tree/main/Fastfetch') &&
    existsSync('dist/screenshots/labs/fastfetch.webp'),
    'Fastfetch capture and config link on /' + prefix);
  verify(page.includes('bash DarfinOSInstallScript.sh --only lab_trinity') &&
    page.includes('https://wiki.trinitydesktop.org/Arch_Trinity_Repository_Installation_Instructions'),
    'Trinity command and upstream instructions: /' + prefix + 'labs/');
}


for (const prefix of ['', 'pt-br/']) {
  for (const route of ['', 'downloads/', 'docs/']) {
    const file = 'dist/' + prefix + route + 'index.html';
    const html = existsSync(file) ? readFileSync(file, 'utf8') : '';
    verify(html.includes('https://raw.githubusercontent.com/AlanDarfin/DarfinOS/main/install.sh') && html.includes('data-curl-copy'), 'curl bootstrap and copy control: /' + prefix + route);
    verify(html.includes('Coming+Soon'), 'blog typography: /' + prefix + route);
    if (route) verify(html.includes('--preset termux'), 'Termux command: /' + prefix + route);
  }
}
if (errors) process.exitCode = 1;

import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';

const source = readFileSync('src/components/Downloads.astro', 'utf8');
const releaseScript = source.match(/<script define:vars=[^>]+>([\s\S]*?)<\/script>/)?.[1];
assert.ok(releaseScript, 'prerelease browser script exists');
const candidate = (tag, assets, flags = {}) => ({ tag_name: tag, draft: false, prerelease: true,
  assets: assets.map(name => ({ name, browser_download_url: 'https://github.com/AlanDarfin/DarfinOS/releases/download/' + tag + '/' + name })), ...flags });
const runDownloads = async (feed, { fail = false, pending = false } = {}) => {
  const nodes = Object.fromEntries(['release-status', 'release-result', 'release-title', 'candidate-asset', 'candidate-sha']
    .map(id => [id, { hidden: id === 'release-result', textContent: '', href: '' }]));
  let timer;
  let cleared = false;
  const done = runInNewContext(releaseScript, {
    document: { getElementById: id => nodes[id] },
    URL, AbortController, empty: 'empty', unavailable: 'unavailable', latest: 'latest', waiting: 'waiting',
    setTimeout: (fn, seconds) => { assert.equal(seconds, 8000); timer = fn; return 1; },
    clearTimeout: () => { cleared = true; },
    fetch: (_, { signal }) => pending ? new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    }) : Promise.resolve({ ok: !fail, json: async () => feed }),
  });
  if (pending) {
    assert.equal(nodes['release-status'].textContent, 'waiting');
    timer();
  }
  await done;
  assert.ok(cleared, 'the request timeout is cleaned up');
  return nodes;
};
const older = candidate('v-old', ['darfinos-old.tar.gz', 'darfinos-old.tar.gz.sha256']);
const latestRelease = candidate('v-new', [
  'darfinos-other.tar.gz.sha256', 'darfinos-other-archive.tar.gz',
  'darfinos-main.tar.gz', 'darfinos-main.tar.gz.sha256',
]);
const good = await runDownloads([latestRelease, older]);
assert.ok(good['candidate-asset'].href.endsWith('/darfinos-main.tar.gz'));
assert.equal(good['candidate-sha'].href, good['candidate-asset'].href + '.sha256');
assert.equal(good['release-result'].hidden, false);
const noPair = candidate('v-no-pair', ['darfinos-new.tar.gz', 'darfinos-different.tar.gz.sha256']);
const wrongTag = candidate('v-wrong-tag', ['darfinos-new.tar.gz', 'darfinos-new.tar.gz.sha256']);
wrongTag.assets[1].browser_download_url = wrongTag.assets[1].browser_download_url.replace('/v-wrong-tag/', '/v-old/');
const fallback = await runDownloads([null, candidate('v-draft', ['darfinos-draft.tar.gz','darfinos-draft.tar.gz.sha256'], { draft: true }), noPair, wrongTag, older]);
assert.equal(fallback['release-title'].textContent, 'latest: v-old');
assert.equal((await runDownloads([noPair]))['release-status'].textContent, 'empty');
assert.equal((await runDownloads({ malformed: true }))['release-status'].textContent, 'unavailable');
assert.equal((await runDownloads(null, { fail: true }))['release-status'].textContent, 'unavailable');
assert.equal((await runDownloads(null, { pending: true }))['release-status'].textContent, 'unavailable');
console.log('OK: matching prerelease checksums, fallback, API errors and timeout');
