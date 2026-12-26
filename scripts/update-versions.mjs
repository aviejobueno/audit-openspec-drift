// Repository distribution tooling. It is not installed into the target application.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = 'https://github.com/aviejobueno/audit-openspec-drift';
const tagPattern = /^v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;
const compare = (a,b) => {
  const x = a.slice(1).split('.').map(Number), y = b.slice(1).split('.').map(Number);
  return y[0]-x[0] || y[1]-x[1] || y[2]-x[2];
};
const text = value => typeof value === 'string' && value.trim() && value.length < 2000 && !/[\r\n|<>]/.test(value);
const exact = (value,keys) => value && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value,key));

export function validateCatalogue(data) {
  if (!exact(data,['schemaVersion','latest','versions']) || data.schemaVersion !== 1 ||
      !tagPattern.test(data.latest) || !Array.isArray(data.versions) || !data.versions.length)
    throw Error('Invalid release catalogue.');
  const seen = new Set();
  for (const item of data.versions) {
    if (!exact(item,['tag','status','summary','replacement','reason']) || !tagPattern.test(item.tag) ||
        seen.has(item.tag) || !['supported','obsolete'].includes(item.status) || !text(item.summary))
      throw Error('Invalid or duplicate version.');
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
  return `# Versions\n\n` +
    `[Open the current catalogue](${base}/blob/main/VERSIONS.md). A copy viewed inside a tag records the catalogue at that revision. Consult main for current support status.\n\n` +
    `**Latest supported version — [${data.latest}](${base}/tree/${data.latest})**\n\n` +
    `Choose a supported version, download its ZIP or clone its exact tag, and use that version's installer and documentation. main is the development branch.\n\n` +
    `| Version | Status | Installation package | Documentation for that version |\n| --- | --- | --- | --- |\n${rows.join('\n')}\n\n` +
    `## Obsolete versions\n\n` +
    (obsolete.length ? obsolete.map(v => `- **${v.tag}** — ${v.reason} Use **${v.replacement}**. Documentation remains available through the table above.`).join('\n')
      : 'No versions are currently declared obsolete.') + '\n\n' +
    `Obsolete versions have no download link in this catalogue and must not be selected for new installations. Their tags and documentation are retained for historical reference. GitHub public tags still expose source archives and Git history, so this catalogue cannot technically prevent retrieval of that source.\n\n` +
    `## How versions are maintained\n\n` +
    `The source of truth is [releases.json](releases.json). Tags identify immutable source snapshots. Support status is maintained separately on main, without changing tags or their documentation.\n\n` +
    `Use **GitHub Actions → Publish version → Run workflow** on main. Enter the exact next version and an English summary. Leave dry_run enabled to preview, or disable it to publish. The workflow prepares and validates one commit containing the updated skill version, README, both guides and catalogue, creates its annotated tag and atomically publishes both refs.\n\n` +
    `See [Publishing versions](RELEASING.md) for the steps, permissions, failure handling and local maintainer commands. The MAJOR.MINOR.PATCH policy remains in the [README](README.md#release-versioning). Existing tags and their documentation are never rewritten.\n\n` +
    `To declare a version obsolete, use **GitHub Actions → Declare version obsolete → Run workflow** on main. Select the version, a supported replacement and a reason. Use dry_run for a preview. The workflow updates support status, removes the catalogue download link, recalculates latest and preserves all tags and their guides. See [the obsolescence procedure](RELEASING.md#declare-a-version-obsolete).\n\n` +
    `The check command verifies that each tag exists and contains README.md, both guides and the skill metadata with the matching version. It writes no files into your application.\n`;
}

export function renderBanner(data,checkoutTag = null, spanish = false) {
  validateCatalogue(data);
  const checkout = data.versions.find(v => v.tag === checkoutTag);
  const warning = checkout?.status === 'obsolete'
    ? (spanish
      ? `> [!WARNING]\n> Esta copia y sus ejemplos de instalación describen **${checkout.tag}**, que está obsoleta. Usa la sustituta admitida **${checkout.replacement}** y su documentación de versión desde el [catálogo vigente](VERSIONS.md).\n\n`
      : `> [!WARNING]\n> This checkout and its installation examples describe **${checkout.tag}**, which is obsolete. Use the supported replacement **${checkout.replacement}** and its versioned documentation from the [current catalogue](VERSIONS.md).\n\n`) : '';
  return `<!-- release-status:start -->\n` + warning +
    `**${spanish ? "Última versión admitida en main" : "Latest supported release on main"} — [${data.latest}](${base}/tree/${data.latest})** · ` +
    `[${spanish ? "Descargar ZIP" : "Download ZIP"}](${base}/archive/refs/tags/${data.latest}.zip) · [${spanish ? "Todas las versiones y su documentación" : "All versions and their documentation"}](VERSIONS.md)\n\n` +
    (spanish ? `¿Estás leyendo una etiqueta? Consulta el [catálogo vigente](${base}/blob/main/VERSIONS.md) para conocer la última versión admitida y las obsoletas.\n` : `Viewing a tagged snapshot? Check the [live version catalogue](${base}/blob/main/VERSIONS.md) for the latest supported release and any obsolete versions.\n`) +
    `<!-- release-status:end -->`;
}

export function renderObsoleteNotices(data, spanish = false) {
  validateCatalogue(data);
  const supported = data.versions.filter(v => v.status === 'supported').map(v => `**${v.tag}**`).join(', ');
  const supportNotice = spanish ? `Versiones admitidas actualmente: ${supported}.` : `Currently supported releases: ${supported}.`;
  const obsolete = [...data.versions].filter(v => v.status === 'obsolete').sort((a,b) => compare(a.tag,b.tag));
  const lines = obsolete.map(v => spanish
    ? `- **${v.tag} está obsoleta.** Versión recomendada: **${v.replacement}**. Motivo registrado: ${v.reason}`
    : `- **${v.tag} is obsolete.** Recommended release: **${v.replacement}**. Recorded reason: ${v.reason}`);
  const title = spanish ? '> [!WARNING]\n> Versiones obsoletas. Consulta el [catálogo vigente](https://github.com/aviejobueno/audit-openspec-drift/blob/main/VERSIONS.md).' : '> [!WARNING]\n> Obsolete releases. Check the [live version catalogue](https://github.com/aviejobueno/audit-openspec-drift/blob/main/VERSIONS.md).';
  return '<!-- obsolete-notices:start -->\n' + supportNotice + '\n\n' + (lines.length ? title + '\n' + lines.map(line => '> ' + line).join('\n') + '\n' : '') + '<!-- obsolete-notices:end -->';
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
  const readme = readFileSync(resolve(root,'README.md'),'utf8');
  const marker = /<!-- release-status:start -->[\s\S]*?<!-- release-status:end -->/g;
  if ([...readme.matchAll(marker)].length !== 1) throw Error('README needs one release status marker.');
  const sourceVersion = readFileSync(resolve(root,'.github/skills/audit-openspec-drift/SKILL.md'),'utf8')
    .match(/^  version: "([0-9.]+)"\s*$/m)?.[1];
  const notice = /<!-- obsolete-notices:start -->[\s\S]*?<!-- obsolete-notices:end -->/g;
  const documents = ['README.md','audit-openspec-drift-guide-en.md','audit-openspec-drift-guide-es.md'];
  if (existsSync(resolve(root,'README-es.md'))) documents.push('README-es.md');
  const expected = new Map([['VERSIONS.md',renderCatalogue(data)]]);
  for (const file of documents) {
    let source = readFileSync(resolve(root,file),'utf8');
    if (file === 'README.md' || file === 'README-es.md') {
      if ([...source.matchAll(marker)].length !== 1) throw Error(file + ' needs one release status marker.');
      source = source.replace(marker,() => renderBanner(data,'v'+sourceVersion,file === 'README-es.md'));
    }
    if ([...source.matchAll(notice)].length !== 1) throw Error(file + ' needs one obsolete notices marker.');
    expected.set(file,source.replace(notice,() => renderObsoleteNotices(data,file.endsWith('-es.md'))));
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
