'use client';
import React from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { useFirestore } from '@/firebase';

export interface TrendPoint {
  month: string;
  마케팅: number;
  마케팅상세: Record<string, number>;
  총지출: number;
  매출: number;
}

/**
 * 여러 달의 제출 분석을 한 번씩 읽어 월별 집계(마케팅비·총지출·매출)를 만든다.
 * 추이 표시용이라 실시간 구독 대신 1회 조회한다.
 */
export function useExpenseTrend(months: string[]) {
  const db = useFirestore();
  const [data, setData] = React.useState<TrendPoint[]>([]);
  const [loading, setLoading] = React.useState(false);
  const key = months.join(',');

  React.useEffect(() => {
    if (!db || months.length === 0) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const points: TrendPoint[] = [];
        for (const m of months) {
          const snap = await getDocs(collection(db, 'submissions', m, 'data'));
          let 마케팅 = 0, 총지출 = 0, 매출 = 0;
          const 마케팅상세: Record<string, number> = {};
          snap.forEach((d) => {
            const a: any = d.data()?.analysis;
            if (!a) return;
            const e = a['지출내역서'];
            const s = a['정산표'];
            if (e) {
              마케팅 += Number(e.대분류별?.['마케팅']) || 0;
              총지출 += Number(e.총액) || 0;
              for (const [k, v] of Object.entries(e.마케팅상세 || {})) {
                마케팅상세[k] = (마케팅상세[k] || 0) + (Number(v) || 0);
              }
            }
            if (s) 매출 += Math.abs(Number(s.매출 ?? s.통장입금액) || 0);
          });
          points.push({ month: m, 마케팅: Math.round(마케팅), 마케팅상세, 총지출: Math.round(총지출), 매출: Math.round(매출) });
        }
        if (!cancelled) setData(points);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, key]);

  return { data, loading };
}
