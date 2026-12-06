export type WordDirection = "across" | "down";
export type CrosswordPlacement = { word: string; x: number; y: number; direction: WordDirection };
export type CrosswordCell = { x: number; y: number; letter: string; wordIds: string[] };
export type CrosswordLayout = { width: number; height: number; placements: CrosswordPlacement[]; cells: CrosswordCell[] };

type OccupiedCell = { letter: string; directions: Set<WordDirection>; wordIds: Set<string> };
type Candidate = { placement: CrosswordPlacement; area: number; distance: number };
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
  const perpendicular: WordDirection = placement.direction === "across" ? "down" : "across";
  const candidateKeys = new Set<string>();
  let crossings = 0;

  for (let index = 0; index < word.length; index++) {
    const x = placement.x + step.x * index;
    const y = placement.y + step.y * index;
    const cellKey = key(x, y);
    candidateKeys.add(cellKey);
    const existing = occupied.get(cellKey);
    if (existing) {
      if (existing.letter !== word[index] || existing.directions.has(placement.direction)) return false;
      crossings++;
    }
  }
  if (!crossings) return false;

  for (let index = 0; index < word.length; index++) {
    const x = placement.x + step.x * index;
    const y = placement.y + step.y * index;
    const current = occupied.get(key(x, y));
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
      const neighbourKey = key(x + dx, y + dy);
      if (candidateKeys.has(neighbourKey)) continue;
      const neighbour = occupied.get(neighbourKey);
      if (!neighbour) continue;
      const continuationOfCrossing = Boolean(current?.directions.has(perpendicular) && neighbour.directions.has(perpendicular));
      if (!continuationOfCrossing) return false;
    }
  }
  return true;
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
        candidates.push({ placement, area: (maxX - minX + 1) * (maxY - minY + 1), distance: Math.abs(x) + Math.abs(y) });
      }
    }
  }
  return candidates.sort((a, b) => a.area - b.area || a.distance - b.distance);
}

export function buildCrosswordLayout(inputWords: string[]): CrosswordLayout | null {
  const words = inputWords.map((word) => word.trim().toUpperCase());
  if (!words.length || words.some((word) => !/^[A-Z]{3,}$/.test(word)) || new Set(words).size !== words.length) return null;
  const ordered = [...words].sort((a, b) => b.length - a.length || a.localeCompare(b));
  const placements: CrosswordPlacement[] = [{ word: ordered[0], x: 0, y: 0, direction: "across" }];
  let visited = 0;
  const searchLimit = 12000;

  const placeNext = (index: number): boolean => {
    if (index >= ordered.length) return true;
    if (++visited > searchLimit) return false;
    for (const candidate of candidatesFor(ordered[index], placements)) {
      placements.push(candidate.placement);
      if (placeNext(index + 1)) return true;
      placements.pop();
    }
    return false;
  };
  if (!placeNext(1)) return null;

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
      if ([...normalized[index]].some((letter) => letters.has(letter))) {
        reached.add(index);
        queue.push(index);
      }
    }
  }
  return reached.size === normalized.length;
}
