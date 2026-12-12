// Read-only report: exports nobody imports (dead code candidates) and duplicated blocks. No packages are downloaded.
// Usage: node scripts/find-dead-and-dup.mjs [--dup-lines 12] [--json out.json]
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const root = process.cwd();
const args = process.argv.slice(2);
const dupLines = Number(args[args.indexOf("--dup-lines") + 1]) || 12;
const jsonOut = args.includes("--json") ? args[args.indexOf("--json") + 1] : null;

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", "build", "dist", ".git"].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx|mjs|js)$/.test(e.name) && !e.name.endsWith(".d.ts")) out.push(p);
  }
  return out;
}

const srcFiles = [...walk(path.join(root, "src")), ...walk(path.join(root, "ui", "src"))];
const testFiles = fs.existsSync(path.join(root, "tests")) ? walk(path.join(root, "tests")) : [];
const otherFiles = ["scripts", "tools", "fixtures"].flatMap((d) => (fs.existsSync(path.join(root, d)) ? walk(path.join(root, d)) : []));
const text = new Map([...srcFiles, ...testFiles, ...otherFiles].map((f) => [f, fs.readFileSync(f, "utf8")]));

// 1. exported names per source file
const exportsOf = [];
for (const f of srcFiles) {
  const sf = ts.createSourceFile(f, text.get(f), ts.ScriptTarget.Latest, true, f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  sf.forEachChild((n) => {
    const mods = ts.canHaveModifiers(n) ? ts.getModifiers(n) : undefined;
    if (!mods?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) return;
    if (ts.isVariableStatement(n)) for (const d of n.declarationList.declarations) if (ts.isIdentifier(d.name)) exportsOf.push({ file: f, name: d.name.text, line: sf.getLineAndCharacterOfPosition(n.getStart()).line + 1 });
    else if ((ts.isFunctionDeclaration(n) || ts.isClassDeclaration(n) || ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n) || ts.isEnumDeclaration(n)) && n.name) exportsOf.push({ file: f, name: n.name.text, line: sf.getLineAndCharacterOfPosition(n.getStart()).line + 1 });
  });
}
const wordCount = (name, files) => {
  const re = new RegExp(`(?<![\\w$])${name.replace(/\$/g, "\\$")}(?![\\w$])`, "g");
  let n = 0;
  for (const f of files) n += (text.get(f).match(re) ?? []).length;
  return n;
};
const nonTest = [...srcFiles, ...otherFiles];
const dead = [];
const testOnly = [];
for (const e of exportsOf) {
  const own = (text.get(e.file).match(new RegExp(`(?<![\\w$])${e.name.replace(/\$/g, "\\$")}(?![\\w$])`, "g")) ?? []).length;
  const others = nonTest.filter((f) => f !== e.file);
  if (wordCount(e.name, others) > 0) continue;
  if (wordCount(e.name, testFiles) > 0) testOnly.push({ ...e, own });
  else dead.push({ ...e, own });
}

// 2. duplicated blocks: normalized windows of N consecutive non-trivial lines
const norm = (l) => l.trim().replace(/\s+/g, " ");
const trivial = (l) => l.length < 4 || /^[{}()\[\];,]+$/.test(l) || l.startsWith("//") || l.startsWith("*") || l.startsWith("/*") || l.startsWith("import ");
const index = new Map();
for (const f of srcFiles) {
  const lines = text.get(f).split("\n").map(norm);
  const keep = lines.map((l, i) => ({ l, i })).filter((x) => !trivial(x.l));
  for (let k = 0; k + dupLines <= keep.length; k++) {
    const win = keep.slice(k, k + dupLines);
    if (win[dupLines - 1].i - win[0].i > dupLines * 2) continue;
    const key = win.map((x) => x.l).join("\n");
    if (!index.has(key)) index.set(key, []);
    index.get(key).push({ file: f, line: win[0].i + 1 });
  }
}
const clones = [];
const seen = new Set();
for (const [, locs] of index) {
  if (locs.length < 2) continue;
  const distinct = [...new Map(locs.map((l) => [`${l.file}:${l.line}`, l])).values()];
  const files = new Set(distinct.map((d) => d.file));
  if (distinct.length < 2) continue;
  const id = distinct.map((d) => `${d.file}:${Math.floor(d.line / dupLines)}`).sort().join("|");
  if (seen.has(id)) continue;
  seen.add(id);
  clones.push({ count: distinct.length, files: files.size, at: distinct.slice(0, 4).map((d) => `${path.relative(root, d.file).replace(/\\/g, "/")}:${d.line}`) });
}
// merge overlapping windows: keep one per (file pair) group of consecutive lines
const merged = [];
const used = new Set();
for (const c of clones.sort((a, b) => a.at[0].localeCompare(b.at[0]))) {
  const k = c.at.map((a) => { const [f, l] = a.split(/:(?=\d+$)/); return `${f}:${Math.floor(Number(l) / (dupLines * 2))}`; }).join("|");
  if (used.has(k)) continue;
  used.add(k);
  merged.push(c);
}

const report = { exports: exportsOf.length, dead, testOnly, duplicateBlocks: merged };
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(report, null, 1));
console.log(`exports ${exportsOf.length} | unused anywhere: ${dead.length} | used only by tests: ${testOnly.length} | duplicate blocks (>=${dupLines} lines): ${merged.length}`);
const rel = (f) => path.relative(root, f).replace(/\\/g, "/");
console.log("\n== unused exports (no import in src/ui/scripts/tools/tests)");
for (const d of dead) console.log(`${rel(d.file)}:${d.line} ${d.name}`);
console.log("\n== exports used only by tests");
for (const d of testOnly) console.log(`${rel(d.file)}:${d.line} ${d.name}`);
console.log("\n== duplicate blocks");
for (const c of merged) console.log(`${c.count}x in ${c.files} file(s): ${c.at.join("  <>  ")}`);
