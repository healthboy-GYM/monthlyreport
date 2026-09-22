'use client';
import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Loader2, ChevronDown, Table2, RefreshCw } from 'lucide-react';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { useFirebaseApp } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { useMonthlySubmissions } from '@/hooks/use-monthly-submissions';
import { useExpenseTrend } from '@/hooks/use-expense-trend';

const won = (n: number | null | undefined) => (typeof n === 'number' ? Math.round(n).toLocaleString() : '-');
const pct = (n: number) => (n * 100).toFixed(1) + '%';
const numOr = (v: any): number | null => (typeof v === 'number' && !isNaN(v) ? v : null);
// 억/만 단위 축약 (요약·순위용). 큰 숫자를 짧게 보여준다.
const wonShort = (n: number | null | undefined) => {
  if (typeof n !== 'number' || isNaN(n)) return '-';
  const s = n < 0 ? '-' : '';
  const a = Math.abs(n);
  if (a >= 1e8) return s + (a / 1e8).toLocaleString(undefined, { maximumFractionDigits: 1 }) + '억';
  if (a >= 1e4) return s + Math.round(a / 1e4).toLocaleString() + '만';
  return s + Math.round(a).toLocaleString();
};
// 제출 문서에서 매출·영업이익 추출 (현재/전월 공용)
function salesOf(sub: any): { 매출: number | null; 영업이익: number | null } {
  const s = sub?.analysis?.['정산표'] || {};
  const 매출 = numOr(s.매출) ?? (numOr(s.통장입금액) != null ? Math.abs(s.통장입금액) : null);
  const 지출 = numOr(s.통장지출액) != null ? Math.abs(s.통장지출액) : null;
  const 영업이익 = numOr(s.영업이익) ?? (매출 != null && 지출 != null ? 매출 - 지출 : null);
  return { 매출, 영업이익 };
}
// 전월 대비 증감률 뱃지
function MoM({ delta }: { delta: number | null }) {
  if (delta == null) return null;
  const up = delta >= 0;
  return (
    <span className={'text-xs font-medium ' + (up ? 'text-emerald-600' : 'text-red-600')}>
      {up ? '▲' : '▼'} {Math.abs(delta * 100).toFixed(0)}%
    </span>
  );
}

// 지점 재무 상세 본문 (모달 / 인라인 확장에서 공용)
function BranchDetailBody({ r }: { r: any }) {
  const metrics = [
    { label: '매출 (근사)', value: won(r.매출) + '원' },
    { label: '영업이익 (근사)', value: won(r.영업이익) + '원', color: r.영업이익 != null && r.영업이익 < 0 ? 'text-red-600' : r.영업이익 != null ? 'text-emerald-600' : '' },
    { label: '영업이익률', value: r.이익률 == null ? '-' : pct(r.이익률) },
    { label: '총지출', value: won(r.총지출) + '원' },
    { label: '인건비', value: won(r.인건비) + '원' + (r.인건비율 != null ? ` (${pct(r.인건비율)})` : '') },
    { label: '환불', value: won(r.환불) + '원' },
    { label: '미수금', value: won(r.미수금) + '원' },
    { label: '정산가능금액', value: won(r.정산가능) + '원', color: r.정산가능 != null && r.정산가능 < 0 ? 'text-red-600' : '' },
  ];
  const 구조 = Object.entries((r.지출구조 || {}) as Record<string, number>).sort((a, b) => b[1] - a[1]).slice(0, 6);
  return (
    <div className="space-y-5">
      {r.flags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {r.flags.map((f: string) => (
            <span key={f} className={'rounded px-2 py-0.5 text-xs font-medium ' + (f === '영업적자' || f === '정산가능 음수' ? 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300')}>{f}</span>
          ))}
        </div>
      )}

      {/* 지표: 셀 구분선이 있는 깔끔한 그리드 */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-4">
        {metrics.map((m) => (
          <div key={m.label} className="bg-card p-3">
            <p className="text-xs text-muted-foreground">{m.label}</p>
            <p className={'mt-1 whitespace-nowrap text-[15px] font-semibold tabular-nums ' + (m.color || '')}>{m.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        {구조.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">지출 구조 (대분류)</p>
            <div className="space-y-1.5">
              {구조.map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="text-muted-foreground">{k}</span>
                  <span className="whitespace-nowrap tabular-nums">{won(v)}원</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {r.warnings.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">검증 경고 ({r.warnings.length})</p>
            <ul className="space-y-1.5">
              {r.warnings.slice().sort((a: any, b: any) => (a.severity === '오류' ? 0 : 1) - (b.severity === '오류' ? 0 : 1)).map((w: any, i: number) => (
                <li key={i} className="flex items-start gap-2 text-sm">
                  <span className={'mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-xs font-medium ' + (w.severity === '오류' ? 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300')}>{w.severity}</span>
                  <span className="text-muted-foreground">[{w.file}] {w.message}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

export default function FinancePage() {
  const { months, currentMonth, setCurrentMonth, prevMonth, prevByBranch, allSubmissionsForMonth, isLoading } = useMonthlySubmissions();
  const [filter, setFilter] = React.useState<'error' | 'all'>('error');
  const [showAllNotable, setShowAllNotable] = React.useState(false);
  const [search, setSearch] = React.useState('');
  const [sort, setSort] = React.useState<{ key: string; dir: 'asc' | 'desc' }>({ key: '매출', dir: 'desc' });
  const [detail, setDetail] = React.useState<any | null>(null);
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());
  const app = useFirebaseApp();
  const { toast } = useToast();

  // 마케팅 비용 추이: 선택 월 포함 최근 6개월
  const trendMonths = React.useMemo(() => {
    if (!currentMonth || months.length === 0) return [];
    const all = months.map((m) => m.value);
    const idx = all.indexOf(currentMonth);
    if (idx < 0) return [currentMonth];
    return all.slice(idx, idx + 6).reverse(); // 과거 → 현재 순
  }, [months, currentMonth]);
  const { data: trend, loading: trendLoading } = useExpenseTrend(trendMonths);
  const [reanalyzing, setReanalyzing] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [mkSearch, setMkSearch] = React.useState('');
  const [mkSort, setMkSort] = React.useState<'amount' | 'ratio'>('amount');

  const runReanalyze = async () => {
    if (!app || !currentMonth || reanalyzing) return;
    setReanalyzing(true);
    setProgress(0);
    try {
      const fn = httpsCallable(getFunctions(app, 'us-central1'), 'reanalyzeMonth');
      let offset = 0;
      let total = 0;
      // done까지 배치 반복 (타임아웃 방지)
      // eslint-disable-next-line no-constant-condition
      while (true) {
        const res: any = (await fn({ month: currentMonth, offset })).data;
        total = res.total || 0;
        offset = res.nextOffset;
        setProgress(total ? Math.min(100, Math.round((offset / total) * 100)) : 100);
        if (res.done) break;
      }
      toast({ title: '재분석 완료', description: `${currentMonth} · ${total}개 지점을 다시 분석했습니다.` });
    } catch (e: any) {
      toast({ variant: 'destructive', title: '재분석 실패', description: e?.message || '오류가 발생했습니다.' });
    } finally {
      setReanalyzing(false);
    }
  };
  const toggleExpand = (id: string) =>
    setExpanded((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  const fin = React.useMemo(() => {
    const rows = allSubmissionsForMonth.map((sub: any) => {
      const a = sub.analysis || {};
      const s = a['정산표'] || {};
      const warnings: any[] = Array.isArray(sub.analysisWarnings) ? sub.analysisWarnings : [];

      // 매출=통장입금(절댓값), 통장지출=절댓값, 영업이익=매출-통장지출 (근사)
      const 매출 = numOr(s.매출) ?? (numOr(s.통장입금액) != null ? Math.abs(s.통장입금액) : null);
      const 통장지출 = numOr(s.통장지출액) != null ? Math.abs(s.통장지출액) : null;
      const 영업이익 =
        numOr(s.영업이익) ?? (매출 != null && 통장지출 != null ? 매출 - 통장지출 : null);
      const 이익률 = 매출 != null && 매출 > 0 && 영업이익 != null && 통장지출 ? 영업이익 / 매출 : null;

      // 전월 대비
      const prev = salesOf(prevByBranch?.get(sub.id));
      const 전월매출 = prev.매출;
      const 매출증감 = 매출 != null && 매출 > 0 && 전월매출 != null && 전월매출 > 0 ? (매출 - 전월매출) / 전월매출 : null;

      const 총지출 = numOr(a['지출내역서']?.총액);
      const 인건비 = numOr(a['지출내역서']?.대분류별?.['인건비']) ?? 0;
      const 인건비율 = 총지출 && 총지출 > 0 && 인건비 > 0 ? 인건비 / 총지출 : null;

      const 정산가능 = numOr(s.정산가능금액);
      const 미수금 = numOr(a['미수금 관리 내역']?.총액);
      const 환불 = numOr(a['환불 리스트']?.요약총합);
      const 지출구조: Record<string, number> = a['지출내역서']?.대분류별 || {};

      // 자동 인사이트 플래그
      const flags: string[] = [];
      if (매출 != null && 매출 > 0 && 통장지출 === 0) flags.push('지출 미입력');
      else if (영업이익 != null && 영업이익 < 0) flags.push('영업적자');
      if (정산가능 != null && 정산가능 < 0) flags.push('정산가능 음수');
      if (매출증감 != null && Math.abs(매출증감) >= 0.5) flags.push('매출 급변');

      return {
        id: sub.id,
        branchName: sub.branchName as string,
        매출, 통장지출, 영업이익, 이익률, 총지출, 인건비, 인건비율, 정산가능, 미수금, 환불, 지출구조,
        전월매출, 매출증감,
        지출통장차이: numOr(sub.analysisExpenseBankDiff),
        flags,
        warnings,
        오류수: warnings.filter((w) => w.severity === '오류').length,
        주의수: warnings.filter((w) => w.severity === '주의').length,
        분석됨: Object.keys(a).length > 0,
      };
    });

    const withRev = rows.filter((r) => r.매출 != null && r.매출 > 0);
    const 총매출 = withRev.reduce((s, r) => s + (r.매출 || 0), 0);
    const 총영업이익 = withRev.reduce((s, r) => s + (r.영업이익 || 0), 0);
    // 전월 동일 지점 기준 합계 (증감률 계산용)
    let 전월총매출 = 0, 전월총영업이익 = 0;
    withRev.forEach((r) => {
      const p = salesOf(prevByBranch?.get(r.id));
      if (p.매출) 전월총매출 += p.매출;
      if (p.영업이익 != null) 전월총영업이익 += p.영업이익;
    });

    // 전사 지출 구조 (대분류 합계)
    const 지출구조: Record<string, number> = {};
    allSubmissionsForMonth.forEach((sub: any) => {
      const m = sub.analysis?.['지출내역서']?.대분류별;
      if (m) for (const [k, v] of Object.entries(m)) 지출구조[k] = (지출구조[k] || 0) + (v as number);
    });
    const 지출구조합 = Object.values(지출구조).reduce((a, b) => a + b, 0);
    const 지출구조목록 = Object.entries(지출구조).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ 항목: k, 금액: v, 비중: 지출구조합 ? v / 지출구조합 : 0 }));

    const marginRows = withRev.filter((r) => r.이익률 != null);
    const laborRows = rows.filter((r) => r.인건비율 != null);

    // 실제 정산기간 (정산표에 적힌 값 중 최빈값)
    const periods: Record<string, number> = {};
    allSubmissionsForMonth.forEach((sub: any) => {
      const p = sub.analysis?.['정산표']?.정산기간;
      if (p) periods[p] = (periods[p] || 0) + 1;
    });
    const 정산기간 = Object.entries(periods).sort((a, b) => b[1] - a[1])[0]?.[0] || '';

    return {
      정산기간,
      rows: rows.sort((a, b) => b.오류수 - a.오류수 || b.주의수 - a.주의수 || a.branchName.localeCompare(b.branchName)),
      총매출, 총영업이익, 전월총매출, 전월총영업이익,
      매출증감: 전월총매출 > 0 ? (총매출 - 전월총매출) / 전월총매출 : null,
      영업이익증감: 전월총영업이익 !== 0 ? (총영업이익 - 전월총영업이익) / Math.abs(전월총영업이익) : null,
      평균이익률: 총매출 > 0 ? 총영업이익 / 총매출 : 0,
      총미수금: rows.reduce((s, r) => s + (r.미수금 || 0), 0),
      매출집계지점: withRev.length,
      분석완료지점: rows.filter((r) => r.분석됨).length,
      경고지점: rows.filter((r) => r.warnings.length > 0).length,
      오류지점: rows.filter((r) => r.오류수 > 0).length,
      주의지점: rows.filter((r) => r.오류수 === 0 && r.주의수 > 0).length,
      주목지점: rows.filter((r) => r.flags.length > 0).sort((a, b) => b.flags.length - a.flags.length),
      순위: {
        매출: [...withRev].sort((a, b) => (b.매출 || 0) - (a.매출 || 0)).slice(0, 5),
        이익률상위: [...marginRows].sort((a, b) => (b.이익률 || 0) - (a.이익률 || 0)).slice(0, 5),
        이익률하위: [...marginRows].sort((a, b) => (a.이익률 || 0) - (b.이익률 || 0)).slice(0, 5),
        인건비율: [...laborRows].sort((a, b) => (b.인건비율 || 0) - (a.인건비율 || 0)).slice(0, 5),
      },
      지출구조목록,
    };
  }, [allSubmissionsForMonth, prevByBranch]);

  const list = fin.rows.filter((r) => (filter === 'error' ? r.오류수 > 0 : r.warnings.length > 0));

  // 지점별 요약표: 검색 + 정렬
  const tableCols = [
    { k: 'branchName', label: '지점', align: 'left', num: false },
    { k: '매출', label: '매출', align: 'right', num: true },
    { k: '영업이익', label: '영업이익', align: 'right', num: true },
    { k: '이익률', label: '이익률', align: 'right', num: true },
    { k: '미수금', label: '미수금', align: 'right', num: true },
    { k: '정산가능', label: '정산가능금액', align: 'right', num: true },
    { k: 'warn', label: '경고', align: 'center', num: true },
  ] as const;
  const toggleSort = (key: string, num: boolean) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: num ? 'desc' : 'asc' }));
  const tableRows = React.useMemo(() => {
    const q = search.trim();
    const filtered = q ? fin.rows.filter((r) => r.branchName.includes(q)) : fin.rows;
    const val = (r: any, key: string) =>
      key === 'branchName' ? r.branchName : key === 'warn' ? r.오류수 * 1000 + r.주의수 : r[key];
    return [...filtered].sort((a, b) => {
      const av = val(a, sort.key), bv = val(b, sort.key);
      if (sort.key === 'branchName') {
        return sort.dir === 'asc' ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
      }
      const an = typeof av === 'number' ? av : null;
      const bn = typeof bv === 'number' ? bv : null;
      if (an == null && bn == null) return 0;
      if (an == null) return 1; // 값 없는 지점은 항상 아래로
      if (bn == null) return -1;
      return sort.dir === 'asc' ? an - bn : bn - an;
    });
  }, [fin.rows, search, sort]);

  const RankTable = ({ title, items, fmt, val, bar = 'bg-primary' }: { title: string; items: any[]; fmt: (r: any) => string; val: (r: any) => number; bar?: string }) => {
    const max = Math.max(1, ...items.map((r) => Math.abs(val(r))));
    return (
      <div>
        <p className="mb-2 text-sm font-semibold">{title}</p>
        <ul className="space-y-2 text-sm">
          {items.length === 0 && <li className="text-muted-foreground">데이터 없음</li>}
          {items.map((r) => (
            <li key={r.id}>
              <div className="flex justify-between gap-2">
                <span className="truncate">{r.branchName}</span>
                <span className="shrink-0 font-medium tabular-nums">{fmt(r)}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded bg-muted">
                <div className={'h-full rounded ' + bar} style={{ width: Math.max(3, (Math.abs(val(r)) / max) * 100) + '%' }} />
              </div>
            </li>
          ))}
        </ul>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">재무 분석</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {fin.정산기간 ? (
              <>정산기간 <b className="text-foreground">{fin.정산기간.replace(/-/g, ' ~ ')}</b> · </>
            ) : null}
            정산표 기반 매출·영업이익 <b>근사치</b>입니다.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={runReanalyze} disabled={reanalyzing || isLoading} title="이 달 제출 파일을 다시 파싱해 분석을 갱신합니다">
            {reanalyzing ? (
              <><Loader2 className="mr-1.5 h-4 w-4 animate-spin" />재분석 {progress}%</>
            ) : (
              <><RefreshCw className="mr-1.5 h-4 w-4" />재분석</>
            )}
          </Button>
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
      </div>

      {isLoading ? (
        <div className="flex h-40 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          {/* 전사 요약 */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: '매출', sub: '근사', value: wonShort(fin.총매출) + '원', mom: fin.매출증감 },
              { label: '영업이익', sub: '근사', value: wonShort(fin.총영업이익) + '원', color: fin.총영업이익 >= 0 ? 'text-emerald-600' : 'text-red-600', mom: fin.영업이익증감 },
              { label: '평균 영업이익률', value: pct(fin.평균이익률), color: fin.평균이익률 >= 0 ? 'text-emerald-600' : 'text-red-600' },
              { label: '총 미수금', value: wonShort(fin.총미수금) + '원' },
            ].map((c: any) => (
              <Card key={c.label}>
                <CardContent className="p-4">
                  <p className="text-xs font-medium text-muted-foreground">
                    {c.label}
                    {c.sub && <span className="ml-1 opacity-60">· {c.sub}</span>}
                  </p>
                  <div className="mt-1 flex items-baseline gap-2">
                    <p className={'text-xl font-semibold tabular-nums ' + (c.color || '')}>{c.value}</p>
                    {c.mom != null && <MoM delta={c.mom} />}
                  </div>
                  {c.mom != null && <p className="mt-0.5 text-[11px] text-muted-foreground">전월 대비 ({prevMonth})</p>}
                </CardContent>
              </Card>
            ))}
          </div>

          {/* 주목할 지점 (자동 인사이트 플래그) */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">주목할 지점 ({fin.주목지점.length}곳)</CardTitle>
              <CardDescription>영업적자·정산가능 음수·지출 미입력 등 재무상 눈여겨볼 지점입니다.</CardDescription>
            </CardHeader>
            <CardContent>
              {fin.주목지점.length === 0 ? (
                <p className="text-sm text-muted-foreground">특이사항이 없습니다. 👍</p>
              ) : (
                <>
                  <div className="flex flex-wrap gap-2">
                    {(showAllNotable ? fin.주목지점 : fin.주목지점.slice(0, 8)).map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setDetail(r)}
                        title="상세 분석 보기"
                        className="rounded-md border px-3 py-2 text-left transition-colors hover:border-primary hover:bg-muted/50"
                      >
                        <span className="font-medium">{r.branchName}</span>
                        <span className="ml-2 space-x-1">
                          {r.flags.map((f) => (
                            <span
                              key={f}
                              className={
                                'rounded px-1.5 py-0.5 text-xs font-medium ' +
                                (f === '영업적자' || f === '정산가능 음수'
                                  ? 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300'
                                  : 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300')
                              }
                            >
                              {f}
                            </span>
                          ))}
                        </span>
                        {r.매출증감 != null && <span className="ml-2"><MoM delta={r.매출증감} /></span>}
                      </button>
                    ))}
                  </div>
                  {fin.주목지점.length > 8 && (
                    <button
                      type="button"
                      onClick={() => setShowAllNotable((v) => !v)}
                      className="mt-3 text-sm font-medium text-primary hover:underline"
                    >
                      {showAllNotable ? '접기' : `더보기 (+${fin.주목지점.length - 8}곳)`}
                    </button>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          {/* 순위 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">지점 순위</CardTitle>
              <CardDescription>매출 집계 {fin.매출집계지점}개 지점 기준.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              <RankTable title="매출 상위" items={fin.순위.매출} val={(r) => r.매출 || 0} fmt={(r) => wonShort(r.매출) + '원'} />
              <RankTable title="영업이익률 상위" items={fin.순위.이익률상위} val={(r) => r.이익률 || 0} fmt={(r) => pct(r.이익률)} bar="bg-emerald-500" />
              <RankTable title="영업이익률 하위" items={fin.순위.이익률하위} val={(r) => r.이익률 || 0} fmt={(r) => pct(r.이익률)} bar="bg-red-500" />
              <RankTable title="인건비 비율 상위" items={fin.순위.인건비율} val={(r) => r.인건비율 || 0} fmt={(r) => pct(r.인건비율)} bar="bg-amber-500" />
            </CardContent>
          </Card>

          {/* 전사 지출 구조 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">전사 지출 구조</CardTitle>
              <CardDescription>지출내역서 대분류 합계 기준 비중입니다.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {fin.지출구조목록.slice(0, 10).map((c) => (
                <div key={c.항목} className="flex items-center gap-3 text-sm">
                  <span className="w-24 shrink-0 truncate">{c.항목}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded bg-muted">
                    <div className="h-full rounded bg-primary" style={{ width: Math.max(2, c.비중 * 100) + '%' }} />
                  </div>
                  <span className="w-14 shrink-0 text-right tabular-nums">{pct(c.비중)}</span>
                  <span className="w-24 shrink-0 text-right tabular-nums text-muted-foreground">{wonShort(c.금액)}원</span>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* 마케팅 비용 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">마케팅 비용</CardTitle>
              <CardDescription>월별 집행 추이와 채널·지점별 현황입니다. (지출내역서 &apos;마케팅&apos; 계정 기준)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {trendLoading ? (
                <div className="flex h-24 items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
              ) : trend.length === 0 ? (
                <p className="text-sm text-muted-foreground">추이 데이터가 없습니다.</p>
              ) : (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">월별 마케팅비 · 매출 대비 비율</p>
                  <div className="flex h-32 items-end gap-3">
                    {trend.map((t) => {
                      const max = Math.max(1, ...trend.map((x) => x.마케팅));
                      const ratio = t.매출 ? t.마케팅 / t.매출 : 0;
                      const isCur = t.month === currentMonth;
                      return (
                        <div key={t.month} className="flex flex-1 flex-col items-center gap-1">
                          <span className="text-[10px] tabular-nums text-muted-foreground">{wonShort(t.마케팅)}</span>
                          <div className="flex w-full flex-1 items-end">
                            <div
                              className={'w-full rounded-t ' + (isCur ? 'bg-primary' : 'bg-primary/40')}
                              style={{ height: Math.max(2, (t.마케팅 / max) * 100) + '%' }}
                              title={`${t.month}: ${won(t.마케팅)}원 (매출 대비 ${(ratio * 100).toFixed(2)}%)`}
                            />
                          </div>
                          <span className={'text-[11px] ' + (isCur ? 'font-semibold' : 'text-muted-foreground')}>{t.month.slice(5)}월</span>
                          <span className="text-[10px] text-muted-foreground">{(ratio * 100).toFixed(2)}%</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid gap-6 md:grid-cols-2">
                {/* 채널별 (당월) */}
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">채널별 집행 (당월)</p>
                  {(() => {
                    const ch = Object.entries(trend.find((t) => t.month === currentMonth)?.마케팅상세 || {})
                      .filter(([, v]) => (v as number) > 0)
                      .sort((a, b) => (b[1] as number) - (a[1] as number));
                    const tot = ch.reduce((s, [, v]) => s + (v as number), 0);
                    if (ch.length === 0) return <p className="text-sm text-muted-foreground">채널 데이터가 없습니다. (재분석 필요)</p>;
                    return (
                      <div className="space-y-1.5">
                        {ch.slice(0, 8).map(([k, v]) => (
                          <div key={k} className="text-sm">
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">{k}</span>
                              <span className="tabular-nums">{won(v as number)}원 <span className="text-xs text-muted-foreground">({tot ? Math.round(((v as number) / tot) * 100) : 0}%)</span></span>
                            </div>
                            <div className="mt-0.5 h-1.5 overflow-hidden rounded bg-muted">
                              <div className="h-full rounded bg-primary" style={{ width: Math.max(2, tot ? ((v as number) / tot) * 100 : 0) + '%' }} />
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>

                {/* 전지점 마케팅비 */}
                {(() => {
                  const all = fin.rows
                    .map((r) => ({ id: r.id, name: r.branchName, mk: Number((r.지출구조 as any)?.['마케팅']) || 0, rev: r.매출 || 0 }))
                    .filter((x) => x.mk > 0);
                  const total = all.reduce((s, x) => s + x.mk, 0);
                  const q = mkSearch.trim();
                  const list = (q ? all.filter((x) => x.name.includes(q)) : all).slice().sort((a, b) =>
                    mkSort === 'ratio' ? (b.rev ? b.mk / b.rev : 0) - (a.rev ? a.mk / a.rev : 0) : b.mk - a.mk
                  );
                  const max = Math.max(1, ...all.map((x) => x.mk));
                  return (
                    <div>
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          전지점 마케팅비 · {all.length}곳 · 합계 {wonShort(total)}원
                        </p>
                        <div className="flex items-center gap-2">
                          <div className="flex rounded-md border p-0.5 text-xs">
                            <button onClick={() => setMkSort('amount')} className={'rounded px-2 py-0.5 ' + (mkSort === 'amount' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}>금액순</button>
                            <button onClick={() => setMkSort('ratio')} className={'rounded px-2 py-0.5 ' + (mkSort === 'ratio' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}>매출대비순</button>
                          </div>
                          <input value={mkSearch} onChange={(e) => setMkSearch(e.target.value)} placeholder="지점 검색" className="w-32 rounded-md border bg-background px-2 py-1 text-xs" />
                        </div>
                      </div>
                      {list.length === 0 ? (
                        <p className="text-sm text-muted-foreground">{all.length === 0 ? '마케팅 집행 데이터가 없습니다.' : '검색 결과가 없습니다.'}</p>
                      ) : (
                        <div className="max-h-72 space-y-1.5 overflow-auto rounded-md border p-3">
                          {list.map((x) => (
                            <div key={x.id} className="text-sm">
                              <div className="flex justify-between gap-2">
                                <span className="truncate">{x.name}</span>
                                <span className="shrink-0 tabular-nums">{won(x.mk)}원 <span className="text-xs text-muted-foreground">({x.rev ? ((x.mk / x.rev) * 100).toFixed(2) : '-'}%)</span></span>
                              </div>
                              <div className="mt-0.5 h-1.5 overflow-hidden rounded bg-muted">
                                <div className="h-full rounded bg-amber-500" style={{ width: Math.max(2, (x.mk / max) * 100) + '%' }} />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </CardContent>
          </Card>

          {/* 확인이 필요한 지점 (검증 경고) */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-lg">확인이 필요한 지점</CardTitle>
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
                  <button onClick={() => setFilter('error')} className={'rounded px-3 py-1 ' + (filter === 'error' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}>오류만</button>
                  <button onClick={() => setFilter('all')} className={'rounded px-3 py-1 ' + (filter === 'all' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}>주의 포함</button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {list.length === 0 ? (
                <p className="text-sm text-muted-foreground">{filter === 'error' ? '오류가 있는 지점이 없습니다. 👍' : '경고가 없습니다.'}</p>
              ) : (
                <div className="space-y-2">
                  {list.map((r) => (
                    <details key={r.id} id={'warn-' + r.id} className="scroll-mt-20 rounded-md border transition-all" open={r.오류수 > 0 && list.length <= 5}>
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 p-3 hover:bg-muted/50">
                        <span className="font-semibold">{r.branchName}</span>
                        <span className="flex shrink-0 gap-1.5 text-xs font-medium">
                          {r.오류수 > 0 && <span className="rounded bg-red-100 px-1.5 py-0.5 text-red-700 dark:bg-red-950/40 dark:text-red-300">오류 {r.오류수}</span>}
                          {r.주의수 > 0 && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">주의 {r.주의수}</span>}
                        </span>
                      </summary>
                      <ul className="space-y-1 border-t px-3 py-2">
                        {r.warnings.slice().sort((a: any, b: any) => (a.severity === '오류' ? 0 : 1) - (b.severity === '오류' ? 0 : 1)).map((w: any, i: number) => (
                          <li key={i} className="flex items-start gap-2 text-sm">
                            <span className={'shrink-0 rounded px-1.5 py-0.5 text-xs font-medium ' + (w.severity === '오류' ? 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300')}>{w.severity}</span>
                            <span className="text-muted-foreground">[{w.file}] {w.message}</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* 지점별 재무 요약 표 */}
          <details className="group rounded-lg border-2 bg-card transition-colors hover:border-primary/40">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-5 py-4 hover:bg-muted/50">
              <span className="flex items-center gap-2 font-semibold">
                <Table2 className="h-5 w-5 text-primary" />
                지점별 재무 요약
                <span className="text-sm font-normal text-muted-foreground">· {fin.분석완료지점}개 지점 전체 보기</span>
              </span>
              <span className="flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground group-open:bg-primary/10 group-open:text-primary">
                <span className="group-open:hidden">펼치기</span>
                <span className="hidden group-open:inline">접기</span>
                <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
              </span>
            </summary>
            <div className="px-6 pb-6">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="지점 검색"
                className="mb-3 w-full max-w-xs rounded-md border bg-background px-3 py-1.5 text-sm"
              />
              <div className="max-h-[70vh] overflow-auto rounded-md border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left">
                    {tableCols.map((c) => (
                      <th
                        key={c.k}
                        onClick={() => toggleSort(c.k, c.num)}
                        className={
                          'sticky top-0 z-10 cursor-pointer select-none border-b bg-card px-3 py-2.5 hover:text-foreground ' +
                          (c.align === 'right' ? 'text-right' : c.align === 'center' ? 'text-center' : '') +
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
                  {tableRows.length === 0 && (
                    <tr><td colSpan={tableCols.length} className="py-4 text-center text-muted-foreground">검색 결과가 없습니다.</td></tr>
                  )}
                  {tableRows.map((r) => {
                    const open = expanded.has(r.id);
                    return (
                      <React.Fragment key={r.id}>
                        <tr
                          onClick={() => toggleExpand(r.id)}
                          className={'cursor-pointer border-b hover:bg-muted/50 ' + (open ? 'bg-muted/40' : '')}
                        >
                          <td className="px-3 py-2 font-medium">
                            <span className="mr-1 inline-block text-muted-foreground">{open ? '▾' : '▸'}</span>
                            {r.branchName}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">{won(r.매출)}</td>
                          <td className={'px-3 py-2 text-right tabular-nums ' + (r.영업이익 != null && r.영업이익 < 0 ? 'text-red-600' : '')}>{won(r.영업이익)}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{r.이익률 == null ? '-' : pct(r.이익률)}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{won(r.미수금)}</td>
                          <td className={'px-3 py-2 text-right tabular-nums ' + (r.정산가능 != null && r.정산가능 < 0 ? 'text-red-600' : '')}>{won(r.정산가능)}</td>
                          <td className="px-3 py-2 text-center">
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
                        {open && (
                          <tr className="border-b bg-muted/20">
                            <td colSpan={tableCols.length} className="px-4 py-3">
                              <BranchDetailBody r={r} />
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
              </div>
            </div>
          </details>
        </>
      )}

      {/* 지점 상세 분석 모달 */}
      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          {detail && (
            <>
              <DialogHeader className="mb-1">
                <DialogTitle className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-lg">{detail.branchName}</span>
                  <span className="text-sm font-normal text-muted-foreground">{currentMonth} 재무 상세</span>
                </DialogTitle>
              </DialogHeader>
              <BranchDetailBody r={detail} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
