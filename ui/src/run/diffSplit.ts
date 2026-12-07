import type { NumberedLine } from "./diffComments.js";

export type SplitCell = {
  kind: "add" | "del" | "ctx";
  text: string;
  line: number;
  side: "old" | "new";
  clickable: boolean;
};

export type SplitRow =
  | { type: "hunk" | "meta"; text: string }
  | { type: "pair"; left: SplitCell | null; right: SplitCell | null };

/**
 * Pair diff lines into side-by-side rows. A block is a run of del lines
 * followed by a run of add lines; del[i] pairs with add[i]. Meta lines inside
 * a block do not break it and are emitted after the block's pair rows.
 * Does not mutate the input; single O(n) pass.
 */
export function pairSplitRows(lines: NumberedLine[]): SplitRow[] {
  const out: SplitRow[] = [];
  let dels: SplitCell[] = [];
  let adds: SplitCell[] = [];
  let metas: SplitRow[] = [];

  const flush = (): void => {
    const n = Math.max(dels.length, adds.length);
    for (let i = 0; i < n; i++) {
      out.push({ type: "pair", left: dels[i] ?? null, right: adds[i] ?? null });
    }
    for (const m of metas) out.push(m);
    dels = [];
    adds = [];
    metas = [];
  };

  for (const l of lines) {
    if (l.kind === "hunk") {
      flush();
      out.push({ type: "hunk", text: l.text });
      continue;
    }
    if (l.kind === "meta") {
      metas.push({ type: "meta", text: l.text });
      continue;
    }
    const text = l.text.slice(1);
    if (l.kind === "ctx") {
      if (l.oldLine === null || l.newLine === null) {
        metas.push({ type: "meta", text: l.text });
        continue;
      }
      flush();
      out.push({
        type: "pair",
        left: { kind: "ctx", text, line: l.oldLine, side: "old", clickable: false },
        right: { kind: "ctx", text, line: l.newLine, side: "new", clickable: true },
      });
    } else if (l.kind === "del") {
      if (l.oldLine === null) {
        metas.push({ type: "meta", text: l.text });
        continue;
      }
      if (adds.length > 0) flush();
      dels.push({ kind: "del", text, line: l.oldLine, side: "old", clickable: true });
    } else {
      if (l.newLine === null) {
        metas.push({ type: "meta", text: l.text });
        continue;
      }
      adds.push({ kind: "add", text, line: l.newLine, side: "new", clickable: true });
    }
  }
  flush();
  return out;
}
