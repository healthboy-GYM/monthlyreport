'use client';

import React from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { SmsLog } from '@/lib/types';
import { format, parseISO } from 'date-fns';
import { CheckCircle2, XCircle } from 'lucide-react';

interface SmsLogTableProps {
  logs: SmsLog[];
}

const typeDisplay: Record<SmsLog['type'], string> = {
    complete: '제출 완료',
    reminder: '마감 알림',
    overdue: '마감 초과',
    unlock: '잠금 해제',
    manual: '수동 독려'
};

const typeVariant: Record<SmsLog['type'], 'default' | 'secondary' | 'destructive'> = {
    complete: 'default',
    reminder: 'secondary',
    overdue: 'destructive',
    unlock: 'secondary',
    manual: 'secondary'
};


export function SmsLogTable({ logs }: SmsLogTableProps) {

  const getSentAt = (sentAt: any) => {
    if (!sentAt) return '-';
    let date;
    if (typeof sentAt === 'string') {
        date = parseISO(sentAt);
    } else if (sentAt && 'toDate' in sentAt) {
        date = sentAt.toDate();
    } else {
        return '-';
    }
    return format(date, 'yyyy-MM-dd HH:mm');
  }

  return (
    <div className="rounded-md border max-h-[400px] overflow-y-auto">
      <Table>
        <TableHeader className="sticky top-0 bg-background">
          <TableRow>
            <TableHead>발송 시각</TableHead>
            <TableHead>유형</TableHead>
            <TableHead>지점명</TableHead>
            <TableHead>결과</TableHead>
            <TableHead>발송자</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {logs.map((log) => (
            <TableRow key={log.id}>
              <TableCell className="font-medium">{getSentAt(log.sentAt)}</TableCell>
              <TableCell><Badge variant={typeVariant[log.type]}>{typeDisplay[log.type]}</Badge></TableCell>
              <TableCell>{log.branchName}</TableCell>
              <TableCell>
                {log.success ? (
                    <span className="flex items-center gap-2 text-green-600">
                        <CheckCircle2 size={16} /> 성공
                    </span>
                ) : (
                    <span className="flex items-center gap-2 text-destructive">
                        <XCircle size={16} /> 실패
                    </span>
                )}
              </TableCell>
              <TableCell>{log.sentBy}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
       {logs.length === 0 && (
        <caption className="py-4 text-sm text-muted-foreground">해당 기간의 발송 이력이 없습니다.</caption>
      )}
    </div>
  );
}
