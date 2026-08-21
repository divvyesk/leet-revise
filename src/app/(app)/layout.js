import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import TopNav from '@/components/TopNav';

export default async function AppLayout({ children }) {
  const session = await auth();

  if (!session?.user) {
    redirect('/signin');
  }

  return (
    <div className="flex min-h-full flex-col">
      <TopNav user={session.user} />
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6">
        {children}
      </main>
    </div>
  );
}
