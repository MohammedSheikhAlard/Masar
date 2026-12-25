export function formatEta(seconds: number): string {
  return seconds < 60 ? `${seconds} ث` : `${Math.ceil(seconds / 60)} د`;
}
