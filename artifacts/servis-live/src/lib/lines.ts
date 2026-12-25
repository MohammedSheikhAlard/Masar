/** Line colors by position in the id-ordered list of lines. */
export function lineStyle(index: number) {
  const n = index % 2 === 0 ? 1 : 2;
  return { color: `var(--color-line-${n})`, mapClass: `map-line-${n}` };
}
