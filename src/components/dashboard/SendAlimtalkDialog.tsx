"use client"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Loader2, MessageSquareWarning } from "lucide-react"
import { useState } from "react"
import { useFirebaseApp } from "@/firebase"
import { getFunctions, httpsCallable } from "firebase/functions"
import { useToast } from "@/hooks/use-toast"
import { Submission } from "@/lib/types"

interface SendAlimtalkDialogProps {
  submission: Submission;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SendAlimtalkDialog({ submission, open, onOpenChange }: SendAlimtalkDialogProps) {
  const [isLoading, setIsLoading] = useState(false);
  const app = useFirebaseApp();
  const { toast } = useToast();

  const branchName = submission.branchName;
  const month = submission.month || '';
  const [, mon] = month.split('-');
  const messagePreview = `${branchName} ${mon}월 보고서가 아직 미제출 상태입니다.\n즉시 제출 후 본사에 연락해 주세요.`;

  const handleSend = async () => {
    if (!app) {
        toast({ variant: 'destructive', title: '오류', description: 'Firebase 앱이 초기화되지 않았습니다.' });
        return;
    }

    setIsLoading(true);
    try {
        const functions = getFunctions(app, 'us-central1');
        const sendManualAlimtalk = httpsCallable(functions, 'sendManualAlimtalk');
        
        await sendManualAlimtalk({ 
            branchId: submission.id,
            month: submission.month 
        });

        toast({ title: "알림톡 발송 성공", description: `${branchName}으로 메시지가 발송되었습니다.` });
    } catch (error: any) {
        console.error("Alimtalk send error: ", error);
        toast({
            variant: "destructive",
            title: "알림톡 발송 실패",
            description: error.message || "메시지 발송 중 오류가 발생했습니다."
        });
    } finally {
        setIsLoading(false);
        onOpenChange(false);
    }
  }

  const handleOpenChange = (isOpen: boolean) => {
      if (isLoading) return;
      onOpenChange(isOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>수동 독려 알림톡 발송</DialogTitle>
          <DialogDescription>
            {branchName} 지점으로 아래 내용의 독려 알림톡을 발송합니다.
          </DialogDescription>
        </DialogHeader>
        <div className="py-4">
            <Alert variant="default" className="bg-muted/50">
                <MessageSquareWarning className="h-4 w-4" />
                <AlertTitle>발송될 알림톡 내용</AlertTitle>
                <AlertDescription className="whitespace-pre-wrap font-mono text-sm">
                    {messagePreview}
                </AlertDescription>
            </Alert>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={isLoading}>취소</Button>
          <Button onClick={handleSend} disabled={isLoading}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isLoading ? '발송 중...' : '발송'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
