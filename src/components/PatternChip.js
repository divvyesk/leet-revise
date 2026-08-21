import Link from 'next/link';

export default function PatternChip({ slug, name, href = true }) {
  const label = name ?? slug;
  const className =
    'inline-flex items-center rounded-full bg-surface-2 px-2.5 py-0.5 text-[11px] text-fg-muted transition-colors hover:bg-surface-3 hover:text-fg';

  if (!href) {
    return <span className={className}>{label}</span>;
  }

  return (
    <Link href={`/patterns/${slug}`} className={className}>
      {label}
    </Link>
  );
}
