'use client';
import React from 'react';
import Logo from '@/components/Logo';
import Link from 'next/link';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CurrentYear } from '@/components/CurrentYear';

export default function SubmitLayout({
  children,
}: {
  children: React.ReactNode;
}) {

  return (
    <TooltipProvider>
      <div className="flex min-h-screen flex-col bg-muted/40">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-background px-4 md:px-6">
          <Link href="/submit">
            <Logo />
          </Link>
          <p className="text-sm text-muted-foreground">지점 보고서 제출</p>
        </header>
        <main className="flex-1 p-4 sm:p-6 md:p-8">
          {children}
        </main>
       <footer className="py-4 text-center text-sm text-muted-foreground">
        © <CurrentYear /> HealthBoy Gym. All rights reserved.
      </footer>
    </div>
    </TooltipProvider>
  );
}
