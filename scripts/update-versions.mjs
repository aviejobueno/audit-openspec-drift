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
  const obsolete = versions.filter(v => v.status === 'obsolete');
  // Historical reasons are recorded in English. These translations are keyed by
  // exact source text so an updated reason is never silently mistranslated.
  const translations = {
    'Superseded by v1.0.1, which fixes Windows path resolution when comparing the project root with the OpenSpec root.':'Sustituida por v1.0.1, que corrige la comparación de rutas entre el proyecto y OpenSpec en Windows.',
    'Superseded by v1.1.0 with cross-platform installation and Python TRX processing.':'Sustituida por v1.1.0, con instalación multiplataforma y lectura de TRX mediante Python.',
    'Only v1.2.0 is supported; upgrade for branch, commit and tracked-file recovery checks.':'En su momento se recomendó actualizar a v1.2.0 por las comprobaciones de rama, commit y recuperación de archivos versionados.',
    'Superseded by v1.2.0 with branch, commit and tracked-file recovery checks.':'Sustituida por v1.2.0, con comprobaciones de rama, commit y recuperación de archivos versionados.',
    'Superseded by v1.3.0, which requires clear report writing and preserves readable narrative structure.':'Sustituida por v1.3.0, que exige informes claros y conserva una estructura narrativa legible.',
    'Superseded by v1.3.1, which fixes misleading installer errors for missing option values and removes hidden PowerShell session dependencies from installation instructions.':'Sustituida por v1.3.1, que corrige mensajes del instalador y dependencias ocultas de sesión en las instrucciones de PowerShell.',
    'Superseded by v1.3.2, which documents tagged ZIP installation and exposes the original Git checkout verification error.':'Sustituida por v1.3.2, que documenta la instalación desde ZIP y muestra el error original de verificación de Git.',
    'Superseded by v1.4.0 with installed prompt entry points, explicit output-language selection and saved bounded Spec/change audits.':'Sustituida por v1.4.0, con prompts instalados, selección explícita de idioma y auditorías acotadas guardadas.',
    'Superseded by v1.5.0, which supports compatible stable OpenSpec versions from 2.3.0 onward and stops with clear CLI incompatibility errors.':'Sustituida por v1.5.0, compatible con versiones estables de OpenSpec desde 2.3.0 y con errores claros de incompatibilidad.'
  };
  const rows = (es) => versions.map(v => {
    const docs = ['README.md','audit-openspec-drift-guide-en.md','audit-openspec-drift-guide-es.md']
      .map((file,i) => `[${(es ? ['Descripción','Inglés','Español'] : ['Overview','English','Español'])[i]}](${base}/blob/${v.tag}/${file})`).join(' · ');
    const download = v.status === 'supported'
      ? `[${es ? 'Descargar ZIP' : 'Download ZIP'}](${base}/archive/refs/tags/${v.tag}.zip)` : es ? 'No disponible en este catálogo' : 'Unavailable in this catalogue';
    const status = v.status === 'obsolete' ? (es ? 'Obsoleta' : 'Obsolete') : v.tag === data.latest ? (es ? '**Más reciente · Admitida**' : '**Latest · Supported**') : (es ? 'Admitida' : 'Supported');
    return `| ${v.tag} | ${status} | ${download} | ${docs} |`;
  }).join('\n');
  const history = (es) => versions.filter(v=>v.notes).map(v => `#### ${v.tag}\n\n[${es?'Guía en español':'English guide'}](${base}/blob/${v.tag}/audit-openspec-drift-guide-${es?'es':'en'}.md)\n\n${v.notes[es?'es':'en']}`).join('\n\n');
  const obsoleteLines = (es) => obsolete.length ? obsolete.map(v => es
    ? `- **${v.tag}** — ${translations[v.reason] || 'La versión figura como obsoleta; consulta el motivo original en la sección en inglés.'} Usa **${v.replacement}**. Se conserva la documentación en la tabla.`
    : `- **${v.tag}** — ${v.reason} Use **${v.replacement}**. Documentation remains available through the table above.`).join('\n')
    : es ? 'Actualmente no hay versiones declaradas obsoletas.' : 'No versions are currently declared obsolete.';
  return `# Versions / Versiones\n\n[English](#english) · [Español](#español)\n\n` +
    `## English\n\n` +
    `[Open the current catalogue](${base}/blob/main/VERSIONS.md). A copy viewed inside a tag records the catalogue at that revision. Consult main for current support status.\n\n` +
    `**Latest supported version — [${data.latest}](${base}/tree/${data.latest})**\n\n` +
    `Choose a supported version, download its ZIP or clone its exact tag, and use that version's installer and documentation. main contains the integrated project; work may also continue on other branches.\n\n` +
    `| Version | Status | Installation package | Documentation for that version |\n| --- | --- | --- | --- |\n${rows(false)}\n\n` +
    `### Historical obsolete versions (before v1.5.0)\n\n${obsoleteLines(false)}\n\n` +
    `Obsolete versions have no download link in this catalogue and must not be selected for new installations. Their tags and documentation are retained for historical reference. GitHub public tags still expose source archives and Git history, so this catalogue cannot technically prevent retrieval of that source.\n\n` +
    `### Release history and upgrade notes\n\nChanges prepared on main for the next release are documented in [development release notes](RELEASE_NOTES.md) until publication.\n\n${history(false) || 'No detailed release notes recorded.'}\n\n` +
    `### How versions are maintained\n\n` +
    `The source of truth is [releases.json](releases.json). Tags identify immutable source snapshots. From v1.5.0 onward, every published release remains supported and downloadable. The latest release is recommended; earlier retained releases remain available with their own documentation. Historical obsolescence decisions before v1.5.0 are retained. Tags and their documentation are never changed.\n\n` +
    `After reviewing and merging the intended changes into main, use **GitHub Actions → Publish version → Run workflow** on main. Enter the exact next version with its v prefix, a one-line English summary, English notes and Spanish notes. First leave dry_run enabled to preview; then start a new run with dry_run disabled to publish. The workflow prepares a release branch and pull request. Approve its workflow runs if GitHub asks, then review and merge it after the required checks pass. Actions creates the tag on the merged commit. The repository must allow Actions to create pull requests and tags. A regular development pull request merge alone does not publish a version.\n\n` +
    `See [Publishing versions](RELEASING.md#english) for all workflows, steps, permissions, failure handling and local maintainer commands. The MAJOR.MINOR.PATCH policy is explained in the publication procedure. Existing tags and their documentation are never rewritten.\n\n` +
    `The legacy support-status tools reject v1.5.0 and every later release. New publications retain all existing supported versions. Each new release includes English and Spanish upgrade notes in this catalogue; guides link here.\n\n` +
    `The check command verifies that each tag exists and contains README.md, both guides and the skill metadata with the matching version. It writes no files into your application.\n\n` +
    `## Español\n\n` +
    `[Abrir el catálogo vigente](${base}/blob/main/VERSIONS.md). Una copia consultada dentro de una etiqueta refleja el catálogo de aquella revisión. Consulta main para conocer el soporte actual.\n\n` +
    `**Última versión admitida — [${data.latest}](${base}/tree/${data.latest})**\n\n` +
    `Elige una versión admitida, descarga su ZIP o clona su etiqueta exacta y utiliza su instalador y documentación. main contiene el proyecto integrado; también puede haber trabajo en otras ramas.\n\n` +
    `| Versión | Estado | Paquete de instalación | Documentación de esa versión |\n| --- | --- | --- | --- |\n${rows(true)}\n\n` +
    `### Versiones históricas obsoletas (anteriores a v1.5.0)\n\n${obsoleteLines(true)}\n\n` +
    `Las versiones obsoletas no tienen enlace de descarga en este catálogo y no deben elegirse para instalaciones nuevas. Sus etiquetas y documentación se conservan como referencia histórica. Las etiquetas públicas de GitHub siguen permitiendo acceder al código y a su historial, por lo que este catálogo no puede impedir técnicamente su descarga.\n\n` +
    `### Historial de versiones e instrucciones de actualización\n\nLos cambios preparados en main para la próxima versión se documentan en las [notas de desarrollo](RELEASE_NOTES.md) hasta su publicación.\n\n${history(true) || 'No hay notas detalladas registradas.'}\n\n` +
    `### Cómo se mantienen las versiones\n\n` +
    `La fuente de datos es [releases.json](releases.json). Las etiquetas identifican copias inmutables del código. Desde v1.5.0, todas las versiones publicadas siguen admitidas y disponibles para descargar. Se recomienda la más reciente; las anteriores se conservan con su documentación. Se mantienen las decisiones históricas de obsolescencia anteriores a v1.5.0. Las etiquetas y su documentación no se modifican.\n\n` +
    `Tras revisar e incorporar los cambios previstos a main, usa **GitHub Actions → Publish version → Run workflow** en main. Introduce la siguiente versión exacta con el prefijo v, un resumen en inglés de una línea, notas en inglés y notas en español. Primero deja dry_run activado para obtener una vista previa; después inicia otra ejecución con dry_run desactivado para publicar. El workflow prepara una rama de versión y una PR. Aprueba sus workflows si GitHub lo solicita; después, revísala e intégrala cuando pasen los checks obligatorios. Actions crea la etiqueta sobre el commit fusionado. El repositorio debe permitir que Actions cree PR y etiquetas. El merge de una PR de desarrollo por sí solo no publica una versión.\n\n` +
    `Consulta [Publicación de versiones](RELEASING.md#español) para conocer todos los workflows, pasos, permisos, gestión de errores y comandos locales de mantenimiento. La política MAYOR.MENOR.PARCHE se explica en el procedimiento de publicación. Las etiquetas existentes y su documentación no se reescriben.\n\n` +
    `Las herramientas históricas de soporte rechazan v1.5.0 y todas las versiones posteriores. Las publicaciones nuevas conservan las versiones admitidas existentes. Cada versión nueva incluye en este catálogo notas de actualización en inglés y español; las guías enlazan aquí.\n\n` +
    `El comando de comprobación verifica que cada etiqueta exista y contenga README.md, ambas guías y la versión correspondiente en los metadatos de la skill. No escribe archivos en tu aplicación.\n`;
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
