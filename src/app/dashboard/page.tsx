'use client';
import React from 'react';
import Link from 'next/link';
import { StatCards } from '@/components/dashboard/StatCards';
import { SubmissionsTable } from '@/components/dashboard/SubmissionsTable';
import { Button } from '@/components/ui/button';
import { Download, Search, MailQuestion, Loader2, ExternalLink } from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useToast } from "@/hooks/use-toast"
import { getMonthsForSelector } from '@/lib/mock-data';
import { useFirestore, useCollection } from '@/firebase';
import { collection, query, orderBy } from 'firebase/firestore';
import { Branch, Submission, SubmissionStatus } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { Inbox } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { useFirebaseApp } from '@/firebase';

import { DeadlineCountdown } from '@/components/dashboard/DeadlineCountdown';
import { SubmissionDonutChart } from '@/components/dashboard/SubmissionDonutChart';
import { MissingSubmissionsList } from '@/components/dashboard/MissingSubmissionsList';
import { Badge } from '@/components/ui/badge';

export default function DashboardPage() {
  const db = useFirestore();
  const app = useFirebaseApp();
  const [months, setMonths] = React.useState<{ value: string; label: string; }[]>([]);
  const [currentMonth, setCurrentMonth] = React.useState('');
  const [searchTerm, setSearchTerm] = React.useState('');
  const [activeFilter, setActiveFilter] = React.useState<'all' | 'onTime' | 'late' | 'partial' | 'missing'>('all');
  const [sortMode, setSortMode] = React.useState<'action' | 'name'>('action');
  const [showStartMonthDialog, setShowStartMonthDialog] = React.useState(false);
  const [isStartingMonth, setIsStartingMonth] = React.useState(false);
  const { toast } = useToast();

  React.useEffect(() => {
    const monthOptions = getMonthsForSelector();
    setMonths(monthOptions);
    if (monthOptions.length > 0) {
      setCurrentMonth(monthOptions[0].value);
    }
  }, []);

  const branchesQuery = React.useMemo(() => {
    if (!db) return null;
    return query(collection(db, 'branches'), orderBy('name', 'asc'));
  }, [db]);
  const { data: branches, loading: branchesLoading } = useCollection<Branch>(branchesQuery);

  const activeBranches = React.useMemo(() => {
    return branches?.filter(b => b.active) || [];
  }, [branches]);

  const submissionsQuery = React.useMemo(() => {
    if (!db || !currentMonth) return null;
    return query(collection(db, 'submissions', currentMonth, 'data'));
  }, [db, currentMonth]);
  const { data: submissions, loading: submissionsLoading } = useCollection<Submission>(submissionsQuery);

  const { totalBranches, onTime, late, partial, missing } = React.useMemo(() => {
    const total = activeBranches.length;
    if (total === 0) {
      return { totalBranches: 0, onTime: 0, late: 0, partial: 0, missing: 0 };
    }
    if (!submissions) {
        return { totalBranches: total, onTime: 0, late: 0, partial: 0, missing: total };
    }

    const submissionMap = new Map(submissions.map(s => [s.id, s]));
    let onTimeCount = 0;
    let lateCount = 0;
    let partialCount = 0;
    let missingCount = 0;

    activeBranches.forEach(branch => {
      const s = submissionMap.get(branch.id);
      if (s) {
        if (s.status === '완료') {
          if (s.deadlineStatus === '기한내') {
            onTimeCount++;
          } else if (s.deadlineStatus === '지각') {
            lateCount++;
          }
        } else if (s.status === '부분제출') {
          partialCount++;
        } else { // 미제출
          missingCount++;
        }
      } else {
        missingCount++;
      }
    });

    return {
      totalBranches: total,
      onTime: onTimeCount,
      late: lateCount,
      partial: partialCount,
      missing: missingCount,
    }
  }, [activeBranches, submissions]);
  
  const allSubmissionsForMonth = React.useMemo(() => {
    if (activeBranches.length === 0) return [];
    
    const submissionMap = new Map(submissions?.map(s => [s.id, s]));
    
    return activeBranches.map(branch => {
      const existingSubmission = submissionMap.get(branch.id);
      if (existingSubmission) {
        return { ...existingSubmission, branchName: branch.name, month: currentMonth };
      }
      return {
        id: branch.id,
        branchName: branch.name,
        status: '미제출',
        deadlineStatus: '미제출',
        submittedAt: null,
        updatedAt: '',
        files: {},
        month: currentMonth,
      } as Submission;
    });
  }, [activeBranches, submissions, currentMonth]);
  
  const filteredSubmissions = React.useMemo(() => {
    let baseList = allSubmissionsForMonth;
    let filtered;

    switch (activeFilter) {
      case 'onTime':
        filtered = baseList.filter(s => s.status === '완료' && s.deadlineStatus === '기한내');
        break;
      case 'late':
        filtered = baseList.filter(s => s.status === '완료' && s.deadlineStatus === '지각');
        break;
      case 'partial':
        filtered = baseList.filter(s => s.status === '부분제출');
        break;
      case 'missing':
        filtered = baseList.filter(s => s.status === '미제출');
        break;
      default:
        filtered = baseList;
    }

    if (searchTerm) {
      filtered = filtered.filter(sub =>
        sub.branchName.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // 조치 필요 우선 순위 (낮을수록 위로): 미제출 → 연동실패 → 부분제출 → 지각 → 기한내완료
    const rank = (s: Submission) => {
      if (s.status === '미제출') return 0;
      if (s.locked && s.driveSyncStatus === 'failed') return 1;
      if (s.status === '부분제출') return 2;
      if (s.status === '완료' && s.deadlineStatus === '지각') return 3;
      return 4;
    };

    return [...filtered].sort((a, b) => {
      if (sortMode === 'action') {
        const r = rank(a) - rank(b);
        if (r !== 0) return r;
      }
      return a.branchName.localeCompare(b.branchName);
    });
  }, [allSubmissionsForMonth, searchTerm, activeFilter, sortMode]);



  const isLoading = branchesLoading || submissionsLoading || !currentMonth;
  
  const handleStartMonthSubmission = async () => {
    if (!app) {
      toast({ variant: 'destructive', title: '오류', description: 'Firebase 앱을 초기화할 수 없습니다.' });
      return;
    }
    setIsStartingMonth(true);
    setShowStartMonthDialog(false);

    try {
      const functions = getFunctions(app, 'us-central1');
      const startMonthlySubmissionFn = httpsCallable(functions, 'startMonthlySubmission');
      const result = await startMonthlySubmissionFn();
      
      toast({
        title: '성공',
        description: (result.data as any).message || `${currentMonth} 제출이 시작되었습니다.`,
      });

    } catch (error: any) {
      console.error('Error starting month submission: ', error);
      toast({
        variant: 'destructive',
        title: '제출 시작 실패',
        description: error.message || '월별 제출을 시작하는 중 오류가 발생했습니다.',
      });
    } finally {
      setIsStartingMonth(false);
    }
  };

  const handleExportCSV = () => {
    if (!filteredSubmissions || filteredSubmissions.length === 0) {
      toast({ variant: 'destructive', title: '다운로드 실패', description: '다운로드할 데이터가 없습니다.' });
      return;
    }

    const getSubmittedAt = (sub: Submission) => {
      const dateToFormat = sub.lockedAt || sub.submittedAt;
      if (!dateToFormat) return '-';
      let date;
      if (typeof dateToFormat === 'string') {
        date = parseISO(dateToFormat);
      } else if (dateToFormat && 'toDate' in dateToFormat) {
        date = (dateToFormat as any).toDate();
      } else {
        return '-';
      }
      return format(date, 'yyyy-MM-dd HH:mm:ss');
    };

    const fileTypeList = ['사업자·예비비 계좌 거래내역','급여대장','업무일지','지출내역서','환불 리스트','미수금 관리 내역','정산표'];

    const getDriveLinks = (sub: Submission, ft: string): string => {
      const cat = (sub.files as any)?.[ft];
      if (!cat?.files || cat.files.length === 0) return '-';
      return cat.files.map((f: any) => f.driveUrl || f.storageUrl || '-').join(' | ');
    };

    const headers = ['지점명','제출상태','마감상태','최종 제출시각','제출자','잠금상태',...fileTypeList];
    const rows = filteredSubmissions.map(sub => [
      `"${sub.branchName}"`,
      `"${sub.status}"`,
      `"${sub.deadlineStatus || '미제출'}"`,
      `"${getSubmittedAt(sub)}"`,
      `"${sub.submitterName || '-'}"`,
      `"${sub.locked ? '잠김' : '열림'}"`,
      ...fileTypeList.map(ft => `"${getDriveLinks(sub, ft)}"`)
    ]);

    const csvContent = "data:text/csv;charset=utf-8,\uFEFF"
      + headers.join(',') + '\n'
      + rows.map(e => e.join(',')).join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${currentMonth}_제출현황.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({ title: '다운로드 성공', description: '제출 현황이 CSV 파일로 다운로드되었습니다.' });
  };

  const handleMissingItemClick = (submissionId: string) => {
    setActiveFilter('all');
    setSearchTerm('');
    setTimeout(() => {
      const row = document.getElementById(`submission-row-${submissionId}`);
      if (row) {
          row.scrollIntoView({ behavior: 'smooth', block: 'center' });
          row.style.transition = 'background-color 0.3s ease-in-out';
          row.style.backgroundColor = 'hsl(var(--warning-background))';
          setTimeout(() => {
              row.style.backgroundColor = '';
          }, 2000);
      }
    }, 100);
  };

  const handleViewAllMissing = () => {
    setActiveFilter('missing');
    setSearchTerm('');
    const table = document.getElementById('submissions-table');
    table?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  
  const completedCount = onTime + late;

  const monthLabel = months.find(m => m.value === currentMonth)?.label || currentMonth;

  return (
    <>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <Select value={currentMonth} onValueChange={setCurrentMonth} disabled={months.length === 0}>
                <SelectTrigger className="h-9 w-[160px] text-base font-semibold">
                  <SelectValue placeholder="월 선택" />
                </SelectTrigger>
                <SelectContent>
                  {months.map(month => (
                    <SelectItem key={month.value} value={month.value}>{month.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <span className="text-sm text-muted-foreground">제출 현황</span>
            </div>
            <p className="text-sm text-muted-foreground">
              활성 지점 <span className="font-medium text-foreground">{totalBranches}</span>곳 ·
              완료 <span className="font-medium text-green-600">{completedCount}</span> ·
              부분 <span className="font-medium text-yellow-600">{partial}</span> ·
              미제출 <span className="font-medium text-destructive">{missing}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild variant="outline">
              <Link href="/submit" target="_blank">
                제출 페이지
                <ExternalLink className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button onClick={() => setShowStartMonthDialog(true)} disabled={isStartingMonth}>
              {isStartingMonth ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <MailQuestion className="mr-2 h-4 w-4" />
              )}
              {isStartingMonth ? '처리 중...' : '이번달 제출 시작'}
            </Button>
          </div>
        </div>

        <StatCards
          total={totalBranches}
          onTime={onTime}
          late={late}
          partial={partial}
          missing={missing}
          activeFilter={activeFilter}
          onFilterClick={setActiveFilter}
        />

        <div className="grid gap-6 md:grid-cols-3">
          <DeadlineCountdown month={currentMonth} />
          <SubmissionDonutChart
            completed={completedCount}
            partial={partial}
            missing={missing}
            total={totalBranches}
          />
          <MissingSubmissionsList
            submissions={allSubmissionsForMonth}
            onItemClick={handleMissingItemClick}
            onViewAllClick={handleViewAllMissing}
          />
        </div>

        <div id="submissions-table" className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 md:grow-0">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="지점명 검색..."
              className="w-full rounded-lg bg-background pl-8 md:w-[240px] lg:w-[320px]"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            {activeFilter !== 'all' && (
              <Button variant="ghost" size="sm" onClick={() => setActiveFilter('all')}>
                필터 해제
              </Button>
            )}
            <Select value={sortMode} onValueChange={(v) => setSortMode(v as 'action' | 'name')}>
              <SelectTrigger className="w-[150px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="action">조치 필요 우선</SelectItem>
                <SelectItem value="name">지점명순</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={handleExportCSV}>
              <Download className="mr-2 h-4 w-4" />
              현황 CSV
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="rounded-md border">
            <div className="flex items-center gap-4 border-b bg-muted/40 px-4 py-3">
              <Skeleton className="h-4 w-4" />
              <Skeleton className="h-4 w-32" />
              <Skeleton className="ml-auto h-4 w-20" />
            </div>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 border-b px-4 py-4 last:border-0">
                <Skeleton className="h-4 w-4" />
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-6 w-16 rounded-full" />
                <Skeleton className="ml-auto h-4 w-24" />
              </div>
            ))}
          </div>
        ) : filteredSubmissions.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-dashed py-16 text-center">
            <Inbox className="h-10 w-10 text-muted-foreground/60" />
            <div>
              <p className="font-medium">표시할 지점이 없습니다</p>
              <p className="text-sm text-muted-foreground">
                {searchTerm
                  ? `'${searchTerm}' 검색 결과가 없습니다.`
                  : activeFilter !== 'all'
                    ? '선택한 필터에 해당하는 지점이 없습니다.'
                    : `${monthLabel}에 등록된 제출 대상 지점이 없습니다.`}
              </p>
            </div>
            {(searchTerm || activeFilter !== 'all') && (
              <Button variant="outline" size="sm" onClick={() => { setSearchTerm(''); setActiveFilter('all'); }}>
                전체 보기
              </Button>
            )}
          </div>
        ) : (
          <SubmissionsTable submissions={filteredSubmissions} />
        )}
      </div>
      <AlertDialog open={showStartMonthDialog} onOpenChange={setShowStartMonthDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>이번달 제출을 시작하시겠습니까?</AlertDialogTitle>
            <AlertDialogDescription>
              모든 활성 지점에 보고서 제출을 요청합니다. 이 작업은 되돌릴 수 없습니다.
              이미 시작된 경우, 추가 작업은 실행되지 않습니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction onClick={handleStartMonthSubmission} disabled={isStartingMonth}>
              {isStartingMonth ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              확인 및 시작
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
