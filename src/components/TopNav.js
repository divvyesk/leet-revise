import Link from 'next/link';
import Image from 'next/image';
import { signOutAction } from '@/lib/actions/auth';

const LINKS = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/problems', label: 'Problems' },
  { href: '/patterns', label: 'Patterns' },
  { href: '/analytics', label: 'Analytics' },
  { href: '/settings', label: 'Settings' },
];

export default function TopNav({ user }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line-soft bg-surface">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-6 px-4">
        <Link href="/dashboard" className="flex items-center gap-2">
          <span className="text-[15px] font-semibold tracking-tight">
            leet<span className="text-brand">revise</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="rounded px-3 py-1.5 text-sm text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <Link href="/log" className="lc-btn lc-btn-ghost h-8 px-3 text-[13px]">
            + Log a solve
          </Link>

          {user?.image ? (
            <Image
              src={user.image}
              alt=""
              width={32}
              height={32}
              className="h-8 w-8 rounded-full border border-line"
            />
          ) : (
            <div className="grid h-8 w-8 place-items-center rounded-full border border-line bg-surface-2 text-xs text-fg-muted">
              {(user?.name ?? user?.email ?? '?').slice(0, 1).toUpperCase()}
            </div>
          )}

          <form action={signOutAction}>
            <button
              type="submit"
              className="text-sm text-fg-dim transition-colors hover:text-fg"
            >
              Sign out
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
