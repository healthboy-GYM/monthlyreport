'use client';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  Bot,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  FileDown,
  FileSpreadsheet,
  FolderSync,
  Home,
  Info,
  KeyRound,
  LineChart,
  ListChecks,
  Lock,
  MailQuestion,
  MessageSquareWarning,
  RefreshCw,
  Search,
  Send,
  Settings,
  Sparkles,
  TrendingUp,
  Trash2,
  Unlock,
  Upload,
  Users,
} from 'lucide-react';

/* ---------------------------------------------------------------- */
/* 작은 도우미 컴포넌트들 (가독성을 위해 이 파일 안에서만 사용)          */
/* ---------------------------------------------------------------- */

// 번호가 매겨진 단계
function Step({ n, title, children }: { n: number; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <div className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
        {n}
      </div>
      <div className="pt-0.5">
        <p className="font-semibold">{title}</p>
        {children && <div className="mt-1 text-sm text-muted-foreground">{children}</div>}
      </div>
    </div>
  );
}

// 색상 강조 안내 박스
type CalloutTone = 'info' | 'tip' | 'warn' | 'danger';
const calloutStyles: Record<CalloutTone, { box: string; icon: string }> = {
  info: { box: 'bg-blue-50 border-blue-200 dark:bg-blue-950/40 dark:border-blue-900', icon: 'text-blue-600 dark:text-blue-400' },
  tip: { box: 'bg-emerald-50 border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-900', icon: 'text-emerald-600 dark:text-emerald-400' },
  warn: { box: 'bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:border-amber-900', icon: 'text-amber-600 dark:text-amber-400' },
  danger: { box: 'bg-red-50 border-red-200 dark:bg-red-950/40 dark:border-red-900', icon: 'text-red-600 dark:text-red-400' },
};
function Callout({ tone = 'info', title, children }: { tone?: CalloutTone; title?: string; children: React.ReactNode }) {
  const s = calloutStyles[tone];
  const Icon = tone === 'danger' ? AlertTriangle : tone === 'warn' ? AlertCircle : tone === 'tip' ? Sparkles : Info;
  return (
    <div className={cn('flex gap-3 rounded-lg border p-3', s.box)}>
      <Icon className={cn('h-5 w-5 flex-none', s.icon)} />
      <div className="text-sm">
        {title && <p className="font-semibold">{title}</p>}
        <div className={cn(title && 'mt-0.5', 'text-muted-foreground')}>{children}</div>
      </div>
    </div>
  );
}

// 메뉴/버튼 이름을 본문 속에서 강조
function UI({ children }: { children: React.ReactNode }) {
  return <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.85em] font-medium text-foreground">{children}</span>;
}

// 아코디언 항목 트리거(아이콘 + 제목)
function ItemTrigger({ icon: Icon, children }: { icon: any; children: React.ReactNode }) {
  return (
    <AccordionTrigger className="text-base font-semibold hover:no-underline">
      <span className="flex items-center gap-2.5">
        <Icon className="h-5 w-5 text-primary" />
        {children}
      </span>
    </AccordionTrigger>
  );
}

function H4({ children }: { children: React.ReactNode }) {
  return <h4 className="mt-4 mb-1 font-semibold">{children}</h4>;
}

/* ---------------------------------------------------------------- */
/* 페이지                                                            */
/* ---------------------------------------------------------------- */

export default function GuidePage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8 pb-16">
      {/* 헤더 */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight">사용 가이드</h2>
        <p className="mt-1 text-muted-foreground">
          헬스보이짐 월간 보고 자동화 시스템을 처음 쓰는 분도 쉽게 따라올 수 있도록 정리했습니다.
          궁금한 항목을 눌러 펼쳐 보세요.
        </p>
      </div>

      {/* 한 달 업무 흐름 (항상 보이는 개요) */}
      <Card className="border-primary/20 bg-primary/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <CalendarClock className="h-5 w-5 text-primary" />한눈에 보는 한 달 흐름
          </CardTitle>
          <CardDescription>매달 이 순서로 진행됩니다. 대부분은 시스템이 자동으로 처리해요.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <Step n={1} title="이번 달 제출 시작">
            매월 초, 대시보드에서 <UI>이번달 제출 시작</UI> 버튼을 한 번 누르면 모든 지점에 제출 요청과 시작 알림톡이 나갑니다.
          </Step>
          <Step n={2} title="지점이 자료 제출">
            각 지점은 <UI>제출 페이지</UI>에서 7종 서류를 올립니다. 마감은 <b>매월 17일</b>입니다.
          </Step>
          <Step n={3} title="자동 분석 · 알림">
            올라온 엑셀은 자동으로 읽혀 합계·경고가 계산되고, 미제출 지점에는 마감 전후로 알림톡이 자동 발송됩니다.
          </Step>
          <Step n={4} title="확인 · 잠금">
            관리자는 대시보드에서 경고가 있는 지점만 확인하고, 검토가 끝나면 제출을 <UI>잠금</UI> 처리합니다.
          </Step>
          <Step n={5} title="분석 · 정산">
            <UI>재무 분석</UI>·<UI>매출 분석</UI>·<UI>주주 정산</UI> 페이지에서 월별 실적과 정산 금액을 확인합니다.
          </Step>
          <Step n={6} title="자동 보관">
            잠긴 제출물은 Google Drive에 자동 백업되어 안전하게 보관됩니다.
          </Step>
        </CardContent>
      </Card>

      <Callout tone="tip" title="이 가이드를 읽는 방법">
        아래 항목들은 접혀 있습니다. 제목을 클릭하면 자세한 설명이 열립니다.
        본사 관리자용 기능이 먼저 나오고, 마지막에 <b>지점 담당자를 위한 제출 방법</b>과 <b>자주 묻는 질문</b>이 있습니다.
      </Callout>

      {/* 상세 가이드 */}
      <Accordion type="single" collapsible className="w-full">
        {/* 1. 대시보드 홈 */}
        <AccordionItem value="dashboard">
          <ItemTrigger icon={Home}>대시보드 홈 — 제출 현황 한눈에 보기</ItemTrigger>
          <AccordionContent className="space-y-4 pt-2">
            <p className="text-muted-foreground">
              로그인하면 가장 먼저 보이는 화면입니다. 이번 달 어느 지점이 냈고, 누가 안 냈는지 바로 파악할 수 있습니다.
            </p>

            <H4>상단 통계 카드</H4>
            <p className="text-sm text-muted-foreground">
              전체 지점 수와 <Badge variant="outline" className="border-green-300 text-green-700">기한내</Badge>{' '}
              <Badge variant="outline" className="border-red-300 text-red-700">지각</Badge>{' '}
              <Badge variant="outline" className="border-amber-300 text-amber-700">부분제출</Badge>{' '}
              <Badge variant="outline">미제출</Badge> 지점 수가 카드로 표시됩니다.
              <b> 카드를 클릭하면 아래 표가 그 상태의 지점만 보여주도록 걸러집니다.</b>
            </p>

            <H4>가운데 3개 위젯</H4>
            <ul className="list-inside list-disc space-y-1.5 pl-1 text-sm text-muted-foreground">
              <li><b>마감 카운트다운</b>: 이번 달 마감(17일)까지 남은 시간을 보여줍니다.</li>
              <li><b>제출 도넛 차트</b>: 완료 / 부분 / 미제출 비율을 그림으로 보여줍니다.</li>
              <li><b>미제출 지점 목록</b>: 아직 안 낸 지점을 바로 확인하고, 이름을 클릭하면 표에서 해당 지점으로 이동합니다.</li>
            </ul>

            <H4>주요 버튼</H4>
            <div className="space-y-2 text-sm">
              <p className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center rounded-md bg-primary px-2 py-1 text-xs font-medium text-primary-foreground"><MailQuestion className="mr-1 h-3.5 w-3.5" />이번달 제출 시작</span>
                <span className="text-muted-foreground">매월 초 한 번 눌러 제출 절차를 엽니다. 월 중 새 지점이 생겨 다시 눌러도, 이미 시작된 지점은 그대로 두고 <b>누락된 지점만</b> 추가됩니다.</span>
              </p>
              <p className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center rounded-md border px-2 py-1 text-xs font-medium"><Download className="mr-1 h-3.5 w-3.5" />CSV 다운로드</span>
                <span className="text-muted-foreground">현재 표에 보이는 제출 현황을 엑셀(CSV) 파일로 내려받습니다. Drive 링크까지 포함됩니다.</span>
              </p>
              <p className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center rounded-md border px-2 py-1 text-xs font-medium"><Search className="mr-1 h-3.5 w-3.5" />월 선택 · 지점 검색</span>
                <span className="text-muted-foreground">지난달 현황을 보려면 월을 바꾸고, 특정 지점만 찾으려면 검색창에 지점명을 입력합니다.</span>
              </p>
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* 2. 제출 현황 표 */}
        <AccordionItem value="table">
          <ItemTrigger icon={ListChecks}>제출 현황 표 다루기 — 상태 확인과 액션</ItemTrigger>
          <AccordionContent className="space-y-4 pt-2">
            <p className="text-muted-foreground">
              화면 아래쪽 표에는 지점별 제출 상태가 한 줄씩 나옵니다. 왼쪽의 <ChevronRight className="inline h-4 w-4" /> 화살표나 지점 행을 누르면
              그 지점이 낸 파일과 자동 분석 결과가 펼쳐집니다.
            </p>

            <H4>제출 상태 배지</H4>
            <ul className="list-inside list-disc space-y-1.5 pl-1 text-sm text-muted-foreground">
              <li><Badge variant="outline" className="border-green-300 text-green-700">완료</Badge> 필수 7종을 모두 규정 개수만큼 제출한 상태</li>
              <li><Badge variant="outline" className="border-amber-300 text-amber-700">부분제출</Badge> 일부만 올라온 상태 (개수가 부족한 항목이 있음)</li>
              <li><Badge variant="outline">미제출</Badge> 아직 아무것도 올리지 않은 상태</li>
            </ul>

            <H4>마감 상태 배지</H4>
            <ul className="list-inside list-disc space-y-1.5 pl-1 text-sm text-muted-foreground">
              <li><Badge variant="outline" className="border-green-300 text-green-700"><CheckCircle2 className="mr-1 h-3 w-3" />기한내</Badge> 마감일 안에 완료</li>
              <li><Badge variant="outline" className="border-red-300 text-red-700"><Clock className="mr-1 h-3 w-3" />D+3 지각</Badge> 마감 후 완료 (숫자는 며칠 늦었는지)</li>
              <li><Badge variant="outline" className="border-orange-300 text-orange-700"><AlertCircle className="mr-1 h-3 w-3" />부분 지각</Badge> 마감을 넘겼고 아직 일부만 제출</li>
            </ul>

            <H4>잠금 · 동기화 상태</H4>
            <ul className="list-inside list-disc space-y-1.5 pl-1 text-sm text-muted-foreground">
              <li><Badge variant="outline"><Lock className="mr-1 h-3 w-3" />잠김</Badge> 검토가 끝나 지점이 더 이상 수정할 수 없는 상태</li>
              <li><Badge variant="outline" className="border-green-300 text-green-700"><Unlock className="mr-1 h-3 w-3" />열림</Badge> 지점이 아직 수정·추가할 수 있는 상태</li>
              <li><Badge variant="outline" className="border-green-300 text-green-700">연동완료</Badge> / <Badge variant="outline" className="border-yellow-300 text-yellow-700">연동중</Badge> / <Badge variant="outline" className="border-red-300 text-red-700">연동실패</Badge> — 잠근 뒤 Google Drive 백업 진행 상태입니다.</li>
            </ul>

            <H4>지점 행의 <span className="font-mono">⋯</span> 액션 메뉴</H4>
            <div className="space-y-2 text-sm text-muted-foreground">
              <p className="flex items-start gap-2"><MessageSquareWarning className="mt-0.5 h-4 w-4 flex-none text-primary" /><span><b>수동 알림톡 발송</b> — 이 지점 한 곳에만 독려 메시지를 보냅니다.</span></p>
              <p className="flex items-start gap-2"><Lock className="mt-0.5 h-4 w-4 flex-none text-primary" /><span><b>제출 잠금</b> — 검토가 끝난 제출을 잠급니다. 잠그면 Drive 백업이 시작됩니다.</span></p>
              <p className="flex items-start gap-2"><Unlock className="mt-0.5 h-4 w-4 flex-none text-primary" /><span><b>잠금 해제</b> — 지점이 다시 수정할 수 있게 엽니다. (기록에 남습니다)</span></p>
              <p className="flex items-start gap-2"><Trash2 className="mt-0.5 h-4 w-4 flex-none text-destructive" /><span><b>제출 초기화</b> — 그 달 제출 파일과 기록을 모두 지웁니다. <b>마스터 계정만</b> 가능하며 되돌릴 수 없습니다.</span></p>
            </div>

            <H4>펼친 화면 안에서</H4>
            <ul className="list-inside list-disc space-y-1.5 pl-1 text-sm text-muted-foreground">
              <li>항목마다 <span className="font-mono">2 / 2+</span> 처럼 <b>제출 개수 / 필요 개수</b>가 표시됩니다 (예: 급여대장 3개, 정산표 1개).</li>
              <li>각 파일은 <b>다운로드</b> 또는 <b>Drive</b> 링크로 열 수 있고, 열림 상태에서는 <Trash2 className="inline h-3.5 w-3.5 text-destructive" /> 로 개별 파일을 지울 수 있습니다.</li>
              <li>맨 아래 <span className="inline-flex items-center rounded border px-1.5 py-0.5 text-xs"><FileDown className="mr-1 h-3 w-3" />전체 파일 다운로드</span> 로 그 지점 파일을 한꺼번에 새 탭으로 엽니다.</li>
            </ul>
            <Callout tone="warn" title="팝업 차단 안내">
              전체 파일 다운로드는 파일마다 새 탭을 엽니다. 안 열리면 브라우저 주소창의 <b>팝업 차단 허용</b>을 눌러주세요.
            </Callout>

            <Callout tone="tip" title="여러 지점에 한 번에 알림 보내기">
              표 왼쪽 체크박스로 지점을 여러 개 고르면 아래에 <UI>알림톡 일괄 발송</UI> 버튼이 나타납니다.
              <UI>미제출만 선택</UI> 버튼으로 안 낸 지점만 한 번에 고를 수도 있습니다.
            </Callout>
          </AccordionContent>
        </AccordionItem>

        {/* 3. 자동 분석 & 검증 경고 */}
        <AccordionItem value="autoparse">
          <ItemTrigger icon={FileSpreadsheet}>자동 엑셀 분석 · 검증 경고 이해하기</ItemTrigger>
          <AccordionContent className="space-y-4 pt-2">
            <p className="text-muted-foreground">
              지점이 정산표·지출내역서·미수금·환불 엑셀을 올리면, 시스템이 <b>자동으로 파일을 읽어</b> 매출·지출·미수금 같은 합계를 뽑아냅니다.
              담당자가 80개 파일을 일일이 열어보지 않아도, <b>문제 있는 지점만</b> 골라 볼 수 있게 하는 것이 핵심입니다.
            </p>

            <H4>어디서 보나요?</H4>
            <p className="text-sm text-muted-foreground">
              제출 현황 표에서 지점 행을 펼치면 파일 목록 아래에 <b>재무 요약</b>과 <b>검증 경고</b>가 함께 나옵니다.
            </p>

            <H4>검증 경고의 두 단계</H4>
            <ul className="list-inside list-disc space-y-1.5 pl-1 text-sm text-muted-foreground">
              <li><Badge variant="outline" className="border-red-300 text-red-700">오류</Badge> 통장에 찍힌 실제 지출과 지출내역서 합계가 안 맞는 등 <b>꼭 확인해야 하는</b> 문제</li>
              <li><Badge variant="outline" className="border-amber-300 text-amber-700">주의</Badge> 값이 비었거나 형식이 조금 다른, <b>가볍게 확인하면 되는</b> 사항</li>
            </ul>
            <Callout tone="info" title="경고가 없으면?">
              경고가 없는 지점은 숫자가 서로 잘 맞는다는 뜻입니다. 안심하고 넘어가고, <b>경고가 뜬 지점만</b> 원본을 열어 확인하세요.
            </Callout>
            <Callout tone="warn" title="양식을 바꾸면 분석이 어려워요">
              자동 분석은 표준 양식을 기준으로 값을 찾습니다. 지점이 셀 위치나 항목명을 크게 바꾸면 값을 못 읽어 경고가 뜰 수 있으니,
              가능하면 <b>제공된 양식 그대로</b> 사용하도록 안내해 주세요.
            </Callout>
          </AccordionContent>
        </AccordionItem>

        {/* 4. AI 재무 요약 */}
        <AccordionItem value="ai">
          <ItemTrigger icon={Bot}>AI 재무 요약 사용하기</ItemTrigger>
          <AccordionContent className="space-y-4 pt-2">
            <p className="text-muted-foreground">
              숫자만으로 감이 안 올 때, AI가 지점의 재무 내용을 <b>3~5줄로 요약</b>해 줍니다.
            </p>
            <div className="space-y-3">
              <Step n={1} title="지점 행 펼치기">제출 현황 표에서 원하는 지점 행을 클릭해 상세를 엽니다.</Step>
              <Step n={2} title="AI 분석 실행">
                <b>AI 재무 요약</b> 섹션의{' '}
                <span className="inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium"><Bot className="mr-1 h-3.5 w-3.5" />AI 분석 실행</span>{' '}
                버튼을 누릅니다.
              </Step>
              <Step n={3} title="결과 확인">
                잠시 후 총지출, 주요 지출 항목, 전월 대비 변화, 미수금, 눈에 띄는 이상 항목이 요약되어 표시됩니다.
              </Step>
            </div>
            <Callout tone="info">AI 요약은 참고용입니다. 중요한 판단은 원본 파일과 검증 경고를 함께 확인해 주세요.</Callout>
          </AccordionContent>
        </AccordionItem>

        {/* 5. 재무 분석 */}
        <AccordionItem value="finance">
          <ItemTrigger icon={LineChart}>재무 분석 페이지 — 지점별 수익 보기</ItemTrigger>
          <AccordionContent className="space-y-4 pt-2">
            <p className="text-muted-foreground">
              왼쪽 메뉴 <UI>재무 분석</UI>에서 선택한 달의 전 지점 재무를 한 화면에 모아 봅니다.
            </p>
            <H4>무엇을 볼 수 있나요</H4>
            <ul className="list-inside list-disc space-y-1.5 pl-1 text-sm text-muted-foreground">
              <li>전체 <b>총매출 · 총영업이익 · 평균 이익률 · 총미수금</b> 요약과, 전월 대비 증감(<span className="text-emerald-600">▲</span>/<span className="text-red-600">▼</span>).</li>
              <li>지점별 <b>매출 · 영업이익 · 이익률 · 미수금</b> 표. 검색과 정렬이 되고, 행을 펼치면 상세가 열립니다.</li>
              <li><b>주목 지점</b> — 영업적자 등 눈여겨볼 지점을 자동으로 골라 보여줍니다.</li>
              <li><b>이익률 순위</b>(상위·하위)와 <b>마케팅 비용 추이</b>(최근 6개월, 채널·지점별).</li>
              <li>표 상단에 실제 <b>정산기간</b>이 표시됩니다.</li>
            </ul>
            <H4>재분석 버튼</H4>
            <p className="flex flex-wrap items-center gap-1.5 text-sm">
              <span className="inline-flex items-center rounded-md border px-2 py-1 text-xs font-medium"><RefreshCw className="mr-1 h-3.5 w-3.5" />재분석</span>
              <span className="text-muted-foreground">분석 규칙이 개선됐거나 값이 이상해 보일 때 누르면, 그 달 전체 지점의 엑셀을 <b>다시 읽어</b> 최신 기준으로 계산합니다.</span>
            </p>
            <Callout tone="info">‘근사’로 표시된 값은 통장 입·출금 기준으로 계산한 추정치입니다. 정확한 확정 금액은 정산표 원본을 확인하세요.</Callout>
          </AccordionContent>
        </AccordionItem>

        {/* 6. 매출 분석 */}
        <AccordionItem value="sales">
          <ItemTrigger icon={TrendingUp}>매출 분석 페이지 — 매출 패턴 보기</ItemTrigger>
          <AccordionContent className="space-y-4 pt-2">
            <p className="text-muted-foreground">
              왼쪽 메뉴 <UI>매출 분석</UI>에서는 업무일지의 매출 데이터를 바탕으로 지점별 매출을 자세히 볼 수 있습니다.
            </p>
            <ul className="list-inside list-disc space-y-1.5 pl-1 text-sm text-muted-foreground">
              <li>지점별 월 매출과 <b>전월 대비 증감</b>.</li>
              <li>행을 펼치면 <b>일별 매출 추이</b>(주말은 주황색), <b>종목별 매출</b>, <b>결제수단</b> 비중을 볼 수 있습니다.</li>
              <li><b>신규 / 리뉴</b> 회원 매출과 종목별 신규·리뉴 구성.</li>
              <li><b>주중 · 주말 평균</b> 매출 패턴.</li>
            </ul>
            <Callout tone="info">일별·종목별 상세는 해당 정보가 담긴 업무일지 양식을 제출한 지점에서만 표시됩니다.</Callout>
          </AccordionContent>
        </AccordionItem>

        {/* 7. 주주 정산 */}
        <AccordionItem value="shareholders">
          <ItemTrigger icon={Users}>주주 정산 페이지 — 주주별 지급액 보기</ItemTrigger>
          <AccordionContent className="space-y-4 pt-2">
            <p className="text-muted-foreground">
              왼쪽 메뉴 <UI>주주 정산</UI>에서는 각 지점 정산 자료를 모아 <b>주주 한 명이 여러 지점에서 받을 금액</b>을 합산해 보여줍니다.
            </p>
            <ul className="list-inside list-disc space-y-1.5 pl-1 text-sm text-muted-foreground">
              <li>주주별 <b>총 정산액</b>과 참여 <b>지점 수</b>를 표로 확인.</li>
              <li>정렬·검색으로 특정 주주를 빠르게 찾기.</li>
              <li>주주 <b>이름을 클릭</b>하면 그 주주의 <b>지점별 상세 금액</b>이 팝업으로 열립니다.</li>
            </ul>
          </AccordionContent>
        </AccordionItem>

        {/* 8. 알림톡 */}
        <AccordionItem value="alimtalk">
          <ItemTrigger icon={Bell}>알림톡 보내기 — 자동 · 수동 · 일괄</ItemTrigger>
          <AccordionContent className="space-y-4 pt-2">
            <H4>자동 발송 (시스템이 알아서)</H4>
            <ul className="list-inside list-disc space-y-1.5 pl-1 text-sm text-muted-foreground">
              <li><b>제출 시작</b>: <UI>이번달 제출 시작</UI>을 누르면 전 지점에 시작 안내가 나갑니다.</li>
              <li><b>마감 전 독려</b>: 마감이 다가오면 아직 못 낸 지점에 리마인더가 자동 발송됩니다.</li>
              <li><b>마감 초과 알림</b>: 마감 다음 날, 미제출 지점에 초과 안내가 나갑니다.</li>
            </ul>
            <H4>직접 보내기</H4>
            <div className="space-y-2 text-sm text-muted-foreground">
              <p className="flex items-start gap-2"><MessageSquareWarning className="mt-0.5 h-4 w-4 flex-none text-primary" /><span><b>수동 알림톡</b> — 표에서 지점의 <span className="font-mono">⋯</span> 메뉴 → 수동 알림톡 발송으로 한 곳에만 보냅니다.</span></p>
              <p className="flex items-start gap-2"><Send className="mt-0.5 h-4 w-4 flex-none text-primary" /><span><b>일괄 발송</b> — 표에서 여러 지점을 체크한 뒤 <UI>알림톡 일괄 발송</UI>으로 한 번에 보냅니다.</span></p>
            </div>
            <Callout tone="info" title="메시지 내용을 바꾸려면">
              알림톡 문구(템플릿)는 <UI>계정 및 설정 → 알림톡</UI> 탭에서 관리합니다. 아래 ‘계정 및 설정’ 항목을 참고하세요.
            </Callout>
          </AccordionContent>
        </AccordionItem>

        {/* 9. 지점 관리 */}
        <AccordionItem value="branches">
          <ItemTrigger icon={Building2}>지점 관리 <Badge variant="secondary" className="ml-1">마스터 전용</Badge></ItemTrigger>
          <AccordionContent className="space-y-4 pt-2">
            <p className="text-muted-foreground">
              왼쪽 메뉴 <UI>지점 관리</UI>에서 지점을 추가·수정·삭제합니다. (마스터 계정에서만 메뉴가 보입니다)
            </p>
            <ul className="list-inside list-disc space-y-1.5 pl-1 text-sm text-muted-foreground">
              <li>지점을 하나씩 추가하거나, 지역·연락처·활성 여부를 수정할 수 있습니다.</li>
              <li><b>비활성</b> 지점은 제출 대상과 통계에서 자동으로 제외됩니다.</li>
            </ul>
            <H4>대량 등록 / 수정</H4>
            <p className="text-sm text-muted-foreground">
              여러 지점을 한 번에 등록할 때는 <UI>대량 등록/수정</UI>을 사용합니다. 한 줄에 한 지점씩, 아래 형식으로 입력하세요.
            </p>
            <pre className="overflow-x-auto rounded-md border bg-muted p-3 text-xs">지점명,지역,연락처
헬스보이짐 강남점,서울,01012345678
헬스보이짐 수원점,경기,01098765432</pre>
          </AccordionContent>
        </AccordionItem>

        {/* 10. 계정 및 설정 */}
        <AccordionItem value="settings">
          <ItemTrigger icon={Settings}>계정 및 설정</ItemTrigger>
          <AccordionContent className="space-y-4 pt-2">
            <p className="text-muted-foreground">
              왼쪽 메뉴 <UI>계정 및 설정</UI>에는 탭이 나뉘어 있습니다. 비밀번호 변경은 모든 관리자가, 나머지는 마스터 계정이 사용합니다.
            </p>
            <ul className="list-inside list-disc space-y-2 pl-1 text-sm text-muted-foreground">
              <li><b>계정</b> — 관리자 계정 추가·비활성화(마스터), 내 <KeyRound className="inline h-3.5 w-3.5" /> 비밀번호 변경(모두).</li>
              <li><b>알림톡</b> — 알림톡 문구(템플릿)를 등록·수정·삭제합니다.</li>
              <li><b>발송 통계</b> — 지금까지 보낸 알림톡 내역과 성공/실패 통계, 남은 발송 건수를 확인합니다.</li>
              <li><b>서버</b> — 시스템 서버의 외부 IP를 확인합니다(알림톡 업체에 IP 등록이 필요할 때 사용).</li>
            </ul>
            <Callout tone="warn" title="비밀번호·계정 관련 주의">
              비밀번호, 계좌·카드번호 같은 민감 정보는 어디에도 다른 사람과 공유하지 마세요. 관리자 계정 추가는 마스터 계정에서만 가능합니다.
            </Callout>
          </AccordionContent>
        </AccordionItem>

        {/* 11. 지점 담당자용 제출 방법 */}
        <AccordionItem value="submit">
          <ItemTrigger icon={Upload}>[지점 담당자용] 자료 제출하는 방법</ItemTrigger>
          <AccordionContent className="space-y-4 pt-2">
            <Callout tone="info">
              이 부분은 <b>각 지점 담당자</b>에게 안내해 주세요. 로그인 없이 <UI>제출 페이지</UI> 링크만 있으면 됩니다.
            </Callout>
            <div className="space-y-3">
              <Step n={1} title="지점과 제출 월 선택">제출 페이지 상단에서 우리 지점과 해당 월을 고릅니다.</Step>
              <Step n={2} title="제출자 성함 입력">누가 제출했는지 알 수 있도록 담당자 성함을 입력합니다.</Step>
              <Step n={3} title="파일 업로드">
                항목별 카드에 파일을 올립니다. 필요 개수(예: 급여대장 3개)가 표시되며, 카드 오른쪽 위{' '}
                <FileDown className="inline h-4 w-4" /> 아이콘으로 <b>양식을 내려받을 수</b> 있습니다.
              </Step>
              <Step n={4} title="최종 제출하기">
                모든 항목을 올린 뒤 <UI>최종 제출하기</UI>를 누릅니다. 제출하면 잠기며, 수정이 필요하면 본사에 잠금 해제를 요청하세요.
              </Step>
            </div>
            <H4>제출할 때 팁</H4>
            <ul className="list-inside list-disc space-y-1.5 pl-1 text-sm text-muted-foreground">
              <li><b>파일명에 항목 이름</b>을 넣어주세요 (예: ‘업무일지’, ‘정산표’). 자동 분석이 정확해집니다.</li>
              <li>급여대장·업무일지는 <b>비밀번호(암호)를 풀어서</b> 올려주세요. 잠긴 파일은 열리지 않습니다.</li>
              <li>가능하면 <b>제공된 양식 그대로</b> 작성해 주세요. 형식을 크게 바꾸면 값이 잘못 읽힐 수 있습니다.</li>
              <li>자세한 작성법은 제출 페이지 상단의 <b>노션 안내 링크</b>에서 확인할 수 있습니다.</li>
            </ul>
          </AccordionContent>
        </AccordionItem>

        {/* 12. FAQ */}
        <AccordionItem value="faq">
          <ItemTrigger icon={Info}>자주 묻는 질문 (FAQ)</ItemTrigger>
          <AccordionContent className="space-y-4 pt-2 text-sm">
            <div>
              <p className="font-semibold">Q. 지점이 이미 제출했는데 파일을 잘못 올렸대요.</p>
              <p className="text-muted-foreground">제출 상태가 <b>잠김</b>이면 표의 <span className="font-mono">⋯</span> 메뉴에서 <b>잠금 해제</b>를 해주세요. 지점이 다시 수정할 수 있습니다.</p>
            </div>
            <Separator />
            <div>
              <p className="font-semibold">Q. 월 중에 새 지점이 문을 열었어요.</p>
              <p className="text-muted-foreground">지점 관리에서 지점을 추가한 뒤, 대시보드에서 <UI>이번달 제출 시작</UI>을 다시 누르면 새 지점만 제출 대상에 더해집니다.</p>
            </div>
            <Separator />
            <div>
              <p className="font-semibold">Q. ‘연동실패’라고 떠요.</p>
              <p className="text-muted-foreground">Google Drive 백업이 실패한 경우입니다. 해당 지점을 <b>잠금 해제했다가 다시 잠그면</b> 백업이 자동으로 다시 시도됩니다.</p>
            </div>
            <Separator />
            <div>
              <p className="font-semibold">Q. 재무 분석 숫자가 이상해요.</p>
              <p className="text-muted-foreground">재무 분석 페이지의 <UI>재분석</UI> 버튼을 눌러 그 달 데이터를 다시 계산해 보세요. 그래도 이상하면 해당 지점의 정산표 원본과 <b>검증 경고</b>를 확인하세요.</p>
            </div>
            <Separator />
            <div>
              <p className="font-semibold">Q. 알림톡 문구를 바꾸고 싶어요.</p>
              <p className="text-muted-foreground"><UI>계정 및 설정 → 알림톡</UI> 탭에서 템플릿을 수정할 수 있습니다. (마스터 계정)</p>
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* 13. 용어 사전 */}
        <AccordionItem value="glossary">
          <ItemTrigger icon={FolderSync}>용어 사전</ItemTrigger>
          <AccordionContent className="space-y-2.5 pt-2 text-sm">
            <p><b>제출 상태</b> — 완료 / 부분제출 / 미제출. 필요한 서류를 모두 냈는지를 나타냅니다.</p>
            <p><b>마감 상태</b> — 기한내 / 지각 / 부분 지각 / 미제출. 마감(17일) 기준으로 언제 냈는지를 나타냅니다.</p>
            <p><b>잠금</b> — 검토가 끝난 제출을 고정하는 것. 잠그면 지점이 수정할 수 없고 Drive 백업이 시작됩니다.</p>
            <p><b>동기화(연동)</b> — 잠긴 파일을 Google Drive에 자동 백업하는 과정입니다.</p>
            <p><b>검증 경고</b> — 자동 분석이 발견한 이상. <b>오류</b>는 꼭 확인, <b>주의</b>는 참고용입니다.</p>
            <p><b>영업이익(근사)</b> — 통장 입·출금 기준으로 계산한 추정 수익입니다. 확정치는 정산표를 확인하세요.</p>
            <p><b>재분석</b> — 제출된 엑셀을 최신 기준으로 다시 읽어 합계·경고를 새로 계산하는 기능입니다.</p>
            <p><b>마스터 계정</b> — 지점·관리자·설정까지 관리할 수 있는 최고 권한 계정입니다.</p>
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      <p className="pt-2 text-center text-sm text-muted-foreground">
        더 궁금한 점이 있으면 본사 관리자에게 문의해 주세요.
      </p>
    </div>
  );
}
