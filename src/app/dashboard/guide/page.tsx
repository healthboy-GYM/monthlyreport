'use client';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Bot, ChevronRight, FileDown, HelpCircle, MailQuestion, MessageSquareWarning, Send, Users } from "lucide-react";

export default function GuidePage() {
  return (
    <div className="space-y-8">
       <div>
        <h2 className="text-2xl font-bold tracking-tight">관리자 시스템 사용 가이드</h2>
        <p className="text-muted-foreground">
          헬스보이짐 보고서 자동화 시스템의 주요 기능과 사용법을 안내합니다.
        </p>
      </div>

      <Accordion type="single" collapsible className="w-full">
        <AccordionItem value="item-1">
          <AccordionTrigger className="text-lg font-semibold">대시보드 홈</AccordionTrigger>
          <AccordionContent className="space-y-4 pt-2 pl-2">
            <h4 className="font-semibold text-md">월별 현황 관리</h4>
            <p className="text-muted-foreground">
              대시보드에서는 선택한 월의 전체 제출 현황을 한눈에 파악할 수 있습니다. 각 통계 카드를 클릭하면 해당 상태의 지점만 필터링하여 볼 수 있습니다.
            </p>
             <div className="flex items-center gap-2">
              <Button size="sm" onClick={() => {}} disabled>
                <MailQuestion className="mr-2 h-4 w-4"/>
                이번달 제출 시작
              </Button>
               <p className="text-sm">: 매월 초, 이 버튼을 눌러 모든 활성 지점에 대한 제출 절차를 시작합니다. 월 중에 신규 지점이 추가된 경우에도 이 버튼을 다시 누르면 누락된 지점만 추가할 수 있습니다.</p>
            </div>
            
            <h4 className="font-semibold text-md mt-4">제출 현황 테이블</h4>
            <p className="text-muted-foreground">
              테이블의 각 행을 클릭하면 해당 지점이 제출한 파일 목록을 상세하게 볼 수 있습니다. 제출 상태, 마감 상태, 잠금 상태 등 주요 정보를 직관적으로 확인할 수 있습니다.
            </p>
            <ul className="list-disc list-inside space-y-2 text-sm text-muted-foreground pl-4">
              <li><Badge variant="outline">완료</Badge>: 모든 필수 파일을 제출한 상태입니다.</li>
              <li><Badge variant="outline">부분제출</Badge>: 일부 파일만 제출한 상태입니다.</li>
              <li><Badge variant="outline">미제출</Badge>: 제출 내역이 없는 상태입니다.</li>
              <li><Badge>잠김</Badge>: 최종 제출이 완료되어 수정이 불가능한 상태입니다. '잠금 해제'를 통해 다시 수정 가능하게 할 수 있습니다.</li>
            </ul>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="item-2">
          <AccordionTrigger className="text-lg font-semibold">알림톡 발송</AccordionTrigger>
          <AccordionContent className="space-y-4 pt-2 pl-2">
            <h4 className="font-semibold text-md">자동 발송</h4>
            <p className="text-muted-foreground">
              시스템은 마감일에 맞춰 자동으로 독려 알림톡을 발송합니다.
            </p>
             <ul className="list-disc list-inside space-y-2 text-sm text-muted-foreground pl-4">
              <li>마감 3일 전, 1일 전, 당일: 제출 미완료 지점에 **마감 알림** 발송</li>
              <li>마감 다음 날: 미제출 지점에 **마감 초과** 알림 발송</li>
            </ul>

            <h4 className="font-semibold text-md mt-4">수동 발송</h4>
             <p className="text-muted-foreground">
              필요시 관리자가 직접 알림톡을 보낼 수 있습니다.
            </p>
             <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => {}} disabled>
                <MessageSquareWarning className="mr-2 h-4 w-4" />
                수동 알림톡 발송
              </Button>
               <p className="text-sm">특정 지점 한 곳에 독려 메시지를 보냅니다.</p>
            </div>
             <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 mt-2">
              <Button size="sm" onClick={() => {}} disabled>
                  <Send className="mr-2 h-4 w-4" />
                  알림톡 일괄 발송
              </Button>
               <p className="text-sm">테이블에서 여러 지점을 선택한 후, 일괄적으로 메시지를 보냅니다.</p>
            </div>
          </AccordionContent>
        </AccordionItem>
        
         <AccordionItem value="item-3">
          <AccordionTrigger className="text-lg font-semibold">AI 기능 활용</AccordionTrigger>
          <AccordionContent className="space-y-4 pt-2 pl-2">
            <h4 className="font-semibold text-md">AI 재무 요약</h4>
            <p className="text-muted-foreground">
             제출 현황 테이블에서 각 지점의 상세 보기(<ChevronRight className="inline h-4 w-4"/>)를 열면 'AI 재무 요약' 섹션이 있습니다. 
            </p>
             <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => {}} disabled>
                <Bot className="mr-2 h-4 w-4" />
                AI 분석 실행
              </Button>
               <p className="text-sm">: 버튼을 클릭하면 Gemini AI가 해당 지점의 지출내역서, 미수금 내역 등을 분석하여 핵심 내용을 요약해줍니다.</p>
            </div>
          </AccordionContent>
        </AccordionItem>
        
        <AccordionItem value="item-4">
          <AccordionTrigger className="text-lg font-semibold">지점 및 계정 관리</AccordionTrigger>
          <AccordionContent className="space-y-4 pt-2 pl-2">
            <h4 className="font-semibold text-md">지점 관리</h4>
            <p className="text-muted-foreground">
              '지점 관리' 페이지에서 신규 지점을 추가하거나 기존 지점의 정보를 수정/삭제할 수 있습니다. '대량 등록/수정' 기능을 사용하면 엑셀처럼 여러 지점 정보를 한 번에 처리할 수 있습니다.
            </p>
             <div className="flex items-center gap-2">
              <Button size="sm" onClick={() => {}} disabled>
                <Users className="mr-2 h-4 w-4" />
                지점 대량 등록/수정
              </Button>
               <p className="text-sm">형식: <code className="font-mono">지점명,지역,연락처</code> (한 줄에 한 지점씩)</p>
            </div>

            <h4 className="font-semibold text-md mt-4">관리자 계정</h4>
             <p className="text-muted-foreground">
              '설정' 페이지에서 관리자 계정을 관리하고 비밀번호를 변경할 수 있습니다. (마스터 계정 전용)
            </p>
          </AccordionContent>
        </AccordionItem>

         <AccordionItem value="item-5">
          <AccordionTrigger className="text-lg font-semibold">양식 파일 다운로드</AccordionTrigger>
          <AccordionContent className="space-y-4 pt-2 pl-2">
             <p className="text-muted-foreground">
              '지점 자료 제출' 페이지의 각 파일 업로드 카드 우측 상단에 있는 다운로드 아이콘을 클릭하여 필요한 양식을 받을 수 있습니다.
            </p>
             <div className="flex items-center gap-2">
               <Button asChild variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground">
                  <a><FileDown className="h-5 w-5" /></a>
              </Button>
               <p className="text-sm">: 급여대장처럼 여러 파일이 필요한 경우, 아이콘이 여러 개 표시됩니다.</p>
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  )
}
