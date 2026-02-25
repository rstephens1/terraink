const POINT_SIZE_MULTIPLIER = 3;

export function getPointRadius(visits) {
  const safeVisits = Math.max(1, Number(visits) || 1);
  const baseRadius = Math.max(
    3.2,
    Math.min(8.5, 3 + Math.log2(safeVisits + 1) * 1.8),
  );
  return baseRadius * POINT_SIZE_MULTIPLIER;
}

export { POINT_SIZE_MULTIPLIER };

