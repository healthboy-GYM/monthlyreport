'use client';
import React from 'react';
import { useUser, useFirestore } from '@/firebase';
import { collection, query, orderBy } from 'firebase/firestore';
import { Admin } from '@/lib/types';
import { useCollection } from '@/firebase/firestore/use-collection';

// UI components
import { AdminsTable } from '@/components/dashboard/settings/AdminsTable';
import { AddAdminDialog } from '@/components/dashboard/settings/AddAdminDialog';
import { ChangePasswordForm } from '@/components/dashboard/settings/ChangePasswordForm';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Terminal } from 'lucide-react';
import { IpChecker } from '@/components/dashboard/settings/IpChecker';
import { SmsStats } from '@/components/dashboard/settings/SmsStats';
import { AlimtalkTemplateManager } from '@/components/dashboard/settings/AlimtalkTemplateManager';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default function SettingsPage() {
  const { admin, loading: userLoading } = useUser();
  const db = useFirestore();

  const adminsQuery = React.useMemo(() => {
    if (!db || admin?.role !== 'master') return null;
    return query(collection(db, 'admins'), orderBy('createdAt', 'desc'));
  }, [db, admin]);

  const { data: admins, loading: adminsLoading } = useCollection<Admin>(adminsQuery);
  
  const isMaster = admin?.role === 'master';

  if (userLoading) {
    return <p>Loading...</p>;
  }

  if (!admin) {
    return <p>Access Denied.</p>;
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">계정 및 설정</h2>
        <p className="text-muted-foreground">
          시스템 관리자 계정을 관리하고 개인 설정을 변경합니다.
        </p>
      </div>

      {isMaster ? (
        <Tabs defaultValue="account" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="account">계정</TabsTrigger>
            <TabsTrigger value="alimtalk">알림톡</TabsTrigger>
            <TabsTrigger value="stats">발송 통계</TabsTrigger>
            <TabsTrigger value="server">서버</TabsTrigger>
          </TabsList>

          <TabsContent value="account" className="mt-6 space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>관리자 계정 관리</CardTitle>
                  <CardDescription>
                    마스터 계정만 관리자 계정을 추가하거나 비활성화할 수 있습니다.
                  </CardDescription>
                </div>
                <AddAdminDialog />
              </CardHeader>
              <CardContent>
                {adminsLoading ? <p>관리자 목록을 불러오는 중입니다...</p> : <AdminsTable admins={admins || []} currentAdminId={admin.id} />}
              </CardContent>
            </Card>
            <ChangePasswordForm />
          </TabsContent>

          <TabsContent value="alimtalk" className="mt-6">
            <AlimtalkTemplateManager />
          </TabsContent>

          <TabsContent value="stats" className="mt-6">
            <SmsStats />
          </TabsContent>

          <TabsContent value="server" className="mt-6">
            <IpChecker />
          </TabsContent>

        </Tabs>
      ) : (
        <div className="space-y-6">
          <Alert>
              <Terminal className="h-4 w-4" />
              <AlertTitle>권한 안내</AlertTitle>
              <AlertDescription>
                  현재 계정은 비밀번호 변경만 가능합니다. 다른 설정은 마스터 계정으로 로그인하여 관리할 수 있습니다.
              </AlertDescription>
          </Alert>
          <ChangePasswordForm />
        </div>
      )}
    </div>
  );
}
