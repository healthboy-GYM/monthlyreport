"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Bot, Loader2, RefreshCw } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useToast } from "@/hooks/use-toast";
import { Submission } from '@/lib/types';
import { useFirebaseApp } from '@/firebase';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { format, parseISO } from 'date-fns';

interface FinancialSummaryProps {
  submission: Submission;
}

export function FinancialSummary({ submission }: FinancialSummaryProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const { toast } = useToast();
  const app = useFirebaseApp();

  const handleAnalyze = async () => {
    if (!submission.month || !submission.id || !app) {
      setError('필수 정보(제출 월, 지점 ID)가 없거나 Firebase 앱이 초기화되지 않았습니다.');
      return;
    }
    
    setIsLoading(true);
    setError('');
    
    try {
      const functions = getFunctions(app, 'asia-northeast3'); // 리전 명시
      const analyzeSubmission = httpsCallable(functions, 'analyzeSubmission');

      await analyzeSubmission({ 
          month: submission.month, 
          branchId: submission.id 
      });

      // The UI will update automatically via the onSnapshot listener in SubmissionsTable
      // so we don't need to manually set the state here.

      toast({
        title: "AI 분석 요청 성공",
        description: `${submission.branchName}의 재무 요약 분석이 시작되었습니다. 잠시 후 결과가 표시됩니다.`
      });

    } catch (e: any) {
      console.error('AI analysis failed:', e);
      setError(e.message || 'AI 요약 생성 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.');
      toast({
        variant: "destructive",
        title: "AI 분석 실패",
        description: e.message || '오류가 발생했습니다.'
      })
    } finally {
      setIsLoading(false);
    }
  };

  const getAnalyzedAt = () => {
    if (!submission.aiAnalyzedAt) return '';
    let date;
    if (typeof submission.aiAnalyzedAt === 'string') {
        date = parseISO(submission.aiAnalyzedAt);
    } else if (submission.aiAnalyzedAt && 'toDate' in submission.aiAnalyzedAt) {
        date = (submission.aiAnalyzedAt as any).toDate();
    } else {
        return '';
    }
    return `(${format(date, 'yyyy-MM-dd HH:mm')} 분석)`;
  }

  return (
    <div className="mt-4 px-4">
      <div className="flex items-center justify-between mb-2">
        <h5 className="font-semibold text-base flex items-center gap-2">
          <Bot className="h-5 w-5 text-primary" />
          AI 재무 요약
          {submission.aiAnalyzedAt && <span className="text-xs text-muted-foreground font-normal">{getAnalyzedAt()}</span>}
        </h5>
        <Button 
            variant="outline" 
            size="sm"
            onClick={handleAnalyze} 
            disabled={isLoading}
        >
          {isLoading ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            submission.aiSummary ? <RefreshCw className="mr-2 h-4 w-4" /> : <Bot className="mr-2 h-4 w-4" />
          )}
          {isLoading ? '분석 중...' : (submission.aiSummary ? '재실행' : 'AI 분석 실행')}
        </Button>
      </div>
      <hr className="mb-3"/>
      {isLoading ? (
         <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground p-4">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <p className="text-sm">Gemini가 재무 자료를 분석하고 있습니다...</p>
         </div>
      ) : error ? (
        <Alert variant="destructive">
          <AlertTitle>분석 오류</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : submission.aiSummary ? (
        <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap rounded-md bg-muted/50 p-4 font-body border">
            {submission.aiSummary}
        </div>
      ) : (
        <div className="text-center text-sm text-muted-foreground p-4 rounded-md border border-dashed">
            제출된 재무 자료에 대한 AI 요약이 없습니다. [AI 분석 실행] 버튼을 눌러주세요.
        </div>
      )}
    </div>
  );
}
