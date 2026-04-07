'use client';
import React from 'react';
import { StatCards } from '@/components/dashboard/StatCards';
import { SubmissionsTable } from '@/components/dashboard/SubmissionsTable';
import { Button } from '@/components/ui/button';
import { Download, Search, Filter, MailQuestion } from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { getMonthsForSelector } from '@/lib/mock-data';
import { useFirestore, useCollection } from '@/firebase';
import { collection, query, orderBy } from 'firebase/firestore';
import { Branch, Submission } from '@/lib/types';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function DashboardPage() {
  const db = useFirestore();
  const months = getMonthsForSelector();
  const [currentMonth, setCurrentMonth] = React.useState(months[0].value);
  const [searchTerm, setSearchTerm] = React.useState('');

  const branchesQuery = db ? query(collection(db, 'branches'), orderBy('name', 'asc')) : null;
  const { data: branches, loading: branchesLoading } = useCollection<Branch>(branchesQuery);

  const submissionsQuery = db ? query(collection(db, 'submissions', currentMonth, 'data')) : null;
  const { data: submissions, loading: submissionsLoading } = useCollection<Submission>(submissionsQuery);

  const { totalBranches, completed, partial, pending } = React.useMemo(() => {
    if (!branches) {
      return { totalBranches: 0, completed: 0, partial: 0, pending: 0 };
    }
    const total = branches.length;
    if (!submissions) {
        return { totalBranches: total, completed: 0, partial: 0, pending: total };
    }

    const completedCount = submissions.filter(s => s.status === '완료').length;
    const partialCount = submissions.filter(s => s.status === '부분제출').length;
    const submittedIds = new Set(submissions.map(s => s.id));
    const pendingCount = branches.filter(b => !submittedIds.has(b.id)).length;

    return {
      totalBranches: total,
      completed: completedCount,
      partial: partialCount,
      pending: pendingCount,
    }
  }, [branches, submissions]);
  
  const filteredSubmissions = React.useMemo(() => {
    if (!branches) return [];
    
    const submissionMap = new Map(submissions?.map(s => [s.id, s]));
    
    const allSubmissions = branches.map(branch => {
      const existingSubmission = submissionMap.get(branch.id);
      if (existingSubmission) {
        return { ...existingSubmission, branchName: branch.name, region: branch.region };
      }
      return {
        id: branch.id,
        branchName: branch.name,
        region: branch.region,
        status: '미제출',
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

  return (
    <Tabs defaultValue="monthly" className="space-y-4">
      <div className="flex items-center justify-between">
        <TabsList>
          <TabsTrigger value="monthly">월별 현황</TabsTrigger>
          <TabsTrigger value="annual">연간 현황</TabsTrigger>
        </TabsList>
        <Button><MailQuestion className="mr-2 h-4 w-4"/>이번달 제출 시작</Button>
      </div>
      <TabsContent value="monthly" className="space-y-4">
        <StatCards 
          total={totalBranches}
          completed={completed}
          partial={partial}
          pending={pending}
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
              <Button variant="outline">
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
  );
}
