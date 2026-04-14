'use client';

import React, { useState } from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Admin } from '@/lib/types';
import { useFirestore, useUser } from '@/firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { format, parseISO } from 'date-fns';

interface AdminsTableProps {
  admins: Admin[];
  currentAdminId: string;
}

export function AdminsTable({ admins, currentAdminId }: AdminsTableProps) {
  const db = useFirestore();
  const { toast } = useToast();
  const { admin: currentAdmin } = useUser();
  const isMaster = currentAdmin?.role === 'master';

  const handleToggleActive = async (admin: Admin) => {
    if (!db) return;
    if (admin.role === 'master') {
      toast({ variant: "destructive", title: "불가", description: "마스터 계정은 비활성화할 수 없습니다." });
      return;
    }
    if (admin.id === currentAdminId) {
        toast({ variant: "destructive", title: "불가", description: "자기 자신을 비활성화할 수 없습니다." });
        return;
    }

    const adminRef = doc(db, 'admins', admin.id);
    try {
      await updateDoc(adminRef, { active: !admin.active });
      toast({
        title: "상태 변경 완료",
        description: `${admin.name} 계정의 상태가 ${!admin.active ? '활성' : '비활성'}으로 변경되었습니다.`,
      });
    } catch (error) {
      toast({ variant: "destructive", title: "오류", description: "상태 변경 중 오류가 발생했습니다." });
    }
  };

  const getRoleDisplay = (role: 'master' | 'admin') => {
    return role === 'master' ? '마스터' : '관리자';
  }

  const getCreatedAt = (createdAt: any) => {
    if (!createdAt) return '-';
    let date;
    if (typeof createdAt === 'string') {
        date = parseISO(createdAt);
    } else if (createdAt && 'toDate' in createdAt) {
        date = createdAt.toDate();
    } else {
        return '-';
    }
    return format(date, 'yyyy-MM-dd HH:mm');
  }

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>이름</TableHead>
            <TableHead>이메일</TableHead>
            <TableHead>역할</TableHead>
            <TableHead className="text-center">활성 여부</TableHead>
            <TableHead>생성일</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {admins.map((admin) => (
            <TableRow key={admin.id}>
              <TableCell className="font-medium">{admin.name}</TableCell>
              <TableCell>{admin.email}</TableCell>
              <TableCell><Badge variant={admin.role === 'master' ? 'default' : 'secondary'}>{getRoleDisplay(admin.role)}</Badge></TableCell>
              <TableCell className="text-center">
                  <Switch
                      checked={admin.active}
                      onCheckedChange={() => handleToggleActive(admin)}
                      disabled={!isMaster || admin.role === 'master' || admin.id === currentAdminId}
                      aria-label="활성 여부 토글"
                  />
              </TableCell>
              <TableCell>{getCreatedAt(admin.createdAt)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
