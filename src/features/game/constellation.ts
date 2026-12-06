export type ConstellationTile = {
  id: string;
  letter: string;
  x: number;
  y: number;
  wordIds: string[];
};

export type ConstellationRoute = {
  id: string;
  word: string;
  tileIds: string[];
};

export type ConstellationLayout = {
  tiles: ConstellationTile[];
  routes: ConstellationRoute[];
};

type Cell = { row: number; col: number };
type Direction = readonly [number, number];
type Placement = { word: string; cells: Cell[] };

const DIRECTIONS: Direction[] = [
  [0, 1], [0, -1], [1, 0], [-1, 0],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
];

const cellKey = (cell: Cell) => `${cell.row},${cell.col}`;

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

function candidateCells(start: Cell, direction: Direction, length: number): Cell[] {
  return Array.from({ length }, (_, index) => ({
    row: start.row + direction[0] * index,
    col: start.col + direction[1] * index,
  }));
}

function fits(
  word: string,
  cells: Cell[],
  grid: Map<string, string>,
  gridSize: number,
  requiredOverlaps: number,
): boolean {
  const ownCells = new Set(cells.map(cellKey));
  let overlaps = 0;

  for (let index = 0; index < cells.length; index++) {
    const cell = cells[index];
    if (cell.row < 0 || cell.col < 0 || cell.row >= gridSize || cell.col >= gridSize) return false;

    const key = cellKey(cell);
    const existing = grid.get(key);
    if (existing !== undefined) {
      if (existing !== word[index]) return false;
      overlaps++;
      continue;
    }

    // Reject side-touching letters that could create accidental, unplanned words.
    for (const [rowOffset, colOffset] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const neighbor = `${cell.row + rowOffset},${cell.col + colOffset}`;
      if (!ownCells.has(neighbor) && grid.has(neighbor)) return false;
    }
  }

  return overlaps === requiredOverlaps;
}

function tryBuild(
  words: string[],
  random: () => number,
  gridSize: number,
): Placement[] | null {
  const center = Math.floor(gridSize / 2);
  const firstDirection = shuffled([...DIRECTIONS], random)[0];
  const firstStart = {
    row: center - Math.floor((words[0].length - 1) / 2) * firstDirection[0],
    col: center - Math.floor((words[0].length - 1) / 2) * firstDirection[1],
  };
  const firstCells = candidateCells(firstStart, firstDirection, words[0].length);
  const grid = new Map<string, string>();
  if (!fits(words[0], firstCells, grid, gridSize, 0)) return null;

  const placed: Placement[] = [{ word: words[0], cells: firstCells }];
  firstCells.forEach((cell, index) => grid.set(cellKey(cell), words[0][index]));

  for (const word of words.slice(1)) {
    const candidates: Array<{ start: Cell; direction: Direction }> = [];
    const seen = new Set<string>();

    for (const existing of placed) {
      existing.cells.forEach((existingCell, existingIndex) => {
        if (existing.word[existingIndex] !== word[0] && !word.includes(existing.word[existingIndex])) return;
        for (let wordIndex = 0; wordIndex < word.length; wordIndex++) {
          if (word[wordIndex] !== existing.word[existingIndex]) continue;
          for (const direction of DIRECTIONS) {
            const start = {
              row: existingCell.row - direction[0] * wordIndex,
              col: existingCell.col - direction[1] * wordIndex,
            };
            const key = `${start.row},${start.col},${direction[0]},${direction[1]}`;
            if (!seen.has(key)) {
              seen.add(key);
              candidates.push({ start, direction });
            }
          }
        }
      });
    }

    let accepted: Cell[] | undefined;
    for (const candidate of shuffled(candidates, random)) {
      const cells = candidateCells(candidate.start, candidate.direction, word.length);
      if (fits(word, cells, grid, gridSize, 1)) {
        accepted = cells;
        break;
      }
    }

    if (!accepted) return null;
    placed.push({ word, cells: accepted });
    accepted.forEach((cell, index) => grid.set(cellKey(cell), word[index]));
  }

  return placed;
}

/**
 * Builds a crossword-like constellation for the required answers.
 * This is presentation data only: it never validates or scores submitted words.
 * Returns null for malformed input or when no complete layout is found.
 */
export function generateConstellationLayout(
  inputWords: readonly string[],
  seed: number,
  gridSize = 15,
  attempts = 240,
): ConstellationLayout | null {
  if (!Number.isInteger(gridSize) || gridSize < 9 || gridSize > 31) return null;
  if (!Number.isInteger(attempts) || attempts < 1 || attempts > 2000) return null;
  if (!Number.isFinite(seed) || inputWords.length < 1 || inputWords.length > 7) return null;

  const words = inputWords.map((word) => word.trim().toUpperCase());
  if (words.some((word) => !/^[A-Z]{3,9}$/.test(word))) return null;
  if (new Set(words).size !== words.length) return null;

  // A lexical tie-break makes the same puzzle stable even if its source order changes.
  const orderedWords = [...words].sort((a, b) => b.length - a.length || a.localeCompare(b));

  for (let attempt = 0; attempt < attempts; attempt++) {
    const random = mulberry32((seed + Math.imul(attempt + 1, 0x9e3779b1)) >>> 0);
    const placements = tryBuild(orderedWords, random, gridSize);
    if (!placements) continue;

    const tileMap = new Map<string, { letter: string; wordIds: string[]; row: number; col: number }>();
    placements.forEach((placement, routeIndex) => {
      const routeId = `route-${routeIndex}`;
      placement.cells.forEach((cell, index) => {
        const key = cellKey(cell);
        const existing = tileMap.get(key);
        if (existing) {
          if (!existing.wordIds.includes(routeId)) existing.wordIds.push(routeId);
        } else {
          tileMap.set(key, {
            letter: placement.word[index],
            wordIds: [routeId],
            row: cell.row,
            col: cell.col,
          });
        }
      });
    });

    const values = [...tileMap.values()];
    const minRow = Math.min(...values.map((tile) => tile.row));
    const maxRow = Math.max(...values.map((tile) => tile.row));
    const minCol = Math.min(...values.map((tile) => tile.col));
    const maxCol = Math.max(...values.map((tile) => tile.col));
    const rowSpan = Math.max(1, maxRow - minRow);
    const colSpan = Math.max(1, maxCol - minCol);

    const tiles: ConstellationTile[] = values.map((tile) => ({
      id: `tile-${tile.row}-${tile.col}`,
      letter: tile.letter,
      x: 10 + ((tile.col - minCol) / colSpan) * 80,
      y: 10 + ((tile.row - minRow) / rowSpan) * 80,
      wordIds: tile.wordIds,
    }));

    const tileIdsByCell = new Map(values.map((tile) => [
      cellKey({ row: tile.row, col: tile.col }),
      `tile-${tile.row}-${tile.col}`,
    ]));

    const routes: ConstellationRoute[] = placements.map((placement, index) => ({
      id: `route-${index}`,
      word: placement.word,
      tileIds: placement.cells.map((cell) => tileIdsByCell.get(cellKey(cell))!),
    }));

    return { tiles, routes };
  }

  return null;
}
