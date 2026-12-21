'use client';
import React from 'react';
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
  SidebarTrigger,
  SidebarInset,
} from '@/components/ui/sidebar';
import { Home, LogOut, Building, Settings, HelpCircle, Users, LineChart, TrendingUp, FlaskConical, Download } from 'lucide-react';
import Link from 'next/link';
import Logo from '@/components/Logo';
import { UserNav } from '@/components/UserNav';
import { useUser, useAuth } from '@/firebase';
import { useRouter, usePathname } from 'next/navigation';
import { signOut } from 'firebase/auth';
import { TooltipProvider } from '@/components/ui/tooltip';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, admin, loading } = useUser();
  const auth = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const isMaster = admin?.role === 'master';

  React.useEffect(() => {
    if (!loading && !admin) {
      router.push('/');
    }
  }, [user, admin, loading, router]);

  const handleLogout = async () => {
    if (auth) {
      await signOut(auth);
      router.push('/');
    }
  };

  if (loading || !user || !admin) {
     return (
      <div className="flex h-screen items-center justify-center">
        <p>Loading...</p>
      </div>
    );
  }

  return (
    <TooltipProvider>
      <SidebarProvider>
        <div className="flex min-h-screen bg-background">
          <Sidebar>
            <SidebarHeader>
               <div className="flex items-center justify-between p-2">
                <Logo />
              </div>
            </SidebarHeader>
            <SidebarContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={pathname === '/dashboard'}>
                    <Link href="/dashboard">
                      <Home />
                      대시보드
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                {isMaster && (
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      asChild
                      isActive={pathname === '/dashboard/branches'}
                    >
                      <Link href="/dashboard/branches">
                        <Building />
                        지점 관리
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={pathname === '/dashboard/shareholders'}>
                    <Link href="/dashboard/shareholders">
                      <Users />
                      주주 정산
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={pathname === '/dashboard/finance'}>
                    <Link href="/dashboard/finance">
                      <LineChart />
                      재무 분석
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={pathname === '/dashboard/sales'}>
                    <Link href="/dashboard/sales">
                      <TrendingUp />
                      매출 분석
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                {isMaster && (
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={pathname === '/dashboard/export'}>
                      <Link href="/dashboard/export">
                        <Download />
                        데이터 내보내기
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}
                {isMaster && (
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={pathname === '/dashboard/settlement-form'}>
                      <Link href="/dashboard/settlement-form">
                        <FlaskConical />
                        정산표 폼(시안)
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={pathname.startsWith('/dashboard/settings')}>
                    <Link href="/dashboard/settings">
                      <Settings />
                      계정 및 설정
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                 <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={pathname === '/dashboard/guide'}>
                    <Link href="/dashboard/guide">
                      <HelpCircle />
                      사용 가이드
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarContent>
            <SidebarFooter>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton onClick={handleLogout}>
                    <LogOut />
                    로그아웃
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarFooter>
          </Sidebar>
          <SidebarInset>
            <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b bg-background/80 px-4 backdrop-blur-sm md:px-6">
              <div className="flex items-center gap-4">
                <SidebarTrigger className="md:hidden"/>
                <h1 className="text-xl font-semibold">관리자 대시보드</h1>
              </div>
              <UserNav
                name={admin.name || user.displayName || "본사 관리자"}
                email={user.email || ""}
                imageUrl={user.photoURL || undefined}
                onLogout={handleLogout}
              />
            </header>
            <main className="flex-1 p-4 md:p-6 lg:p-8">
              {children}
            </main>
          </SidebarInset>
        </div>
      </SidebarProvider>
    </TooltipProvider>
  );
}
