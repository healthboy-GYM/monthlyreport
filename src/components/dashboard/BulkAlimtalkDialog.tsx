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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Loader2 } from "lucide-react"
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert"

import { Submission } from "@/lib/types"
import { useFirebaseApp } from "@/firebase"
import { getFunctions, httpsCallable } from "firebase/functions"
import { useToast } from "@/hooks/use-toast"
import { MessageSquareText } from "lucide-react"

interface BulkAlimtalkDialogProps {
  submissions: Submission[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const templates = {
    reminder: {
      key: 'reminder',
      tplCode: 'UG_9095',
      subject: '헬스보이짐 제출 독려 안내',
      message: '#{지점명} 담당자님, #{월} 보고서 제출을 부탁드립니다.\n미제출 항목을 확인하고 제출해 주세요.',
      label: "제출 독려"
    },
    deadline: {
      key: 'deadline',
      tplCode: 'UG_9091',
      subject: '헬스보이짐 마감 알림',
      message: '#{지점명} 담당자님, #{월} 보고서 마감이 임박했습니다.\n미제출 항목을 확인하고 제출해 주세요.',
      label: "마감 알림"
    },
    overdue: {
        key: 'overdue',
        tplCode: 'UG_9092',
        subject: '헬스보이짐 마감 초과 안내',
        message: '#{지점명} #{월} 보고서가 아직 미제출 상태입니다.\n즉시 제출 후 본사에 연락해 주세요.',
        label: "마감 초과 안내"
    }
};

export function BulkAlimtalkDialog({ submissions, open, onOpenChange }: BulkAlimtalkDialogProps) {
  const [selectedTemplateKey, setSelectedTemplateKey] = useState(templates.reminder.key);
  const [isSending, setIsSending] = useState(false);
  
  const app = useFirebaseApp();
  const { toast } = useToast();

  const messagePreview = useMemo(() => {
    const template = Object.values(templates).find(t => t.key === selectedTemplateKey);
    if (!template) return '';
    
    const monthValue = submissions[0]?.month;
    const monthDisplay = monthValue && monthValue.includes('-') ? monthValue.split('-')[1] + '월' : 'OO월';

    const branchName = submissions.length > 1 ? 'OO' : submissions[0]?.branchName || 'OO';

    return template.message
      .replace(/#\{지점명\}/g, branchName)
      .replace(/#\{월\}/g, monthDisplay);

  }, [selectedTemplateKey, submissions]);

  const handleSend = async () => {
    if (!app) {
        toast({ variant: 'destructive', title: '오류', description: 'Firebase 앱이 초기화되지 않았습니다.' });
        return;
    }
    if (submissions.length === 0) {
        toast({ variant: 'destructive', title: '선택 오류', description: '발송할 지점을 선택해주세요.' });
        return;
    }

    const selectedTemplate = Object.values(templates).find(t => t.key === selectedTemplateKey);
    if (!selectedTemplate) {
        toast({ variant: 'destructive', title: '템플릿 오류', description: '유효한 템플릿을 선택해주세요.' });
        return;
    }

    setIsSending(true);
    try {
        const functions = getFunctions(app, 'us-central1');
        const sendManualAlimtalk = httpsCallable(functions, 'sendManualAlimtalk');
        
        const branchIds = submissions.map(s => s.id);
        const currentMonth = submissions[0]?.month || '';
        
        const result = await sendManualAlimtalk({
            branchIds,
            month: currentMonth,
            message: selectedTemplate.message,
            tplCode: selectedTemplate.tplCode,
            subject: selectedTemplate.subject,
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
            선택된 {submissions.length}개 지점으로 승인된 템플릿의 알림톡을 발송합니다.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-6 py-4">
            <div>
                <Label className="font-semibold">템플릿 선택</Label>
                <RadioGroup value={selectedTemplateKey} onValueChange={setSelectedTemplateKey} className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {Object.values(templates).map(template => (
                         <div key={template.key}>
                            <RadioGroupItem value={template.key} id={template.key} className="peer sr-only" />
                            <Label htmlFor={template.key} className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-3 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary">
                                {template.label}
                                <span className="text-xs text-muted-foreground">({template.tplCode})</span>
                            </Label>
                        </div>
                    ))}
                </RadioGroup>
            </div>
             <div>
                <Label htmlFor="message" className="font-semibold">메시지 미리보기</Label>
                 <Alert variant="default" className="mt-2 bg-muted/50">
                    <MessageSquareText className="h-4 w-4" />
                    <AlertTitle>발송될 알림톡 내용</AlertTitle>
                    <AlertDescription className="whitespace-pre-wrap font-mono text-sm">
                        {messagePreview}
                    </AlertDescription>
                </Alert>
                <p className="text-xs text-muted-foreground mt-2">
                    #{'{지점명}'} 과 #{'{월}'}은(는) 각 지점에 맞게 자동으로 변환되어 발송됩니다.
                </p>
            </div>
        </div>
        <DialogFooter>
            <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={isSending}>취소</Button>
            <Button onClick={handleSend} disabled={isSending}>
                {isSending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {isSending ? '발송 중...' : `발송하기 (${submissions.length}건)`}
            </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
