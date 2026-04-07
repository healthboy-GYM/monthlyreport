import React from 'react';
import { UserNav } from '@/components/UserNav';
import Logo from '@/components/Logo';
import Link from 'next/link';

export default function SubmitLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-muted/40">
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-background px-4 md:px-6">
        <Link href="/submit">
          <Logo />
        </Link>
        <UserNav
          name="강남본점 담당자"
          email="gangnam@healthboy.com"
        />
      </header>
      <main className="flex-1 p-4 sm:p-6 md:p-8">
        {children}
      </main>
    </div>
  );
}
