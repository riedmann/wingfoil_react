export function millisecondsToSeconds(
  milliseconds: number | undefined,
): number {
  if (typeof milliseconds !== "number" || !Number.isFinite(milliseconds)) {
    return 0;
  }
  return Math.max(0, Math.floor(milliseconds / 1000));
}
