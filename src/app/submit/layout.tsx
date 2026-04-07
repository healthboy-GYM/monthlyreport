'use client';
import React from 'react';
import { UserNav } from '@/components/UserNav';
import Logo from '@/components/Logo';
import Link from 'next/link';
import { useAuth, useUser } from '@/firebase';
import { useRouter } from 'next/navigation';
import { signOut } from 'firebase/auth';

export default function SubmitLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, roles, loading, branch } = useUser();
  const auth = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    if (!loading && (!user || !roles.includes('branch'))) {
      router.push('/');
    }
  }, [user, roles, loading, router]);

  const handleLogout = async () => {
    if (auth) {
      await signOut(auth);
      router.push('/');
    }
  };

  if (loading || !user) {
    return (
      <div className="flex h-screen items-center justify-center">
        <p>Loading...</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-muted/40">
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-background px-4 md:px-6">
        <Link href="/submit">
          <Logo />
        </Link>
        <UserNav
          name={branch?.name || user.displayName || "지점 담당자"}
          email={user.email || ""}
          imageUrl={user.photoURL || undefined}
          onLogout={handleLogout}
        />
      </header>
      <main className="flex-1 p-4 sm:p-6 md:p-8">
        {children}
      </main>
    </div>
  );
}
