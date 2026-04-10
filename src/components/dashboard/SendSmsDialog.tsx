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
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Loader2 } from "lucide-react"
import { useState, useEffect } from "react"
import { useFirebaseApp } from "@/firebase"
import { getFunctions, httpsCallable } from "firebase/functions"
import { useToast } from "@/hooks/use-toast"
import { Submission } from "@/lib/types"

interface SendSmsDialogProps {
  submission: Submission;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SendSmsDialog({ submission, open, onOpenChange }: SendSmsDialogProps) {
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const app = useFirebaseApp();
  const { toast } = useToast();

  const branchName = submission.branchName;

  useEffect(() => {
    if (!open) {
      setMessage('');
    }
  }, [open]);

  const handleSend = async () => {
    if (!message.trim()) {
        toast({ variant: 'destructive', title: '오류', description: '메시지를 입력해주세요.' });
        return;
    }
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
            message: message,
            month: submission.month 
        });

        toast({ title: "알림톡 발송 성공", description: `${branchName}으로 메시지가 발송되었습니다.` });
        onOpenChange(false);
    } catch (error: any) {
        console.error("Alimtalk send error: ", error);
        toast({
            variant: "destructive",
            title: "알림톡 발송 실패",
            description: error.message || "메시지 발송 중 오류가 발생했습니다."
        });
    } finally {
        setIsLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>수동 알림톡 발송</DialogTitle>
          <DialogDescription>
            {branchName}({submission.id})으로 알림톡 메시지를 보냅니다.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-6 py-4">
            <div className="grid gap-2">
                <Label htmlFor="message">메시지 내용</Label>
                <Textarea 
                    id="message"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="알림톡 템플릿에 맞춰 내용을 입력하세요."
                    className="min-h-[120px]"
                />
            </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>취소</Button>
          <Button onClick={handleSend} disabled={isLoading}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isLoading ? '발송 중...' : '발송'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
