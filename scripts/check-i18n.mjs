#!/usr/bin/env node
/**
 * Vérifie les traductions de l'interface (src/i18n/fr.json et en.json) :
 * 1. en.json contient toutes les clés de fr.json (et rien de plus), avec les mêmes paramètres `{x}` ;
 * 2. aucune traduction n'est vide ;
 * 3. chaque clé écrite en toutes lettres dans le code (`t('…')`, `tr('…')`) existe.
 *
 * Usage : node scripts/check-i18n.mjs   (code de sortie 1 en cas de problème)
 * Option : I18N_PARTS=<dossier> ajoute des fragments `<espace>.fr.json` / `<espace>.en.json`.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = (lang) => JSON.parse(readFileSync(join(root, 'src/i18n', `${lang}.json`), 'utf8'));

function flatten(obj, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') out[path] = v;
    else if (v && typeof v === 'object') flatten(v, path, out);
    else out[path] = v;
  }
  return out;
}

const messages = { fr: load('fr'), en: load('en') };
const parts = process.env.I18N_PARTS;
if (parts) {
  for (const file of readdirSync(parts)) {
    const m = /^([\w-]+)\.(fr|en)\.json$/.exec(file);
    if (!m) continue;
    messages[m[2]][m[1]] = JSON.parse(readFileSync(join(parts, file), 'utf8'));
  }
}
const fr = flatten(messages.fr);
const en = flatten(messages.en);
const problems = [];

const params = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
for (const [key, value] of Object.entries(fr)) {
  if (!(key in en)) problems.push(`en.json : clé manquante ${key}`);
  else if (params(value) !== params(en[key])) problems.push(`paramètres différents pour ${key} : fr {${params(value)}} / en {${params(en[key])}}`);
  if (typeof value !== 'string' || !value.trim()) problems.push(`fr.json : traduction vide ${key}`);
}
for (const [key, value] of Object.entries(en)) {
  if (!(key in fr)) problems.push(`en.json : clé en trop (absente de fr.json) ${key}`);
  if (typeof value !== 'string' || !value.trim()) problems.push(`en.json : traduction vide ${key}`);
}

// Clés utilisées dans le code
const PLURAL = ['_zero', '_one', '_two', '_few', '_many', '_other'];
const exists = (key) => key in fr || PLURAL.some((s) => `${key}${s}` in fr);
function walk(dir, files = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, files);
    else if (/\.(ts|tsx)$/.test(name)) files.push(path);
  }
  return files;
}
let used = 0;
for (const file of walk(join(root, 'src'))) {
  const code = readFileSync(file, 'utf8');
  for (const m of code.matchAll(/\b(?:t|tr)\(\s*(['"])([\w.-]+)\1/g)) {
    used += 1;
    if (!exists(m[2])) problems.push(`${relative(root, file)} : clé inconnue ${m[2]}`);
  }
}

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} problème(s).`);
  process.exit(1);
}
console.log(`Traductions complètes : ${Object.keys(fr).length} clés en fr et en, ${used} appels vérifiés.`);
