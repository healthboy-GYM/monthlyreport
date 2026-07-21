'use client';
import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Loader2 } from 'lucide-react';
import { useMonthlySubmissions } from '@/hooks/use-monthly-submissions';

const won = (n: number) => Math.round(n).toLocaleString();
const wonShort = (n: number) => {
  const s = n < 0 ? '-' : '';
  const a = Math.abs(n);
  if (a >= 1e8) return s + (a / 1e8).toLocaleString(undefined, { maximumFractionDigits: 1 }) + '억';
  if (a >= 1e4) return s + Math.round(a / 1e4).toLocaleString() + '만';
  return s + Math.round(a).toLocaleString();
};

export default function ShareholdersPage() {
  const { months, currentMonth, setCurrentMonth, allSubmissionsForMonth, isLoading } = useMonthlySubmissions();
  const [search, setSearch] = React.useState('');
  const [sort, setSort] = React.useState<{ key: 'total' | 'count' | 'name'; dir: 'asc' | 'desc' }>({ key: 'total', dir: 'desc' });
  const [detail, setDetail] = React.useState<any | null>(null);

  const summary = React.useMemo(() => {
    const map = new Map<string, { total: number; items: { branchName: string; amount: number }[] }>();
    allSubmissionsForMonth.forEach((sub: any) => {
      if (Array.isArray(sub.shareholders)) {
        sub.shareholders.forEach(({ name, amount }: any) => {
          if (!name) return;
          const prev = map.get(name) || { total: 0, items: [] };
          const amt = Number(amount) || 0;
          prev.total += amt;
          prev.items.push({ branchName: sub.branchName, amount: amt });
          map.set(name, prev);
        });
      }
    });
    return Array.from(map.entries()).map(([name, d]) => ({
      name,
      count: new Set(d.items.map((i) => i.branchName)).size,
      total: d.total,
      items: d.items.sort((a, b) => b.amount - a.amount),
    }));
  }, [allSubmissionsForMonth]);

  const totalSum = summary.reduce((s, r) => s + r.total, 0);

  const cols = [
    { k: 'name', label: '주주명', align: 'left', num: false },
    { k: 'count', label: '지점수', align: 'right', num: true },
    { k: 'total', label: '월 합계', align: 'right', num: true },
  ] as const;
  const toggleSort = (key: any, num: boolean) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: num ? 'desc' : 'asc' }));
  const rows = React.useMemo(() => {
    const q = search.trim();
    const filtered = q ? summary.filter((r) => r.name.includes(q)) : summary;
    return [...filtered].sort((a: any, b: any) => {
      if (sort.key === 'name') return sort.dir === 'asc' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
      return sort.dir === 'asc' ? a[sort.key] - b[sort.key] : b[sort.key] - a[sort.key];
    });
  }, [summary, search, sort]);

  return (
    <div className="space-y-4">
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
              <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="flex h-40 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          {/* 요약 카드 */}
          <div className="grid grid-cols-2 gap-3 sm:max-w-md">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-muted-foreground">주주 수</p>
                <p className="mt-1 text-xl font-semibold tabular-nums">{summary.length}명</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-muted-foreground">{currentMonth} 정산 합계</p>
                <p className="mt-1 text-xl font-semibold tabular-nums">{wonShort(totalSum)}원</p>
              </CardContent>
            </Card>
          </div>

          {/* 주주 목록 */}
          <Card>
            <CardContent className="p-4">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="주주명 검색"
                className="mb-3 w-full max-w-xs rounded-md border bg-background px-3 py-1.5 text-sm"
              />
              {rows.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  {search ? '검색 결과가 없습니다.' : '이 달에 집계된 주주 정산 데이터가 없습니다.'}
                </p>
              ) : (
                <div className="max-h-[70vh] overflow-auto rounded-md border">
                  <table className="w-full text-sm">
                    <thead>
                      <tr>
                        <th className="sticky top-0 z-10 border-b bg-card px-3 py-2.5 text-left text-xs font-medium text-muted-foreground">#</th>
                        {cols.map((c) => (
                          <th
                            key={c.k}
                            onClick={() => toggleSort(c.k, c.num)}
                            className={
                              'sticky top-0 z-10 cursor-pointer select-none border-b bg-card px-3 py-2.5 hover:text-foreground ' +
                              (c.align === 'right' ? 'text-right' : 'text-left') +
                              (sort.key === c.k ? ' text-foreground' : ' text-muted-foreground')
                            }
                          >
                            {c.label}
                            {sort.key === c.k ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r, i) => (
                        <tr key={r.name} className="border-b last:border-0 hover:bg-muted/50">
                          <td className="px-3 py-2 text-muted-foreground tabular-nums">{sort.key === 'total' && sort.dir === 'desc' ? i + 1 : ''}</td>
                          <td className="px-3 py-2 font-medium">
                            <button type="button" onClick={() => setDetail(r)} className="hover:text-primary hover:underline" title="지점별 상세 보기">
                              {r.name}
                            </button>
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{r.count}개</td>
                          <td className="px-3 py-2 text-right font-semibold tabular-nums text-primary">{won(r.total)}원</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* 주주 지점별 상세 */}
      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-md">
          {detail && (
            <>
              <DialogHeader className="mb-1">
                <DialogTitle className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-lg">{detail.name}</span>
                  <span className="text-sm font-normal text-muted-foreground">{currentMonth} 지점별 정산</span>
                </DialogTitle>
              </DialogHeader>

              <div className="flex gap-3">
                <div className="flex-1 rounded-md border p-3">
                  <p className="text-xs text-muted-foreground">지점 수</p>
                  <p className="mt-0.5 text-lg font-semibold tabular-nums">{detail.count}개</p>
                </div>
                <div className="flex-1 rounded-md border p-3">
                  <p className="text-xs text-muted-foreground">합계</p>
                  <p className="mt-0.5 text-lg font-semibold tabular-nums text-primary">{won(detail.total)}원</p>
                </div>
              </div>

              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-2">지점</th>
                    <th className="py-2 text-right">정산 금액</th>
                    <th className="py-2 text-right">비중</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.items.map((it: any, i: number) => (
                    <tr key={i} className="border-b last:border-0">
                      <td className="py-2 font-medium">{it.branchName}</td>
                      <td className="py-2 text-right tabular-nums">{won(it.amount)}원</td>
                      <td className="py-2 text-right tabular-nums text-muted-foreground">
                        {detail.total ? ((it.amount / detail.total) * 100).toFixed(0) : 0}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
