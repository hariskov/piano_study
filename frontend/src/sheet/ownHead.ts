// OSMD gives every head of a chord for each of its notes; VexFlow draws them from the lowest up.
export function ownHead<T>(heads: readonly T[], chord: readonly number[], halfTone: number): T | undefined {
  if (heads.length !== chord.length) {
    return heads[0];
  }
  const index = [...chord].sort((a, b) => a - b).indexOf(halfTone);
  return heads[index] ?? heads[0];
}
