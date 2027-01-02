import {existsSync, lstatSync, readFileSync} from 'node:fs';
import {join} from 'node:path';

const codeExtension = /\.(?:[cm]?[jt]sx?|cs|py|java)$/i;
const testPath = /(?:^|\/)(?:__tests__|tests?)(?:\/|$)|(?:^|\/)(?:test_[^/]+|[^/]+_test)\.py$|(?:^|[.-])(?:test|spec)\.[cm]?[jt]sx?$|(?:^|\/)[^/]*Tests?\.(?:cs|java)$/i;
const ignoredPath = /(?:^|\/)(?:\.git|\.audit-openspec-runs|node_modules|bin|obj|dist|coverage|TestResults|__pycache__)(?:\/|$)/i;
const stopWords = new Set(['a','an','and','are','as','at','be','by','can','for','from','in','is','it','of','on','or','should','that','the','then','to','when','with']);
const maxFileBytes = 2 * 1024 * 1024;
const maxFiles = 10000;
const maxBytes = 50 * 1024 * 1024;

function safeFile(root, path) {
  if (typeof path !== 'string' || path.startsWith('/') || path.includes('\\') ||
      path.split('/').some(part => !part || part === '.' || part === '..')) return null;
  let file = root;
  for (const part of path.split('/')) {
    file = join(file, part);
    if (!existsSync(file) || lstatSync(file).isSymbolicLink()) return null;
  }
  return lstatSync(file).isFile() ? file : null;
}

function declarations(source, path) {
  const lines = source.split(/\r?\n/);
  const found = [];
  const extension = path.slice(path.lastIndexOf('.') + 1).toLowerCase();
  for (const [index, line] of lines.entries()) {
    if (['js','jsx','mjs','cjs','ts','tsx'].includes(extension)) {
      const matcher = /\b(?:it|test)\s*(?:\.[A-Za-z_$][\w$]*)?\s*\(\s*(['"`])([^'"`\r\n]{1,250})\1/g;
      for (const match of line.matchAll(matcher)) found.push({name: match[2], path, line: index + 1});
    } else if (extension === 'py') {
      const match = line.match(/^\s*(?:async\s+)?def\s+(test_[A-Za-z0-9_]+)\s*\(/);
      if (match) found.push({name: match[1], path, line: index + 1});
    } else if (extension === 'cs' || extension === 'java') {
      const annotation = extension === 'cs'
        ? /^\s*\[(?:Fact|Theory|Test|TestCase|TestCaseSource|TestMethod)\b/i
        : /^\s*@(?:Test|ParameterizedTest)\b/;
      if (!annotation.test(line)) continue;
      for (let next = index + 1; next < Math.min(lines.length, index + 9); next++) {
        const method = lines[next].match(/\b(?:public|private|protected|internal)?\s*(?:static\s+)?(?:async\s+)?(?:[\w.<>,?\[\]]+\s+)+([A-Za-z_$][\w$]*)\s*\(/);
        if (method) {
          found.push({name: method[1], path, line: next + 1});
          break;
        }
        if (/^\s*\[(?:Fact|Theory|Test|TestCase|TestCaseSource|TestMethod)\b|^\s*@(?:Test|ParameterizedTest)\b/.test(lines[next])) break;
      }
    }
  }
  return found;
}

export function discoverTestDeclarations(root, trackedPaths) {
  const cases = [];
  const limitations = [];
  let scannedFiles = 0;
  let scannedBytes = 0;
  let complete = true;
  for (const path of trackedPaths) {
    if (!codeExtension.test(path) || !testPath.test(path) || ignoredPath.test(path)) continue;
    if (scannedFiles >= maxFiles || scannedBytes >= maxBytes) {
      limitations.push('scan_limit');
      complete = false;
      break;
    }
    let file, stat;
    try { file = safeFile(root, path); if (file) stat = lstatSync(file); }
    catch { file = null; }
    if (!file) {
      limitations.push(path);
      complete = false;
      continue;
    }
    if (stat.size > maxFileBytes || scannedBytes + stat.size > maxBytes) {
      limitations.push(path);
      complete = false;
      continue;
    }
    let source;
    try { source = new TextDecoder('utf-8', {fatal:true}).decode(readFileSync(file)); }
    catch { limitations.push(path); complete = false; continue; }
    if (source.includes('\0')) { limitations.push(path); complete = false; continue; }
    scannedFiles++;
    scannedBytes += stat.size;
    cases.push(...declarations(source, path));
  }
  return {cases, limitations, scannedFiles, complete};
}

function tokens(value) {
  return String(value).replace(/([\p{Ll}\d])([\p{Lu}])/gu, '$1 $2').toLocaleLowerCase('en')
    .match(/[\p{L}\p{N}]+/gu)?.filter(word => !stopWords.has(word)) || [];
}

function containsInOrder(haystack, needle) {
  let next = 0;
  for (const word of haystack) if (word === needle[next] && ++next === needle.length) return true;
  return false;
}

function hasExecutableSteps(lines, first, last) {
  const steps = new Set();
  let fence = null, inComment = false;
  for (let index = first - 1; index < Math.min(last, lines.length); index++) {
    let line = lines[index].trim();
    if (fence) {
      if (new RegExp('^' + fence[0] + '{' + fence.length + ',}\\s*$').test(line)) fence = null;
      continue;
    }
    const opening = line.match(/^(`{3,}|~{3,})/);
    if (opening) { fence = opening[1]; continue; }
    if (inComment) {
      const end = line.indexOf('-->');
      if (end < 0) continue;
      line = line.slice(end + 3);
      inComment = false;
    }
    const comment = line.indexOf('<!--');
    if (comment >= 0) {
      const end = line.indexOf('-->',comment+4);
      if (end < 0) { inComment = true; line = line.slice(0,comment); }
      else line = line.slice(0,comment) + line.slice(end+3);
    }
    const step = line.replace(/^[-*+]\s+/, '').replace(/[*_]/g, '').match(/^(GIVEN|WHEN|THEN)\b/i)?.[1]?.toUpperCase();
    if (step) steps.add(step);
  }
  return ['GIVEN','WHEN','THEN'].every(step => steps.has(step));
}

export function mapScenarioTestTitles(scenario, lines, inventory) {
  if (!hasExecutableSteps(lines, scenario.line, scenario.end))
    return {executable:false,state:'not_classified',candidates:[],totalCandidates:0};
  const title = tokens(scenario.name);
  const matches = title.length < 2 ? [] : inventory.cases.filter(testCase => containsInOrder(tokens(testCase.name), title));
  const unique = [...new Map(matches.map(item => [item.path + ':' + item.line, item])).values()];
  const state = unique.length > 1 ? 'ambiguous' : unique.length === 1 ? 'candidate' : inventory.complete ? 'no_candidate' : 'incomplete';
  return {executable:true,state,candidates:unique.slice(0,10),totalCandidates:unique.length};
}
