'use client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Terminal, Bot, Settings, Home, MessageSquareWarning, Users, ChevronRight, MoreHorizontal, AlertTriangle } from "lucide-react";
import React from "react";
import { Badge } from "@/components/ui/badge";

export default function GuidePage() {
  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">관리자 시스템 사용 가이드</h2>
        <p className="text-muted-foreground">
          헬스보이짐 보고서 자동화 시스템의 주요 기능을 안내합니다.
        </p>
      </div>

      <Accordion type="single" collapsible className="w-full" defaultValue="item-1">
        <AccordionItem value="item-1">
          <AccordionTrigger>
            <div className="flex items-center gap-3">
              <Home className="h-5 w-5 text-primary" />
              <span className="font-semibold text-lg">대시보드 홈</span>
            </div>
          </AccordionTrigger>
          <AccordionContent className="space-y-4 pt-2 pl-4">
            <Card>
              <CardHeader>
                <CardTitle>월별 현황 요약</CardTitle>
                <CardDescription>대시보드 상단에서 현재 월의 제출 현황을 한눈에 파악할 수 있습니다.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <p><Badge variant="secondary">통계 카드</Badge>: 전체, 기한내, 지각, 부분제출, 미제출 건수를 보여줍니다.</p>
                <p><Badge variant="secondary">D-day 카운트다운</Badge>: 보고서 마감일까지 남은 기간을 표시합니다. (매월 17일 자정 기준)</p>
                <p><Badge variant="secondary">제출률 도넛 차트</Badge>: 전체 지점 대비 완료, 부분제출, 미제출 비율을 시각적으로 보여줍니다.</p>
                <p><Badge variant="secondary">미제출 TOP 5</Badge>: 아직 제출하지 않은 지점 중 5곳을 보여주며, 클릭 시 해당 지점으로 스크롤됩니다.</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>제출 현황 테이블</CardTitle>
                <CardDescription>지점별 상세 제출 내역을 확인하고 관리합니다.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <p><Badge variant="secondary">빠른 필터</Badge>: '기한내 완료', '지각' 등 상태별로 목록을 빠르게 필터링할 수 있습니다.</p>
                <p><Badge variant="secondary">상세 보기</Badge>: 각 행의 화살표 버튼( <ChevronRight className="inline h-4 w-4"/> )을 클릭하면 제출된 파일 목록과 AI 재무 요약 등 상세 정보를 볼 수 있습니다.</p>
                <p><Badge variant="secondary">잠금/해제</Badge>: '잠금 상태' 뱃지를 클릭하여 제출을 마감하거나 수정을 위해 다시 열 수 있습니다. (미제출 상태에서는 잠금 불가)</p>
                <p><Badge variant="secondary">액션 메뉴</Badge>: 각 행의 더보기 버튼( <MoreHorizontal className="inline h-4 w-4"/> )을 통해 파일 전체 다운로드나 수동 알림톡 발송이 가능합니다.</p>
              </CardContent>
            </Card>
             <Alert>
                <Terminal className="h-4 w-4" />
                <AlertTitle>핵심 기능: 이번달 제출 시작</AlertTitle>
                <AlertDescription>
                  매월 초, 대시보드 우측 상단의 <Badge>이번달 제출 시작</Badge> 버튼을 클릭해야 해당 월의 보고서 제출 프로세스가 시작됩니다. 월 중에 신규 지점이 추가된 경우에도 이 버튼을 다시 클릭하면 해당 지점이 제출 목록에 포함됩니다.
                </AlertDescription>
            </Alert>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="item-2">
            <AccordionTrigger>
                 <div className="flex items-center gap-3">
                    <MessageSquareWarning className="h-5 w-5 text-primary" />
                    <span className="font-semibold text-lg">알림톡 발송</span>
                </div>
            </AccordionTrigger>
            <AccordionContent className="space-y-4 pt-2 pl-4">
                 <Card>
                    <CardHeader>
                        <CardTitle>수동 알림톡 발송</CardTitle>
                        <CardDescription>특정 지점에 개별적으로 독려 메시지를 보낼 수 있습니다.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <p>1. 제출 현황 테이블에서 대상 지점의 더보기 버튼( <MoreHorizontal className="inline h-4 w-4"/> ) 클릭</p>
                        <p>2. <Badge variant="outline">수동 알림톡 발송</Badge> 메뉴 선택</p>
                        <p>3. 발송 내용 확인 후 [발송] 버튼 클릭</p>
                    </CardContent>
                </Card>
                 <Card>
                    <CardHeader>
                        <CardTitle>일괄 알림톡 발송</CardTitle>
                         <CardDescription>여러 지점을 선택하여 한번에 알림톡을 보냅니다.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2">
                        <p>1. 테이블에서 발송을 원하는 지점들의 체크박스를 선택합니다. (<Badge variant="outline">미제출만 선택</Badge> 버튼 활용 가능)</p>
                        <p>2. 화면 하단에 나타나는 액션 바에서 <Badge>알림톡 일괄 발송</Badge> 버튼 클릭</p>
                        <p>3. 팝업에서 발송 목적에 맞는 템플릿(제출 독려, 마감 알림 등) 선택</p>
                        <p>4. 미리보기 확인 후 [발송하기] 버튼 클릭</p>
                    </CardContent>
                </Card>
            </AccordionContent>
        </AccordionItem>

        <AccordionItem value="item-3">
          <AccordionTrigger>
            <div className="flex items-center gap-3">
              <Bot className="h-5 w-5 text-primary" />
              <span className="font-semibold text-lg">AI 기능 활용</span>
            </div>
          </AccordionTrigger>
          <AccordionContent className="pt-2 pl-4">
             <Card>
                <CardHeader>
                    <CardTitle>AI 재무 요약</CardTitle>
                    <CardDescription>제출된 재무 관련 엑셀 파일(지출내역서, 미수금, 급여대장)을 기반으로 AI가 자동으로 요약 리포트를 생성합니다.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                     <p>1. 제출 현황 테이블에서 상세 보기( <ChevronRight className="inline h-4 w-4"/> )를 펼칩니다.</p>
                     <p>2. 하단의 'AI 재무 요약' 섹션에서 <Badge>AI 분석 실행</Badge> 버튼을 클릭합니다.</p>
                     <p>3. 잠시 후, 분석된 요약 내용이 표시됩니다. <Badge>재실행</Badge> 버튼으로 언제든지 다시 분석할 수 있습니다.</p>
                     <Alert variant="destructive" className="mt-2">
                        <AlertTriangle className="h-4 w-4"/>
                        <AlertTitle>주의</AlertTitle>
                        <AlertDescription>AI가 생성한 요약은 참고용이며, 일부 부정확한 내용이 포함될 수 있습니다. 반드시 원본 파일을 함께 확인하세요.</AlertDescription>
                    </Alert>
                </CardContent>
            </Card>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="item-4">
          <AccordionTrigger>
            <div className="flex items-center gap-3">
              <Settings className="h-5 w-5 text-primary" />
               <span className="font-semibold text-lg">설정 관리 (마스터 계정)</span>
            </div>
          </AccordionTrigger>
          <AccordionContent className="space-y-4 pt-2 pl-4">
            <Alert>
                <Terminal className="h-4 w-4" />
                <AlertDescription>
                  설정 페이지의 기능 대부분은 '마스터' 권한을 가진 계정만 사용할 수 있습니다.
                </AlertDescription>
            </Alert>
            <Card>
                <CardHeader>
                    <CardTitle>계정 관리</CardTitle>
                </CardHeader>
                 <CardContent>
                    <p><Users className="inline h-4 w-4 mr-1"/> <Badge>계정</Badge> 탭에서 새로운 관리자 계정을 추가하거나 기존 계정을 비활성화할 수 있습니다. 본인 및 다른 마스터 계정은 비활성화할 수 없습니다.</p>
                </CardContent>
            </Card>
             <Card>
                <CardHeader>
                    <CardTitle>알림톡 템플릿 관리</CardTitle>
                </CardHeader>
                 <CardContent>
                    <p><MessageSquareWarning className="inline h-4 w-4 mr-1"/> <Badge>알림톡</Badge> 탭에서 알리고(Aligo)에 등록된 카카오 알림톡 템플릿을 직접 조회, 추가, 수정, 삭제할 수 있습니다. 템플릿 등록/수정 시 자동으로 카카오에 검수 요청이 전송됩니다.</p>
                </CardContent>
            </Card>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}
