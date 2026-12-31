export function formatBytes(bytes: number, decimals = 1, zeroLabel = '0 o'): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return zeroLabel;
  const k = 1024;
  const dm = Math.max(0, decimals);
  const sizes = ['o', 'Ko', 'Mo', 'Go', 'To', 'Po'];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}
