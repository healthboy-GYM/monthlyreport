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
import { getMonthsForSelector, mockBranches, createMockSubmissions } from '@/lib/mock-data';

export default function DashboardPage() {
  const months = getMonthsForSelector();
  const currentMonth = months[0].value;
  const submissions = createMockSubmissions(currentMonth, mockBranches);
  const totalBranches = mockBranches.length;
  const completed = submissions.filter(s => s.status === '완료').length;
  const partial = submissions.filter(s => s.status === '부분제출').length;
  const pending = submissions.filter(s => s.status === '미제출').length;
  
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
            <Select defaultValue={currentMonth}>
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
      <SubmissionsTable submissions={submissions} />
    </div>
  );
}