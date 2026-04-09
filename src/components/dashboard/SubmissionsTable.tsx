'use client';

import React, { useState } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CheckCircle2, XCircle, MoreHorizontal, FileDown, Send, Bot, AlertCircle, ExternalLink, Clock, FileText } from 'lucide-react';
import { Submission, fileTypes, SubmissionStatus, DeadlineStatus, UploadedFile } from '@/lib/types';
import { format, parseISO } from 'date-fns';
import { ko } from 'date-fns/locale';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Card, CardContent } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { WorkLogSummary } from './WorkLogSummary';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";

interface SubmissionsTableProps {
  submissions: Submission[];
}

const statusStyles: { [key in SubmissionStatus]: string } = {
  완료: 'bg-success/20 text-green-700 border-success/30 hover:bg-success/30 dark:text-green-300',
  부분제출: 'bg-warning/20 text-yellow-800 border-warning/30 hover:bg-warning/30 dark:text-yellow-300',
  미제출: 'bg-destructive/10 text-destructive border-destructive/20 hover:bg-destructive/20',
};

const deadlineStatusStyles: { [key in DeadlineStatus]: string } = {
    기한내: 'bg-green-100 text-green-800 border-green-200',
    지각: 'bg-red-100 text-red-800 border-red-200',
    부분지각: 'bg-orange-100 text-orange-800 border-orange-200',
    미제출: 'bg-gray-100 text-gray-800 border-gray-200',
};


export function SubmissionsTable({ submissions }: SubmissionsTableProps) {
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [reminderTarget, setReminderTarget] = useState<Submission | null>(null);
  const { toast } = useToast();

  const toggleRow = (id: string) => {
    setOpenRow(openRow === id ? null : id);
  };
  
  const getUpdatedAt = (sub: Submission) => {
    const dateToFormat = sub.lastUploadAt || sub.updatedAt;
    if (sub.status === '미제출' || !dateToFormat) return 'N/A';
    
    let date;
    if (typeof dateToFormat === 'string') {
        date = parseISO(dateToFormat);
    } else if (dateToFormat && 'toDate' in dateToFormat) {
        date = (dateToFormat as any).toDate();
    } else {
        return 'N/A';
    }
    return format(date, 'PP p', { locale: ko });
  }

  const getSubmittedAt = (sub: Submission) => {
    if (!sub.submittedAt) return '-';
     let date;
    if (typeof sub.submittedAt === 'string') {
        date = parseISO(sub.submittedAt);
    } else if (sub.submittedAt && 'toDate' in sub.submittedAt) {
        date = (sub.submittedAt as any).toDate();
    } else {
        return '-';
    }
    return format(date, 'MM-dd HH:mm', { locale: ko });
  }

  const handleSendReminder = () => {
    if (!reminderTarget) return;
    // In the future, this will trigger a cloud function.
    console.log("Sending reminder to:", reminderTarget.branchName);
    toast({
        title: "기능 준비 중",
        description: `${reminderTarget.branchName}에 리마인드 알림을 보내는 기능은 현재 개발 중입니다.`,
    });
    setReminderTarget(null);
  };
  
  const getDeadlineBadge = (sub: Submission) => {
    const status = sub.deadlineStatus || '미제출';
    const styles = deadlineStatusStyles[status] || deadlineStatusStyles['미제출'];

    switch(status) {
        case '기한내':
            return <Badge variant="outline" className={styles}><CheckCircle2 className="mr-1 h-3 w-3" />기한내</Badge>;
        case '지각':
            return <Badge variant="outline" className={styles}><Clock className="mr-1 h-3 w-3" />D+{sub.daysOverdue} 지각</Badge>;
        case '부분지각':
            return <Badge variant="outline" className={styles}><AlertCircle className="mr-1 h-3 w-3" />부분 지각</Badge>;
        case '미제출':
        default:
            return <Badge variant="outline" className={styles}>미제출</Badge>;
    }
  }

  const renderFile = (file: UploadedFile, fileType: FileType, index: number) => (
    <div key={index} className="flex items-center gap-3 p-2 rounded-md bg-muted/50 border overflow-hidden">
        <FileText className="h-5 w-5 text-muted-foreground flex-shrink-0" />
        <div className="flex-grow overflow-hidden">
            <p className="text-sm font-medium truncate" title={file.filename}>{file.filename}</p>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
                {file.storageUrl && 
                    <Button asChild variant="link" size="sm" className="h-auto p-0">
                    <a href={file.storageUrl} target="_blank" rel="noopener noreferrer">다운로드</a>
                    </Button>
                }
                {file.driveUrl && 
                    <Button asChild variant="link" size="sm" className="h-auto p-0 text-blue-600">
                    <a href={file.driveUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1">
                        Drive 보기 <ExternalLink className="h-3 w-3"/>
                    </a>
                    </Button>
                }
                {fileType === '업무일지' && file.storageUrl && (
                    <WorkLogSummary fileUrl={file.storageUrl} fileName={file.filename!} />
                )}
            </div>
        </div>
    </div>
  )


  return (
    <>
      <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[120px]">지점명</TableHead>
                <TableHead className="w-[80px] hidden sm:table-cell">지역</TableHead>
                <TableHead className="text-center">제출상태</TableHead>
                <TableHead className="text-center hidden md:table-cell">마감상태</TableHead>
                <TableHead className="hidden lg:table-cell">제출자</TableHead>
                <TableHead className="hidden lg:table-cell">최종 제출시각</TableHead>
                <TableHead className="text-right">액션</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {submissions.map((sub) => (
                <React.Fragment key={sub.id}>
                    <TableRow className="cursor-pointer hover:bg-muted/50" data-state={openRow === sub.id ? 'open' : 'closed'} onClick={() => toggleRow(sub.id)}>
                        <TableCell className="font-medium">{sub.branchName}</TableCell>
                      <TableCell className="hidden sm:table-cell">{sub.region}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant="outline" className={statusStyles[sub.status]}>
                          {sub.status === '부분제출' && <AlertCircle className="mr-1 h-3 w-3" />}
                          {sub.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center hidden md:table-cell">
                        {getDeadlineBadge(sub)}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">{sub.submitterName || '-'}</TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {getSubmittedAt(sub)}
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" onClick={(e) => e.stopPropagation()}>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent>
                            <DropdownMenuItem>
                              <FileDown className="mr-2 h-4 w-4" />
                              <span>파일 전체 다운로드</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={sub.status === '완료'}
                              onClick={(e) => {
                                e.stopPropagation();
                                setReminderTarget(sub);
                              }}
                            >
                              <Send className="mr-2 h-4 w-4" />
                              <span>리마인드 발송</span>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell colSpan={7} className="p-0 border-none">
                        <Collapsible open={openRow === sub.id}>
                          <CollapsibleContent>
                              <div className="p-4 bg-gray-50 dark:bg-gray-800/50">
                                <h4 className="font-semibold mb-3 text-base">{sub.branchName} 제출 상세</h4>
                                {sub.status === '미제출' ? (
                                    <p className="text-muted-foreground text-sm">해당 월의 제출 내역이 없습니다.</p>
                                ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                  {fileTypes.map((type) => {
                                    const category = sub.files?.[type];
                                    const files = category?.files || [];
                                    const isComplete = category?.isComplete;
                                    
                                    return (
                                    <div key={type} className={`p-3 rounded-lg flex flex-col gap-2 ${isComplete ? 'bg-green-100 dark:bg-green-900/50' : 'bg-red-100 dark:bg-red-900/50'}`}>
                                      <div className="flex items-center gap-2">
                                        {isComplete ? <CheckCircle2 className="h-5 w-5 text-green-600"/> : <XCircle className="h-5 w-5 text-red-600"/>}
                                        <p className="font-semibold text-sm truncate">{type}</p>
                                      </div>
                                      {files.length > 0 ? (
                                        <div className="flex flex-col gap-2 pl-1">
                                            {files.map((file, i) => renderFile(file, type, i))}
                                        </div>
                                      ) : (
                                        <p className="text-xs text-destructive mt-1 pl-7">미제출</p>
                                      )}
                                    </div>
                                    )
                                  })}
                                </div>
                                )}
                              </div>
                          </CollapsibleContent>
                        </Collapsible>
                      </TableCell>
                    </TableRow>
                  </React.Fragment>
              ))}
            </TableBody>
          </Table>
      </div>
      <AlertDialog open={!!reminderTarget} onOpenChange={() => setReminderTarget(null)}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>{reminderTarget?.branchName}에 리마인드를 보내시겠습니까?</AlertDialogTitle>
                <AlertDialogDescription>
                    해당 지점 담당자에게 보고서 제출 독려 알림톡이 즉시 발송됩니다.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel>취소</AlertDialogCancel>
                <AlertDialogAction onClick={handleSendReminder}>확인 및 발송</AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
