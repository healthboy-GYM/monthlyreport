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

    setIsOpen(true);
    setIsLoading(true);
    setError('');

    try {
      const input: SummarizeWorkLogInput = { workLogFileUrl: fileUrl, fileName };
      const result = await summarizeWorkLog(input);
      setSummary(result.summary);
    } catch (e: any) {
      console.error('AI summary failed:', e);
      let errorMessage = 'AI 요약 생성에 실패했습니다. 파일 형식이나 내용을 확인해주세요.';
      if (e.message.includes('permission-denied')) {
        errorMessage = 'AI 모델이 파일에 접근할 수 없습니다. 파일 접근 권한을 확인해주세요.'
      } else if (e.message.includes('FETCH_ERROR')) {
        errorMessage = '파일을 가져오는 중 오류가 발생했습니다. URL이 올바른지 확인해주세요.'
      }
      setError(errorMessage);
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
              <p className="text-xs">잠시만 기다려주세요. 파일 크기에 따라 몇 분 정도 소요될 수 있습니다.</p>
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
              {summary}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
