import { normalizeWord } from "./normalize";

let definitionsPromise: Promise<Record<string, string[]>> | undefined;

async function loadDefinitions(): Promise<Record<string, string[]>> {
  definitionsPromise ??= import("./definitions.json?raw").then(({ default: source }) =>
    JSON.parse(source) as Record<string, string[]>
  );
  return definitionsPromise;
}

/** Loads the offline WordNet payload only when a player opens a word meaning. */
export async function getWordDefinitions(value: string): Promise<string[]> {
  const definitions = await loadDefinitions();
  return definitions[normalizeWord(value).toLowerCase()] ?? [];
}
