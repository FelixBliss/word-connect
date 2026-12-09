/** Fisher–Yates shuffle that guarantees a visible order change for multi-tile wheels. */
export function shuffleTiles<T>(tiles: readonly T[], random: () => number = Math.random): T[] {
  const result = [...tiles];
  for (let index = result.length - 1; index > 0; index--) {
    const next = Math.floor(Math.max(0, Math.min(0.999999999, random())) * (index + 1));
    [result[index], result[next]] = [result[next], result[index]];
  }
  if (result.length > 1 && result.every((tile, index) => tile === tiles[index])) {
    result.push(result.shift()!);
  }
  return result;
}
