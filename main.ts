// Fastest Nested JSON Flattener to Dotted CSV (make.fun bounty entry).
// Reads the only file in the input dir, writes the CSV table to the output dir.
// Plain JavaScript in a .ts file: Node 22 runs it as-is.
//
// Design (chosen by benchmarking several variants on the practice case and
// synthetic hidden-test-like data):
//  - JSON.parse for decoding (escapes, unicode, number forms all exact).
//  - A trie of key paths: each distinct path is a node, so a column name
//    string is built once per distinct path, not once per row. A dotted key
//    ("a.b") and the nested path a.b are different trie nodes but resolve to
//    the same column id via a name -> id map checked once per path.
//  - Each row is stored as a flat [columnId, cellText, ...] pair list.
//  - Columns are sorted with JavaScript's default string order (UTF-16 code
//    units), then rows are emitted either by filling a shared cells array
//    (dense) or, for wide sparse tables, by sorting the row's column
//    positions in a Float64Array and emitting comma gaps (sparse).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const NEED_QUOTE = /[",\n\r]/;

// CSV field: quote exactly when it holds a comma, quote, LF or CR; double quotes.
function esc(s) {
  if (!NEED_QUOTE.test(s)) return s;
  return '"' + (s.indexOf('"') < 0 ? s : s.replaceAll('"', '""')) + '"';
}

// Array cell text is JSON.stringify(array): it can never hold a raw LF/CR
// (those are escaped inside JSON strings), so only quote/comma matter.
function escArrayJson(s) {
  if (s.indexOf('"') >= 0) return '"' + s.replaceAll('"', '""') + '"';
  if (s.indexOf(',') >= 0) return '"' + s + '"';
  return s;
}

function cellText(v) {
  const t = typeof v;
  if (t === 'string') return esc(v);
  if (t === 'number') return '' + v; // same form as JSON.stringify for numbers
  if (t === 'boolean') return v ? 'true' : 'false';
  if (v === null) return '';
  return escArrayJson(JSON.stringify(v)); // array, kept whole, never flattened
}

// Walk one row object, appending [columnId, cellText] pairs.
// Nested plain objects recurse (an empty object adds nothing); every other
// value is one cell. Null-prototype maps make keys like __proto__ and
// constructor ordinary entries.
function walk(obj, node, pairs, colNames, colByName) {
  for (const k in obj) {
    const v = obj[k];
    let child = node.ch[k];
    if (child === undefined) {
      child = {
        ch: Object.create(null),
        name: node.name ? node.name + '.' + k : k,
        col: -1,
      };
      node.ch[k] = child;
    }
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      walk(v, child, pairs, colNames, colByName);
    } else {
      if (child.col < 0) {
        let id = colByName[child.name];
        if (id === undefined) {
          id = colNames.length;
          colByName[child.name] = id;
          colNames.push(child.name);
        }
        child.col = id;
      }
      pairs.push(child.col, cellText(v));
    }
  }
}

function solve(text) {
  const rows = JSON.parse(text);
  const colNames = [];
  const colByName = Object.create(null);
  const root = { ch: Object.create(null), name: '', col: -1 };
  const allPairs = new Array(rows.length);
  for (let i = 0; i < rows.length; i++) {
    const pairs = [];
    walk(rows[i], root, pairs, colNames, colByName);
    allPairs[i] = pairs;
  }

  const names = colNames.slice().sort(); // default order: UTF-16 code units
  const posByName = Object.create(null);
  for (let i = 0; i < names.length; i++) posByName[names[i]] = i;
  const perm = new Int32Array(colNames.length); // first-seen id -> sorted position
  for (let i = 0; i < colNames.length; i++) perm[i] = posByName[colNames[i]];

  const n = names.length;
  // Header fast path: most column names need no quoting, so scan once
  // with early exit and only pay the per-name escape pass (and its extra
  // array) when some name actually holds a comma, quote, LF or CR.
  let headerNeedsEsc = false;
  for (let i = 0; i < n; i++) {
    if (NEED_QUOTE.test(names[i])) { headerNeedsEsc = true; break; }
  }
  let out = (headerNeedsEsc ? names.map(esc).join(',') : names.join(',')) + '\n';
  const cells = new Array(n).fill('');
  const touched = [];

  for (const pairs of allPairs) {
    const m = pairs.length / 2;
    if (n > 32 && m * 6 < n && m < 1048576) {
      // Wide sparse row: sort positions numerically in a typed array.
      // Key encodes position * 2^20 + pair index (exact in float64 here).
      if (m === 0) {
        out += ','.repeat(n - 1) + '\n';
        continue;
      }
      const keys = new Float64Array(m);
      for (let j = 0, t = 0; j < pairs.length; j += 2, t++) {
        keys[t] = perm[pairs[j]] * 1048576 + t;
      }
      keys.sort();
      let line = '';
      let prev = -1;
      for (let t = 0; t < m; t++) {
        const key = keys[t];
        const p = Math.floor(key / 1048576);
        line += ','.repeat(p - prev - (t === 0 ? 1 : 0)) + pairs[(key - p * 1048576) * 2 + 1];
        prev = p;
      }
      out += line + ','.repeat(n - 1 - prev) + '\n';
    } else {
      touched.length = 0;
      for (let j = 0; j < pairs.length; j += 2) {
        const p = perm[pairs[j]];
        cells[p] = pairs[j + 1];
        touched.push(p);
      }
      out += cells.join(',') + '\n';
      for (let t = 0; t < touched.length; t++) cells[touched[t]] = '';
    }
  }
  return out;
}

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const file = readdirSync(inputDir)[0];
const text = readFileSync(inputDir + '/' + file, 'utf8');
writeFileSync(outputDir + '/' + file.replace(/\.in$/, '.out'), solve(text));
