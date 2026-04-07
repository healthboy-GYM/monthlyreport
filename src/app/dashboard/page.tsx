'use client';
import React from 'react';
import { StatCards } from '@/components/dashboard/StatCards';
import { SubmissionsTable } from '@/components/dashboard/SubmissionsTable';
import { AddBranchDialog } from '@/components/dashboard/AddBranchDialog';
import { Button } from '@/components/ui/button';
import { Download, PlusCircle, Search, Filter } from 'lucide-react';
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
import { collection, query, where } from 'firebase/firestore';
import { Branch, Submission } from '@/lib/types';

export default function DashboardPage() {
  const db = useFirestore();
  const months = getMonthsForSelector();
  const [currentMonth, setCurrentMonth] = React.useState(months[0].value);

  const branchesQuery = db ? collection(db, 'branches') : null;
  const { data: branches, loading: branchesLoading } = useCollection<Branch>(branchesQuery);

  const submissionsQuery = db ? query(collection(db, 'submissions'), where('month', '==', currentMonth)) : null;
  const { data: submissions, loading: submissionsLoading } = useCollection<Submission>(submissionsQuery);

  const { totalBranches, completed, partial, pending } = React.useMemo(() => {
    if (!branches || !submissions) {
      return { totalBranches: 0, completed: 0, partial: 0, pending: 0 };
    }

    const submissionMap = new Map(submissions.map(s => [s.branchId, s]));
    
    let completedCount = 0;
    let partialCount = 0;

    for (const branch of branches) {
      const submission = submissionMap.get(branch.id);
      if (submission) {
        if (submission.status === '완료') {
          completedCount++;
        } else if (submission.status === '부분제출') {
          partialCount++;
        }
      }
    }
    const pendingCount = branches.length - completedCount - partialCount;

    return {
      totalBranches: branches.length,
      completed: completedCount,
      partial: partialCount,
      pending: pendingCount,
    }
  }, [branches, submissions]);
  
  const submissionsWithBranchNames = React.useMemo(() => {
    if (!branches || !submissions) return [];
    
    const branchMap = new Map(branches.map(b => [b.id, b.name]));
    
    // Create submissions for all branches, even if they haven't submitted anything
    return branches.map(branch => {
      const existingSubmission = submissions.find(s => s.branchId === branch.id);
      if (existingSubmission) {
        return existingSubmission;
      }
      return {
        id: `sub-${branch.id}-${currentMonth}`,
        branchId: branch.id,
        branchName: branch.name,
        status: '미제출',
        submittedAt: null,
        updatedAt: new Date().toISOString(),
        files: {},
        month: currentMonth,
        userId: ''
      };
    });

  }, [branches, submissions, currentMonth]);


  const isLoading = branchesLoading || submissionsLoading;

  return (
    <div className="space-y-6">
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
                <Input type="search" placeholder="지점명 검색..." className="w-full rounded-lg bg-background pl-8 md:w-[200px] lg:w-[320px]" />
            </div>
            <Button variant="outline" className="shrink-0">
              <Filter className="mr-2 h-4 w-4" />
              필터
            </Button>
        </div>
        <div className="flex items-center gap-2">
            <AddBranchDialog />
            <Button variant="outline">
              <Download className="mr-2 h-4 w-4"/>
              전체 다운로드
            </Button>
        </div>
      </div>
      {isLoading ? <p>Loading submissions...</p> : <SubmissionsTable submissions={submissionsWithBranchNames} />}
    </div>
  );
}
