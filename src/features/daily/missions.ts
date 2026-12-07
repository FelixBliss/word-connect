/**
 * The daily mission: one goal per day, picked from a fixed list by date, so everyone gets the same
 * mission on the same day and it works offline.
 */
export type Mission = { id: string; text: string; target: number };

export const MISSION_STARS = 2;

const MISSIONS: Mission[] = [
  { id: "bonus-2", text: "Find 2 bonus words", target: 2 },
  { id: "bonus-3", text: "Find 3 bonus words", target: 3 },
  { id: "bonus-4", text: "Find 4 bonus words", target: 4 },
];

/** A stable hash of the date picks the mission, so it doesn't change during the day. */
export function missionFor(date: string): Mission {
  let hash = 0;
  for (const character of date) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return MISSIONS[hash % MISSIONS.length];
}

export type MissionProgress = { bonusWords: number };

export function progressFrom(foundBonus: string[]): MissionProgress {
  return { bonusWords: foundBonus.length };
}

export function missionCount(progress: MissionProgress): number {
  return progress.bonusWords;
}

export function missionDone(mission: Mission, progress: MissionProgress): boolean {
  return missionCount(progress) >= mission.target;
}
