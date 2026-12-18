// Run after the static build with node scripts/check-links.mjs [dist-directory].
import { closeSync, openSync, readFileSync, readSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = process.argv[2] ? resolve(process.argv[2]) : fileURLToPath(new URL('../dist/', import.meta.url));
const site = new URL(process.env.SITE_URL || 'https://mevengue.github.io/');
const files = new Set();
const pages = new Map();
const pdfs = new Set();
const errors = new Set();
let links = 0;
let anchors = 0;

// Check exact casing even when this script runs on Windows.
function walk(folder = '') {
  for (const entry of readdirSync(resolve(root, folder), { withFileTypes: true })) {
    const path = folder + entry.name;
    if (entry.isDirectory()) walk(path + '/');
    if (entry.isFile()) files.add('/' + path);
  }
}

function decode(text) {
  const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  return text.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);/gi, (_, value) => {
    const name = value.toLowerCase();
    if (name in entities) return entities[name];
    const code = name.startsWith('#x') ? parseInt(name.slice(2), 16) : Number(name.slice(1));
    return code <= 0x10ffff ? String.fromCodePoint(code) : '\ufffd';
  });
}

function parsePage(path) {
  const html = readFileSync(resolve(root, path.slice(1)), 'utf8')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/(<(script|style|textarea|title)\b[^>]*>)[\s\S]*?<\/\2\s*>/gi, '$1');
  const ids = new Set();
  const refs = new Set();
  for (const [, tag, attrs] of html.matchAll(/<([a-z][\w:-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/gi)) {
    for (const [, key, quoted, single, bare] of attrs.matchAll(/\s+([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
      const name = key.toLowerCase();
      const value = decode(quoted ?? single ?? bare);
      if (name === 'id' || (name === 'name' && tag.toLowerCase() === 'a')) ids.add(value);
      // The book and project tabs also load PDFs from data attributes on selection.
      if (['href', 'src', 'data-url', 'data-pdf'].includes(name) || (name === 'data' && tag.toLowerCase() === 'object')) {
        refs.add(value.trim());
      }
    }
  }
  pages.set(path, { ids, refs });
}

function checkLink(from, ref) {
  const base = new URL(from.split('/').map(encodeURIComponent).join('/'), site);
  const url = new URL(ref, base);
  if (!/^https?:$/.test(url.protocol) || url.host !== site.host) return;
  links++;
  const path = decodeURIComponent(url.pathname);
  const target = files.has(path) ? path : path.replace(/\/?$/, '/index.html');
  if (!files.has(target)) {
    errors.add('Missing file: ' + from + ' -> ' + url.pathname);
    return;
  }
  if (/\.pdf$/i.test(target)) pdfs.add(target);
  // PDF viewer options such as #view=FitH and SVG fragments are not HTML anchors.
  if (!pages.has(target) || !url.hash) return;
  const id = decodeURIComponent(url.hash.slice(1).split(':~:')[0]);
  if (!id || id.toLowerCase() === 'top') return;
  anchors++;
  if (!pages.get(target).ids.has(id)) errors.add('Missing anchor: ' + from + ' -> ' + url.pathname + url.hash);
}

walk();
for (const path of files) if (/\.html?$/i.test(path)) parsePage(path);
if (!pages.size) throw new Error('No HTML output found. Run the static build first.');
for (const [from, { refs }] of pages) {
  for (const ref of refs) {
    try {
      checkLink(from, ref);
    } catch (error) {
      if (!(error instanceof URIError) && error.code !== 'ERR_INVALID_URL') throw error;
      errors.add('Invalid URL or encoding in ' + from);
    }
  }
}
for (const path of pdfs) {
  const fd = openSync(resolve(root, path.slice(1)), 'r');
  try {
    const header = Buffer.alloc(1024);
    readSync(fd, header);
    if (!header.includes('%PDF-')) errors.add('Invalid PDF header: ' + path);
  } finally {
    closeSync(fd);
  }
}
console.log(`${pages.size} HTML pages, ${links} internal references, ${anchors} anchors, ${pdfs.size} linked PDFs. Errors: ${errors.size}.`);
for (const error of [...errors].sort()) console.error(error);
if (errors.size) process.exitCode = 1;
