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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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

    return filtered.sort((a, b) => a.branchName.localeCompare(b.branchName));
  }, [allSubmissionsForMonth, searchTerm, activeFilter]);

  // 주주별 집계 계산
  const shareholderSummary = React.useMemo(() => {
    const map = new Map<string, { total: number; count: number }>();
    
    allSubmissionsForMonth.forEach((sub: any) => {
      if (sub.shareholders) {
        sub.shareholders.forEach(({ name, amount }: any) => {
          const prev = map.get(name) || { total: 0, count: 0 };
          map.set(name, {
            total: prev.total + amount,
            count: prev.count + 1,
          });
        });
      }
    });
    
    return Array.from(map.entries())
      .map(([name, data]) => ({ name, count: data.count, total: data.total }))
      .sort((a, b) => b.total - a.total);
  }, [allSubmissionsForMonth]);

  // 재무 분석: 제출 파일 자동 파싱 결과 집계 (지출·환불·미수금·정산표)
  const financeSummary = React.useMemo(() => {
    const rows = allSubmissionsForMonth.map((sub: any) => {
      const a = sub.analysis || {};
      const warnings: any[] = Array.isArray(sub.analysisWarnings) ? sub.analysisWarnings : [];
      return {
        id: sub.id,
        branchName: sub.branchName as string,
        정산가능금액: a['정산표']?.정산가능금액 ?? null,
        총지출: a['지출내역서']?.총액 ?? null,
        지출건수: a['지출내역서']?.건수 ?? null,
        환불: a['환불 리스트']?.요약총합 ?? null,
        미수금: a['미수금 관리 내역']?.총액 ?? null,
        지출통장차이: typeof sub.analysisExpenseBankDiff === 'number' ? sub.analysisExpenseBankDiff : null,
        warnings,
        오류수: warnings.filter((w) => w.severity === '오류').length,
        주의수: warnings.filter((w) => w.severity === '주의').length,
        분석됨: Object.keys(a).length > 0,
      };
    });

    const sum = (key: string) =>
      rows.reduce((s, r: any) => s + (typeof r[key] === 'number' ? r[key] : 0), 0);

    return {
      rows: rows.sort(
        (a, b) => b.오류수 - a.오류수 || b.주의수 - a.주의수 || a.branchName.localeCompare(b.branchName)
      ),
      총계: {
        총지출: sum('총지출'),
        환불: sum('환불'),
        미수금: sum('미수금'),
        정산가능금액: sum('정산가능금액'),
      },
      분석완료지점: rows.filter((r) => r.분석됨).length,
      경고지점: rows.filter((r) => r.warnings.length > 0).length,
      오류지점: rows.filter((r) => r.오류수 > 0).length,
      주의지점: rows.filter((r) => r.오류수 === 0 && r.주의수 > 0).length,
    };
  }, [allSubmissionsForMonth]);

  // 재무 분석 탭: 경고 표시 범위 (기본은 오류 있는 지점만 — 주의는 양이 많아 접어둔다)
  const [financeFilter, setFinanceFilter] = React.useState<'error' | 'all'>('error');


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

  return (
    <>
      <Tabs defaultValue="monthly" className="space-y-4">
        <div className="flex items-center justify-between">
          <TabsList>
            <TabsTrigger value="monthly">월별 현황</TabsTrigger>
            <TabsTrigger value="annual" disabled>연간 현황</TabsTrigger>
            <TabsTrigger value="shareholders">주주 정산</TabsTrigger>
            <TabsTrigger value="finance">재무 분석</TabsTrigger>
          </TabsList>
           <div className="flex items-center gap-2">
            <Button asChild variant="outline">
                <Link href="/submit" target="_blank">
                    제출 페이지 바로가기
                    <ExternalLink className="ml-2 h-4 w-4" />
                </Link>
            </Button>
            <Button onClick={() => setShowStartMonthDialog(true)} disabled={isStartingMonth}>
              {isStartingMonth ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <MailQuestion className="mr-2 h-4 w-4"/>
              )}
              {isStartingMonth ? '처리 중...' : '이번달 제출 시작'}
            </Button>
          </div>
        </div>
        <TabsContent value="monthly" className="space-y-6">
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

          <div id="submissions-table" className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-1 items-center gap-2">
                <Select value={currentMonth} onValueChange={setCurrentMonth} disabled={months.length === 0}>
                  <SelectTrigger className="w-full md:w-[180px]">
                    <SelectValue placeholder="월 선택" />
                  </SelectTrigger>
                  <SelectContent>
                    {months.map(month => (
                      <SelectItem key={month.value} value={month.value}>{month.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className="relative flex-1 md:grow-0">
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input 
                      type="search" 
                      placeholder="지점명 검색..." 
                      className="w-full rounded-lg bg-background pl-8 md:w-[200px] lg:w-[320px]"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>
            <div className="flex items-center gap-2">
                <Button variant="outline" onClick={handleExportCSV}>
                  <Download className="mr-2 h-4 w-4"/>
                  CSV 다운로드
                </Button>
            </div>
          </div>
          {isLoading ? <p>제출 현황을 불러오는 중입니다...</p> : <SubmissionsTable submissions={filteredSubmissions} />}
        </TabsContent>
        <TabsContent value="annual" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>연간 현황</CardTitle>
              </CardHeader>
              <CardContent>
                <p>연간 현황 히트맵이 여기에 표시됩니다.</p>
              </CardContent>
            </Card>
        </TabsContent>
        <TabsContent value="shareholders" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>주주별 월 정산 현황</CardTitle>
            </CardHeader>
            <CardContent>
              <table className="w-full">
                <thead>
                  <tr className="border-b text-left">
                    <th className="py-2">주주명</th>
                    <th className="py-2">지점수</th>
                    <th className="py-2">월 합계</th>
                  </tr>
                </thead>
                <tbody>
                  {shareholderSummary.map(({ name, count, total }) => (
                    <tr key={name} className="border-b last:border-0">
                      <td className="py-2">{name}</td>
                      <td className="py-2 text-muted-foreground">{count}개 지점</td>
                      <td className="py-2 font-semibold text-primary">{total.toLocaleString()}원</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="finance" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-4">
            {[
              { label: '총 지출', value: financeSummary.총계.총지출 },
              { label: '총 환불', value: financeSummary.총계.환불 },
              { label: '총 미수금', value: financeSummary.총계.미수금 },
              { label: '정산가능금액 합계', value: financeSummary.총계.정산가능금액 },
            ].map((c) => (
              <Card key={c.label}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">{c.label}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold">{c.value.toLocaleString()}원</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>확인이 필요한 지점</CardTitle>
                  <CardDescription className="mt-1">
                    <span className="font-semibold text-red-600">오류 {financeSummary.오류지점}곳</span>
                    {' · '}
                    <span className="text-amber-600">주의 {financeSummary.주의지점}곳</span>
                    {' · 정상 '}
                    {financeSummary.분석완료지점 - financeSummary.경고지점}곳
                    {` / 분석 ${financeSummary.분석완료지점}개 지점`}
                  </CardDescription>
                </div>
                <div className="flex rounded-md border p-0.5 text-sm">
                  <button
                    onClick={() => setFinanceFilter('error')}
                    className={'rounded px-3 py-1 ' + (financeFilter === 'error' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}
                  >
                    오류만
                  </button>
                  <button
                    onClick={() => setFinanceFilter('all')}
                    className={'rounded px-3 py-1 ' + (financeFilter === 'all' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}
                  >
                    주의 포함
                  </button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {(() => {
                const list = financeSummary.rows.filter((r) =>
                  financeFilter === 'error' ? r.오류수 > 0 : r.warnings.length > 0
                );
                if (list.length === 0) {
                  return (
                    <p className="text-sm text-muted-foreground">
                      {financeFilter === 'error' ? '오류가 있는 지점이 없습니다. 👍' : '경고가 없습니다.'}
                    </p>
                  );
                }
                return (
                  <div className="space-y-2">
                    {list.map((r) => (
                      <details key={r.id} className="rounded-md border" open={r.오류수 > 0 && list.length <= 5}>
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 p-3 hover:bg-muted/50">
                          <span className="font-semibold">{r.branchName}</span>
                          <span className="flex shrink-0 gap-1.5 text-xs font-medium">
                            {r.오류수 > 0 && (
                              <span className="rounded bg-red-100 px-1.5 py-0.5 text-red-700 dark:bg-red-950/40 dark:text-red-300">
                                오류 {r.오류수}
                              </span>
                            )}
                            {r.주의수 > 0 && (
                              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                                주의 {r.주의수}
                              </span>
                            )}
                          </span>
                        </summary>
                        <ul className="space-y-1 border-t px-3 py-2">
                          {r.warnings
                            .slice()
                            .sort((a: any, b: any) => (a.severity === '오류' ? 0 : 1) - (b.severity === '오류' ? 0 : 1))
                            .map((w: any, i: number) => (
                              <li key={i} className="flex items-start gap-2 text-sm">
                                <span
                                  className={
                                    'shrink-0 rounded px-1.5 py-0.5 text-xs font-medium ' +
                                    (w.severity === '오류'
                                      ? 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300'
                                      : 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300')
                                  }
                                >
                                  {w.severity}
                                </span>
                                <span className="text-muted-foreground">
                                  [{w.file}] {w.message}
                                </span>
                              </li>
                            ))}
                        </ul>
                      </details>
                    ))}
                  </div>
                );
              })()}
            </CardContent>
          </Card>

          <details className="rounded-lg border bg-card">
            <summary className="cursor-pointer list-none px-6 py-4 font-semibold hover:bg-muted/50">
              지점별 재무 요약 펼치기 ({financeSummary.분석완료지점}개 지점)
            </summary>
            <div className="overflow-x-auto px-6 pb-6">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="py-2">지점</th>
                    <th className="py-2 text-right">정산가능금액</th>
                    <th className="py-2 text-right">총지출</th>
                    <th className="py-2 text-right">환불</th>
                    <th className="py-2 text-right">미수금</th>
                    <th className="py-2 text-right">지출-통장차이</th>
                    <th className="py-2 text-center">경고</th>
                  </tr>
                </thead>
                <tbody>
                  {financeSummary.rows.map((r) => (
                    <tr key={r.id} className="border-b last:border-0">
                      <td className="py-2 font-medium">{r.branchName}</td>
                      <td className="py-2 text-right">
                        {r.정산가능금액 == null ? '-' : r.정산가능금액.toLocaleString()}
                      </td>
                      <td className="py-2 text-right">
                        {r.총지출 == null ? '-' : r.총지출.toLocaleString()}
                      </td>
                      <td className="py-2 text-right">{r.환불 == null ? '-' : r.환불.toLocaleString()}</td>
                      <td className="py-2 text-right">{r.미수금 == null ? '-' : r.미수금.toLocaleString()}</td>
                      <td className={'py-2 text-right ' + (r.지출통장차이 != null && Math.abs(r.지출통장차이) >= 1 ? 'text-muted-foreground' : '')}>
                        {r.지출통장차이 == null ? '-' : r.지출통장차이.toLocaleString()}
                      </td>
                      <td className="py-2 text-center">
                        {r.warnings.length === 0 ? (
                          <span className="text-muted-foreground">-</span>
                        ) : (
                          <span className="space-x-1">
                            {r.오류수 > 0 && <span className="font-semibold text-red-600">오류 {r.오류수}</span>}
                            {r.주의수 > 0 && <span className="text-amber-600">주의 {r.주의수}</span>}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </TabsContent>
      </Tabs>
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
