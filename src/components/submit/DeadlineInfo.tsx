'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { differenceInDays, format, isToday, isPast, startOfToday } from 'date-fns';
import { ko } from 'date-fns/locale';
import { CalendarClock, AlertTriangle, PartyPopper } from 'lucide-react';

const DEADLINE_DAY = 17;

interface DeadlineInfoProps {
  month: string; // YYYY-MM
}

export function DeadlineInfo({ month }: DeadlineInfoProps) {
  const [deadline, setDeadline] = useState<Date | null>(null);
  const [daysDiff, setDaysDiff] = useState<number>(0);

  useEffect(() => {
    const [year, monthNum] = month.split('-').map(Number);
    // 마감일: 매월 17일 00:00 KST. new Date(year, monthIndex, day)는 로컬 타임존 기준.
    const deadlineDate = new Date(year, monthNum - 1, DEADLINE_DAY);
    setDeadline(deadlineDate);

    const today = startOfToday();
    const diff = differenceInDays(deadlineDate, today);
    setDaysDiff(diff);

  }, [month]);

  if (!deadline) {
    return null;
  }
  
  const isOverdue = daysDiff < 0;

  if (isOverdue) {
    return (
      <Card className="bg-destructive/10 border-destructive text-destructive-foreground">
        <CardHeader className="flex flex-row items-center gap-4 space-y-0 p-4">
          <AlertTriangle className="h-8 w-8 text-destructive flex-shrink-0" />
          <div>
            <CardTitle className="text-lg text-destructive">마감일이 {Math.abs(daysDiff)}일 지났습니다</CardTitle>
            <p className="text-sm">즉시 제출 후 담당자에게 연락하세요.</p>
          </div>
        </CardHeader>
      </Card>
    )
  }
  
  if (daysDiff === 0) {
      return (
        <Card className="bg-warning/10 border-warning text-yellow-800 dark:text-yellow-200">
          <CardHeader className="flex flex-row items-center gap-4 space-y-0 p-4">
            <CalendarClock className="h-8 w-8 text-warning flex-shrink-0" />
            <div>
              <CardTitle className="text-lg">⚠️ 오늘 자정까지 제출하세요!</CardTitle>
              <p className="text-sm">{format(deadline, "yyyy-MM-dd")} 00:00 마감</p>
            </div>
          </CardHeader>
        </Card>
      )
  }

  return (
    <Card className="bg-blue-50 border-blue-200 dark:bg-blue-950 dark:border-blue-800">
      <CardHeader className="flex flex-row items-center gap-4 space-y-0 p-4">
        <PartyPopper className="h-8 w-8 text-primary flex-shrink-0" />
        <div>
          <CardTitle className="text-lg">{format(deadline, "yyyy년 M월")} 보고서 제출</CardTitle>
          <p className="text-sm text-muted-foreground">
            {format(deadline, "M월 d일")} 자정까지 / <span className="font-bold text-primary">D-{daysDiff} ({daysDiff}일 남음)</span>
          </p>
        </div>
      </CardHeader>
    </Card>
  )
}
