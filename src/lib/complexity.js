/**
 * The seven options in the user-facing complexity dropdown (spec 3.4).
 * Order matters: it is the ranking used to decide whether a stated complexity
 * is better, worse, or equal to the seeded optimal.
 */
export const COMPLEXITY_OPTIONS = [
  { value: 'o_1', label: 'O(1)' },
  { value: 'o_log_n', label: 'O(log n)' },
  { value: 'o_n', label: 'O(n)' },
  { value: 'o_n_log_n', label: 'O(n log n)' },
  { value: 'o_n_squared', label: 'O(n²)' },
  { value: 'o_2_n', label: 'O(2ⁿ)' },
  { value: 'o_n_factorial', label: 'O(n!)' },
];

const LABELS = Object.fromEntries(
  COMPLEXITY_OPTIONS.map((o) => [o.value, o.label])
);

const RANK = Object.fromEntries(
  COMPLEXITY_OPTIONS.map((o, i) => [o.value, i])
);

export function complexityLabel(value) {
  return LABELS[value] ?? '—';
}

/**
 * Deterministic comparison. The AI never derives a complexity; it only ever
 * explains a mismatch this function already found (spec 3.4).
 */
export function compareComplexity(stated, optimal) {
  if (!stated || !optimal) return 'unknown';
  const a = RANK[stated];
  const b = RANK[optimal];
  if (a === b) return 'match';
  return a > b ? 'worse' : 'better';
}
