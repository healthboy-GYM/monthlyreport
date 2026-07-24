/**
 * 지점 제출 엑셀 파서 (지출내역서 / 환불리스트 / 미수금 관리 내역 / 정산표)
 *
 * 목적: 본사 담당자가 80개 지점 파일을 전수 열람하지 않고, 집계값과 경고만 보고
 *       이상 지점만 확인할 수 있게 한다.
 *
 * 주의: 양식(셀 위치)이 바뀌면 파싱이 깨진다. 셀 좌표는 상단 상수에 모아둔다.
 */
import * as XLSX from 'xlsx';

const MAX_SCAN = 3000;   // 시트 dim이 100만 행이어도 여기까지만 훑는다
const BLANK_STOP = 40;   // 연속 빈 줄 N개면 데이터 끝으로 간주

export type Severity = '오류' | '주의';
export interface ParseWarning {
  file: string;
  type: string;
  message: string;
  severity: Severity;
}
export interface ParseResult {
  data: any;
  warnings: ParseWarning[];
}

// ---------- 셀 유틸 ----------
function cellVal(ws: any, addr: string): any {
  const c = ws?.[addr];
  return c === undefined || c === null ? null : c.v;
}
function num(v: any): number {
  if (v === null || v === undefined) return 0;
  if (typeof v === 'number') return isNaN(v) ? 0 : v;
  const n = parseFloat(String(v).replace(/,/g, '').trim());
  return isNaN(n) ? 0 : n;
}
function txt(v: any): string {
  if (v === null || v === undefined) return '';
  return String(v).trim();
}
const N = (ws: any, addr: string) => num(cellVal(ws, addr));
const T = (ws: any, addr: string) => txt(cellVal(ws, addr));

function pickSheet(wb: XLSX.WorkBook, preferred: string): any {
  if (wb.SheetNames.includes(preferred)) return wb.Sheets[preferred];
  return wb.Sheets[wb.SheetNames[0]];
}

// ---------- 라벨 탐색 유틸 (고정 좌표 대신 라벨을 찾아 값을 읽는다) ----------
const SCAN_ROWS = 200;
const SCAN_COLS = 40;

function bounds(ws: any): { maxRow: number; maxCol: number } {
  const ref = ws?.['!ref'];
  if (!ref) return { maxRow: 0, maxCol: 0 };
  const rg = XLSX.utils.decode_range(ref);
  return {
    maxRow: Math.min(rg.e.r + 1, SCAN_ROWS),
    maxCol: Math.min(rg.e.c + 1, SCAN_COLS),
  };
}
/** 1-based (row, col) 셀 값 */
function at(ws: any, r: number, c: number): any {
  const v = ws?.[XLSX.utils.encode_cell({ r: r - 1, c: c - 1 })]?.v;
  return v === undefined ? null : v;
}
const squash = (s: any) => String(s ?? '').replace(/\s+/g, '');

/** 조건에 맞는 라벨 셀 위치를 찾는다 */
function findLabel(ws: any, maxRow: number, maxCol: number, test: (t: string) => boolean) {
  for (let r = 1; r <= maxRow; r++) {
    for (let c = 1; c <= maxCol; c++) {
      const v = at(ws, r, c);
      if (typeof v === 'string' && v.trim() && test(squash(v))) return { r, c };
    }
  }
  return null;
}
/** 같은 행에서 오른쪽으로 가며 첫 숫자를 읽는다 */
function numRight(ws: any, r: number, c: number, maxCol: number): number {
  for (let cc = c + 1; cc <= maxCol; cc++) {
    const v = at(ws, r, cc);
    if (typeof v === 'number') return v;
    if (typeof v === 'string' && v.trim() && /^-?[\d,]+(\.\d+)?$/.test(v.trim())) return num(v);
  }
  return 0;
}
/** 같은 행에서 오른쪽으로 가며 첫 텍스트를 읽는다 */
function textRight(ws: any, r: number, c: number, maxCol: number): string {
  for (let cc = c + 1; cc <= maxCol; cc++) {
    const v = at(ws, r, cc);
    if (v !== null && String(v).trim()) return String(v).trim();
  }
  return '';
}
/** 라벨 기준 오른쪽 → 없으면 아래(세로 배치 헤더) 순으로 숫자를 찾는다 */
function numNear(ws: any, r: number, c: number, maxRow: number, maxCol: number): number {
  const right = numRight(ws, r, c, maxCol);
  if (right) return right;
  // 세로 배치 헤더: 값이 헤더 몇 행 아래에 올 수 있다 (건대점 템플릿은 3행 아래)
  for (let rr = r + 1; rr <= Math.min(r + 6, maxRow); rr++) {
    const v = at(ws, rr, c);
    if (typeof v === 'number') return v;
    if (typeof v === 'string' && /^-?[\d,]+(\.\d+)?$/.test(v.trim())) return num(v);
  }
  return 0;
}
/** 라벨을 찾아 인접 숫자를 반환 (없으면 0) */
function numByLabel(ws: any, maxRow: number, maxCol: number, test: (t: string) => boolean): number {
  const p = findLabel(ws, maxRow, maxCol, test);
  return p ? numNear(ws, p.r, p.c, maxRow, maxCol) : 0;
}
function textByLabel(ws: any, maxRow: number, maxCol: number, test: (t: string) => boolean): string {
  const p = findLabel(ws, maxRow, maxCol, test);
  return p ? textRight(ws, p.r, p.c, maxCol) : '';
}

// ---------- 이름 정규화 ----------
/** 개인 식별이 불가능한 역할 라벨 (주주 정산 집계에서 제외) */
const ROLE_ONLY = new Set([
  '주주', '지점장', '실장', '대표', '대표님', '전무', '상무', '이사',
  '관리자', '점장', '사장', '부장', '팀장', '이름', '금액', '합계',
]);
const ROLE_SUFFIX =
  /(대표이사님|대표이사|전무이사님|전무이사|상무이사님|상무이사|대표님|지점장님|지점장|실장님|실장|전무님|전무|상무님|상무|이사님|이사|대표|점장|팀장|부장|사장|관리자)$/;

export interface NormalizedName {
  원본: string;
  이름: string;
  개인: boolean; // true 면 실제 사람 이름으로 식별됨
}
/**
 * '조인학 대표님' / '조인학대표' / '조인학 대표이사' → '조인학'
 * '주주' / '지점장' → 개인 아님
 * '조대표님' → 성만 남아 식별 불가 → 개인 아님
 */
export function normalizeName(raw: any): NormalizedName {
  const 원본 = String(raw ?? '').trim();
  let s = squash(원본).replace(/['"`‘’]/g, '');
  if (!s) return { 원본, 이름: '', 개인: false };
  // 숫자·날짜가 섞인 값은 사람 이름이 아니다 (예: '2026년3월', '26년4월21일지분매입')
  if (/\d/.test(s)) return { 원본, 이름: s, 개인: false };
  if (ROLE_ONLY.has(s)) return { 원본, 이름: s, 개인: false };
  // 금액/항목명 키워드 (예: '잔여투자금', '총정산금', '지분매입')
  if (/(투자|정산금|매입|지분|잔여|이월|합계|누계|배당금|예치금)/.test(s)) {
    return { 원본, 이름: s, 개인: false };
  }

  let prev = '';
  while (prev !== s) {
    prev = s;
    s = s.replace(ROLE_SUFFIX, '');
  }
  if (!s || s.length < 2) return { 원본, 이름: 원본, 개인: false }; // 성 한 글자만 남음 → 식별 불가
  if (s.length > 4) return { 원본, 이름: s, 개인: false };          // 한국 이름은 2~4자, 그 이상은 항목명
  if (ROLE_ONLY.has(s)) return { 원본, 이름: s, 개인: false };
  return { 원본, 이름: s, 개인: true };
}

// ================= 1) 지출내역서 =================
// Sheet1 / 헤더 R5~R6, 데이터 R7~  : B=지출일 C=대분류 D=소분류 E=예금주명 F=지출금액 G=결제수단
export function parseExpense(buf: Buffer): ParseResult {
  const wb = XLSX.read(buf, { type: 'buffer' });
  const ws = pickSheet(wb, 'Sheet1');
  const warnings: ParseWarning[] = [];

  let total = 0;
  let count = 0;
  const byCategory: Record<string, number> = {};
  const 마케팅상세: Record<string, number> = {}; // 마케팅 채널(소분류)별 집계
  const missing = { 지출일: 0, 대분류: 0, 소분류: 0, 예금주명: 0, 결제수단: 0 };
  let blank = 0;

  for (let r = 7; r < MAX_SCAN; r++) {
    const date = T(ws, `B${r}`);
    const major = T(ws, `C${r}`);
    const minor = T(ws, `D${r}`);
    const payee = T(ws, `E${r}`);
    const amount = N(ws, `F${r}`);
    const method = T(ws, `G${r}`);

    if (!date && amount === 0) {
      if (++blank >= BLANK_STOP) break;
      continue;
    }
    blank = 0;
    if (amount === 0) continue;

    total += amount;
    count++;
    const key = major || '미분류';
    byCategory[key] = (byCategory[key] || 0) + amount;
    if (key === '마케팅') {
      const ch = minor || '기타';
      마케팅상세[ch] = (마케팅상세[ch] || 0) + amount;
    }

    if (!date) missing.지출일++;
    if (!major) missing.대분류++;
    if (!minor) missing.소분류++;
    if (!payee) missing.예금주명++;
    if (!method) missing.결제수단++;
  }

  for (const [k, v] of Object.entries(missing)) {
    if (v > 0) {
      warnings.push({
        file: '지출내역서', type: '기재누락',
        message: `${k} 미기재 ${v}건 / 전체 ${count}건`, severity: '주의',
      });
    }
  }
  if (count === 0) {
    warnings.push({ file: '지출내역서', type: '기재누락', message: '지출 내역이 없습니다', severity: '오류' });
  }

  for (const k of Object.keys(마케팅상세)) 마케팅상세[k] = Math.round(마케팅상세[k]);
  return { data: { 총액: Math.round(total), 건수: count, 대분류별: byCategory, 마케팅상세, 누락: missing }, warnings };
}

// ================= 2) 환불리스트 =================
// '환불' 시트 / 요약블록 C2~F5, 총합 I2 / 데이터 R8~ : B=결제일자 C=환불일자 D=성명 E=종목 F=결제수단 G=환불수단 H=등록금액 J=환불금액
export function parseRefund(buf: Buffer): ParseResult {
  const wb = XLSX.read(buf, { type: 'buffer' });
  const ws = pickSheet(wb, '환불');
  const warnings: ParseWarning[] = [];

  const byItem: Record<string, number> = {
    헬스: N(ws, 'C2'), 골프: N(ws, 'C3'), 스쿼시: N(ws, 'C4'), PT: N(ws, 'C5'),
    필라: N(ws, 'F2'), 수영: N(ws, 'F3'), GX: N(ws, 'F4'), 기타: N(ws, 'F5'),
  };
  const summaryTotal = N(ws, 'I2');
  const itemSum = Object.values(byItem).reduce((a, b) => a + b, 0);

  let rowSum = 0;
  let count = 0;
  const missing = { 결제일자: 0, 환불일자: 0, 성명: 0, 종목: 0, 결제수단: 0, 환불수단: 0, 등록금액: 0 };
  let blank = 0;

  for (let r = 8; r < MAX_SCAN; r++) {
    const payDate = T(ws, `B${r}`);
    const refundDate = T(ws, `C${r}`);
    const name = T(ws, `D${r}`);
    const item = T(ws, `E${r}`);
    const payMethod = T(ws, `F${r}`);
    const refundMethod = T(ws, `G${r}`);
    const registered = N(ws, `H${r}`);
    const refundAmt = N(ws, `J${r}`);

    if (!payDate && !name && refundAmt === 0) {
      if (++blank >= BLANK_STOP) break;
      continue;
    }
    blank = 0;
    rowSum += refundAmt;
    count++;

    if (!payDate) missing.결제일자++;
    if (!refundDate) missing.환불일자++;
    if (!name) missing.성명++;
    if (!item) missing.종목++;
    if (!payMethod) missing.결제수단++;
    if (!refundMethod) missing.환불수단++;
    if (registered === 0) missing.등록금액++;
  }

  for (const [k, v] of Object.entries(missing)) {
    if (v > 0) {
      warnings.push({
        file: '환불리스트', type: '기재누락',
        message: `${k} 미기재 ${v}건 / 전체 ${count}건`, severity: '주의',
      });
    }
  }
  // 종목별 합 vs 총합: 같은 파일 안의 자기모순이므로 진짜 오류로 경고.
  // (단, 총합이 0이면 요약 미입력이므로 검증 생략)
  if (summaryTotal > 0 && Math.abs(itemSum - summaryTotal) >= 1) {
    warnings.push({
      file: '환불리스트', type: '교차검증',
      message: `종목별 합(${itemSum.toLocaleString()}) ≠ 총합(${summaryTotal.toLocaleString()})`,
      severity: '오류',
    });
  }
  // 거래표 합 vs 총합은 지점마다 입력 방식이 달라(요약만/거래표만) 경고하지 않는다.

  return {
    data: { 종목별: byItem, 요약총합: Math.round(summaryTotal), 거래합: Math.round(rowSum), 건수: count, 누락: missing },
    warnings,
  };
}

// ================= 3) 미수금 관리 내역 =================
// 'PT미수' R7~ : B=계약발생날짜 C=성함 D=담당TR E=종목 G=계약금액 I=남은잔액
// 'FC미수' R5~ : B=날짜 C=성함 D=계약종류 E=계약금액 G=계약잔액
export function parseReceivable(buf: Buffer): ParseResult {
  const wb = XLSX.read(buf, { type: 'buffer' });
  const warnings: ParseWarning[] = [];
  const data: any = {};

  if (wb.SheetNames.includes('PT미수')) {
    const ws = wb.Sheets['PT미수'];
    let total = 0, count = 0, blank = 0;
    const missing = { 계약발생날짜: 0, 성함: 0, 담당TR: 0, 종목: 0, 계약금액: 0 };
    for (let r = 7; r < MAX_SCAN; r++) {
      const date = T(ws, `B${r}`);
      const name = T(ws, `C${r}`);
      const tr = T(ws, `D${r}`);
      const item = T(ws, `E${r}`);
      const contract = N(ws, `G${r}`);
      const balance = N(ws, `I${r}`);
      if (!name && balance === 0) {
        if (++blank >= BLANK_STOP) break;
        continue;
      }
      blank = 0;
      if (!name && balance === 0) continue;
      total += balance; count++;
      if (!date) missing.계약발생날짜++;
      if (!name) missing.성함++;
      if (!tr) missing.담당TR++;
      if (!item) missing.종목++;
      if (contract === 0) missing.계약금액++;
    }
    data.PT = { 잔액: total, 건수: count, 누락: missing };
    for (const [k, v] of Object.entries(missing)) {
      if (v > 0) warnings.push({ file: '미수금 관리 내역', type: '기재누락', message: `PT미수 ${k} 미기재 ${v}건 / 전체 ${count}건`, severity: '주의' });
    }
  }

  if (wb.SheetNames.includes('FC미수')) {
    const ws = wb.Sheets['FC미수'];
    let total = 0, count = 0, blank = 0;
    const missing = { 날짜: 0, 성함: 0, 계약종류: 0, 계약금액: 0 };
    for (let r = 5; r < MAX_SCAN; r++) {
      const date = T(ws, `B${r}`);
      const name = T(ws, `C${r}`);
      const kind = T(ws, `D${r}`);
      const contract = N(ws, `E${r}`);
      const balance = N(ws, `G${r}`);
      if (!name && balance === 0) {
        if (++blank >= BLANK_STOP) break;
        continue;
      }
      blank = 0;
      total += balance; count++;
      if (!date) missing.날짜++;
      if (!name) missing.성함++;
      if (!kind) missing.계약종류++;
      if (contract === 0) missing.계약금액++;
    }
    data.FC = { 잔액: total, 건수: count, 누락: missing };
    for (const [k, v] of Object.entries(missing)) {
      if (v > 0) warnings.push({ file: '미수금 관리 내역', type: '기재누락', message: `FC미수 ${k} 미기재 ${v}건 / 전체 ${count}건`, severity: '주의' });
    }
  }

  data.총액 = Math.round((data.PT?.잔액 || 0) + (data.FC?.잔액 || 0));
  return { data, warnings };
}

// ================= 4) 정산표 =================
// '월정산' : B1=지점명 C3=정산기간 C4=정산지급일 C5=통장이월금 C6=통장입금 C7=통장지출
//            C8=계좌잔액 E8=현금보유액 F8=미납요금 H8=정산가능금액
//   배분표 2종(K12~ / K20~), 고정비 납부여부 F14~H29
export function parseSettlement(buf: Buffer): ParseResult {
  const wb = XLSX.read(buf, { type: 'buffer' });
  const ws = pickSheet(wb, '월정산');
  const warnings: ParseWarning[] = [];

  const { maxRow, maxCol } = bounds(ws);

  // 고정 좌표 대신 라벨을 찾아 값을 읽는다 (지점·월별로 행이 밀려도 따라감)
  // 원화 금액은 원 단위로 반올림 (일부 원본이 소수 formula 값을 가짐)
  const R = (n: number) => Math.round(n);
  const data: any = {
    지점명: T(ws, 'B1'),
    정산기간: textByLabel(ws, maxRow, maxCol, (t) => t.startsWith('정산기간')),
    정산지급일: textByLabel(ws, maxRow, maxCol, (t) => t.startsWith('정산지급일')),
    통장이월금: R(numByLabel(ws, maxRow, maxCol, (t) => t.startsWith('통장이월금'))),
    // 입금/지출은 템플릿마다 부호(±)와 라벨(지출/출금)이 달라 절댓값·양쪽 라벨로 정규화한다
    통장입금액: R(Math.abs(numByLabel(ws, maxRow, maxCol, (t) => t.startsWith('통장입금')))),
    통장지출액: R(Math.abs(numByLabel(ws, maxRow, maxCol, (t) => t.startsWith('통장지출') || t.startsWith('통장출금')))),
    계좌잔액: R(numByLabel(ws, maxRow, maxCol, (t) => t === '계좌잔액')),
    현금보유액: R(numByLabel(ws, maxRow, maxCol, (t) => t.startsWith('현금보유'))),
    미납요금: R(numByLabel(ws, maxRow, maxCol, (t) => t.startsWith('미납요금'))),
    정산가능금액: R(numByLabel(ws, maxRow, maxCol, (t) => t.startsWith('정산가능금액'))),
  };
  // 매출/영업이익(근사): 매출=통장입금, 영업이익=매출-통장지출(수익분배금 제외된 값)
  data.매출 = data.통장입금액;
  data.영업이익 = data.통장입금액 - data.통장지출액;

  for (const k of ['정산기간', '정산지급일']) {
    if (!data[k]) warnings.push({ file: '정산표', type: '기재누락', message: `${k} 공란`, severity: '오류' });
  }
  for (const k of ['통장이월금', '통장입금액', '통장지출액', '계좌잔액', '정산가능금액']) {
    if (data[k] === 0) warnings.push({ file: '정산표', type: '기재누락', message: `${k} 0 또는 공란`, severity: '주의' });
  }

  // ----- 배분표: '최종 정산금' 구간을 찾고, 각 구간의 '이름'/'금액' 헤더로 열을 판정 -----
  const sections: { r: number; c: number; title: string }[] = [];
  for (let r = 1; r <= maxRow; r++) {
    for (let c = 1; c <= maxCol; c++) {
      const v = at(ws, r, c);
      if (typeof v === 'string' && squash(v).includes('최종정산금')) {
        sections.push({ r, c, title: String(v).trim() });
      }
    }
  }

  const 배분: any = {};
  sections.forEach((sec, idx) => {
    const key = squash(sec.title).startsWith('지점장') ? '지점장기준' : '실장관리자기준';
    const nextR = idx + 1 < sections.length ? sections[idx + 1].r : maxRow + 1;

    // 구간 아래 4행 이내에서 '이름'/'금액' 헤더 위치 탐색
    let nameCol = -1, amtCol = -1, headerRow = -1;
    for (let rr = sec.r; rr <= Math.min(sec.r + 4, maxRow) && nameCol < 0; rr++) {
      let nc = -1, ac = -1;
      for (let cc = 1; cc <= maxCol; cc++) {
        const t = squash(at(ws, rr, cc));
        if (t === '이름') nc = cc;
        if (t === '금액' && ac < 0) ac = cc;
      }
      if (nc > 0) { nameCol = nc; amtCol = ac; headerRow = rr; }
    }
    // 헤더가 없으면 구간 컬럼을 이름열로 보고, 금액은 오른쪽 첫 숫자로
    if (nameCol < 0) { nameCol = sec.c; headerRow = sec.r; }

    const items: any[] = [];
    let blank = 0;
    for (let rr = headerRow + 1; rr < nextR && rr <= maxRow; rr++) {
      const rawName = at(ws, rr, nameCol);
      const amount = amtCol > 0 ? num(at(ws, rr, amtCol)) : numRight(ws, rr, nameCol, maxCol);
      if (!rawName || !String(rawName).trim()) {
        if (++blank >= 5) break;
        continue;
      }
      blank = 0;
      if (amount === 0) continue;
      const n = normalizeName(rawName);
      if (squash(n.원본).includes('최종정산금')) continue; // 소제목 방어
      // 음수는 지점의 부호 오표기이므로 절댓값으로 집계한다
      items.push({ 이름: n.이름, 원본: n.원본, 개인: n.개인, 금액: Math.round(Math.abs(amount)) });
    }

    배분[key] = {
      제목: sec.title,
      총액: Math.round(numRight(ws, sec.r, sec.c, maxCol)),
      항목: items,
    };
  });

  data.배분 = 배분;
  // 주주 정산 집계용: 개인으로 식별된 사람만
  data.정산인원 = Object.values(배분)
    .flatMap((v: any) => v.항목 || [])
    .filter((x: any) => x.개인);

  // 최종 정산이 없는 지점도 정상이므로 배분표 부재는 경고하지 않는다.

  // ----- 고정비 납부 여부: '납부여부' 헤더를 찾아 열을 판정 (고정 좌표 사용 금지) -----
  // 지점마다 표기가 달라(완납/o/O/○/Y…) '완납이 아니면 미납'으로 보면 오탐이 폭증한다.
  // 따라서 '명시적으로 미납으로 적힌 것'만 경고한다.
  const isUnpaid = (s: string) => /^(미납|미|x|X|×|아니오|N)$/.test(s.trim());

  const 미납: any[] = [];
  const hdr = findLabel(ws, maxRow, maxCol, (t) => t === '납부여부');
  if (hdr) {
    let 구분Col = -1, 금액Col = -1;
    for (let cc = 1; cc <= maxCol; cc++) {
      const t = squash(at(ws, hdr.r, cc));
      if (t === '구분') 구분Col = cc;
      if (t === '미납금액') 금액Col = cc;
    }
    if (구분Col < 0) 구분Col = hdr.c - 1; // 보통 '납부여부' 바로 왼쪽이 '구분'

    let blank = 0;
    for (let r = hdr.r + 1; r <= maxRow; r++) {
      const item = String(at(ws, r, 구분Col) ?? '').trim();
      const status = String(at(ws, r, hdr.c) ?? '').trim();
      if (!item && !status) {
        if (++blank >= 5) break;
        continue;
      }
      blank = 0;
      if (!item || squash(item) === '구분') continue;
      if (/^-?[\d.,]+$/.test(item)) continue;           // 숫자가 항목 자리에 오면 열 오판정 → 건너뜀
      if (!isUnpaid(status)) continue;                  // 명시적 미납만 경고
      미납.push({ 항목: item, 상태: status, 미납금액: 금액Col > 0 ? num(at(ws, r, 금액Col)) : 0 });
    }
  }
  data.고정비_미납 = 미납;
  for (const m of 미납) {
    warnings.push({
      file: '정산표', type: '고정비미납',
      message: `${m.항목} ${m.상태}${m.미납금액 ? ` (미납 ${m.미납금액.toLocaleString()})` : ''}`,
      severity: '주의',
    });
  }

  return { data, warnings };
}

// ================= 5) 업무일지 → 매출 분석 (보고용 시트) =================
// '보고용' 시트: 좌측=누적(VAT제외), 우측 '1일 매출 현황(vat포함)' 섹션에
//   종목별(헬스/필라/골프/GX)·결제수단(현금/영수/계좌/카드)·일일FC/일일PT·계(일별 총매출)
//   신규/리뉴는 좌측 누적 섹션 3행 서브헤더에서 월 누적(최댓값)으로 산출.
// 양식이 다르면 { 양식: '불일치' } 만 반환하고 스킵.
export function parseWorklogSales(buf: Buffer): ParseResult {
  let wb: XLSX.WorkBook;
  try {
    wb = XLSX.read(buf, { type: 'buffer' });
  } catch (e: any) {
    return { data: { 양식: '불일치', 사유: '파일 열기 실패(암호 등)' }, warnings: [] };
  }
  const has = (kw: string) => wb.SheetNames.some((s) => squash(s).includes(kw));
  if (has('보고용')) return parseWorklogBogo(wb);
  if (has('일일매출') || has('매출보고')) return parseWorklogReport(wb);
  // (자동)매출현황 양식: 격자 합산이 시트 자체 종목 총계와 불일치하여(결제채널/영수 구조 미확인)
  // 잘못된 매출 노출 방지 위해 보류. 구조 확정 후 parseWorklogAuto 활성화.
  if (has('매출현황')) return { data: { 양식: '불일치', 사유: '(자동)매출현황 양식 — 분석 준비 중' }, warnings: [] };
  return { data: { 양식: '불일치', 사유: '매출 시트(보고용/일일매출보고) 없음' }, warnings: [] };
}

// (A) '보고용' 시트 양식 파서 (좌측 누적 + 우측 일별 섹션)
function parseWorklogBogo(wb: XLSX.WorkBook): ParseResult {
  const sheetName = wb.SheetNames.find((s) => squash(s).includes('보고용'))!;
  const ws = wb.Sheets[sheetName];
  const ref = ws['!ref'];
  if (!ref) return { data: { 양식: '불일치', 사유: '빈 시트' }, warnings: [] };
  const rg = XLSX.utils.decode_range(ref);
  const maxCol = Math.min(rg.e.c + 1, 60);

  const sumC = (c: number) => {
    if (c < 1) return 0;
    let s = 0;
    for (let r = 4; r <= 34; r++) { const v = at(ws, r, c); if (typeof v === 'number') s += v; }
    return Math.round(s);
  };
  const maxC = (c: number) => {
    if (c < 1) return 0;
    let m = 0;
    for (let r = 4; r <= 34; r++) { const v = at(ws, r, c); if (typeof v === 'number' && v > m) m = v; }
    return Math.round(m);
  };
  const h2 = (c: number) => squash(at(ws, 2, c));

  // 일별 섹션 앵커: '일일FC'/'일일PT'/(오른쪽)'계' 로 우측 일별 블록을 식별
  const findAny = (test: (t: string) => boolean) => { for (let c = 1; c <= maxCol; c++) if (test(h2(c))) return c; return -1; };
  const cFC = findAny((t) => t === '일일FC');
  const cPT = findAny((t) => t === '일일PT');
  let cTotal = -1;
  for (let c = maxCol; c >= 1; c--) if (h2(c) === '계') { cTotal = c; break; }
  if (cTotal < 0 || (cFC < 0 && cPT < 0)) {
    return { data: { 양식: '불일치', 사유: '일별 매출 헤더(계/FC/PT) 없음' }, warnings: [] };
  }
  const anchor = Math.min(...[cFC, cPT, cTotal].filter((x) => x > 0));

  // limit 왼쪽에서 조건에 맞는 마지막(가장 오른쪽) 헤더 = 일별 섹션 쪽 컬럼
  const lastBefore = (test: (t: string) => boolean, limit: number) => {
    let found = -1;
    for (let c = 1; c < limit; c++) if (test(h2(c))) found = c;
    return found;
  };
  const cCash = lastBefore((t) => t === '현금', anchor);
  const cReceipt = lastBefore((t) => t === '영수', anchor);
  const cAccount = lastBefore((t) => t === '계좌', anchor);
  const cCard = lastBefore((t) => t === '카드', anchor);
  const payStart = Math.min(...[cCash, cReceipt, cAccount, cCard].filter((x) => x > 0).concat([anchor]));
  const cHealth = lastBefore((t) => t === '헬스', payStart);
  const cPila = lastBefore((t) => t === '필라', payStart);
  const cGolf = lastBefore((t) => t === '골프', payStart);
  const cGX = lastBefore((t) => t.startsWith('GX') || t.includes('기타'), payStart);

  const 월매출 = sumC(cTotal); // 계는 일별 → 합계
  const 일별: number[] = [];
  for (let r = 4; r <= 34; r++) { const v = at(ws, r, cTotal); 일별.push(typeof v === 'number' ? Math.round(v) : 0); }

  // 종목 컬럼은 누적(cumulative)이므로 월 매출 = 최종 누적값(maxC)
  const 종목별: Record<string, number> = {};
  if (cHealth > 0) 종목별['헬스'] = maxC(cHealth);
  if (cPila > 0) 종목별['필라'] = maxC(cPila);
  if (cGolf > 0) 종목별['골프'] = maxC(cGolf);
  if (cGX > 0) 종목별['GX/기타'] = maxC(cGX);

  // 신규/리뉴 (좌측 누적 섹션 3행 서브헤더, 월 누적 = 최댓값) — 종목별로도 분리
  const dailyStart = Math.min(...[cHealth, cPila, cGolf, cGX, payStart].filter((x) => x > 0));
  const 종목신규리뉴: Record<string, { 신규: number; 리뉴: number }> = {};
  let 신규 = 0, 리뉴 = 0;
  let curCat = '';
  for (let c = 1; c < dailyStart; c++) {
    const sub = squash(at(ws, 3, c));
    const head = String(at(ws, 2, c) ?? '').trim();
    if (head && !/합계|총/.test(head)) curCat = head; // 종목 헤더 갱신 (FC합계/총계는 제외)
    const v = maxC(c);
    if (sub === '신규') {
      신규 += v;
      if (curCat) { (종목신규리뉴[curCat] ||= { 신규: 0, 리뉴: 0 }).신규 += v; }
    } else if (sub === '리뉴') {
      리뉴 += v;
      if (curCat) { (종목신규리뉴[curCat] ||= { 신규: 0, 리뉴: 0 }).리뉴 += v; }
    }
  }
  for (const k of Object.keys(종목신규리뉴)) {
    종목신규리뉴[k].신규 = Math.round(종목신규리뉴[k].신규);
    종목신규리뉴[k].리뉴 = Math.round(종목신규리뉴[k].리뉴);
  }

  return {
    data: {
      양식: 'ok',
      시트: sheetName,
      월매출,
      FC: sumC(cFC),
      PT: sumC(cPT),
      종목별,
      결제수단: { 현금: sumC(cCash), 영수: sumC(cReceipt), 계좌: sumC(cAccount), 카드: sumC(cCard) },
      신규: Math.round(신규),
      리뉴: Math.round(리뉴),
      종목신규리뉴,
      일별,
    },
    warnings: [],
  };
}

// (B) '일일매출보고' 라벨 기반 파서 (일자별 시트형 업무일지)
// A열 라벨 / B열 값. '1.FC','2.PT+PP','3.TOTAL' 및 종목별 신규/리뉴/총 을 라벨로 추출.
function parseWorklogReport(wb: XLSX.WorkBook): ParseResult {
  const sn = wb.SheetNames.find((s) => squash(s).includes('일일매출')) || wb.SheetNames.find((s) => squash(s).includes('매출보고'));
  if (!sn) return { data: { 양식: '불일치', 사유: '일일매출보고 시트 없음' }, warnings: [] };
  const ws = wb.Sheets[sn];
  const ref = ws && ws['!ref'];
  if (!ref) return { data: { 양식: '불일치', 사유: '빈 시트' }, warnings: [] };
  const maxRow = Math.min(XLSX.utils.decode_range(ref).e.r + 1, 250);

  const A = (r: number) => squash(at(ws, r, 1));
  const B = (r: number) => num(at(ws, r, 2));
  const E = (r: number) => num(at(ws, r, 5));

  const norm종목 = (a: string): string => {
    if (a.startsWith('헬스PT')) return '헬스PT';
    if (a.startsWith('필라PT')) return '필라PT';
    if (a === '헬스') return '헬스';
    if (a.startsWith('필라')) return '필라';
    if (a === '요가') return '요가';
    if (a === '줌바') return '줌바';
    if (a === '스피닝') return '스피닝';
    if (a === 'GX') return 'GX';
    return '';
  };

  let FC = 0, PT = 0, TOTAL = 0, 신규 = 0, 리뉴 = 0;
  let cur = '';
  let mainDone = false;
  const 종목별: Record<string, number> = {};
  const 종목신규리뉴: Record<string, { 신규: number; 리뉴: number }> = {};
  let 미수금: number | null = null;
  const 인원: Record<string, { 신규: number; 리뉴: number }> = {};

  for (let r = 1; r <= maxRow; r++) {
    const a = A(r);
    if (!a) continue;
    if (/^3\.?TOTAL/.test(a)) { TOTAL = B(r); mainDone = true; continue; }
    if (!mainDone) {
      if (/^1\.?FC/.test(a)) { FC = B(r); continue; }
      if (/^2\.?PT/.test(a)) { PT = B(r); continue; }
      const cat = norm종목(a);
      if (cat) { cur = cat; continue; }
      if (a.startsWith('신규')) {
        const v = B(r);
        if (cur) (종목신규리뉴[cur] ||= { 신규: 0, 리뉴: 0 }).신규 += v;
        신규 += v;
        continue;
      }
      if (a.startsWith('리뉴')) {
        const v = B(r);
        if (cur) (종목신규리뉴[cur] ||= { 신규: 0, 리뉴: 0 }).리뉴 += v;
        리뉴 += v;
        continue;
      }
      if (a.startsWith('총')) {
        if (cur && B(r) > 0) 종목별[cur] = B(r);
        continue;
      }
      // '세션업' 등은 신규/리뉴 비율 왜곡 방지 위해 제외
    } else {
      // 하단 빈 템플릿 블록이 덮어쓰지 않도록 첫 유효값만 사용
      if (!인원['FC'] && a.startsWith('FC') && a.includes('신규') && (B(r) > 0 || E(r) > 0)) 인원['FC'] = { 신규: B(r), 리뉴: E(r) };
      else if (!인원['PT'] && a.startsWith('PT') && a.includes('신규') && (B(r) > 0 || E(r) > 0)) 인원['PT'] = { 신규: B(r), 리뉴: E(r) };
      else if (미수금 == null && a.includes('당일') && a.includes('총') && a.includes('미수금')) 미수금 = B(r);
    }
  }

  if (TOTAL <= 0 && FC + PT <= 0) return { data: { 양식: '불일치', 사유: '매출 합계 없음' }, warnings: [] };
  const 월매출 = Math.round(TOTAL > 0 ? TOTAL : FC + PT);
  for (const k of Object.keys(종목신규리뉴)) {
    종목신규리뉴[k].신규 = Math.round(종목신규리뉴[k].신규);
    종목신규리뉴[k].리뉴 = Math.round(종목신규리뉴[k].리뉴);
  }
  for (const k of Object.keys(종목별)) 종목별[k] = Math.round(종목별[k]);

  return {
    data: {
      양식: 'ok',
      시트: sn,
      월매출,
      FC: Math.round(FC),
      PT: Math.round(PT),
      종목별,
      종목신규리뉴,
      결제수단: {},
      신규: Math.round(신규),
      리뉴: Math.round(리뉴),
      인원,
      미수금: 미수금 != null ? Math.round(미수금) : null,
      일별: [],
    },
    warnings: [],
  };
}

// (C) '(자동)매출현황' 일별 그리드 파서 (FC 종목별 신규/리뉴 × 일자)
// 종목(헬스/올패스/필라테스/골프/GX) × 결제(기타/사계/카드) × 유형(신규/리뉴/기간변경/부가상품)
// PT는 이 시트에 없어 FC(회원권) 매출만 산출한다.
function excelDay(serial: number): number {
  const dt = new Date(Math.round((serial - 25569) * 86400000));
  return dt.getUTCDate();
}
function parseWorklogAuto(wb: XLSX.WorkBook): ParseResult {
  const sn = wb.SheetNames.find((s) => squash(s).includes('매출현황'));
  if (!sn) return { data: { 양식: '불일치', 사유: '매출현황 시트 없음' }, warnings: [] };
  const ws = wb.Sheets[sn];
  if (!ws || !ws['!ref']) return { data: { 양식: '불일치', 사유: '빈 시트' }, warnings: [] };
  const rg = XLSX.utils.decode_range(ws['!ref']);
  const maxCol = Math.min(rg.e.c + 1, 130);
  const maxRow = Math.min(rg.e.r + 1, 60);
  const TYPES = new Set(['신규', '리뉴', '기간변경', '등급변경', '부가상품']);

  // 3행=종목, 5행=유형. 그리드 컬럼과 카테고리 매핑
  let curCat = '';
  const grid: { c: number; type: string; cat: string }[] = [];
  for (let c = 4; c <= maxCol; c++) {
    const r3 = String(at(ws, 3, c) ?? '').trim();
    if (r3 && r3 !== '매출일' && r3 !== '주차표시') curCat = r3;
    const r5 = squash(at(ws, 5, c));
    if (TYPES.has(r5)) grid.push({ c, type: r5 === '등급변경' ? '기간변경' : r5, cat: curCat });
  }
  if (grid.length === 0) return { data: { 양식: '불일치', 사유: '매출 그리드 없음' }, warnings: [] };

  const 종목별: Record<string, number> = {};
  const 종목신규리뉴: Record<string, { 신규: number; 리뉴: number }> = {};
  let 신규 = 0, 리뉴 = 0, 월매출 = 0;
  const dayMap = new Map<number, number>();

  for (let r = 6; r <= maxRow; r++) {
    const dateV = at(ws, r, 3); // C=매출일
    if (typeof dateV !== 'number' || dateV < 40000) continue; // 날짜 행만 (합계행 제외)
    let rowTotal = 0;
    for (const g of grid) {
      const v = num(at(ws, r, g.c));
      if (!v) continue;
      rowTotal += v;
      종목별[g.cat] = (종목별[g.cat] || 0) + v;
      if (g.type === '신규') { 신규 += v; (종목신규리뉴[g.cat] ||= { 신규: 0, 리뉴: 0 }).신규 += v; }
      else if (g.type === '리뉴') { 리뉴 += v; (종목신규리뉴[g.cat] ||= { 신규: 0, 리뉴: 0 }).리뉴 += v; }
    }
    월매출 += rowTotal;
    const d = excelDay(dateV);
    if (d >= 1 && d <= 31) dayMap.set(d, (dayMap.get(d) || 0) + rowTotal);
  }

  if (월매출 <= 0) return { data: { 양식: '불일치', 사유: 'FC 매출 없음' }, warnings: [] };
  const 일별: number[] = [];
  for (let d = 1; d <= 31; d++) 일별.push(Math.round(dayMap.get(d) || 0));
  for (const k of Object.keys(종목별)) 종목별[k] = Math.round(종목별[k]);
  for (const k of Object.keys(종목신규리뉴)) {
    종목신규리뉴[k].신규 = Math.round(종목신규리뉴[k].신규);
    종목신규리뉴[k].리뉴 = Math.round(종목신규리뉴[k].리뉴);
  }

  return {
    data: {
      양식: 'ok', 시트: sn, 범위: 'FC', // PT 미포함(별도 시트)
      월매출: Math.round(월매출), FC: Math.round(월매출), PT: null,
      종목별, 종목신규리뉴, 결제수단: {},
      신규: Math.round(신규), 리뉴: Math.round(리뉴),
      일별,
    },
    warnings: [],
  };
}

// ================= 라우터 =================
export const PARSABLE_TYPES = ['지출내역서', '환불 리스트', '미수금 관리 내역', '정산표', '업무일지'] as const;

/** 파일 종류에 맞는 파서를 실행. 지원하지 않는 종류면 null. */
export function parseByFileType(fileType: string, buf: Buffer): ParseResult | null {
  switch (fileType) {
    case '지출내역서': return parseExpense(buf);
    case '환불 리스트': return parseRefund(buf);
    case '미수금 관리 내역': return parseReceivable(buf);
    case '정산표': return parseSettlement(buf);
    case '업무일지': return parseWorklogSales(buf);
    default: return null;
  }
}

/**
 * 파일 간 교차검증.
 *
 * 주의: "지출총액 − 수익분배금 = 통장지출액"은 지점마다 현금지출·시점 차이로
 * 정확히 맞지 않는다(실측 결과 대부분 불일치). 따라서 경고로 띄우지 않고,
 * 차이 금액을 참고 정보(대시보드 표시용)로만 계산해 둔다.
 */
export function crossValidate(_analysis: any): ParseWarning[] {
  return [];
}

/** 지출총액 − 수익분배금 과 통장지출액의 차이 (참고용, 경고 아님) */
export function expenseBankDiff(analysis: any): number | null {
  const expense = analysis?.['지출내역서'];
  const settlement = analysis?.['정산표'];
  if (!expense || !settlement) return null;
  const profitShare = expense.대분류별?.['수익분배금'] || 0;
  const adjusted = (expense.총액 || 0) - profitShare;
  return Math.round(adjusted - (settlement.통장지출액 || 0));
}
