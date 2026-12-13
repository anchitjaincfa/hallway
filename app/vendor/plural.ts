/** "1 unit", "3 units". Copy only; counts always come from the facade. */
export function plural(n: number, word: string, many = `${word}s`): string {
  return `${n} ${n === 1 ? word : many}`;
}
