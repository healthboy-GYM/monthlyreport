'use client';
import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2 } from 'lucide-react';
import { useMonthlySubmissions } from '@/hooks/use-monthly-submissions';

export default function ShareholdersPage() {
  const { months, currentMonth, setCurrentMonth, allSubmissionsForMonth, isLoading } = useMonthlySubmissions();

  const summary = React.useMemo(() => {
    const map = new Map<string, { total: number; branches: Set<string> }>();
    allSubmissionsForMonth.forEach((sub: any) => {
      if (Array.isArray(sub.shareholders)) {
        sub.shareholders.forEach(({ name, amount }: any) => {
          if (!name) return;
          const prev = map.get(name) || { total: 0, branches: new Set<string>() };
          prev.total += Number(amount) || 0;
          prev.branches.add(sub.id);
          map.set(name, prev);
        });
      }
    });
    return Array.from(map.entries())
      .map(([name, d]) => ({ name, count: d.branches.size, total: d.total }))
      .sort((a, b) => b.total - a.total);
  }, [allSubmissionsForMonth]);

  const totalSum = summary.reduce((s, r) => s + r.total, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">주주 정산</h2>
          <p className="text-sm text-muted-foreground">정산표에서 이름이 확인된 주주만 집계합니다.</p>
        </div>
        <Select value={currentMonth} onValueChange={setCurrentMonth} disabled={months.length === 0}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="월 선택" />
          </SelectTrigger>
          <SelectContent>
            {months.map((m) => (
              <SelectItem key={m.value} value={m.value}>
                {m.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="flex h-40 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>주주별 월 정산 현황</CardTitle>
            <CardDescription>
              {currentMonth} · 총 {summary.length}명 · 합계 {Math.round(totalSum).toLocaleString()}원
            </CardDescription>
          </CardHeader>
          <CardContent>
            {summary.length === 0 ? (
              <p className="text-sm text-muted-foreground">이 달에 집계된 주주 정산 데이터가 없습니다.</p>
            ) : (
              <table className="w-full">
                <thead>
                  <tr className="border-b text-left">
                    <th className="py-2">주주명</th>
                    <th className="py-2">지점수</th>
                    <th className="py-2 text-right">월 합계</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.map(({ name, count, total }) => (
                    <tr key={name} className="border-b last:border-0">
                      <td className="py-2 font-medium">{name}</td>
                      <td className="py-2 text-muted-foreground">{count}개 지점</td>
                      <td className="py-2 text-right font-semibold text-primary">{Math.round(total).toLocaleString()}원</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
