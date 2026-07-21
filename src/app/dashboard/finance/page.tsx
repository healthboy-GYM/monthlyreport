'use client';
import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2 } from 'lucide-react';
import { useMonthlySubmissions } from '@/hooks/use-monthly-submissions';

export default function FinancePage() {
  const { months, currentMonth, setCurrentMonth, allSubmissionsForMonth, isLoading } = useMonthlySubmissions();
  const [filter, setFilter] = React.useState<'error' | 'all'>('error');

  const fin = React.useMemo(() => {
    const rows = allSubmissionsForMonth.map((sub: any) => {
      const a = sub.analysis || {};
      const warnings: any[] = Array.isArray(sub.analysisWarnings) ? sub.analysisWarnings : [];
      return {
        id: sub.id,
        branchName: sub.branchName as string,
        정산가능금액: a['정산표']?.정산가능금액 ?? null,
        총지출: a['지출내역서']?.총액 ?? null,
        환불: a['환불 리스트']?.요약총합 ?? null,
        미수금: a['미수금 관리 내역']?.총액 ?? null,
        지출통장차이: typeof sub.analysisExpenseBankDiff === 'number' ? sub.analysisExpenseBankDiff : null,
        warnings,
        오류수: warnings.filter((w) => w.severity === '오류').length,
        주의수: warnings.filter((w) => w.severity === '주의').length,
        분석됨: Object.keys(a).length > 0,
      };
    });
    const sum = (k: string) => rows.reduce((s, r: any) => s + (typeof r[k] === 'number' ? r[k] : 0), 0);
    return {
      rows: rows.sort(
        (a, b) => b.오류수 - a.오류수 || b.주의수 - a.주의수 || a.branchName.localeCompare(b.branchName)
      ),
      총계: { 총지출: sum('총지출'), 환불: sum('환불'), 미수금: sum('미수금'), 정산가능금액: sum('정산가능금액') },
      분석완료지점: rows.filter((r) => r.분석됨).length,
      경고지점: rows.filter((r) => r.warnings.length > 0).length,
      오류지점: rows.filter((r) => r.오류수 > 0).length,
      주의지점: rows.filter((r) => r.오류수 === 0 && r.주의수 > 0).length,
    };
  }, [allSubmissionsForMonth]);

  const list = fin.rows.filter((r) => (filter === 'error' ? r.오류수 > 0 : r.warnings.length > 0));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">재무 분석</h2>
          <p className="text-sm text-muted-foreground">제출 파일에서 자동 추출·검증된 값입니다.</p>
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
        <>
          <div className="grid gap-4 md:grid-cols-4">
            {[
              { label: '총 지출', value: fin.총계.총지출 },
              { label: '총 환불', value: fin.총계.환불 },
              { label: '총 미수금', value: fin.총계.미수금 },
              { label: '정산가능금액 합계', value: fin.총계.정산가능금액 },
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
                    <span className="font-semibold text-red-600">오류 {fin.오류지점}곳</span>
                    {' · '}
                    <span className="text-amber-600">주의 {fin.주의지점}곳</span>
                    {' · 정상 '}
                    {fin.분석완료지점 - fin.경고지점}곳
                    {` / 분석 ${fin.분석완료지점}개 지점`}
                  </CardDescription>
                </div>
                <div className="flex rounded-md border p-0.5 text-sm">
                  <button
                    onClick={() => setFilter('error')}
                    className={'rounded px-3 py-1 ' + (filter === 'error' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}
                  >
                    오류만
                  </button>
                  <button
                    onClick={() => setFilter('all')}
                    className={'rounded px-3 py-1 ' + (filter === 'all' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}
                  >
                    주의 포함
                  </button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {list.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {filter === 'error' ? '오류가 있는 지점이 없습니다. 👍' : '경고가 없습니다.'}
                </p>
              ) : (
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
              )}
            </CardContent>
          </Card>

          <details className="rounded-lg border bg-card">
            <summary className="cursor-pointer list-none px-6 py-4 font-semibold hover:bg-muted/50">
              지점별 재무 요약 펼치기 ({fin.분석완료지점}개 지점)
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
                  {fin.rows.map((r) => (
                    <tr key={r.id} className="border-b last:border-0">
                      <td className="py-2 font-medium">{r.branchName}</td>
                      <td className="py-2 text-right">{r.정산가능금액 == null ? '-' : r.정산가능금액.toLocaleString()}</td>
                      <td className="py-2 text-right">{r.총지출 == null ? '-' : r.총지출.toLocaleString()}</td>
                      <td className="py-2 text-right">{r.환불 == null ? '-' : r.환불.toLocaleString()}</td>
                      <td className="py-2 text-right">{r.미수금 == null ? '-' : r.미수금.toLocaleString()}</td>
                      <td className="py-2 text-right text-muted-foreground">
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
        </>
      )}
    </div>
  );
}
