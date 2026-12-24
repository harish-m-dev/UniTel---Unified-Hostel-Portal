interface QrCodeSvgProps {
  code: string;
  size?: number;
}

// Deterministic 21x21 QR-style matrix derived from the token code
function buildMatrix(seedText: string): boolean[][] {
  const n = 21;
  const grid: boolean[][] = Array.from({ length: n }, () =>
    Array<boolean>(n).fill(false),
  );

  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const outer = r === 0 || r === 6 || c === 0 || c === 6;
        const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = outer || inner;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, n - 7);
  drawFinder(n - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const nextBit = () => {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    return (hash & 1) === 1;
  };

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= n - 8;
      const inBottomLeft = r >= n - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;
      if (r === 6 || c === 6) {
        grid[r][c] = (r + c) % 2 === 0;
        continue;
      }
      grid[r][c] = nextBit();
    }
  }

  return grid;
}

export function QrCodeSvg({ code, size = 84 }: QrCodeSvgProps) {
  const matrix = buildMatrix(code);
  const n = matrix.length;
  const cell = 1;

  return (
    <div
      className="relative inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-2.5 shrink-0"
      title={`Token ${code}`}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${n} ${n}`}
        shapeRendering="crispEdges"
        role="img"
        aria-label={`QR code for ${code}`}
      >
        <rect width={n} height={n} fill="#FFFFFF" />
        {matrix.map((row, r) =>
          row.map((on, c) =>
            on ? (
              <rect
                key={`${r}-${c}`}
                x={c * cell}
                y={r * cell}
                width={cell}
                height={cell}
                fill="#0F172A"
              />
            ) : null,
          ),
        )}
      </svg>
      <span className="pointer-events-none absolute rounded bg-white px-1 py-0.5 text-[9px] font-bold tracking-tight text-[#3730A3] shadow-xs">
        QR
      </span>
    </div>
  );
}
