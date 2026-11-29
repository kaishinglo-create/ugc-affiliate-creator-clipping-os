export function accountRefreshDelayMs(failures: number): number {
  return Math.min(3600000, 900000 * 2 ** Math.max(0, Math.min(2, failures - 1)));
}
