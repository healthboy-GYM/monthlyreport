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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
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

type TemplateType = 'remind' | 'deadline' | 'custom';

export function SendSmsDialog({ submission, open, onOpenChange }: SendSmsDialogProps) {
  const [template, setTemplate] = useState<TemplateType>('remind');
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const app = useFirebaseApp();
  const { toast } = useToast();

  const branchName = submission.branchName;
  const month = submission.month ? `${submission.month.split('-')[1]}월` : '이번 달';

  const SMS_TEMPLATES = {
    remind: `[헬스보이짐] ${branchName} 담당자님\n${month} 보고서 제출을 부탁드립니다.\n제출: ${process.env.NEXT_PUBLIC_SUBMIT_URL}`,
    deadline: `[헬스보이짐] ${branchName} 마감 알림\n${month} 보고서 마감일(17일 자정)이 임박했습니다.\n즉시 제출해 주세요.\n제출: ${process.env.NEXT_PUBLIC_SUBMIT_URL}`,
    custom: '',
  };

  useEffect(() => {
    if (open) {
      setMessage(SMS_TEMPLATES[template]);
    }
  }, [template, open, branchName, month]);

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
        const sendManualSms = httpsCallable(functions, 'sendManualSms');
        
        await sendManualSms({ 
            branchId: submission.id,
            message: message,
            month: submission.month 
        });

        toast({ title: "SMS 발송 성공", description: `${branchName}으로 메시지가 발송되었습니다.` });
        onOpenChange(false);
    } catch (error: any) {
        console.error("SMS send error: ", error);
        toast({
            variant: "destructive",
            title: "SMS 발송 실패",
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
          <DialogTitle>수동 SMS 발송</DialogTitle>
          <DialogDescription>
            {branchName}({submission.id})으로 SMS 메시지를 보냅니다.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-6 py-4">
            <div>
                <Label className="mb-2 block">템플릿 선택</Label>
                <RadioGroup defaultValue="remind" value={template} onValueChange={(value: TemplateType) => setTemplate(value)}>
                    <div className="flex items-center space-x-2">
                        <RadioGroupItem value="remind" id="r1" />
                        <Label htmlFor="r1">제출 독려</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                        <RadioGroupItem value="deadline" id="r2" />
                        <Label htmlFor="r2">마감 알림</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                        <RadioGroupItem value="custom" id="r3" />
                        <Label htmlFor="r3">직접 입력</Label>
                    </div>
                </RadioGroup>
            </div>
            <div className="grid gap-2">
                <Label htmlFor="message">메시지 내용</Label>
                <Textarea 
                    id="message"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    readOnly={template !== 'custom'}
                    className="min-h-[120px]"
                />
                <p className="text-xs text-muted-foreground text-right">{message.length} / {message.length > 90 ? '2000' : '90'} bytes ({message.length > 90 ? 'LMS' : 'SMS'})</p>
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
