'use client';

/**
 * 데이터 내보내기 (마스터 전용)
 *  A) 원본 파일 일괄 ZIP   — exportFiles 콜러블
 *  B) 통합 엑셀(문서종류별 개별 파일) — exportAnalysis 콜러블 (파싱 4종만)
 *
 * 생성물은 서버가 Storage(exports/)에 만들고 다운로드 URL을 돌려준다.
 */

import React from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { useFirebaseApp } from '@/firebase';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { Download, FileSpreadsheet, FileArchive, Loader2 } from 'lucide-react';
import { fileTypes } from '@/lib/types';

const ANALYSIS_TYPES = ['정산표', '지출내역서', '미수금 관리 내역', '환불 리스트'];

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

export default function ExportPage() {
  const app = useFirebaseApp();
  const months = React.useMemo(() => recentMonths(12), []);
  const [month, setMonth] = React.useState(months[0]);
  const [fileType, setFileType] = React.useState<string>('전체');

  const [busy, setBusy] = React.useState<'' | 'files' | 'analysis'>('');
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [lastUrl, setLastUrl] = React.useState('');

  const analysisSupported = fileType === '전체' || ANALYSIS_TYPES.includes(fileType);

  const triggerDownload = (url: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.rel = 'noopener';
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const run = async (kind: 'files' | 'analysis') => {
    if (!app) return;
    setBusy(kind);
    setMsg(null);
    try {
      const name = kind === 'files' ? 'exportFiles' : 'exportAnalysis';
      const fn = httpsCallable(getFunctions(app, 'us-central1'), name);
      const res: any = await fn({ month, fileType });
      const url = res?.data?.url;
      if (!url) throw new Error('다운로드 URL을 받지 못했습니다.');
      triggerDownload(url);
      const cnt = kind === 'files' ? `파일 ${res.data.count}개` : `엑셀 ${res.data.files}개`;
      setMsg({ ok: true, text: `생성 완료 — ${cnt}. 다운로드가 시작됩니다. (시작 안 되면 아래 링크 클릭)` });
      setLastUrl(url);
    } catch (e: any) {
      setMsg({ ok: false, text: e?.message || '내보내기에 실패했습니다.' });
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold">데이터 내보내기</h2>
        <p className="mt-1 text-sm text-muted-foreground">월·문서종류를 골라 전지점 자료를 한 번에 받습니다.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>조회 조건</CardTitle>
          <CardDescription>월과 문서종류를 선택하세요. &quot;전체&quot;는 7종(원본) / 4종(엑셀)을 묶음으로 받습니다.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div>
            <Label className="text-xs">월</Label>
            <select value={month} onChange={(e) => setMonth(e.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
              {months.map((m) => (
                <option key={m} value={m}>{m.replace('-', '년 ')}월</option>
              ))}
            </select>
          </div>
          <div>
            <Label className="text-xs">문서종류</Label>
            <select value={fileType} onChange={(e) => setFileType(e.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
              <option value="전체">전체</option>
              {fileTypes.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {/* A) 원본 ZIP */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg"><FileArchive className="h-5 w-5" />A) 원본 파일 ZIP</CardTitle>
            <CardDescription>선택한 월·종류의 전지점 원본 파일을 ZIP 하나로. (전체 선택 시 종류별 폴더)</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => run('files')} disabled={!!busy} className="w-full">
              {busy === 'files' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
              원본 ZIP 다운로드
            </Button>
            <p className="mt-2 text-[11px] text-muted-foreground">업무일지 등 큰 파일 포함 시 생성에 시간이 걸릴 수 있습니다.</p>
          </CardContent>
        </Card>

        {/* B) 통합 엑셀 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg"><FileSpreadsheet className="h-5 w-5" />B) 통합 엑셀</CardTitle>
            <CardDescription>파싱되는 4종(정산표·지출·미수금·환불)을 지점별 1행 엑셀로. 종류별 개별 파일.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => run('analysis')} disabled={!!busy || !analysisSupported} variant="secondary" className="w-full">
              {busy === 'analysis' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
              {fileType === '전체' ? '4종 엑셀(ZIP) 다운로드' : '엑셀 다운로드'}
            </Button>
            {!analysisSupported && (
              <p className="mt-2 text-[11px] text-amber-600">{fileType}는 숫자 파싱 대상이 아닙니다. 원본(A)으로 받으세요.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {msg && (
        <div className={'rounded-md border p-3 text-sm ' + (msg.ok ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200' : 'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200')}>
          <p>{msg.text}</p>
          {msg.ok && lastUrl && (
            <a href={lastUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block underline">다운로드 링크 다시 열기</a>
          )}
        </div>
      )}
    </div>
  );
}
