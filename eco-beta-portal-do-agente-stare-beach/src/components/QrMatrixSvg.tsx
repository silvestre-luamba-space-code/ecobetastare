import React from 'react';

interface QrMatrixSvgProps {
  value: string;
  size?: number;
  className?: string;
}

/**
 * Deterministic crisp SVG QR-style matrix derived from the code string.
 * Renders offline with zero external network dependencies.
 */
export const QrMatrixSvg: React.FC<QrMatrixSvgProps> = ({
  value,
  size = 120,
  className = '',
}) => {
  const gridSize = 21;
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const isFinder = (r: number, c: number) => {
    const inTopLeft = r < 7 && c < 7;
    const inTopRight = r < 7 && c >= gridSize - 7;
    const inBottomLeft = r >= gridSize - 7 && c < 7;
    if (!inTopLeft && !inTopRight && !inBottomLeft) return null;

    const lr = r >= gridSize - 7 ? r - (gridSize - 7) : r;
    const lc = c >= gridSize - 7 ? c - (gridSize - 7) : c;
    if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
    if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
    return false;
  };

  const cells: React.ReactElement[] = [];
  for (let r = 0; r < gridSize; r += 1) {
    for (let c = 0; c < gridSize; c += 1) {
      const finder = isFinder(r, c);
      let filled = false;
      if (finder !== null) {
        filled = finder;
      } else if (
        (r === 7 && c < 8) ||
        (c === 7 && r < 8) ||
        (r === 7 && c >= gridSize - 8) ||
        (c === gridSize - 8 && r < 8) ||
        (r === gridSize - 8 && c < 8) ||
        (c === 7 && r >= gridSize - 8)
      ) {
        filled = false;
      } else {
        const seed = ((hash ^ (r * 37 + c * 17)) >>> 0) % 11;
        filled = seed < 5 || (r === 6 && c % 2 === 0) || (c === 6 && r % 2 === 0);
      }

      if (filled) {
        cells.push(
          <rect
            key={`${r}-${c}`}
            x={c}
            y={r}
            width={1}
            height={1}
            fill="currentColor"
          />
        );
      }
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox={`-1 -1 ${gridSize + 2} ${gridSize + 2}`}
      className={className}
      role="img"
      aria-label={`Código QR ${value}`}
    >
      <rect
        x={-1}
        y={-1}
        width={gridSize + 2}
        height={gridSize + 2}
        fill="#FFFFFF"
        rx={1}
      />
      <g className="text-[#121223]">{cells}</g>
    </svg>
  );
};
