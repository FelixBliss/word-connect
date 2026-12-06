export type WordDirection = "across" | "down";
export type CrosswordPlacement = { word: string; x: number; y: number; direction: WordDirection };
export type CrosswordCell = { x: number; y: number; letter: string; wordIds: string[] };
export type CrosswordLayout = { width: number; height: number; placements: CrosswordPlacement[]; cells: CrosswordCell[] };

type OccupiedCell = { letter: string; directions: Set<WordDirection>; wordIds: Set<string> };
type Candidate = { placement: CrosswordPlacement; area: number; distance: number; endpointScore: number };
const key = (x: number, y: number) => x + "," + y;
const stepFor = (direction: WordDirection) => direction === "across" ? { x: 1, y: 0 } : { x: 0, y: 1 };

function occupiedCells(placements: CrosswordPlacement[]): Map<string, OccupiedCell> {
  const occupied = new Map<string, OccupiedCell>();
  for (const placement of placements) {
    const step = stepFor(placement.direction);
    for (let index = 0; index < placement.word.length; index++) {
      const cellKey = key(placement.x + step.x * index, placement.y + step.y * index);
      const cell = occupied.get(cellKey) ?? { letter: placement.word[index], directions: new Set<WordDirection>(), wordIds: new Set<string>() };
      cell.directions.add(placement.direction);
      cell.wordIds.add(placement.word);
      occupied.set(cellKey, cell);
    }
  }
  return occupied;
}

function placementFits(word: string, placement: CrosswordPlacement, placements: CrosswordPlacement[]): boolean {
  const occupied = occupiedCells(placements);
  const step = stepFor(placement.direction);
  let crossings = 0;
  for (let index = 0; index < word.length; index++) {
    const cell = occupied.get(key(placement.x + step.x * index, placement.y + step.y * index));
    if (!cell) continue;
    if (cell.letter !== word[index] || cell.directions.has(placement.direction)) return false;
    crossings++;
  }
  return crossings > 0;
}

function candidatesFor(word: string, placements: CrosswordPlacement[]): Candidate[] {
  const candidates: Candidate[] = [];
  const seen = new Set<string>();
  for (const existing of placements) {
    const oldStep = stepFor(existing.direction);
    const direction: WordDirection = existing.direction === "across" ? "down" : "across";
    const newStep = stepFor(direction);
    for (let oldIndex = 0; oldIndex < existing.word.length; oldIndex++) {
      const letter = existing.word[oldIndex];
      const ix = existing.x + oldStep.x * oldIndex;
      const iy = existing.y + oldStep.y * oldIndex;
      for (let newIndex = 0; newIndex < word.length; newIndex++) {
        if (word[newIndex] !== letter) continue;
        const x = ix - newStep.x * newIndex;
        const y = iy - newStep.y * newIndex;
        const signature = direction + ":" + x + ":" + y;
        if (seen.has(signature)) continue;
        seen.add(signature);
        const placement = { word, x, y, direction };
        if (!placementFits(word, placement, placements)) continue;
        const minX = Math.min(0, ...placements.map((p) => p.x), x);
        const minY = Math.min(0, ...placements.map((p) => p.y), y);
        const maxX = Math.max(...placements.map((p) => p.x + (p.direction === "across" ? p.word.length - 1 : 0)), x + (direction === "across" ? word.length - 1 : 0));
        const maxY = Math.max(...placements.map((p) => p.y + (p.direction === "down" ? p.word.length - 1 : 0)), y + (direction === "down" ? word.length - 1 : 0));
        const endpointScore = Number(oldIndex === 0 || oldIndex === existing.word.length - 1) + Number(newIndex === 0 || newIndex === word.length - 1);
        candidates.push({ placement, area: (maxX - minX + 1) * (maxY - minY + 1), distance: Math.abs(x) + Math.abs(y), endpointScore });
      }
    }
  }
  return candidates.sort((a, b) => b.endpointScore - a.endpointScore || a.area - b.area || a.distance - b.distance);
}

function hasOnlyIntendedRuns(placements: CrosswordPlacement[]): boolean {
  const occupied = occupiedCells(placements);
  const intended = (direction: WordDirection, x: number, y: number, word: string) =>
    placements.some((p) => p.direction === direction && p.x === x && p.y === y && p.word === word);
  const minX = Math.min(...placements.map((p) => p.x));
  const minY = Math.min(...placements.map((p) => p.y));
  const maxX = Math.max(...placements.map((p) => p.x + (p.direction === "across" ? p.word.length - 1 : 0)));
  const maxY = Math.max(...placements.map((p) => p.y + (p.direction === "down" ? p.word.length - 1 : 0)));

  for (let y = minY; y <= maxY; y++) {
    let run = "";
    let startX = minX;
    for (let x = minX; x <= maxX + 1; x++) {
      const cell = x <= maxX ? occupied.get(key(x, y)) : undefined;
      if (cell) { if (!run) startX = x; run += cell.letter; }
      else { if (run.length >= 3 && !intended("across", startX, y, run)) return false; run = ""; }
    }
  }
  for (let x = minX; x <= maxX; x++) {
    let run = "";
    let startY = minY;
    for (let y = minY; y <= maxY + 1; y++) {
      const cell = y <= maxY ? occupied.get(key(x, y)) : undefined;
      if (cell) { if (!run) startY = y; run += cell.letter; }
      else { if (run.length >= 3 && !intended("down", x, startY, run)) return false; run = ""; }
    }
  }
  return true;
}

export function buildCrosswordLayout(inputWords: string[]): CrosswordLayout | null {
  const words = inputWords.map((word) => word.trim().toUpperCase());
  if (!words.length || words.some((word) => !/^[A-Z]{3,}$/.test(word)) || new Set(words).size !== words.length) return null;
  const ordered = [...words].sort((a, b) => b.length - a.length || a.localeCompare(b));
  const placements: CrosswordPlacement[] = [{ word: ordered[0], x: 0, y: 0, direction: "across" }];
  let visited = 0;
  const searchLimit = 24000;

  const placeRemaining = (remaining: string[]): boolean => {
    if (!remaining.length) return hasOnlyIntendedRuns(placements);
    if (++visited > searchLimit) return false;
    const options = remaining.map((word) => ({ word, candidates: candidatesFor(word, placements) }))
      .filter((option) => option.candidates.length)
      .sort((a, b) => a.candidates.length - b.candidates.length || b.word.length - a.word.length || a.word.localeCompare(b.word));
    for (const option of options) {
      for (const candidate of option.candidates) {
        placements.push(candidate.placement);
        if (placeRemaining(remaining.filter((word) => word !== option.word))) return true;
        placements.pop();
      }
    }
    return false;
  };

  if (!placeRemaining(ordered.slice(1))) return null;
  const minX = Math.min(...placements.map((p) => p.x));
  const minY = Math.min(...placements.map((p) => p.y));
  const shifted = placements.map((p) => ({ ...p, x: p.x - minX, y: p.y - minY }));
  const occupied = occupiedCells(shifted);
  const width = Math.max(...shifted.map((p) => p.x + (p.direction === "across" ? p.word.length - 1 : 0))) + 1;
  const height = Math.max(...shifted.map((p) => p.y + (p.direction === "down" ? p.word.length - 1 : 0))) + 1;
  const cells: CrosswordCell[] = [...occupied.entries()].map(([cellKey, cell]) => {
    const [x, y] = cellKey.split(",").map(Number);
    return { x, y, letter: cell.letter, wordIds: [...cell.wordIds].sort() };
  }).sort((a, b) => a.y - b.y || a.x - b.x);
  return { width, height, placements: shifted, cells };
}

export function hasConnectedWordNetwork(words: string[]): boolean {
  if (words.length <= 1) return true;
  const normalized = words.map((word) => word.toUpperCase());
  const reached = new Set<number>([0]);
  const queue = [0];
  while (queue.length) {
    const current = queue.shift()!;
    const letters = new Set(normalized[current]);
    for (let index = 0; index < normalized.length; index++) {
      if (reached.has(index)) continue;
      if ([...normalized[index]].some((letter) => letters.has(letter))) { reached.add(index); queue.push(index); }
    }
  }
  return reached.size === normalized.length;
}
