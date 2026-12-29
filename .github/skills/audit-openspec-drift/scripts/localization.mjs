// Persist the user's language choice separately from immutable run snapshots.
import { readFileSync, lstatSync } from 'node:fs';
const root=new URL('../',import.meta.url);
const read=path=>{if(!lstatSync(path).isFile() || lstatSync(path).isSymbolicLink())throw Error('Language settings and catalogues must be regular files.');return JSON.parse(readFileSync(path,'utf8'))};
let source;
export const englishMessages=()=>source ??= read(new URL('locales/en.json',root));
export function canonicalLanguage(value) {
  if(typeof value!=='string' || value.length>100 || !value.trim() || value!==value.trim())throw Error('Choose an explicit BCP 47 output language, for example en, es, es-ES or fr.');
  try {const [language]=Intl.getCanonicalLocales(value);if(!language)throw Error();return language;} catch {throw Error('Invalid BCP 47 output language: '+value);}
}
export function readSettings() {
  const settings=read(new URL('settings.json',root));
  if(settings.schemaVersion!==1 || Object.keys(settings).some(key=>!['schemaVersion','outputLanguage'].includes(key)))throw Error('Invalid skill language settings. Reinstall with --language LANGUAGE.');
  return {schemaVersion:1,outputLanguage:canonicalLanguage(settings.outputLanguage)};
}
const links=value=>[...value.matchAll(/\]\(([^)]*)\)/g)].map(match=>match[1]);
export function validateLocalization(input,language,{legacy=false}={}) {
  if(!input || typeof input!=='object' || Array.isArray(input) || Object.keys(input).some(key=>!['language','messages'].includes(key)) || canonicalLanguage(input.language)!==canonicalLanguage(language))throw Error('The translation language must match the installed output language.');
  const messages=input.messages,english=englishMessages();
  if(!messages || typeof messages!=='object' || Array.isArray(messages) || (legacy?Object.keys(messages).some(id=>!Object.hasOwn(english,id)):Object.keys(messages).sort().join()!==Object.keys(english).sort().join()))throw Error('Provide exactly every message ID from language-template; do not omit or add messages.');
  for(const [id,value] of Object.entries(messages)) {
    const original=english[id];
    if(typeof value!=='string' || !value.trim() || value.length>6000 || /[\x00-\x1f<>`\\]/.test(value) || /!\[|https?:|javascript:/i.test(value) ||
      (value.match(/^#+ /)?.[0] || '')!==(original.match(/^#+ /)?.[0] || '') ||
      (value.match(/\|/g)?.length || 0)!==(original.match(/\|/g)?.length || 0) || JSON.stringify(links(value))!==JSON.stringify(links(original)))
      throw Error('Invalid translation or changed Markdown structure/links for '+id+'.');
  }
  return {language:canonicalLanguage(language),messages:{...messages}};
}
export function configuredLocalization(prepared) {
  const {outputLanguage}=readSettings();
  if(prepared)return validateLocalization(prepared,outputLanguage);
  const base=outputLanguage.split('-')[0];
  if(!['en','es'].includes(base))throw Error('Prepare the '+outputLanguage+' catalogue first: language-template, then prepare-language --id RUN_ID with translated JSON on stdin. No English fallback is used.');
  return validateLocalization({language:outputLanguage,messages:read(new URL('locales/'+base+'.json',root))},outputLanguage);
}
export function translator(plan={}) {
  // Old runs have no language field: retain their original English reports.
  const locale=plan.localization || {language:'en',messages:englishMessages()};
  const ids=new Map(Object.entries(englishMessages()).map(([id,value])=>[value,id]));
  return value=>{const id=ids.get(value),text=locale.messages?.[id];if(!id || typeof text!=='string')throw Error('Missing report translation for '+String(value));return text};
}
