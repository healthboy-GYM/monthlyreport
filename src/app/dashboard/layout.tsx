'use client';
import React from 'react';
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
  SidebarTrigger,
  SidebarInset,
} from '@/components/ui/sidebar';
import { Home, LogOut, Building, Settings, HelpCircle, Users, LineChart, TrendingUp, FlaskConical, Download, Loader2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import Logo from '@/components/Logo';
import { UserNav } from '@/components/UserNav';
import { useUser, useAuth } from '@/firebase';
import { useRouter, usePathname } from 'next/navigation';
import { signOut } from 'firebase/auth';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Badge } from '@/components/ui/badge';

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  master?: boolean;
  exact?: boolean;
  badge?: string;
};

type NavGroup = {
  label?: string;
  items: NavItem[];
};

const NAV_GROUPS: NavGroup[] = [
  {
    label: '분석',
    items: [
      { href: '/dashboard', label: '대시보드', icon: Home, exact: true },
      { href: '/dashboard/shareholders', label: '주주 정산', icon: Users },
      { href: '/dashboard/finance', label: '재무 분석', icon: LineChart },
      { href: '/dashboard/sales', label: '매출 분석', icon: TrendingUp },
    ],
  },
  {
    label: '관리',
    items: [
      { href: '/dashboard/branches', label: '지점 관리', icon: Building, master: true },
      { href: '/dashboard/export', label: '데이터 내보내기', icon: Download, master: true },
      { href: '/dashboard/settlement-form', label: '정산표 폼', icon: FlaskConical, master: true, badge: '시안' },
    ],
  },
  {
    label: '기타',
    items: [
      { href: '/dashboard/settings', label: '계정 및 설정', icon: Settings },
      { href: '/dashboard/guide', label: '사용 가이드', icon: HelpCircle },
    ],
  },
];

const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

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

  const isItemActive = (item: NavItem) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href);

  // 현재 경로에 해당하는 페이지명 (가장 구체적인 매치 우선)
  const pageTitle =
    [...ALL_ITEMS]
      .filter((i) => (i.exact ? pathname === i.href : pathname.startsWith(i.href)))
      .sort((a, b) => b.href.length - a.href.length)[0]?.label ?? '관리자 대시보드';

  if (loading || !user || !admin) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm">불러오는 중입니다…</p>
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
              {NAV_GROUPS.map((group) => {
                const visible = group.items.filter((i) => !i.master || isMaster);
                if (visible.length === 0) return null;
                return (
                  <SidebarGroup key={group.label}>
                    {group.label && <SidebarGroupLabel>{group.label}</SidebarGroupLabel>}
                    <SidebarGroupContent>
                      <SidebarMenu>
                        {visible.map((item) => {
                          const Icon = item.icon;
                          return (
                            <SidebarMenuItem key={item.href}>
                              <SidebarMenuButton asChild isActive={isItemActive(item)} tooltip={item.label}>
                                <Link href={item.href}>
                                  <Icon />
                                  <span>{item.label}</span>
                                  {item.badge && (
                                    <Badge variant="outline" className="ml-auto h-5 px-1.5 text-[10px] font-medium">
                                      {item.badge}
                                    </Badge>
                                  )}
                                </Link>
                              </SidebarMenuButton>
                            </SidebarMenuItem>
                          );
                        })}
                      </SidebarMenu>
                    </SidebarGroupContent>
                  </SidebarGroup>
                );
              })}
            </SidebarContent>
            <SidebarFooter>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton onClick={handleLogout} tooltip="로그아웃">
                    <LogOut />
                    <span>로그아웃</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarFooter>
          </Sidebar>
          <SidebarInset>
            <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b bg-background/80 px-4 backdrop-blur-sm md:px-6">
              <div className="flex items-center gap-3">
                <SidebarTrigger />
                <div className="flex flex-col">
                  <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    헬스보이 리포트
                  </span>
                  <h1 className="text-lg font-semibold leading-tight">{pageTitle}</h1>
                </div>
              </div>
              <UserNav
                name={admin.name || user.displayName || '본사 관리자'}
                email={user.email || ''}
                imageUrl={user.photoURL || undefined}
                onLogout={handleLogout}
              />
            </header>
            <main className="flex-1 p-4 md:p-6 lg:p-8">{children}</main>
          </SidebarInset>
        </div>
      </SidebarProvider>
    </TooltipProvider>
  );
}
