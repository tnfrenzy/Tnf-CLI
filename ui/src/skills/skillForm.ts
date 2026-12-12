/**
 * Skill input form logic. The schema and answer validation live once in src/core/skill-workshop/inputs.ts (pure, no Node
 * imports) and are re-exported here; only the two form-only helpers below belong to the UI.
 */
import { groupFields, type InputsSchema } from "../../../src/core/skill-workshop/inputs";

export * from "../../../src/core/skill-workshop/inputs";

/** First field id with an error, in displayed (grouped) order, for scroll/focus. */
export function firstMissingKey(schema: InputsSchema, errors: Record<string, string>): string | undefined {
  for (const g of groupFields(schema)) for (const f of g.fields) if (errors[f.id]) return f.id;
  return undefined;
}

/** DOM id of a form field control. */
export function formFieldDomId(id: string): string {
  return `skillform-${id.replace(/[^A-Za-z0-9_-]/g, "_")}`;
}
