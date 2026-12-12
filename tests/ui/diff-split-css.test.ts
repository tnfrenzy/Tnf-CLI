import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../../ui/src/styles.css', import.meta.url), 'utf8');

describe('split diff css', () => {
  it('has new split selectors', () => {
    expect(css).toContain('.diff-mode-toggle');
    expect(css).toMatch(/aria-pressed=["']true["']/);
    expect(css).toMatch(/\.diff-split\s+\.ds-row/);
    expect(css).toMatch(/grid-template-columns\s*:\s*1fr\s+1fr/);
    expect(css).toMatch(/\.ds-cell[^{]*\{[^}]*white-space\s*:\s*pre/);
    expect(css).toContain('.ds-empty');
    expect(css).toContain('.ds-full');
    expect(css).toMatch(/grid-column\s*:\s*1\s*\/\s*-1/);
    expect(css).toContain('.dl-prefix');
    for (const t of ['kw', 'str', 'num', 'com', 'punct']) expect(css).toContain('.tok-' + t);
    expect(css).toContain('.diff-large-note');
  });

  it('keeps legacy unified selectors', () => {
    expect(css).toMatch(/\.diff-body \.dl\s*\{/);
    for (const s of ['.diff-body .dl.add', '.diff-body .dl.del', '.diff-body .dl.clickable', '.diff-body .dl.has-comment', '.diff-body .dl-inline']) {
      expect(css).toContain(s);
    }
  });

  it('narrow media block contains .diff-split', () => {
    const click = css.search(/\.diff-body \.dl\.clickable\s*\{\s*min-height/);
    expect(click).toBeGreaterThanOrEqual(0);
    const start = css.slice(0, click).lastIndexOf('@media');
    expect(css.slice(start, click)).toMatch(/@media\s*\(max-width\s*:\s*480px\)/);
    const rest = css.slice(start);
    const end = rest.indexOf('\n}');
    const block = rest.slice(0, end);
    expect(block).toMatch(/\.diff-split/);
  });
});
