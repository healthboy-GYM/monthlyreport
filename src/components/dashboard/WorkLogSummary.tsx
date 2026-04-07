"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Bot, Loader2 } from 'lucide-react';
import { summarizeWorkLog, SummarizeWorkLogInput } from '@/ai/flows/admin-work-log-summary';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

interface WorkLogSummaryProps {
  fileUrl: string;
  fileName: string;
}

export function WorkLogSummary({ fileUrl, fileName }: WorkLogSummaryProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [summary, setSummary] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleOpen = async () => {
    if (summary) return; // Don't re-fetch if summary already exists

    setIsLoading(true);
    setError('');

    try {
      // NOTE: In a real application, the `fileUrl` would need to be a publicly
      // accessible URL for the GenAI model to access. This mock URL will cause
      // an error with the actual Genkit flow, so we simulate a successful response.
      // const input: SummarizeWorkLogInput = { workLogFileUrl: fileUrl, fileName };
      // const result = await summarizeWorkLog(input);
      // setSummary(result.summary);

      // MOCK RESPONSE
      await new Promise(resolve => setTimeout(resolve, 2000));
      setSummary(`
        **주요 업무 내역:**
        - 신규 회원 OT 25건 진행 (전월 대비 15% 증가)
        - PT 재등록률 70% 달성, 목표 초과
        - 시설 정기 점검 및 보수 완료 (러닝머신 3대, 웨이트 머신 5종)

        **특이사항:**
        - 4월 2주차, 저녁 피크타임 샤워실 온수 공급 불안정 이슈 발생 후 해결.
        - 신규 트레이너 '김헬스' 채용 완료, 4월 15일부로 근무 시작.

        **총평:**
        전반적으로 안정적인 운영을 보였으며, 신규 회원 유치 및 PT 매출이 긍정적임. 시설 관리 이슈에 대한 빠른 대응이 돋보임.
      `);


    } catch (e) {
      console.error('AI summary failed:', e);
      setError('AI 요약 생성에 실패했습니다. 파일 형식이나 내용을 확인해주세요.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="link" size="sm" className="h-auto p-0 text-accent" onClick={handleOpen}>
          <Bot className="mr-1 h-3 w-3" />
          AI 요약
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>AI 업무일지 요약</DialogTitle>
          <DialogDescription>{fileName}</DialogDescription>
        </DialogHeader>
        <div className="py-4 max-h-[60vh] overflow-y-auto">
          {isLoading && (
            <div className="flex flex-col items-center justify-center gap-4 text-muted-foreground">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p>AI가 업무일지를 분석하고 있습니다...</p>
              <p className="text-xs">잠시만 기다려주세요.</p>
            </div>
          )}
          {error && (
            <Alert variant="destructive">
              <AlertTitle>오류</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {summary && (
            <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap rounded-md border bg-muted/50 p-4 font-body">
                {summary.split('**').map((part, i) => 
                    i % 2 !== 0 
                    ? <strong key={i}>{part}</strong> 
                    : part
                )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
