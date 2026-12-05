import { Fragment, type ReactNode } from "react";
import type { DiffFile } from "./DiffView.js";
import { trimTrailingEmpty } from "./DiffView.js";
import { numberLines, type DiffComment } from "../../run/diffComments.js";
import { pairSplitRows, type SplitCell } from "../../run/diffSplit.js";
import type { SyntaxLang } from "../../run/syntaxHighlight.js";
import { HighlightedText } from "./HighlightedText.js";

export interface SplitFileBodyProps {
  file: DiffFile;
  lang: SyntaxLang | null;
  onLineClick?: (file: string, line: number, side: "new" | "old") => void;
  comments?: DiffComment[];
  renderAfterLine?: (file: string, line: number, side: "new" | "old") => ReactNode | null;
}

export function SplitFileBody({ file, lang, onLineClick, comments, renderAfterLine }: SplitFileBodyProps) {
  const rows = pairSplitRows(numberLines(trimTrailingEmpty(file.lines)));

  const isClickable = (c: SplitCell): boolean => Boolean(onLineClick) && c.clickable;

  const renderCell = (cell: SplitCell | null) => {
    if (!cell) return <div className="ds-cell ds-empty" />;
    const clickable = isClickable(cell);
    const has = clickable && (comments ?? []).some((c) => c.file === file.path && c.line === cell.line && c.side === cell.side);
    const cls = `ds-cell dl ${cell.kind}${clickable ? " clickable" : ""}${has ? " has-comment" : ""}`;
    return (
      <div
        className={cls}
        data-line={clickable ? cell.line : undefined}
        data-side={clickable ? cell.side : undefined}
        role={clickable ? "button" : undefined}
        tabIndex={clickable ? 0 : undefined}
        onClick={clickable && onLineClick ? () => onLineClick(file.path, cell.line, cell.side) : undefined}
        onKeyDown={
          clickable && onLineClick
            ? (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onLineClick(file.path, cell.line, cell.side);
                }
              }
            : undefined
        }
      >
        <span className="ln">{onLineClick ? cell.line : ""}</span>
        <span className="lt"><HighlightedText text={cell.text} lang={lang} /></span>
      </div>
    );
  };

  return (
    <div className="mono diff-body diff-split">
      {rows.map((row, i) => {
        if (row.type !== "pair") {
          return (
            <div className="ds-row" key={i}>
              <div className={`ds-full dl ${row.type}`}>{row.text}</div>
            </div>
          );
        }
        const afters: ReactNode[] = [];
        if (renderAfterLine) {
          for (const cell of [row.left, row.right]) {
            if (!cell || !isClickable(cell)) continue;
            const after = renderAfterLine(file.path, cell.line, cell.side);
            if (after != null) {
              afters.push(
                <div className="ds-row" key={`a-${cell.side}`}>
                  <div className="ds-full dl-inline">{after}</div>
                </div>,
              );
            }
          }
        }
        return (
          <Fragment key={i}>
            <div className="ds-row">
              {renderCell(row.left)}
              {renderCell(row.right)}
            </div>
            {afters}
          </Fragment>
        );
      })}
    </div>
  );
}
