// Repository distribution tooling. It is not installed into the target application.
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = 'https://github.com/aviejobueno/audit-openspec-drift';
const tagPattern = /^v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;
const compare = (a,b) => {
  const x = a.slice(1).split('.').map(Number), y = b.slice(1).split('.').map(Number);
  return y[0]-x[0] || y[1]-x[1] || y[2]-x[2];
};
export const retainedFromVersion='v1.5.0';
export const retainedRelease=tag=>tagPattern.test(tag) && compare(tag,retainedFromVersion)<=0;
const text = value => typeof value === 'string' && value.trim() && value.length < 2000 && !/[\r\n|<>]/.test(value);
const exact = (value,keys) => value && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value,key));

export function validateCatalogue(data) {
  if (!exact(data,['schemaVersion','latest','versions']) || data.schemaVersion !== 1 ||
      !tagPattern.test(data.latest) || !Array.isArray(data.versions) || !data.versions.length)
    throw Error('Invalid release catalogue.');
  const seen = new Set();
  for (const item of data.versions) {
    if (!(exact(item,['tag','status','summary','replacement','reason'])||exact(item,['tag','status','summary','replacement','reason','notes'])) || !tagPattern.test(item.tag) ||
        seen.has(item.tag) || !['supported','obsolete'].includes(item.status) || !text(item.summary))
      throw Error('Invalid or duplicate version.');
    if (retainedRelease(item.tag) && item.status !== 'supported')
      throw Error('Releases from v1.5.0 onward must remain supported and downloadable; they cannot be declared obsolete.');
    if(Object.hasOwn(item,'notes')&&(!exact(item.notes,['en','es'])||!['en','es'].every(lang=>typeof item.notes[lang]==='string'&&item.notes[lang].trim()&&item.notes[lang].length<=16000&&!/^#{1,3}\s/m.test(item.notes[lang]))))throw Error('Release notes require English and Spanish prose or lists.');
    seen.add(item.tag);
    if (item.status === 'supported' && (item.reason !== null || item.replacement !== null))
      throw Error('Supported versions cannot have a withdrawal reason or replacement.');
    if (item.status === 'obsolete' && (!text(item.reason) || !tagPattern.test(item.replacement)))
      throw Error('Obsolete versions need a reason and a supported replacement.');
  }
  const supported = data.versions.filter(v => v.status === 'supported').sort((a,b) => compare(a.tag,b.tag));
  if (!supported.length || supported[0].tag !== data.latest)
    throw Error('latest must identify the highest supported version.');
  for (const item of data.versions.filter(v => v.status === 'obsolete'))
    if (!supported.some(v => v.tag === item.replacement)) throw Error('The replacement must be supported.');
  return data;
}

export function renderCatalogue(data) {
  validateCatalogue(data);
  const versions = [...data.versions].sort((a,b) => compare(a.tag,b.tag));
  const rows = versions.map(v => {
    const docs = ['README.md','audit-openspec-drift-guide-en.md','audit-openspec-drift-guide-es.md']
      .map((file,i) => `[${['Overview','English','Español'][i]}](${base}/blob/${v.tag}/${file})`).join(' · ');
    const download = v.status === 'supported'
      ? `[Download ZIP](${base}/archive/refs/tags/${v.tag}.zip)` : 'Unavailable in this catalogue';
    const status = v.status === 'obsolete' ? 'Obsolete' : v.tag === data.latest ? '**Latest · Supported**' : 'Supported';
    return `| ${v.tag} | ${status} | ${download} | ${docs} |`;
  });
  const obsolete = versions.filter(v => v.status === 'obsolete');
  const history=versions.filter(v=>v.notes).map(v=>'### '+v.tag+'\n\n[English guide]('+base+'/blob/'+v.tag+'/audit-openspec-drift-guide-en.md) · [Guía en español]('+base+'/blob/'+v.tag+'/audit-openspec-drift-guide-es.md)\n\n#### English\n\n'+v.notes.en+'\n\n#### Español\n\n'+v.notes.es).join('\n\n');
  return `# Versions\n\n` +
    `[Open the current catalogue](${base}/blob/main/VERSIONS.md). A copy viewed inside a tag records the catalogue at that revision. Consult main for current support status.\n\n` +
    `**Latest supported version — [${data.latest}](${base}/tree/${data.latest})**\n\n` +
    `Choose a supported version, download its ZIP or clone its exact tag, and use that version's installer and documentation. main is the development branch.\n\n` +
    `| Version | Status | Installation package | Documentation for that version |\n| --- | --- | --- | --- |\n${rows.join('\n')}\n\n` +
    `## Historical obsolete versions (before v1.5.0)\n\n` +
    (obsolete.length ? obsolete.map(v => `- **${v.tag}** — ${v.reason} Use **${v.replacement}**. Documentation remains available through the table above.`).join('\n')
      : 'No versions are currently declared obsolete.') + '\n\n' +
    `Obsolete versions have no download link in this catalogue and must not be selected for new installations. Their tags and documentation are retained for historical reference. GitHub public tags still expose source archives and Git history, so this catalogue cannot technically prevent retrieval of that source.\n\n` +
    `## Release history and upgrade notes\n\nChanges prepared on main for the next release are documented in [development release notes](RELEASE_NOTES.md) until publication.\n\n${history || 'No detailed release notes recorded.'}\n\n` +
    `## How versions are maintained\n\n` +
    `The source of truth is [releases.json](releases.json). Tags identify immutable source snapshots. From v1.5.0 onward, every published release remains supported and downloadable. The latest release is recommended; earlier retained releases remain available with their own documentation. Historical obsolescence decisions before v1.5.0 are retained. Tags and their documentation are never changed.\n\n` +
    `Use **GitHub Actions → Publish version → Run workflow** on main. Enter the exact next version and an English summary. Leave dry_run enabled to preview, or disable it to publish. The workflow prepares and validates one commit containing the updated skill version, README, both guides and catalogue, creates its annotated tag and atomically publishes both refs.\n\n` +
    `See [Publishing versions](RELEASING.md) for the steps, permissions, failure handling and local maintainer commands. The MAJOR.MINOR.PATCH policy is explained in the [publication procedure](RELEASING.md#run-the-workflow). Existing tags and their documentation are never rewritten.\n\n` +
    `The legacy support-status tools reject v1.5.0 and every later release. New publications retain all existing supported versions. Each new release includes English and Spanish upgrade notes in this catalogue; guides link here.\n\n` +
    `The check command verifies that each tag exists and contains README.md, both guides and the skill metadata with the matching version. It writes no files into your application.\n`;
}

export function renderBanner(data,checkoutTag = null, spanish = false, block = 'release-status') {
  validateCatalogue(data);
  const checkout = data.versions.find(v => v.tag === checkoutTag);
  const warning = checkout?.status === 'obsolete'
    ? (spanish
      ? `> [!WARNING]\n> Esta copia describe **${checkout.tag}**, que está obsoleta. Usa **${checkout.replacement}** y su documentación desde el [catálogo vigente](VERSIONS.md).\n\n`
      : `> [!WARNING]\n> This checkout describes **${checkout.tag}**, which is obsolete. Use **${checkout.replacement}** and its documentation from the [current catalogue](VERSIONS.md).\n\n`) : '';
  return `<!-- ${block}:start -->\n` + warning +
    `${spanish ? "Versión recomendada" : "Recommended release"}: **${data.latest}**.\n` +
    `<!-- ${block}:end -->`;
}

export function renderObsoleteNotices(data, spanish = false, block = 'obsolete-notices', compact = false) {
  validateCatalogue(data);
  if (compact) return `<!-- ${block}:start -->\n` +
    `[${spanish ? 'Historial, soporte y documentación por versión' : 'Version history, support status and retained documentation'}](${base}/blob/main/VERSIONS.md).\n` +
    `<!-- ${block}:end -->`;
  const supported = data.versions.filter(v => v.status === 'supported').map(v => `**${v.tag}**`).join(', ');
  const supportNotice = spanish ? `Versiones admitidas actualmente: ${supported}.` : `Currently supported releases: ${supported}.`;
  const obsolete = [...data.versions].filter(v => v.status === 'obsolete').sort((a,b) => compare(a.tag,b.tag));
  const lines = obsolete.map(v => spanish
    ? `- **${v.tag} está obsoleta.** Versión recomendada: **${v.replacement}**. Motivo registrado: ${v.reason}`
    : `- **${v.tag} is obsolete.** Recommended release: **${v.replacement}**. Recorded reason: ${v.reason}`);
  const title = spanish ? '> [!WARNING]\n> Versiones obsoletas. Consulta el [catálogo vigente](https://github.com/aviejobueno/audit-openspec-drift/blob/main/VERSIONS.md).' : '> [!WARNING]\n> Obsolete releases. Check the [live version catalogue](https://github.com/aviejobueno/audit-openspec-drift/blob/main/VERSIONS.md).';
  return `<!-- ${block}:start -->\n` + supportNotice + '\n\n' + (lines.length ? title + '\n' + lines.map(line => '> ' + line).join('\n') + '\n' : '') + `<!-- ${block}:end -->`;
}

export function maintain(root, command) {
  if (!['render','check'].includes(command)) throw Error('Use render or check.');
  const data = validateCatalogue(JSON.parse(readFileSync(resolve(root,'releases.json'),'utf8')));
  if (command === 'check') {
    const tags = spawnSync('git',['tag','--list'],{cwd:root,encoding:'utf8'});
    if (tags.status !== 0) throw Error('Cannot enumerate release tags.');
    for (const tag of tags.stdout.trim().split(/\r?\n/).filter(t => tagPattern.test(t)))
      if (!data.versions.some(v => v.tag === tag)) throw Error('The catalogue omits release tag ' + tag);
    for (const item of data.versions) {
      const show = path => {
        const p = spawnSync('git',['show',`${item.tag}:${path}`],{cwd:root,encoding:'utf8'});
        if (p.status !== 0) throw Error(`Missing ${path} in tag ${item.tag}. Publish only complete releases.`);
        return p.stdout;
      };
      for (const path of ['README.md','audit-openspec-drift-guide-en.md','audit-openspec-drift-guide-es.md']) show(path);
      const version = show('.github/skills/audit-openspec-drift/SKILL.md').match(/^  version: "([0-9.]+)"\s*$/m)?.[1];
      if ('v'+version !== item.tag) throw Error('Skill metadata and release tag disagree.');
    }
  }
  const sourceVersion = readFileSync(resolve(root,'.github/skills/audit-openspec-drift/SKILL.md'),'utf8')
    .match(/^  version: "([0-9.]+)"\s*$/m)?.[1];
  const replaceBlock = (source, block, rendered, file) => {
    const marker = new RegExp(`<!-- ${block}:start -->[\\s\\S]*?<!-- ${block}:end -->`, 'g');
    if ([...source.matchAll(marker)].length !== 1) throw Error(file + ' needs one ' + block + ' marker.');
    return source.replace(marker, () => rendered);
  };
  const documents = ['README.md','audit-openspec-drift-guide-en.md','audit-openspec-drift-guide-es.md'];
  const expected = new Map([['VERSIONS.md',renderCatalogue(data)]]);
  for (const file of documents) {
    let source = readFileSync(resolve(root,file),'utf8');
    if (file === 'README.md') {
      source = replaceBlock(source, 'release-status', renderBanner(data,'v'+sourceVersion), file);
      source = replaceBlock(source, 'release-status-es', renderBanner(data,'v'+sourceVersion,true,'release-status-es'), file);
      source = replaceBlock(source, 'obsolete-notices-es', renderObsoleteNotices(data,true,'obsolete-notices-es',true), file);
    }
    expected.set(file,replaceBlock(source, 'obsolete-notices', renderObsoleteNotices(data,file.endsWith('-es.md'),'obsolete-notices',file === 'README.md'), file));
  }
  for (const [file,body] of expected) {
    if (command === 'render') writeFileSync(resolve(root,file),body);
    else if (readFileSync(resolve(root,file),'utf8') !== body) throw Error(`Stale ${file}. Run render.`);
  }
  return data.latest;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { console.log(maintain(resolve(dirname(fileURLToPath(import.meta.url)),'..'),process.argv[2])); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
