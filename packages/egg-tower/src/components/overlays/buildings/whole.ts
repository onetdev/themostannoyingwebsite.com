/** Displays stock/stat counts as whole non-negative integers. */
export function whole(value: number): number {
  return Math.max(0, Math.floor(value));
}
