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
export const retainedFromVersion='v1.6.0';
export const retainedRelease=tag=>tagPattern.test(tag) && compare(tag,retainedFromVersion)<=0;
const obsoleteReasonTranslations = {
  'Superseded by v1.0.1, which fixes Windows path resolution when comparing the project root with the OpenSpec root.':'Sustituida por v1.0.1, que corrige la comparación de rutas entre el proyecto y OpenSpec en Windows.',
  'Superseded by v1.1.0 with cross-platform installation and Python TRX processing.':'Sustituida por v1.1.0, con instalación multiplataforma y lectura de TRX mediante Python.',
  'Only v1.2.0 is supported; upgrade for branch, commit and tracked-file recovery checks.':'En su momento se recomendó actualizar a v1.2.0 por las comprobaciones de rama, commit y recuperación de archivos versionados.',
  'Superseded by v1.2.0 with branch, commit and tracked-file recovery checks.':'Sustituida por v1.2.0, con comprobaciones de rama, commit y recuperación de archivos versionados.',
  'Superseded by v1.3.0, which requires clear report writing and preserves readable narrative structure.':'Sustituida por v1.3.0, que exige informes claros y conserva una estructura narrativa legible.',
  'Superseded by v1.3.1, which fixes misleading installer errors for missing option values and removes hidden PowerShell session dependencies from installation instructions.':'Sustituida por v1.3.1, que corrige mensajes del instalador y dependencias ocultas de sesión en las instrucciones de PowerShell.',
  'Superseded by v1.3.2, which documents tagged ZIP installation and exposes the original Git checkout verification error.':'Sustituida por v1.3.2, que documenta la instalación desde ZIP y muestra el error original de verificación de Git.',
  'Superseded by v1.4.0 with installed prompt entry points, explicit output-language selection and saved bounded Spec/change audits.':'Sustituida por v1.4.0, con prompts instalados, selección explícita de idioma y auditorías acotadas guardadas.',
  'Superseded by v1.5.0, which supports compatible stable OpenSpec versions from 2.3.0 onward and stops with clear CLI incompatibility errors.':'Sustituida por v1.5.0, compatible con versiones estables de OpenSpec desde 2.3.0 y con errores claros de incompatibilidad.',
  'Superseded by v1.6.2, which adds readiness diagnostics, structured obligation evidence, static audits, audit comparisons, public-behavior review and Product follow-up tools.':'Sustituida por v1.6.2, que incorpora diagnósticos de preparación, evidencia estructurada de obligaciones, auditorías estáticas, comparaciones, revisión del comportamiento público y herramientas de seguimiento para Producto.'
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
    if (!(exact(item,['tag','status','summary','replacement','reason'])||exact(item,['tag','status','summary','replacement','reason','notes'])) || !tagPattern.test(item.tag) ||
        seen.has(item.tag) || !['supported','obsolete'].includes(item.status) || !text(item.summary))
      throw Error('Invalid or duplicate version.');
    if (retainedRelease(item.tag) && item.status !== 'supported')
      throw Error('Releases from v1.6.0 onward must remain supported and downloadable; they cannot be declared obsolete.');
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
  const rows = es => versions.map(v => {
    const docs = ['README.md','audit-openspec-drift-guide-en.md','audit-openspec-drift-guide-es.md']
      .map((file,i) => `[${(es ? ['Descripción','Inglés','Español'] : ['Overview','English','Español'])[i]}](${base}/blob/${v.tag}/${file})`).join(' · ');
    const download = v.status === 'supported'
      ? `[${es ? 'Descargar ZIP' : 'Download ZIP'}](${base}/archive/refs/tags/${v.tag}.zip)`
      : es ? 'No disponible en este catálogo' : 'Unavailable in this catalogue';
    const status = v.status === 'obsolete' ? (es ? 'Obsoleta' : 'Obsolete')
      : v.tag === data.latest ? (es ? '**Más reciente · Admitida**' : '**Latest · Supported**')
      : (es ? 'Admitida' : 'Supported');
    return `| ${v.tag} | ${status} | ${download} | ${docs} |`;
  }).join('\n');
  return `# Versions / Versiones\n\n[English](#english) · [Español](#español)\n\n` +
    `## English\n\n| Version | Status | Installation package | Documentation for that version |\n| --- | --- | --- | --- |\n${rows(false)}\n\n` +
    `## Español\n\n| Versión | Estado | Paquete de instalación | Documentación de esa versión |\n| --- | --- | --- | --- |\n${rows(true)}\n`;
}


export function renderPublishedReleaseHistory(data) {
  validateCatalogue(data);
  const versions=[...data.versions].sort((a,b)=>compare(a.tag,b.tag));
  const entries=versions.map(v=>{
    const translated=obsoleteReasonTranslations[v.reason] || 'Motivo registrado en inglés; consulta el texto original en la sección English.';
    if (v.notes) return `# ${v.tag} — ${v.summary}\n\n`+
      `## English\n\n[English guide](${base}/blob/${v.tag}/audit-openspec-drift-guide-en.md)\n\n${v.notes.en}`+
      (v.status==='obsolete'?`\n\n**Obsolescence reason:** ${v.reason}\n\nRecommended replacement: **${v.replacement}**.`:'')+
      `\n\n## Español\n\n[Guía en español](${base}/blob/${v.tag}/audit-openspec-drift-guide-es.md)\n\n${v.notes.es}`+
      (v.status==='obsolete'?`\n\n**Motivo de obsolescencia:** ${translated}\n\nReemplazo recomendado: **${v.replacement}**.`:'');
    return `# ${v.tag} — Obsolete / Obsoleta\n\n`+
      `## English\n\n**Obsolescence reason:** ${v.reason}\n\nRecommended replacement: **${v.replacement}**. [Retained documentation](${base}/blob/${v.tag}/README.md).\n\n`+
      `## Español\n\n**Motivo de obsolescencia:** ${translated}\n\nReemplazo recomendado: **${v.replacement}**. [Documentación conservada](${base}/blob/${v.tag}/README.md).`;
  });
  return `<!-- published-release-history:start -->\n${entries.join('\n\n')}\n<!-- published-release-history:end -->`;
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
    `[${spanish ? 'Catálogo vigente de versiones' : 'Current version catalogue'}](${base}/blob/main/VERSIONS.md) · [${spanish ? 'Historial y versiones obsoletas' : 'Release history and obsolete versions'}](${base}/blob/main/RELEASE_NOTES.md).\n` +
    `<!-- ${block}:end -->`;
  const supported = data.versions.filter(v => v.status === 'supported').map(v => `**${v.tag}**`).join(', ');
  const supportNotice = spanish ? `Versiones admitidas actualmente: ${supported}.` : `Currently supported releases: ${supported}.`;
  const notice = spanish
    ? `Las razones históricas y los reemplazos de versiones obsoletas están en [RELEASE_NOTES.md](RELEASE_NOTES.md).`
    : `Historical reasons and replacements for obsolete versions are in [RELEASE_NOTES.md](RELEASE_NOTES.md).`;
  return `<!-- ${block}:start -->\n` + supportNotice + '\n\n' + notice + '\n' + `<!-- ${block}:end -->`;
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
  const releaseNotes = readFileSync(resolve(root,'RELEASE_NOTES.md'),'utf8');
  expected.set('RELEASE_NOTES.md',replaceBlock(releaseNotes,'published-release-history',renderPublishedReleaseHistory(data),'RELEASE_NOTES.md'));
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
