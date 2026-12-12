import fs from "node:fs";
import path from "node:path";
import { collectEnvSecretValues, collectSensitiveEnvMapValues } from "./redact-env.js";
import type { RunRedactor } from "./redact-event.js";
import { writeRedactionReport } from "./redact-report.js";

type EnvMap = Record<string, string | undefined>;

const TEMPLATE_SUFFIX = /\.(example|sample|template)$/i;

function topLevelEnvFiles(root: string): string[] {
  try {
    return fs
      .readdirSync(root, { withFileTypes: true })
      .filter((e) => e.isFile() && e.name.startsWith(".env") && !TEMPLATE_SUFFIX.test(e.name))
      .map((e) => e.name);
  } catch {
    return [];
  }
}

/** Literal secret values to mask for a run: copied .env files, read-only repo .env*, child and process env. */
export function buildRunRedactValues(a: {
  worktreePath?: string | null;
  copiedFiles?: readonly string[];
  repoRoot?: string | null;
  childEnv?: EnvMap;
  processEnv?: EnvMap;
}): string[] {
  const out = new Set<string>();
  if (a.worktreePath) {
    const wt = a.worktreePath;
    for (const v of collectEnvSecretValues(wt, [...(a.copiedFiles ?? [])])) out.add(v);
  }
  if (a.repoRoot) {
    for (const v of collectEnvSecretValues(a.repoRoot, topLevelEnvFiles(a.repoRoot))) out.add(v);
  }
  for (const v of collectSensitiveEnvMapValues(a.childEnv ?? {})) out.add(v);
  for (const v of collectSensitiveEnvMapValues(a.processEnv ?? process.env)) out.add(v);
  return [...out];
}

/** Writes <dataDir>/runs/<runId>/redactions.json when something was masked; never throws. */
export function finalizeRunRedaction(dataDir: string, runId: string, redactor: RunRedactor | undefined): string | null {
  if (!redactor) return null;
  try {
    return writeRedactionReport(path.join(dataDir, "runs", runId), redactor.tally);
  } catch {
    return null;
  }
}
