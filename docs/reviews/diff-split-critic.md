# Diff split view — critic review

Scope: `DiffView.tsx`, `DiffSplitView.tsx`, `diffSplit.ts`, `syntaxHighlight.ts`, `HighlightedText.tsx`, `RunPage.tsx`, `prefs.ts`, `diffComments.ts`. No source was changed by this review.

## (a) Line/side parity with unified mode and the comment pipeline
Không phát hiện vấn đề. Unified mode sends `(path, newLine, "new")` for add/ctx and `(path, oldLine, "old")` for del. Split mode emits the same pairs: del cell -> old, add cell -> new, ctx -> only the right (new) cell is clickable. This is exactly what `validateComments`, `patchFingerprint` and `buildFollowupPrompt` consume, because both modes derive numbers from the same `numberLines()` output. Hunks without counts (`@@ -5 +5 @@`) are covered by `HUNK_RE`'s optional groups; new files (only add) and deleted files (only del) yield one-sided rows; the `\ No newline at end of file` marker is a ctx/meta line with null numbers and is pushed to the meta list, so it is not clickable and does not shift numbering. Covered by `tests/ui/diff-split-qa.test.ts` (5, 6).

## (b) Switching mode while a comment editor is open
- **Mức: vừa** — `ui/src/components/run/DiffCommentPanel.tsx:14`: `CommentEditor` keeps the typed text in local `useState`. Toggling Unified/Split re-renders the file body from a different element tree, so the editor unmounts and remounts with `initial` = last *saved* text. Saved drafts (held by `RunPage`) and the `editing` anchor survive, but text typed and not yet saved is lost. Đề xuất: lift the in-progress text into `RunPage` (`editingText`) and feed it back as `initial`, or add an `onChange` prop on `CommentEditor`.
- Anchor and single-render are fine: the draft box appears exactly once, after the same (file, line, side), in both modes (QA test 7).

## (c) Keyboard accessibility
Không phát hiện vấn đề. Clickable cells in both modes have `role="button"`, `tabIndex=0` and Enter/Space handlers. The toggle uses real `<button>` elements inside a `role="group"` with an `aria-label`, and exposes state via `aria-pressed`. Tab order in split mode follows row order, left cell then right cell. Thấp (không bắt buộc): focus styling of `.ds-cell.clickable` relies on browser default outline.

## (d) Raw HTML and external resources
Không phát hiện vấn đề. Diff text is rendered only as React text nodes (including tokens); there is no `dangerouslySetInnerHTML`, `innerHTML`, external URL or dynamic import in the five new/changed source files (QA tests 3 and 4).

## (e) Performance with large files and many files
- **Mức: thấp** — `DiffView.tsx:84`: `numberLines`/`pairSplitRows` run on every render for every open file (first 6 files are open by default). 20,000-line pairing measures well under 500 ms, so acceptable; memoising per file would remove repeat work when typing a comment. Đề xuất: `useMemo` keyed by `f` in `SplitFileBody`.
- Highlighting is off above `HIGHLIGHT_MAX_LINES` (3000) with a visible note; tokenizer is regex-per-line with no backtracking blow-up (QA test 2).

## Việc cho integrate
1. Keep unsaved comment text when switching mode (see (b)): lift editor text into `RunPage` state.
2. (Tùy chọn) memoise `pairSplitRows(numberLines(...))` per file in `SplitFileBody`.
3. Chạy toàn bộ test, typecheck, build; xác nhận i18n vi/en cùng bộ khóa.
