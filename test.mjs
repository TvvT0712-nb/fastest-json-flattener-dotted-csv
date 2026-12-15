// End-to-end tests: run `node main.ts` on temp input/output dirs and compare
// byte-for-byte against a naive spec-literal reference, incl. random cases.
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const mainTs = fileURLToPath(new URL('./main.ts', import.meta.url));

function reference(text) {
  const rows = JSON.parse(text);
  const flatRows = rows.map((row) => {
    const m = new Map();
    const rec = (o, prefix) => {
      for (const k of Object.keys(o)) {
        const name = prefix === '' ? k : prefix + '.' + k;
        const v = o[k];
        if (v !== null && typeof v === 'object' && !Array.isArray(v)) rec(v, name);
        else m.set(name, v);
      }
    };
    rec(row, '');
    return m;
  });
  const names = [...new Set(flatRows.flatMap((m) => [...m.keys()]))].sort();
  const q = (s) => (/[",\n\r]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s);
  const cell = (v) => (v === null || v === undefined ? '' : q(typeof v === 'string' ? v : JSON.stringify(v)));
  let out = names.map(q).join(',') + '\n';
  for (const m of flatRows) out += names.map((n) => cell(m.get(n))).join(',') + '\n';
  return out;
}

function runMain(text) {
  const inDir = mkdtempSync(tmpdir() + '/jf-in-');
  const outDir = mkdtempSync(tmpdir() + '/jf-out-');
  writeFileSync(inDir + '/case.in', text);
  execFileSync(process.execPath, [mainTs], {
    env: { ...process.env, MAKEFUN_INPUT_DIR: inDir, MAKEFUN_OUTPUT_DIR: outDir },
  });
  return readFileSync(outDir + '/case.out', 'utf8');
}

let fails = 0;
const cases = [
  '[{"id":1,"user":{"name":"Ada","age":30}},{"id":2,"user":{"name":"Bob, Jr."},"active":true}]',
  '[]',
  '[{},{"a":{},"b":{"c":{}}}]',
  '[{"a.b":1},{"a":{"b":2}}]',
  '[{"__proto__":1,"constructor":2,"toString":3}]',
  '[{"x":null,"y":[],"z":[1,"a,b",{"k":null}],"n":1e+21,"m":1e-7,"big":9007199254740991}]',
  '[{"s":"she said \\"hi\\"","t":"one\\ntwo","u":"a\\rb","v":"  pad  ","w":""}]',
  '[{"Zebra":1,"alpha":2,"10":3,"2":4,"a-b":5,"a":{"b":6},"a0":7}]',
  '[{"deep":{"a":{"b":{"c":{"d":1}}}}},{"deep":5}]',
];
for (const c of cases) {
  const got = runMain(c);
  const want = reference(c);
  if (got !== want) { console.log('FAIL', c, JSON.stringify(got), JSON.stringify(want)); fails++; }
}

// Random cross-check (skipping rows that would give two values for one column,
// which the bounty spec guarantees never happens).
let seed = 424242;
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const KEYS = ['a', 'b', 'a.b', 'x,y', 'q"q', '__proto__', 'constructor', '10', '2', 'Z', 'é', '😀', 'user', 'name'];
const STRS = ['', 'hi', 'a,b', 'say "x"', 'one\ntwo', 'a\rb', '  pad  ', 'é😀', '"', ','];
function randVal(depth) {
  const r = rnd();
  if (depth < 4 && r < 0.25) { const o = {}; const n = (rnd() * 3) | 0; for (let i = 0; i < n; i++) o[KEYS[(rnd() * KEYS.length) | 0] + i] = randVal(depth + 1); return o; }
  if (r < 0.4) { const a = []; const n = (rnd() * 4) | 0; for (let i = 0; i < n; i++) a.push(randVal(depth + 2)); return a; }
  if (r < 0.65) return STRS[(rnd() * STRS.length) | 0];
  if (r < 0.8) return [0, -2.5, 1e21, 1e-7, 0.000001][(rnd() * 5) | 0];
  if (r < 0.9) return rnd() < 0.5;
  return null;
}
let checked = 0;
for (let trial = 0; trial < 400 && checked < 120; trial++) {
  const rows = [];
  const nRows = (rnd() * 10) | 0;
  for (let i = 0; i < nRows; i++) {
    const row = {};
    const n = (rnd() * 7) | 0;
    for (let j = 0; j < n; j++) row[KEYS[(rnd() * KEYS.length) | 0] + (rnd() < 0.4 ? '#' + j : '')] = randVal(0);
    rows.push(row);
  }
  let collision = false;
  for (const row of rows) {
    const seen = new Set(); let leaves = 0;
    const rec = (o, p) => { for (const k of Object.keys(o)) { const nm = p ? p + '.' + k : k; const v = o[k]; if (v !== null && typeof v === 'object' && !Array.isArray(v)) rec(v, nm); else { leaves++; seen.add(nm); } } };
    rec(row, '');
    if (leaves !== seen.size) collision = true;
  }
  if (collision) continue;
  const text = JSON.stringify(rows);
  if (runMain(text) !== reference(text)) { console.log('RAND FAIL', text.slice(0, 200)); fails++; }
  checked++;
}
console.log(`done: ${cases.length} fixed + ${checked} random cases, fails=${fails}`);
process.exit(fails ? 1 : 0);
