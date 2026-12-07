import definitionSource from "./definitions.json?raw";
import { normalizeWord } from "./normalize";

const definitions = JSON.parse(definitionSource) as Record<string, string[]>;

/** Returns all sourced WordNet senses, or an empty array when no source entry exists. */
export function getWordDefinitions(value: string): string[] {
  return definitions[normalizeWord(value).toLowerCase()] ?? [];
}

export function getDefinitionWordCount(): number {
  return Object.keys(definitions).length;
}
