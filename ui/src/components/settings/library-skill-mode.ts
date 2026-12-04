/** Pure helpers for the "library skills on demand" switch in the Tuning draft (no React). */
export const LIBRARY_ON_DEMAND_KEY = "libraryOnDemandSkills";

export type LibraryDraft = Record<string, string | boolean>;

/** True only when the draft holds the boolean `true`; missing/undefined/string -> false. */
export function readOnDemand(draft: LibraryDraft | Record<string, unknown>): boolean {
  return (draft as Record<string, unknown>)[LIBRARY_ON_DEMAND_KEY] === true;
}

/** Returns a NEW draft with the switch set; the input is never mutated. */
export function writeOnDemand<T extends Record<string, unknown>>(draft: T, on: boolean): T & { libraryOnDemandSkills: boolean } {
  return { ...draft, [LIBRARY_ON_DEMAND_KEY]: on };
}
