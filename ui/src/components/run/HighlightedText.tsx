import { Fragment } from "react";
import type { ReactElement } from "react";
import { tokenizeLine } from "../../run/syntaxHighlight.js";
import type { SyntaxLang } from "../../run/syntaxHighlight.js";

export function HighlightedText(props: { text: string; lang: SyntaxLang | null }): ReactElement {
  const tokens = tokenizeLine(props.text, props.lang);
  return (
    <>
      {tokens.map((tok, i) =>
        tok.type === "plain" ? (
          <Fragment key={i}>{tok.text}</Fragment>
        ) : (
          <span key={i} className={"tok-" + tok.type}>
            {tok.text}
          </span>
        ),
      )}
    </>
  );
}
