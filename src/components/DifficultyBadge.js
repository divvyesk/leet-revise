const STYLES = {
  easy: 'text-easy',
  medium: 'text-medium',
  hard: 'text-hard',
};

const LABELS = { easy: 'Easy', medium: 'Med.', hard: 'Hard' };

export default function DifficultyBadge({ difficulty, className = '' }) {
  return (
    <span
      className={`text-[13px] font-medium ${STYLES[difficulty] ?? 'text-fg-dim'} ${className}`}
    >
      {LABELS[difficulty] ?? difficulty}
    </span>
  );
}
