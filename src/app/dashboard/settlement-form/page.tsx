'use client';

/**
 * 정산표 웹 입력 폼 — 미리보기(PROTOTYPE)
 *
 * ⚠️ 이 페이지는 "폼 양식"만 보여주는 미리보기입니다.
 *    실제 제출/저장/파서 파이프라인에는 전혀 연결되어 있지 않습니다.
 *    입력값은 화면 하단에 "집계에 들어갈 데이터 모양"의 JSON으로만 표시됩니다.
 *
 * 목표 양식: 본사 "월정산" 표준 시트 (전 지점 공통, 드라이브 실데이터 교차확인)
 *  - 상단 요약: 통장이월금/입금/지출/계좌잔액/현금보유액/미납요금/정산가능금액 (매출·영업이익 자동)
 *  - 정산기간: 지점마다 날짜가 달라 시작/종료일을 직접 선택 (기본 16~15 제안)
 *  - 배분표: 지점장(112%)·실장/관리자(100%) 2구간, 풀 컬럼(비율/현금·계좌/소득신고/실이체/은행계좌), 음수 허용
 *  - 복합지점(예: 광복 헬보+위위) 토글로 사업체별 입력 → 자동 합산
 */

import React from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Separator } from '@/components/ui/separator';
import { Plus, Trash2, FlaskConical } from 'lucide-react';

// ----- 유틸 -----
const 소득세율 = 0.033; // 3.3% 원천
const toNum = (s: string) => {
  const n = Number(String(s).replace(/[^0-9.-]/g, ''));
  return Number.isFinite(n) ? Math.round(n) : 0;
};
const won = (n: number) => (Number.isFinite(n) ? Math.round(n) : 0).toLocaleString('ko-KR');

/** 정산 월(예: '2026-07') → 16~15 기본 제안 [시작, 종료] (YYYY-MM-DD) */
function defaultPeriod(month: string): [string, string] {
  const [y, m] = month.split('-').map(Number);
  if (!y || !m) return ['', ''];
  const prevY = m === 1 ? y - 1 : y;
  const prevM = m === 1 ? 12 : m - 1;
  const p = (n: number) => String(n).padStart(2, '0');
  return [`${prevY}-${p(prevM)}-16`, `${y}-${p(m)}-15`];
}
function recentMonths(n: number): string[] {
  const out: string[] = [];
  const d = new Date();
  for (let i = 0; i < n; i++) {
    const y = d.getFullYear();
    const m = d.getMonth() + 1 - i;
    const yy = m <= 0 ? y - 1 : y;
    const mm = m <= 0 ? m + 12 : m;
    out.push(`${yy}-${String(mm).padStart(2, '0')}`);
  }
  return out;
}

// 숫자 입력(음수 허용, 블러 시 정수 정규화)
function MoneyInput({
  value,
  onChange,
  placeholder,
  disabled,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <Input
      inputMode="numeric"
      value={value}
      placeholder={placeholder}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value.replace(/[^0-9.-]/g, ''))}
      onBlur={(e) => {
        const v = e.target.value.trim();
        onChange(v === '' || v === '-' ? '' : String(toNum(v)));
      }}
      className={'text-right tabular-nums ' + (className || '')}
    />
  );
}

// ----- 배분 행 -----
type Row = {
  이름: string;
  금액: string; // 총 정산금 (음수 가능)
  정산비율: string; // % (표시용)
  현금정산: string;
  계좌정산: string;
  소득신고: boolean; // 3.3% 공제 여부
  은행: string;
  계좌번호: string;
  예금주: string;
  개인: boolean; // 주주(개인) 여부
};
const emptyRow = (): Row => ({
  이름: '',
  금액: '',
  정산비율: '',
  현금정산: '',
  계좌정산: '',
  소득신고: false,
  은행: '',
  계좌번호: '',
  예금주: '',
  개인: true,
});

/** 실이체금액 = (계좌정산이 있으면 계좌정산, 없으면 금액−현금정산) × (소득신고면 0.967) */
function 실이체(r: Row): number {
  const base = r.계좌정산 !== '' ? toNum(r.계좌정산) : toNum(r.금액) - toNum(r.현금정산);
  return Math.round(base * (r.소득신고 ? 1 - 소득세율 : 1));
}

function RowsEditor({
  title,
  note,
  rows,
  setRows,
}: {
  title: string;
  note: string;
  rows: Row[];
  setRows: (r: Row[]) => void;
}) {
  const total = rows.reduce((s, r) => s + toNum(r.금액), 0); // 음수 그대로 합산
  const update = (i: number, patch: Partial<Row>) =>
    setRows(rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  const small = 'h-8 text-sm';
  return (
    <div className="rounded-md border p-3">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold">{title}</p>
          <p className="text-[11px] text-muted-foreground">{note}</p>
        </div>
        <span className="text-sm text-muted-foreground">
          총액 <span className={'tabular-nums ' + (total < 0 ? 'text-destructive' : '')}>{won(total)}</span>원
        </span>
      </div>

      <div className="space-y-3">
        {rows.length === 0 && (
          <p className="py-2 text-center text-xs text-muted-foreground">행이 없습니다. 아래 버튼으로 추가하세요.</p>
        )}
        {rows.map((r, i) => (
          <div key={i} className="rounded-md border bg-muted/30 p-2">
            <div className="grid grid-cols-2 gap-2 md:grid-cols-12">
              <div className="md:col-span-3">
                <Label className="text-[10px] text-muted-foreground">이름</Label>
                <Input className={small} value={r.이름} onChange={(e) => update(i, { 이름: e.target.value })} placeholder="이름/직책" />
              </div>
              <div className="md:col-span-3">
                <Label className="text-[10px] text-muted-foreground">총 정산금(음수 가능)</Label>
                <MoneyInput className={small} value={r.금액} onChange={(v) => update(i, { 금액: v })} />
              </div>
              <div className="md:col-span-2">
                <Label className="text-[10px] text-muted-foreground">정산비율</Label>
                <Input className={small} value={r.정산비율} onChange={(e) => update(i, { 정산비율: e.target.value.replace(/[^0-9.%]/g, '') })} placeholder="예 25%" />
              </div>
              <div className="md:col-span-2">
                <Label className="text-[10px] text-muted-foreground">현금정산</Label>
                <MoneyInput className={small} value={r.현금정산} onChange={(v) => update(i, { 현금정산: v })} />
              </div>
              <div className="md:col-span-2">
                <Label className="text-[10px] text-muted-foreground">계좌정산</Label>
                <MoneyInput className={small} value={r.계좌정산} onChange={(v) => update(i, { 계좌정산: v })} />
              </div>

              <div className="md:col-span-3">
                <Label className="text-[10px] text-muted-foreground">은행</Label>
                <Input className={small} value={r.은행} onChange={(e) => update(i, { 은행: e.target.value })} placeholder="예 기업은행" />
              </div>
              <div className="md:col-span-4">
                <Label className="text-[10px] text-muted-foreground">계좌번호</Label>
                <Input className={small} value={r.계좌번호} onChange={(e) => update(i, { 계좌번호: e.target.value })} />
              </div>
              <div className="md:col-span-2">
                <Label className="text-[10px] text-muted-foreground">예금주</Label>
                <Input className={small} value={r.예금주} onChange={(e) => update(i, { 예금주: e.target.value })} />
              </div>
              <div className="flex items-end gap-3 md:col-span-3">
                <label className="flex items-center gap-1 text-xs">
                  <Checkbox checked={r.소득신고} onCheckedChange={(v) => update(i, { 소득신고: Boolean(v) })} />
                  소득신고 3.3%
                </label>
                <label className="flex items-center gap-1 text-xs">
                  <Checkbox checked={r.개인} onCheckedChange={(v) => update(i, { 개인: Boolean(v) })} />
                  개인(주주)
                </label>
              </div>
            </div>

            <div className="mt-2 flex items-center justify-between border-t pt-1.5">
              <span className="text-xs text-muted-foreground">
                실이체금액(자동) <span className="font-medium tabular-nums text-foreground">{won(실이체(r))}원</span>
                {r.소득신고 && <span className="ml-1">· 3.3% 공제 적용</span>}
              </span>
              <Button type="button" variant="ghost" size="sm" className="h-7 text-muted-foreground hover:text-destructive" onClick={() => setRows(rows.filter((_, idx) => idx !== i))}>
                <Trash2 className="mr-1 h-3.5 w-3.5" />삭제
              </Button>
            </div>
          </div>
        ))}
      </div>

      <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => setRows([...rows, emptyRow()])}>
        <Plus className="mr-1 h-4 w-4" />행 추가
      </Button>
    </div>
  );
}

export default function SettlementFormPreviewPage() {
  const months = React.useMemo(() => recentMonths(12), []);
  const [month, setMonth] = React.useState(months[0]);
  const [지점명, set지점명] = React.useState('');

  const [시작일, set시작일] = React.useState('');
  const [종료일, set종료일] = React.useState('');
  const [정산지급일, set정산지급일] = React.useState('');

  // 월 선택 시 16~15 기본값 제안(사용자가 수정 가능)
  React.useEffect(() => {
    const [s, e] = defaultPeriod(month);
    set시작일(s);
    set종료일(e);
    set정산지급일(e);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month]);

  // 복합지점(2개 사업체) 토글
  const [복합, set복합] = React.useState(false);
  const [사업체A, set사업체A] = React.useState('헬스보이짐');
  const [사업체B, set사업체B] = React.useState('위위필라테스');
  const [이월A, set이월A] = React.useState('');
  const [이월B, set이월B] = React.useState('');
  const [입금A, set입금A] = React.useState('');
  const [입금B, set입금B] = React.useState('');
  const [지출A, set지출A] = React.useState('');
  const [지출B, set지출B] = React.useState('');

  // 단일지점 입력
  const [통장이월금S, set통장이월금S] = React.useState('');
  const [통장입금액S, set통장입금액S] = React.useState('');
  const [통장지출액S, set통장지출액S] = React.useState('');

  const [계좌잔액, set계좌잔액] = React.useState('');
  const [현금보유액, set현금보유액] = React.useState('');
  const [미납요금, set미납요금] = React.useState('');
  const [정산가능금액, set정산가능금액] = React.useState('');

  const [지점장행, set지점장행] = React.useState<Row[]>([emptyRow()]);
  const [실장행, set실장행] = React.useState<Row[]>([]);

  // 통장 수치(복합이면 A+B 합산)
  const 통장이월금 = 복합 ? toNum(이월A) + toNum(이월B) : toNum(통장이월금S);
  const 통장입금액 = 복합 ? toNum(입금A) + toNum(입금B) : toNum(통장입금액S);
  const 통장지출액 = 복합 ? toNum(지출A) + toNum(지출B) : toNum(통장지출액S);

  // 매출/영업이익 자동(부호 유지, abs 안 함)
  const 매출 = 통장입금액;
  const 영업이익 = 통장입금액 - 통장지출액;

  const output = React.useMemo(() => {
    const toItems = (rows: Row[]) =>
      rows
        .filter((r) => r.이름.trim() || toNum(r.금액))
        .map((r) => ({
          이름: r.이름.trim(),
          금액: toNum(r.금액),
          정산비율: r.정산비율.trim() || null,
          현금정산: r.현금정산 !== '' ? toNum(r.현금정산) : null,
          계좌정산: r.계좌정산 !== '' ? toNum(r.계좌정산) : null,
          소득신고: r.소득신고 ? '3.3%' : null,
          실이체금액: 실이체(r),
          은행: r.은행.trim() || null,
          계좌번호: r.계좌번호.trim() || null,
          예금주: r.예금주.trim() || null,
          개인: r.개인,
        }));
    const 지점장items = toItems(지점장행);
    const 실장items = toItems(실장행);
    const 배분: any = {
      지점장기준: { 제목: '지점장 지점 최종 정산금 (112% 기준)', 총액: 지점장items.reduce((s, x) => s + x.금액, 0), 항목: 지점장items },
    };
    if (실장items.length > 0) {
      배분.실장관리자기준 = { 제목: '실장/관리자 지점 최종 정산금 (100% 기준)', 총액: 실장items.reduce((s, x) => s + x.금액, 0), 항목: 실장items };
    }
    const 정산인원 = [...지점장items, ...실장items].filter((x) => x.개인 && x.이름);
    return {
      지점명: 지점명.trim(),
      정산기간: 시작일 && 종료일 ? `${시작일} ~ ${종료일}` : '',
      정산기간시작: 시작일 || null,
      정산기간종료: 종료일 || null,
      정산지급일: 정산지급일 || null,
      복합지점: 복합 ? { 사업체: [사업체A.trim(), 사업체B.trim()] } : null,
      통장이월금,
      통장입금액,
      통장지출액,
      계좌잔액: toNum(계좌잔액),
      현금보유액: toNum(현금보유액),
      미납요금: toNum(미납요금),
      정산가능금액: toNum(정산가능금액),
      매출,
      영업이익,
      배분,
      정산인원,
      source: 'web',
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [지점명, 시작일, 종료일, 정산지급일, 복합, 사업체A, 사업체B, 통장이월금, 통장입금액, 통장지출액, 계좌잔액, 현금보유액, 미납요금, 정산가능금액, 지점장행, 실장행, 매출, 영업이익]);

  const warnings: string[] = [];
  if (!지점명.trim()) warnings.push('지점명이 비어 있습니다.');
  if (!시작일 || !종료일) warnings.push('정산기간(시작·종료일)을 확인하세요.');
  if (통장입금액 === 0) warnings.push('통장입금액이 0 또는 공란입니다.');
  if (통장지출액 === 0) warnings.push('통장지출액이 0 또는 공란입니다.');
  if (toNum(정산가능금액) === 0) warnings.push('정산가능금액이 0 또는 공란입니다. (적자월이면 음수로 입력)');

  const field = (label: string, value: string, setter: (v: string) => void, required?: boolean, hint?: string) => (
    <div>
      <Label className="text-xs">
        {label} {required && <span className="text-destructive">*</span>}
      </Label>
      <MoneyInput value={value} onChange={setter} />
      {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
        <FlaskConical className="mt-0.5 h-5 w-5 shrink-0" />
        <div className="text-sm">
          <p className="font-semibold">정산표 웹 입력 폼 — 미리보기(시안)</p>
          <p className="mt-0.5">
            본사 <b>&quot;월정산&quot; 표준 시트</b>(전 지점 공통)를 목표로 만든 양식 확인용 시안입니다. 입력값은 저장되지 않으며 실제 제출/파서와 연결되어 있지 않습니다. 하단에 집계에 들어갈 데이터 모양만 보여줍니다.
          </p>
        </div>
      </div>

      <form onSubmit={(e) => e.preventDefault()} className="space-y-6">
        {/* ① 기본 정보 */}
        <Card>
          <CardHeader>
            <CardTitle>① 기본 정보</CardTitle>
            <CardDescription>지점마다 정산기간이 다릅니다(16~15, 14~15, 20~21 등). 월을 고르면 16~15가 기본 제안되며, 실제 날짜로 수정하세요.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div>
              <Label className="text-xs">지점명 <span className="text-destructive">*</span></Label>
              <Input value={지점명} onChange={(e) => set지점명(e.target.value)} placeholder="예) 가오점" />
            </div>
            <div>
              <Label className="text-xs">정산 월(기본값 제안용)</Label>
              <select value={month} onChange={(e) => setMonth(e.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                {months.map((m) => (
                  <option key={m} value={m}>{m.replace('-', '년 ')}월 정산</option>
                ))}
              </select>
            </div>
            <div>
              <Label className="text-xs">정산기간 시작일 <span className="text-destructive">*</span></Label>
              <Input type="date" value={시작일} onChange={(e) => set시작일(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">정산기간 종료일 <span className="text-destructive">*</span></Label>
              <Input type="date" value={종료일} onChange={(e) => set종료일(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">정산지급일 <span className="text-destructive">*</span></Label>
              <Input type="date" value={정산지급일} onChange={(e) => set정산지급일(e.target.value)} />
            </div>
          </CardContent>
        </Card>

        {/* ② 통장 / 현금 */}
        <Card>
          <CardHeader>
            <CardTitle>② 통장 · 현금</CardTitle>
            <CardDescription>매출·영업이익은 입력하지 않습니다(통장입금/지출로 자동). 적자월은 음수로 입력하세요.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={복합} onCheckedChange={(v) => set복합(Boolean(v))} />
              복합 지점 (2개 사업체 — 예: 헬스보이짐 + 위위필라테스). 체크 시 사업체별로 입력하면 합산됩니다.
            </label>

            {복합 ? (
              <div className="space-y-3 rounded-md border p-3">
                <div className="grid gap-3 md:grid-cols-2">
                  <div>
                    <Label className="text-xs">사업체 1 이름</Label>
                    <Input value={사업체A} onChange={(e) => set사업체A(e.target.value)} />
                  </div>
                  <div>
                    <Label className="text-xs">사업체 2 이름</Label>
                    <Input value={사업체B} onChange={(e) => set사업체B(e.target.value)} />
                  </div>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {field(`통장이월금 (${사업체A})`, 이월A, set이월A)}
                  {field(`통장이월금 (${사업체B})`, 이월B, set이월B)}
                  {field(`통장입금액 (${사업체A})`, 입금A, set입금A)}
                  {field(`통장입금액 (${사업체B})`, 입금B, set입금B)}
                  {field(`통장지출액 (${사업체A})`, 지출A, set지출A)}
                  {field(`통장지출액 (${사업체B})`, 지출B, set지출B)}
                </div>
                <div className="grid gap-2 rounded-md bg-muted/40 p-2 text-sm md:grid-cols-3">
                  <div className="flex justify-between"><span className="text-muted-foreground">통장이월금 합</span><span className="tabular-nums">{won(통장이월금)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">통장입금액 합</span><span className="tabular-nums">{won(통장입금액)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">통장지출액 합</span><span className="tabular-nums">{won(통장지출액)}</span></div>
                </div>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-3">
                {field('통장이월금', 통장이월금S, set통장이월금S, true)}
                {field('통장입금액', 통장입금액S, set통장입금액S, true, 'PG 카드입금 포함 순수 입금액')}
                {field('통장지출액', 통장지출액S, set통장지출액S, true, '※ 수익분배금 제외')}
              </div>
            )}

            <Separator />
            <div className="grid gap-4 md:grid-cols-4">
              {field('계좌잔액', 계좌잔액, set계좌잔액, true)}
              {field('현금보유액', 현금보유액, set현금보유액)}
              {field('미납요금', 미납요금, set미납요금)}
              {field('정산가능금액', 정산가능금액, set정산가능금액, true, '적자월이면 음수')}
            </div>
          </CardContent>
        </Card>

        {/* 자동 계산 */}
        <Card className="bg-muted/40">
          <CardContent className="grid gap-4 py-4 md:grid-cols-2">
            <div className="flex items-center justify-between rounded-md bg-background px-4 py-3">
              <span className="text-sm text-muted-foreground">매출 (자동 = 통장입금)</span>
              <span className="text-lg font-semibold tabular-nums">{won(매출)}원</span>
            </div>
            <div className="flex items-center justify-between rounded-md bg-background px-4 py-3">
              <span className="text-sm text-muted-foreground">영업이익 (자동 = 입금 − 지출)</span>
              <span className={'text-lg font-semibold tabular-nums ' + (영업이익 < 0 ? 'text-destructive' : '')}>{won(영업이익)}원</span>
            </div>
          </CardContent>
        </Card>

        {/* ③ 배분표 */}
        <Card>
          <CardHeader>
            <CardTitle>③ 최종 정산금 배분</CardTitle>
            <CardDescription>
              실제 양식의 컬럼을 그대로 받습니다(비율·현금/계좌·소득신고·은행계좌). <b>실이체금액</b>은 자동 계산되고, <b>개인(주주)</b> 체크한 행만 주주정산에 집계됩니다. 적자월은 음수로 입력하세요.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <RowsEditor title="지점장 기준 (112% 기준)" note="대표·전무·이사·실장·지점장 등" rows={지점장행} setRows={set지점장행} />
            <RowsEditor title="실장 / 관리자 기준 (100% 기준) — 선택" note="해당 구간이 없는 지점은 비워두세요" rows={실장행} setRows={set실장행} />
          </CardContent>
        </Card>

        {/* 미리보기 */}
        <Card>
          <CardHeader>
            <CardTitle>제출 미리보기</CardTitle>
            <CardDescription>실제로는 저장되지 않습니다. 집계에 들어갈 데이터 모양만 확인하세요.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {warnings.length > 0 ? (
              <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                <p className="mb-1 font-semibold">확인이 필요한 항목</p>
                <ul className="list-inside list-disc space-y-0.5">{warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
              </div>
            ) : (
              <div className="rounded-md border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">필수 항목이 모두 채워졌습니다.</div>
            )}

            <div className="flex gap-2">
              <Button type="button" disabled title="미리보기 시안이라 저장 기능은 비활성화되어 있습니다">제출 (비활성화)</Button>
              <Button type="button" variant="outline" onClick={() => { /* eslint-disable-next-line no-console */ console.log('정산표 폼 출력(미리보기):', output); }}>콘솔에 출력 보기</Button>
            </div>

            <Separator />
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">생성 데이터 (analysis.정산표 모양)</p>
              <pre className="max-h-96 overflow-auto rounded-md bg-muted p-3 text-xs">{JSON.stringify(output, null, 2)}</pre>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
