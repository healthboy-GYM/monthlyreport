'use client';
import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2 } from 'lucide-react';
import { useMonthlySubmissions } from '@/hooks/use-monthly-submissions';

const won = (n: number | null | undefined) => (typeof n === 'number' ? Math.round(n).toLocaleString() : '-');
const pct = (n: number) => (n * 100).toFixed(1) + '%';
const wonShort = (n: number | null | undefined) => {
  if (typeof n !== 'number' || isNaN(n)) return '-';
  const s = n < 0 ? '-' : '';
  const a = Math.abs(n);
  if (a >= 1e8) return s + (a / 1e8).toLocaleString(undefined, { maximumFractionDigits: 1 }) + '억';
  if (a >= 1e4) return s + Math.round(a / 1e4).toLocaleString() + '만';
  return s + Math.round(a).toLocaleString();
};

// 지점 매출 상세 (인라인 확장 본문)
function SalesDetail({ r, avgMix }: { r: any; avgMix: Record<string, number> }) {
  const maxDaily = Math.max(1, ...r.일별);
  const 종목합 = Object.values(r.종목별).reduce((a: number, b: any) => a + b, 0) as number;
  const 결제합 = Object.values(r.결제수단).reduce((a: number, b: any) => a + b, 0) as number;
  const 신규리뉴 = (r.신규 || 0) + (r.리뉴 || 0);
  return (
    <div className="space-y-4">
      {/* 일별 매출 추이 */}
      <div>
        <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">일별 매출 추이</p>
        <div className="flex h-16 items-end gap-0.5">
          {r.일별.map((v: number, i: number) => (
            <div key={i} className="flex-1 rounded-sm bg-primary/70" style={{ height: Math.max(2, (v / maxDaily) * 100) + '%' }} title={`${i + 1}일: ${won(v)}원`} />
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {/* 종목 구성 + 전사 평균 대비 */}
        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">종목 구성 (전사 평균 대비)</p>
          <div className="space-y-1.5">
            {Object.entries(r.종목별).sort((a: any, b: any) => b[1] - a[1]).map(([k, v]: any) => {
              const share = 종목합 ? v / 종목합 : 0;
              const avg = avgMix[k] || 0;
              const below = share < avg - 0.03;
              return (
                <div key={k} className="text-sm">
                  <div className="flex justify-between">
                    <span>{k}</span>
                    <span className={'tabular-nums ' + (below ? 'text-red-600' : '')}>
                      {pct(share)} <span className="text-xs text-muted-foreground">(평균 {pct(avg)})</span>
                    </span>
                  </div>
                  <div className="mt-0.5 h-1.5 overflow-hidden rounded bg-muted">
                    <div className={'h-full rounded ' + (below ? 'bg-red-500' : 'bg-primary')} style={{ width: Math.max(2, share * 100) + '%' }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 결제수단 */}
        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">결제수단</p>
          <div className="space-y-1 text-sm">
            {Object.entries(r.결제수단).filter(([, v]: any) => v > 0).sort((a: any, b: any) => b[1] - a[1]).map(([k, v]: any) => (
              <div key={k} className="flex justify-between">
                <span className="text-muted-foreground">{k}</span>
                <span className="tabular-nums">{won(v)}원 <span className="text-xs text-muted-foreground">({결제합 ? Math.round((v / 결제합) * 100) : 0}%)</span></span>
              </div>
            ))}
          </div>
        </div>

        {/* FC/PT · 신규/리뉴 */}
        <div className="space-y-3">
          <div>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">회원권 vs PT</p>
            <div className="text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">FC(회원권)</span><span className="tabular-nums">{won(r.FC)}원</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">PT</span><span className="tabular-nums">{won(r.PT)}원</span></div>
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">신규 vs 리뉴</p>
            <div className="text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">신규</span><span className="tabular-nums">{won(r.신규)}원 ({신규리뉴 ? Math.round((r.신규 / 신규리뉴) * 100) : 0}%)</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">리뉴</span><span className="tabular-nums">{won(r.리뉴)}원 ({신규리뉴 ? Math.round((r.리뉴 / 신규리뉴) * 100) : 0}%)</span></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SalesPage() {
  const { months, currentMonth, setCurrentMonth, allSubmissionsForMonth, isLoading } = useMonthlySubmissions();
  const [search, setSearch] = React.useState('');
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());
  const toggle = (id: string) => setExpanded((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const data = React.useMemo(() => {
    const rows = allSubmissionsForMonth.map((sub: any) => {
      const w = sub.analysis?.['업무일지'];
      const ok = w && w.양식 === 'ok' && typeof w.월매출 === 'number';
      return {
        id: sub.id,
        branchName: sub.branchName as string,
        분석: !!ok,
        사유: w?.사유 || (w ? '' : '업무일지 미분석'),
        월매출: ok ? w.월매출 : null,
        FC: ok ? (w.FC || 0) : null,
        PT: ok ? (w.PT || 0) : null,
        종목별: ok ? (w.종목별 || {}) : {},
        결제수단: ok ? (w.결제수단 || {}) : {},
        신규: ok ? (w.신규 || 0) : null,
        리뉴: ok ? (w.리뉴 || 0) : null,
        일별: ok ? (w.일별 || []) : [],
      };
    });
    const okRows = rows.filter((r) => r.분석);
    const 전사월매출 = okRows.reduce((s, r) => s + (r.월매출 || 0), 0);
    const 전사FC = okRows.reduce((s, r) => s + (r.FC || 0), 0);
    const 전사PT = okRows.reduce((s, r) => s + (r.PT || 0), 0);
    // 전사 종목 평균 구성비 (지점 구성비의 평균)
    const mixAcc: Record<string, number> = {};
    let mixCount = 0;
    okRows.forEach((r) => {
      const tot = Object.values(r.종목별).reduce((a: number, b: any) => a + b, 0) as number;
      if (tot <= 0) return;
      mixCount++;
      for (const [k, v] of Object.entries(r.종목별)) mixAcc[k] = (mixAcc[k] || 0) + (v as number) / tot;
    });
    const avgMix: Record<string, number> = {};
    for (const [k, v] of Object.entries(mixAcc)) avgMix[k] = mixCount ? v / mixCount : 0;

    return {
      okRows: okRows.sort((a, b) => (b.월매출 || 0) - (a.월매출 || 0)),
      불일치: rows.filter((r) => !r.분석),
      전사월매출, 전사FC, 전사PT, avgMix,
    };
  }, [allSubmissionsForMonth]);

  const shown = data.okRows.filter((r) => !search.trim() || r.branchName.includes(search.trim()));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">매출 분석</h2>
          <p className="text-sm text-muted-foreground">업무일지(보고용 양식) 기반 매출 분석입니다. 양식이 다른 지점은 아래에 별도 표기됩니다.</p>
        </div>
        <Select value={currentMonth} onValueChange={setCurrentMonth} disabled={months.length === 0}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="월 선택" /></SelectTrigger>
          <SelectContent>
            {months.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="flex h-40 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: '분석 매출 합계', value: wonShort(data.전사월매출) + '원' },
              { label: '회원권(FC) 매출', value: wonShort(data.전사FC) + '원' },
              { label: 'PT 매출', value: wonShort(data.전사PT) + '원' },
              { label: '분석 지점', value: `${data.okRows.length}곳`, sub: `양식불일치 ${data.불일치.length}곳` },
            ].map((c: any) => (
              <Card key={c.label}>
                <CardContent className="p-4">
                  <p className="text-xs font-medium text-muted-foreground">{c.label}</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums">{c.value}</p>
                  {c.sub && <p className="mt-0.5 text-[11px] text-muted-foreground">{c.sub}</p>}
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">지점별 매출</CardTitle>
              <CardDescription>지점을 클릭하면 일별 추이·종목 구성·신규/리뉴 등 상세가 펼쳐집니다.</CardDescription>
            </CardHeader>
            <CardContent>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="지점 검색"
                className="mb-3 w-full max-w-xs rounded-md border bg-background px-3 py-1.5 text-sm"
              />
              {data.okRows.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">이 달에 분석 가능한 업무일지가 없습니다.</p>
              ) : (
                <div className="overflow-x-auto rounded-md border">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-card text-left text-xs text-muted-foreground">
                        <th className="px-3 py-2.5">지점</th>
                        <th className="px-3 py-2.5 text-right">월매출</th>
                        <th className="px-3 py-2.5 text-right">회원권/PT</th>
                        <th className="px-3 py-2.5 text-right">신규/리뉴</th>
                        <th className="px-3 py-2.5 text-left">종목 비중</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((r) => {
                        const open = expanded.has(r.id);
                        const 종목합 = Object.values(r.종목별).reduce((a: number, b: any) => a + b, 0) as number;
                        const fcpt = (r.FC || 0) + (r.PT || 0);
                        const nr = (r.신규 || 0) + (r.리뉴 || 0);
                        const top = Object.entries(r.종목별).sort((a: any, b: any) => b[1] - a[1]).slice(0, 3);
                        return (
                          <React.Fragment key={r.id}>
                            <tr onClick={() => toggle(r.id)} className={'cursor-pointer border-b hover:bg-muted/50 ' + (open ? 'bg-muted/40' : '')}>
                              <td className="px-3 py-2 font-medium"><span className="mr-1 text-muted-foreground">{open ? '▾' : '▸'}</span>{r.branchName}</td>
                              <td className="px-3 py-2 text-right font-semibold tabular-nums">{won(r.월매출)}원</td>
                              <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                                {fcpt ? `${Math.round((r.FC / fcpt) * 100)} / ${Math.round((r.PT / fcpt) * 100)}%` : '-'}
                              </td>
                              <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                                {nr ? `${Math.round((r.신규 / nr) * 100)} / ${Math.round((r.리뉴 / nr) * 100)}%` : '-'}
                              </td>
                              <td className="px-3 py-2 text-xs text-muted-foreground">
                                {top.map(([k, v]: any) => `${k} ${종목합 ? Math.round((v / 종목합) * 100) : 0}%`).join(' · ')}
                              </td>
                            </tr>
                            {open && (
                              <tr className="border-b bg-muted/20">
                                <td colSpan={5} className="px-4 py-3"><SalesDetail r={r} avgMix={data.avgMix} /></td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          {data.불일치.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">양식 불일치 · 미분석 ({data.불일치.length}곳)</CardTitle>
                <CardDescription>보고용 매출 양식과 달라 분석에서 제외된 지점입니다. 표준 양식으로 제출하면 자동 분석됩니다.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {data.불일치.map((r) => (
                    <span key={r.id} className="rounded-md border px-3 py-1.5 text-sm">
                      {r.branchName}
                      {r.사유 && <span className="ml-1.5 text-xs text-muted-foreground">· {r.사유}</span>}
                    </span>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
