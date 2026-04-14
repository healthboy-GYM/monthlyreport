'use client';
import React from 'react';
import { useFirestore, useCollection, useUser } from '@/firebase';
import { collection, query, orderBy } from 'firebase/firestore';
import { Branch } from '@/lib/types';
import { BranchesTable } from '@/components/dashboard/BranchesTable';
import { AddBranchDialog } from '@/components/dashboard/AddBranchDialog';
import { Input } from '@/components/ui/input';
import { Search, Terminal } from 'lucide-react';
import { BulkBranchDialog } from '@/components/dashboard/BulkBranchDialog';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';

export default function BranchesPage() {
  const db = useFirestore();
  const { admin, loading: userLoading } = useUser();
  const [searchTerm, setSearchTerm] = React.useState('');

  const branchesQuery = React.useMemo(() => {
    if (!db) return null;
    return query(collection(db, 'branches'), orderBy('name', 'asc'));
  }, [db]);
  const { data: branches, loading: branchesLoading } = useCollection<Branch>(branchesQuery);

  const filteredBranches = React.useMemo(() => {
    if (!branches) return [];
    if (!searchTerm) return branches;

    return branches.filter(branch => 
      branch.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (branch.region && branch.region.toLowerCase().includes(searchTerm.toLowerCase()))
    );
  }, [branches, searchTerm]);
  
  const isMaster = admin?.role === 'master';

  if (userLoading) {
      return <p>사용자 정보를 확인하는 중입니다...</p>;
  }

  if (!isMaster) {
      return (
        <Alert>
            <Terminal className="h-4 w-4" />
            <AlertTitle>권한 없음</AlertTitle>
            <AlertDescription>
                지점 관리는 마스터 계정만 접근할 수 있습니다.
            </AlertDescription>
        </Alert>
      );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">지점 관리</h2>
          <p className="text-muted-foreground">
            전체 지점 목록을 확인하고 관리합니다.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <BulkBranchDialog />
          <AddBranchDialog />
        </div>
      </div>
      
      <div className="relative flex-1 md:grow-0">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input 
            type="search" 
            placeholder="지점명 또는 지역으로 검색..." 
            className="w-full rounded-lg bg-background pl-8 md:w-[320px]"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
      </div>

      {branchesLoading ? (
        <p>지점 목록을 불러오는 중입니다...</p>
      ) : (
        <BranchesTable branches={filteredBranches} />
      )}
    </div>
  );
}
