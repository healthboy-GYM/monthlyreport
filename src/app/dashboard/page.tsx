'use client';
import React from 'react';
import Link from 'next/link';
import { StatCards } from '@/components/dashboard/StatCards';
import { SubmissionsTable } from '@/components/dashboard/SubmissionsTable';
import { Button } from '@/components/ui/button';
import { Download, Search, Filter, MailQuestion, Loader2, ExternalLink } from 'lucide-react';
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
import { collection, query, orderBy, writeBatch, doc, serverTimestamp, getDocs, limit } from 'firebase/firestore';
import { Branch, Submission, fileTypes } from '@/lib/types';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { format, parseISO } from 'date-fns';


export default function DashboardPage() {
  const db = useFirestore();
  const months = getMonthsForSelector();
  const [currentMonth, setCurrentMonth] = React.useState(months[0].value);
  const [searchTerm, setSearchTerm] = React.useState('');
  const [showStartMonthDialog, setShowStartMonthDialog] = React.useState(false);
  const [isStartingMonth, setIsStartingMonth] = React.useState(false);
  const { toast } = useToast();

  const branchesQuery = React.useMemo(() => {
    if (!db) return null;
    return query(collection(db, 'branches'), orderBy('name', 'asc'));
  }, [db]);
  const { data: branches, loading: branchesLoading } = useCollection<Branch>(branchesQuery);

  const submissionsQuery = React.useMemo(() => {
    if (!db) return null;
    return query(collection(db, 'submissions', currentMonth, 'data'));
  }, [db, currentMonth]);
  const { data: submissions, loading: submissionsLoading } = useCollection<Submission>(submissionsQuery);

  const { totalBranches, onTime, late, partial, missing } = React.useMemo(() => {
    if (!branches) {
      return { totalBranches: 0, onTime: 0, late: 0, partial: 0, missing: 0 };
    }
    const total = branches.length;
    if (!submissions) {
        return { totalBranches: total, onTime: 0, late: 0, partial: 0, missing: total };
    }

    let onTimeCount = 0;
    let lateCount = 0;
    let partialCount = 0;

    submissions.forEach(s => {
      if (s.status === '완료') {
        if (s.deadlineStatus === '기한내') {
          onTimeCount++;
        } else if (s.deadlineStatus === '지각') {
          lateCount++;
        }
      } else if (s.status === '부분제출') {
        partialCount++;
      }
    });
    
    const submittedIds = new Set(submissions.map(s => s.id));
    const missingCount = branches.filter(b => !submittedIds.has(b.id)).length;
    
    // Add submissions with status '미제출' to missing count
    const missingSubmissions = submissions.filter(s => s.status === '미제출').length;


    return {
      totalBranches: total,
      onTime: onTimeCount,
      late: lateCount,
      partial: partialCount,
      missing: missingCount + missingSubmissions,
    }
  }, [branches, submissions]);
  
  const filteredSubmissions = React.useMemo(() => {
    if (!branches) return [];
    
    const submissionMap = new Map(submissions?.map(s => [s.id, s]));
    
    const allSubmissions = branches.map(branch => {
      const existingSubmission = submissionMap.get(branch.id);
      if (existingSubmission) {
        return { ...existingSubmission, branchName: branch.name };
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

    if (!searchTerm) {
        return allSubmissions;
    }

    return allSubmissions.filter(sub => 
        sub.branchName.toLowerCase().includes(searchTerm.toLowerCase())
    );

  }, [branches, submissions, currentMonth, searchTerm]);

  const isLoading = branchesLoading || submissionsLoading;
  
  const handleStartMonthSubmission = async () => {
    if (!db || !branches || branches.length === 0) {
      toast({
        variant: 'destructive',
        title: '오류',
        description: '지점 정보를 불러올 수 없습니다.',
      });
      return;
    }

    setIsStartingMonth(true);
    setShowStartMonthDialog(false);

    try {
      const monthToStart = getMonthsForSelector()[0].value;

      // Check if submissions for this month already exist
      const submissionsCollectionRef = collection(db, 'submissions', monthToStart, 'data');
      const checkQuery = query(submissionsCollectionRef, limit(1));
      const checkSnapshot = await getDocs(checkQuery);

      if (!checkSnapshot.empty) {
        toast({
          variant: "destructive",
          title: "이미 시작됨",
          description: `${monthToStart}월 제출이 이미 시작되었습니다.`,
        });
        setIsStartingMonth(false);
        return;
      }

      const batch = writeBatch(db);
      
      const initialFiles: Submission['files'] = fileTypes.reduce((acc, fileType) => {
        acc[fileType] = {
          files: [],
          isComplete: false,
          requirement: { type: 'min', value: 0, description: ''}
        };
        return acc;
      }, {} as Submission['files']);
      
      branches.forEach((branch) => {
        if (branch.active) {
          const subDocRef = doc(db, 'submissions', monthToStart, 'data', branch.id);
          const newSubmissionData: Omit<Submission, 'id' | 'region'> = {
            branchName: branch.name,
            status: '미제출',
            deadlineStatus: '미제출',
            daysOverdue: 0,
            updatedAt: serverTimestamp(),
            files: initialFiles,
            month: monthToStart,
            submittedAt: null,
            lastUploadAt: null,
          };
          batch.set(subDocRef, newSubmissionData);
        }
      });

      await batch.commit();

      toast({
        title: '성공',
        description: `${monthToStart} 제출이 시작되었습니다. 모든 활성 지점의 상태가 '미제출'로 초기화되었습니다.`,
      });

    } catch (error: any) {
      console.error('Error starting month submission: ', error);
      toast({
        variant: 'destructive',
        title: '제출 시작 실패',
        description: '월별 제출을 시작하는 중 오류가 발생했습니다.',
      });
    } finally {
      setIsStartingMonth(false);
    }
  };

  const handleExportCSV = () => {
    if (!filteredSubmissions || filteredSubmissions.length === 0) {
      toast({
        variant: 'destructive',
        title: '내보내기 실패',
        description: '내보낼 데이터가 없습니다.',
      });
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
    }

    const headers = ['지점명', '제출상태', '마감상태', '최종 제출시각', '제출자', '잠금상태'];
    const rows = filteredSubmissions.map(sub => [
      `"${sub.branchName}"`,
      `"${sub.status}"`,
      `"${sub.deadlineStatus || '미제출'}"`,
      `"${getSubmittedAt(sub)}"`,
      `"${sub.submitterName || '-'}"`,
      `"${sub.locked ? '잠김' : '열림'}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8,\uFEFF"
      + headers.join(',') + '\n'
      + rows.map(e => e.join(',')).join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${currentMonth}_제출현황.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({
      title: '내보내기 성공',
      description: '제출 현황이 CSV 파일로 다운로드되었습니다.',
    });
  };

  return (
    <>
      <Tabs defaultValue="monthly" className="space-y-4">
        <div className="flex items-center justify-between">
          <TabsList>
            <TabsTrigger value="monthly">월별 현황</TabsTrigger>
            <TabsTrigger value="annual">연간 현황</TabsTrigger>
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
        <TabsContent value="monthly" className="space-y-4">
          <StatCards 
            total={totalBranches}
            onTime={onTime}
            late={late}
            partial={partial}
            missing={missing}
          />
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-1 items-center gap-2">
                <Select value={currentMonth} onValueChange={setCurrentMonth}>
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
                <Button variant="outline" className="shrink-0">
                  <Filter className="mr-2 h-4 w-4" />
                  필터
                </Button>
            </div>
            <div className="flex items-center gap-2">
                <Button variant="outline" onClick={handleExportCSV}>
                  <Download className="mr-2 h-4 w-4"/>
                  전체 다운로드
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
