export function formatKz(value: number, withDecimals = true): string {
  const formatted = new Intl.NumberFormat('pt-PT', {
    minimumFractionDigits: withDecimals ? 2 : 0,
    maximumFractionDigits: withDecimals ? 2 : 0,
  }).format(value);
  return `${formatted} Kz`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('pt-PT').format(value);
}

export function formatPoints(value: number): string {
  return `${formatNumber(value)} PTS`;
}

export function formatGrams(value: number): string {
  return `${formatNumber(value)}g`;
}
