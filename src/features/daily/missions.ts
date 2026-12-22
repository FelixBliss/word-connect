/** Daily bonus-word missions award stars through the daily completion flow, never credits. */
export const MISSION_STARS = 2;
export type MissionDifficulty = "easy" | "medium" | "hard";
export type Mission = { id: string; text: string; target: number };

const MISSIONS: Mission[] = [
  { id: "bonus-2", text: "Find 2 bonus words", target: 2 },
  { id: "bonus-3", text: "Find 3 bonus words", target: 3 },
  { id: "bonus-4", text: "Find 4 bonus words", target: 4 },
  { id: "bonus-5", text: "Find 5 bonus words", target: 5 },
  { id: "bonus-6", text: "Find 6 bonus words", target: 6 },
  { id: "bonus-7", text: "Find 7 bonus words", target: 7 },
  { id: "bonus-8", text: "Find 8 bonus words", target: 8 },
  { id: "bonus-10", text: "Find 10 bonus words", target: 10 },
];

export function missionFor(date: string): Mission {
  let hash = 0;
  for (const character of date) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return MISSIONS[hash % MISSIONS.length];
}

export type MissionProgress = { bonusWords: number };
export function progressFrom(foundBonus: string[]): MissionProgress { return { bonusWords: foundBonus.length }; }
export function missionCount(progress: MissionProgress): number { return progress.bonusWords; }
export function missionDone(mission: Mission, progress: MissionProgress): boolean { return missionCount(progress) >= mission.target; }
