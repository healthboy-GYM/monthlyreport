'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { differenceInDays, format, startOfToday } from 'date-fns';
import { CalendarClock, AlertTriangle, PartyPopper } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Skeleton } from '../ui/skeleton';

const DEADLINE_DAY = 17;

interface DeadlineCountdownProps {
  month: string; // YYYY-MM
}

export function DeadlineCountdown({ month }: DeadlineCountdownProps) {
  const [deadline, setDeadline] = useState<Date | null>(null);
  const [daysDiff, setDaysDiff] = useState<number>(0);

  useEffect(() => {
    if (!month) return;
    const [year, monthNum] = month.split('-').map(Number);
    const deadlineDate = new Date(year, monthNum - 1, DEADLINE_DAY);
    setDeadline(deadlineDate);

    const today = startOfToday();
    const diff = differenceInDays(deadlineDate, today);
    setDaysDiff(diff);
  }, [month]);

  if (!deadline) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-medium text-muted-foreground">마감까지</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center justify-center gap-2 pt-4">
          <Skeleton className="h-10 w-32" />
          <Skeleton className="h-4 w-24" />
        </CardContent>
      </Card>
    );
  }

  const isOverdue = daysDiff < 0;

  const getStatus = () => {
    if (isOverdue) {
      return {
        text: `D+${Math.abs(daysDiff)} 초과`,
        color: 'text-destructive',
      };
    }
    if (daysDiff === 0) {
      return {
        text: 'D-day',
        color: 'text-orange-500',
      };
    }
    return {
      text: `D-${daysDiff}`,
      color: 'text-primary',
    };
  };

  const status = getStatus();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-medium text-muted-foreground">
          마감까지
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-center justify-center gap-2 pt-4">
        <div className={cn("text-4xl font-bold", status.color)}>
          {status.text}
        </div>
        <p className="text-sm text-muted-foreground">
          {format(deadline, "M월 d일")} 자정 마감
        </p>
      </CardContent>
    </Card>
  );
}
