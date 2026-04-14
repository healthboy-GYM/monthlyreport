"use client"

import React, { useState, useMemo } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Loader2 } from "lucide-react"

import { Submission } from "@/lib/types"
import { useFirebaseApp } from "@/firebase"
import { getFunctions, httpsCallable } from "firebase/functions"
import { useToast } from "@/hooks/use-toast"

interface BulkAlimtalkDialogProps {
  submissions: Submission[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const templates = {
    reminder: {
      tplCode: 'UG_9095',
      subject: '헬스보이짐 제출 독려 안내',
      message: '#{지점명} #{월} 보고서가 아직 미제출 상태입니다.\n즉시 제출 후 본사에 연락해 주세요.',
    },
    deadline: {
      tplCode: 'UG_9091',
      subject: '헬스보이짐 마감 알림',
      message: '#{지점명} 담당자님, #{월} 보고서 마감이 임박했습니다.\n미제출 항목을 확인하고 제출해 주세요.',
    },
    custom: {
      tplCode: 'UG_9090', // A generic template for custom messages
      subject: '헬스보이짐 안내',
      message: '',
    }
};

export function BulkAlimtalkDialog({ submissions, open, onOpenChange }: BulkAlimtalkDialogProps) {
  const [selectedTemplate, setSelectedTemplate] = useState('reminder');
  const [customMessage, setCustomMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  
  const app = useFirebaseApp();
  const { toast } = useToast();

  const message = useMemo(() => {
    if (selectedTemplate === 'custom') {
      return customMessage;
    }
    const templateMsg = templates[selectedTemplate as keyof Omit<typeof templates, 'custom'>].message;
    const month = submissions[0]?.month?.split('-')[1] + '월';
    return templateMsg.replace(/#\{월\}/g, month);
  }, [selectedTemplate, customMessage, submissions]);

  const handleSend = async () => {
    if (!app) {
        toast({ variant: 'destructive', title: '오류', description: 'Firebase 앱이 초기화되지 않았습니다.' });
        return;
    }
     if (selectedTemplate === 'custom' && !customMessage.trim()) {
        toast({ variant: 'destructive', title: '입력 오류', description: '메시지를 입력해주세요.' });
        return;
    }
    if (submissions.length === 0) {
        toast({ variant: 'destructive', title: '선택 오류', description: '발송할 지점을 선택해주세요.' });
        return;
    }

    setIsSending(true);
    try {
        const functions = getFunctions(app);
        const sendManualAlimtalk = httpsCallable(functions, 'sendManualAlimtalk');
        
        const branchIds = submissions.map(s => s.id);
        const currentMonth = submissions[0]?.month || '';
        const templateInfo = templates[selectedTemplate as keyof typeof templates];
        
        const result = await sendManualAlimtalk({
            branchIds,
            month: currentMonth,
            message: message,
            tplCode: templateInfo.tplCode,
            subject: templateInfo.subject,
        });

        toast({
            title: "일괄 발송 요청 완료",
            description: (result.data as any)?.message || "요청이 서버로 전송되었습니다.",
        });

    } catch (error: any) {
        console.error("Bulk Alimtalk send error: ", error);
        toast({
            variant: "destructive",
            title: "일괄 발송 실패",
            description: error.message || "메시지 발송 중 오류가 발생했습니다."
        });
    } finally {
        setIsSending(false);
        onOpenChange(false);
    }
  };

  const handleOpenChange = (isOpen: boolean) => {
    if (isSending) return;
    onOpenChange(isOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>일괄 알림톡 발송</DialogTitle>
          <DialogDescription>
            선택된 {submissions.length}개 지점으로 알림톡을 일괄 발송합니다.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-6 py-4">
            <div>
                <Label className="font-semibold">템플릿 선택</Label>
                <RadioGroup value={selectedTemplate} onValueChange={setSelectedTemplate} className="mt-2 grid grid-cols-3 gap-2">
                    <div>
                        <RadioGroupItem value="reminder" id="r1" className="peer sr-only" />
                        <Label htmlFor="r1" className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-3 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary">
                            제출 독려
                        </Label>
                    </div>
                    <div>
                        <RadioGroupItem value="deadline" id="r2" className="peer sr-only" />
                        <Label htmlFor="r2" className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-3 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary">
                            마감 알림
                        </Label>
                    </div>
                    <div>
                        <RadioGroupItem value="custom" id="r3" className="peer sr-only" />
                        <Label htmlFor="r3" className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-3 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary">
                            직접 입력
                        </Label>
                    </div>
                </RadioGroup>
            </div>
            <div>
                <Label htmlFor="message" className="font-semibold">메시지 내용</Label>
                <Textarea
                    id="message"
                    value={message}
                    onChange={(e) => setCustomMessage(e.target.value)}
                    disabled={selectedTemplate !== 'custom'}
                    placeholder="직접 입력 시 여기에 메시지를 작성하세요."
                    className="mt-2 min-h-[120px]"
                />
                <p className="text-xs text-muted-foreground mt-2">
                    #{'{지점명}'} 과 #{'{월}'}은(는) 각 지점에 맞게 자동으로 변환되어 발송됩니다.
                </p>
            </div>
        </div>
        <DialogFooter>
            <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={isSending}>취소</Button>
            <Button onClick={handleSend} disabled={isSending}>
                {isSending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {isSending ? '발송 중...' : '발송하기'}
            </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
