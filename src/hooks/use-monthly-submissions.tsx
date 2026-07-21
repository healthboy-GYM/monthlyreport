'use client';
import React from 'react';
import { collection, query, orderBy } from 'firebase/firestore';
import { useFirestore, useCollection } from '@/firebase';
import { Branch, Submission } from '@/lib/types';
import { getMonthsForSelector } from '@/lib/mock-data';

/**
 * 대시보드·주주정산·재무분석 페이지가 공유하는 월별 제출 데이터 로더.
 * 각 페이지가 자체 월 선택(currentMonth)을 갖고 해당 월 데이터를 조회한다.
 */
export function useMonthlySubmissions() {
  const db = useFirestore();
  const [months, setMonths] = React.useState<{ value: string; label: string }[]>([]);
  const [currentMonth, setCurrentMonth] = React.useState('');

  React.useEffect(() => {
    const opts = getMonthsForSelector();
    setMonths(opts);
    if (opts.length > 0) setCurrentMonth(opts[0].value);
  }, []);

  const branchesQuery = React.useMemo(
    () => (db ? query(collection(db, 'branches'), orderBy('name', 'asc')) : null),
    [db]
  );
  const { data: branches, loading: branchesLoading } = useCollection<Branch>(branchesQuery);

  const activeBranches = React.useMemo(() => branches?.filter((b) => b.active) || [], [branches]);

  const submissionsQuery = React.useMemo(
    () => (db && currentMonth ? query(collection(db, 'submissions', currentMonth, 'data')) : null),
    [db, currentMonth]
  );
  const { data: submissions, loading: submissionsLoading } = useCollection<Submission>(submissionsQuery);

  const allSubmissionsForMonth = React.useMemo(() => {
    if (activeBranches.length === 0) return [] as any[];
    const map = new Map(submissions?.map((s) => [s.id, s]));
    return activeBranches.map((branch) => {
      const ex = map.get(branch.id);
      if (ex) return { ...ex, branchName: branch.name, month: currentMonth };
      return {
        id: branch.id,
        branchName: branch.name,
        status: '미제출',
        deadlineStatus: '미제출',
        submittedAt: null,
        updatedAt: '',
        files: {},
        month: currentMonth,
      } as any;
    });
  }, [activeBranches, submissions, currentMonth]);

  // 전월 (월 비교용)
  const prevMonth = React.useMemo(() => {
    if (!currentMonth) return '';
    const [y, m] = currentMonth.split('-').map(Number);
    let py = y, pm = m - 1;
    if (pm < 1) { pm = 12; py = y - 1; }
    return `${py}-${String(pm).padStart(2, '0')}`;
  }, [currentMonth]);
  const prevQuery = React.useMemo(
    () => (db && prevMonth ? query(collection(db, 'submissions', prevMonth, 'data')) : null),
    [db, prevMonth]
  );
  const { data: prevSubmissions } = useCollection<Submission>(prevQuery);
  const prevByBranch = React.useMemo(
    () => new Map((prevSubmissions || []).map((s) => [s.id, s])),
    [prevSubmissions]
  );

  return {
    months,
    currentMonth,
    setCurrentMonth,
    prevMonth,
    prevByBranch,
    branches,
    activeBranches,
    submissions,
    allSubmissionsForMonth,
    isLoading: branchesLoading || submissionsLoading || !currentMonth,
  };
}
