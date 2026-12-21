'use client';

import React, { useState, useEffect } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CheckCircle2, XCircle, MoreHorizontal, FileDown, AlertCircle, ExternalLink, Clock, FileText, Lock, Unlock, ChevronRight, MessageSquareWarning, Loader2, Send, Trash2, RefreshCw } from 'lucide-react';
import { Submission, fileTypes, SubmissionStatus, DeadlineStatus, UploadedFile, FileType } from '@/lib/types';
import { format, parseISO } from 'date-fns';
import { ko } from 'date-fns/locale';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Collapsible, CollapsibleContent } from '@/components/ui/collapsible';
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
import { useUser, useFirestore, useFirebaseApp } from '@/firebase';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { Separator } from '../ui/separator';
import { FinancialSummary } from './FinancialSummary';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { SendAlimtalkDialog } from './SendAlimtalkDialog';
import { BulkAlimtalkDialog } from './BulkAlimtalkDialog';


interface SubmissionsTableProps {
  submissions: Submission[];
}

const statusStyles: { [key in SubmissionStatus]: string } = {
  완료: 'bg-green-100 text-green-700 border-green-200 hover:bg-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-900',
  부분제출: 'bg-yellow-100 text-yellow-800 border-yellow-200 hover:bg-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-300 dark:border-yellow-900',
  미제출: 'bg-red-100 text-red-700 border-red-200 hover:bg-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-900',
};

const deadlineStatusStyles: { [key in DeadlineStatus]: string } = {
    기한내: 'bg-green-100 text-green-800 border-green-200',
    지각: 'bg-red-100 text-red-800 border-red-200',
    부분지각: 'bg-orange-100 text-orange-800 border-orange-200',
    미제출: 'bg-gray-100 text-gray-800 border-gray-200',
};

// Define requirements here to avoid dependency on potentially missing data from Firestore
const fileRequirements: Record<FileType, { type: 'min' | 'exact', value: number, description: string }> = {
  '사업자·예비비 계좌 거래내역': { type: 'min', value: 2, description: '최소 2개' },
  '급여대장': { type: 'exact', value: 3, description: '3개' },
  '업무일지': { type: 'exact', value: 1, description: '1개' },
  '지출내역서': { type: 'exact', value: 1, description: '1개' },
  '환불 리스트': { type: 'exact', value: 1, description: '1개' },
  '미수금 관리 내역': { type: 'exact', value: 1, description: '1개' },
  '정산표': { type: 'exact', value: 1, description: '1개' },
};


export function SubmissionsTable({ submissions }: SubmissionsTableProps) {
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [unlockTarget, setUnlockTarget] = useState<Submission | null>(null);
  const [lockTarget, setLockTarget] = useState<Submission | null>(null);
  const [resetTarget, setResetTarget] = useState<Submission | null>(null);
  const [deleteDriveFiles, setDeleteDriveFiles] = useState(false);
  const [deleteFileTarget, setDeleteFileTarget] = useState<{ submission: Submission; fileType: FileType; file: UploadedFile; } | null>(null);
  const [notificationTarget, setNotificationTarget] = useState<Submission | null>(null);
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);
  const [selectedRowIds, setSelectedRowIds] = useState<string[]>([]);
  const [isBulkSendOpen, setIsBulkSendOpen] = useState(false);
  const [isRetryingSync, setIsRetryingSync] = useState(false);


  const { toast } = useToast();
  const db = useFirestore();
  const app = useFirebaseApp();
  const { admin: adminUser } = useUser();

  useEffect(() => {
    setSelectedRowIds([]);
  }, [submissions]);

  const toggleRow = (id: string) => {
    setOpenRow(openRow === id ? null : id);
  };
  
  const getSubmittedAt = (sub: Submission) => {
    const dateToFormat = sub.lockedAt || sub.submittedAt;
    if (!dateToFormat) return '-';
     let date;
    if (typeof dateToFormat === 'string') {
        date = parseISO(dateToFormat);
    } else if (dateToFormat && 'toDate' in dateToFormat) {
        date = (dateToFormat as any).toDate();
    } else {
        return '-';
    }
    return format(date, 'MM-dd HH:mm', { locale: ko });
  }

  const handleUnlockSubmission = async () => {
    if (!unlockTarget || !db || !adminUser) return;

    setIsSubmittingAction(true);
    try {
        const subDocRef = doc(db, 'submissions', unlockTarget.month!, 'data', unlockTarget.id);
        await updateDoc(subDocRef, {
            locked: false,
            unlockedAt: serverTimestamp(),
            unlockedBy: adminUser.name || adminUser.email,
        });

        toast({
            title: "잠금 해제 완료",
            description: `${unlockTarget.branchName} 지점의 제출을 수정할 수 있도록 잠금 해제했습니다.`
        });

    } catch (error: any) {
        console.error("Unlock error: ", error);
        toast({
            variant: 'destructive',
            title: '잠금 해제 실패',
            description: error.message || '처리 중 오류가 발생했습니다.'
        })
    } finally {
        setIsSubmittingAction(false);
        setUnlockTarget(null);
    }
  }

  const handleLockSubmission = async () => {
    if (!lockTarget || !db) return;

    const month = lockTarget.month;
    if (!month) {
        toast({
            variant: 'destructive',
            title: '오류',
            description: '제출 월 정보가 없습니다.'
        });
        setLockTarget(null);
        return;
    }

    setIsSubmittingAction(true);
    try {
        const subDocRef = doc(db, 'submissions', month, 'data', lockTarget.id);
        await updateDoc(subDocRef, {
            locked: true,
            lockedAt: serverTimestamp(),
        });

        toast({
            title: "잠금 완료",
            description: `${lockTarget.branchName} 지점의 제출을 잠갔습니다.`
        });

    } catch (error: any) {
        console.error("Lock error: ", error);
        toast({
            variant: 'destructive',
            title: '잠금 실패',
            description: error.message ||'처리 중 오류가 발생했습니다.'
        })
    } finally {
        setIsSubmittingAction(false);
        setLockTarget(null);
    }
  }
  
  const handleResetSubmission = async () => {
    if (!resetTarget || !app) return;
    setIsSubmittingAction(true);

    try {
        const functions = getFunctions(app, 'us-central1');
        const resetFn = httpsCallable(functions, 'resetSubmission');
        await resetFn({
            month: resetTarget.month,
            branchId: resetTarget.id,
            deleteFromDrive: deleteDriveFiles,
        });
        toast({ title: '초기화 완료', description: `${resetTarget.branchName}의 제출 데이터가 초기화되었습니다.` });
    } catch(e: any) {
        console.error('Reset error: ', e);
        toast({ variant: 'destructive', title: '초기화 실패', description: e.message });
    } finally {
        setIsSubmittingAction(false);
        setResetTarget(null);
    }
  };

  const handleDeleteFile = async () => {
    if (!deleteFileTarget || !app) return;
    setIsSubmittingAction(true);

    try {
        const functions = getFunctions(app, 'us-central1');
        const deleteFn = httpsCallable(functions, 'deleteSubmissionFile');
        await deleteFn({
            month: deleteFileTarget.submission.month,
            branchId: deleteFileTarget.submission.id,
            fileType: deleteFileTarget.fileType,
            file: deleteFileTarget.file,
        });
        toast({ title: '파일 삭제 완료', description: `파일이 성공적으로 삭제되었습니다.` });
    } catch (e: any) {
        console.error('File delete error: ', e);
        toast({ variant: 'destructive', title: '파일 삭제 실패', description: e.message });
    } finally {
        setIsSubmittingAction(false);
        setDeleteFileTarget(null);
    }
  }


  const handleDownloadAllFiles = (submission: Submission) => {
    if (!submission.files) {
      toast({ variant: 'destructive', title: '파일 없음', description: '다운로드할 파일이 없습니다.' });
      return;
    }

    let downloadedCount = 0;
    fileTypes.forEach(fileType => {
      const category = submission.files[fileType];
      if (category && category.files) {
        category.files.forEach(file => {
          if (file.storageUrl) {
            window.open(file.storageUrl, '_blank');
            downloadedCount++;
          }
        });
      }
    });

    if (downloadedCount > 0) {
      toast({
        title: '다운로드 시작',
        description: `${downloadedCount}개의 파일을 새 탭에서 열었습니다. 브라우저의 팝업 차단을 확인해주세요.`,
      });
    } else {
      toast({
        variant: 'destructive',
        title: '파일 없음',
        description: '다운로드 가능한 파일이 없습니다.',
      });
    }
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

  const renderFile = (file: UploadedFile, fileType: string, index: number, submission: Submission) => (
    <div key={index} className="flex items-center gap-2 p-2 rounded-md bg-muted/50 border overflow-hidden">
        <FileText className="h-5 w-5 text-muted-foreground flex-shrink-0" />
        <div className="flex-grow overflow-hidden">
            <p className="text-sm font-medium truncate" title={file.filename}>{file.filename.substring(file.filename.indexOf('_') + 1)}</p>
             <p className="text-xs text-muted-foreground">
                {file.uploadedAt ? format(typeof file.uploadedAt === 'string' ? parseISO(file.uploadedAt) : (file.uploadedAt as any).toDate(), 'yyyy-MM-dd HH:mm') : ''}
            </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
            {file.storageUrl && 
                <Button asChild variant="link" size="sm" className="h-auto p-0 text-xs">
                <a href={file.storageUrl} target="_blank" rel="noopener noreferrer">다운로드</a>
                </Button>
            }
            {file.driveUrl && 
                <Button asChild variant="link" size="sm" className="h-auto p-0 text-xs text-blue-600">
                <a href={file.driveUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1">
                    Drive <ExternalLink className="h-3 w-3"/>
                </a>
                </Button>
            }
             {adminUser?.isAdmin && !submission.locked &&
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-7 w-7 text-destructive hover:bg-destructive/10"
                        onClick={() => setDeleteFileTarget({ submission, fileType: fileType as FileType, file })}
                    >
                        <Trash2 className="h-4 w-4"/>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>파일 삭제</p>
                  </TooltipContent>
                </Tooltip>
             }
        </div>
    </div>
  )

  const handleSelectAll = (checked: boolean) => {
    setSelectedRowIds(checked ? submissions.map(s => s.id) : []);
  };

  const handleSelectRow = (id: string, checked: boolean) => {
    setSelectedRowIds(prev => checked ? [...prev, id] : prev.filter(rowId => rowId !== id));
  };
  
  const handleSelectNotSubmitted = () => {
    const notSubmittedIds = submissions.filter(s => s.status === '미제출').map(s => s.id);
    setSelectedRowIds(notSubmittedIds);
  };

  const handleSelectFailedSync = () => {
    const failedIds = submissions.filter(s => s.locked && s.driveSyncStatus === 'failed').map(s => s.id);
    setSelectedRowIds(failedIds);
  };

  const handleBulkRetrySync = async () => {
    if (!app) return;
    // 동기화 대상은 '잠긴' 제출만 (재잠금 트리거와 동일 조건)
    const targets = selectedSubmissions.filter(s => s.locked && s.month);
    if (targets.length === 0) {
      toast({ variant: 'destructive', title: '재시도 불가', description: '선택된 지점 중 잠긴(제출 완료) 지점이 없습니다. 연동 재시도는 잠긴 제출에만 가능합니다.' });
      return;
    }
    setIsRetryingSync(true);
    try {
      const retryFn = httpsCallable(getFunctions(app, 'us-central1'), 'retryDriveSync');
      // 월별로 묶어서 호출 (대시보드는 보통 단일 월이지만 안전하게 그룹화)
      const byMonth = new Map<string, string[]>();
      for (const t of targets) {
        const arr = byMonth.get(t.month!) || [];
        arr.push(t.id);
        byMonth.set(t.month!, arr);
      }
      let queued = 0, skipped = 0;
      for (const [month, branchIds] of byMonth) {
        const res: any = await retryFn({ month, branchIds });
        queued += res?.data?.queued || 0;
        skipped += res?.data?.skipped || 0;
      }
      toast({
        title: '연동 재시도 요청 완료',
        description: `${queued}개 지점 재동기화를 시작했습니다.${skipped ? ` (${skipped}개는 조건에 맞지 않아 건너뜀)` : ''} 잠시 후 동기화 상태가 갱신됩니다.`,
      });
      setSelectedRowIds([]);
    } catch (e: any) {
      console.error('Bulk retry sync error:', e);
      toast({ variant: 'destructive', title: '재시도 실패', description: e.message || '처리 중 오류가 발생했습니다.' });
    } finally {
      setIsRetryingSync(false);
    }
  };

  const selectedSubmissions = submissions.filter(s => selectedRowIds.includes(s.id));
  const hasFailedSync = submissions.some(s => s.locked && s.driveSyncStatus === 'failed');
  const selectedLockedCount = selectedSubmissions.filter(s => s.locked).length;


  return (
    <>
      <div className="rounded-md border">
          <Table>
            <TableHeader className="sticky top-16 z-20 bg-background shadow-[0_1px_0_0_hsl(var(--border))]">
              <TableRow>
                <TableHead className="w-[40px] px-2">
                    <Checkbox
                        checked={selectedRowIds.length > 0 && selectedRowIds.length === submissions.length}
                        onCheckedChange={handleSelectAll}
                        aria-label="전체 선택"
                    />
                </TableHead>
                <TableHead className="w-[40px]"></TableHead>
                <TableHead>지점명</TableHead>
                <TableHead className="text-center w-[120px]">제출상태</TableHead>
                <TableHead className="text-center hidden md:table-cell">마감상태</TableHead>
                <TableHead className="hidden lg:table-cell">제출자</TableHead>
                <TableHead className="hidden lg:table-cell">최종 제출시각</TableHead>
                <TableHead className="text-center w-[110px]">잠금 상태</TableHead>
                <TableHead className="text-center w-[100px]">동기화</TableHead>
                <TableHead className="text-right">액션</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {submissions.map((sub) => (
                <React.Fragment key={sub.id}>
                    <TableRow
                      id={`submission-row-${sub.id}`}
                      data-state={openRow === sub.id ? 'open' : 'closed'}
                      onClick={() => toggleRow(sub.id)}
                      className={cn(
                        "cursor-pointer transition-colors hover:bg-muted/40 [&>td]:!py-2",
                        openRow === sub.id && "bg-muted/60 hover:bg-muted/60"
                      )}
                    >
                      <TableCell className="px-2" onClick={(e) => e.stopPropagation()}>
                         <Checkbox
                            checked={selectedRowIds.includes(sub.id)}
                            onCheckedChange={(checked) => handleSelectRow(sub.id, !!checked)}
                            aria-label={`${sub.branchName} 선택`}
                        />
                      </TableCell>
                      <TableCell className="p-0">
                         <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); toggleRow(sub.id); }} className="mx-auto" aria-label="세부 내역 펼치기">
                            <ChevronRight className={cn("h-4 w-4 transition-transform", openRow === sub.id && "rotate-90")} />
                        </Button>
                      </TableCell>
                        <TableCell className="font-medium">{sub.branchName}</TableCell>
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
                      <TableCell className="text-center">
                        <Tooltip>
                            <TooltipTrigger asChild>
                                 <Badge
                                variant="outline"
                                className={cn(
                                    sub.locked
                                    ? "border-gray-300"
                                    : "border-green-300 bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-300"
                                )}
                                >
                                {sub.locked ? <Lock className="mr-1 h-3 w-3" /> : <Unlock className="mr-1 h-3 w-3" />}
                                {sub.locked ? "잠김" : "열림"}
                                </Badge>
                            </TooltipTrigger>
                            <TooltipContent>
                                {sub.locked ? <p>제출이 잠겨 수정할 수 없습니다.</p> : <p>제출이 열려있어 수정 가능합니다.</p>}
                            </TooltipContent>
                        </Tooltip>
                      </TableCell>
                      <TableCell className="text-center">
                        {sub.locked && sub.driveSyncStatus ? (
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Badge variant="outline" className={
                                        sub.driveSyncStatus === 'completed' ? 'border-green-300 text-green-700 bg-green-50' :
                                        sub.driveSyncStatus === 'failed' ? 'border-red-300 text-red-700 bg-red-50' :
                                        'border-yellow-300 text-yellow-700 bg-yellow-50'
                                    }>
                                        {sub.driveSyncStatus === 'completed' ? '연동완료' : 
                                         sub.driveSyncStatus === 'failed' ? '연동실패' : '연동중'}
                                    </Badge>
                                </TooltipTrigger>
                                {sub.driveSyncStatus === 'failed' && (
                                    <TooltipContent>
                                        <p>드라이브 업로드에 실패했습니다. 잠금을 해제했다가 다시 잠그면 재시도됩니다.</p>
                                    </TooltipContent>
                                )}
                            </Tooltip>
                        ) : (
                            <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" onClick={(e) => e.stopPropagation()}>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent>
                             <DropdownMenuItem onClick={() => setNotificationTarget(sub)}>
                              <MessageSquareWarning className="mr-2 h-4 w-4" />
                              <span>수동 알림톡 발송</span>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                             {sub.locked ? (
                                <DropdownMenuItem onClick={() => setUnlockTarget(sub)} disabled={!adminUser?.isAdmin}>
                                    <Unlock className="mr-2 h-4 w-4" />
                                    <span>잠금 해제</span>
                                </DropdownMenuItem>
                            ) : (
                                <DropdownMenuItem onClick={() => setLockTarget(sub)} disabled={!adminUser?.isAdmin || sub.status === '미제출'}>
                                    <Lock className="mr-2 h-4 w-4" />
                                    <span>제출 잠금</span>
                                </DropdownMenuItem>
                            )}
                             {adminUser?.role === 'master' && sub.status !== '미제출' && (
                                <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={() => setResetTarget(sub)} className="text-destructive focus:text-destructive">
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    <span>제출 초기화</span>
                                </DropdownMenuItem>
                                </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell colSpan={10} className="p-0 border-none">
                        <Collapsible open={openRow === sub.id}>
                          <CollapsibleContent>
                              <div className="p-4 bg-gray-50 dark:bg-gray-800/50">
                                {sub.status === '미제출' ? (
                                    <p className="text-muted-foreground text-sm py-4 text-center">해당 월의 제출 내역이 없습니다.</p>
                                ) : (
                                <>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {fileTypes.map((type) => {
                                        const category = sub.files?.[type];
                                        const files = category?.files || [];
                                        const requirement = fileRequirements[type as FileType];
                                        const isComplete = requirement && ((files.length >= requirement.value && requirement.type === 'min') || (files.length === requirement.value && requirement.type === 'exact'));

                                        return (
                                        <div key={type} className={'p-3 rounded-lg flex flex-col gap-2'}>
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                                {isComplete ? <CheckCircle2 className="h-5 w-5 text-green-600"/> : <XCircle className="h-5 w-5 text-red-600"/>}
                                                <p className="font-semibold text-sm truncate">{type}</p>
                                            </div>
                                            <Badge variant="outline" className={isComplete ? "border-green-300" : "border-red-300"}>
                                                {files.length} / {requirement.value}{requirement.type === 'min' ? '+' : ''}
                                            </Badge>
                                        </div>
                                        {files.length > 0 ? (
                                            <div className="flex flex-col gap-2 pl-1">
                                                {files.map((file, i) => renderFile(file, type, i, sub))}
                                            </div>
                                        ) : (
                                            <p className="text-xs text-muted-foreground mt-1 pl-7">미제출</p>
                                        )}
                                        </div>
                                        )
                                    })}
                                    </div>
                                    <Separator className="my-4" />
                                    <FinancialSummary submission={sub} />
                                    <Separator className="my-4" />
                                    <div className="flex items-center justify-end gap-2 px-1 pb-2">
                                        <Button variant="outline" size="sm" onClick={() => handleDownloadAllFiles(sub)}>
                                            <FileDown className="mr-2 h-4 w-4" />
                                            전체 파일 다운로드
                                        </Button>
                                    </div>
                                </>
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

       {selectedRowIds.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 p-4">
            <div className="max-w-3xl mx-auto">
                <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl shadow-2xl bg-background border animate-in slide-in-from-bottom-10">
                    <div className="font-semibold">
                        {selectedRowIds.length}개 지점 선택됨
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="ghost" size="sm" onClick={() => setSelectedRowIds([])}>선택 해제</Button>
                        <Button variant="outline" size="sm" onClick={handleSelectNotSubmitted} disabled={!submissions.some(s => s.status === '미제출')}>미제출만 선택</Button>
                        <Button variant="outline" size="sm" onClick={handleSelectFailedSync} disabled={!hasFailedSync}>연동실패만 선택</Button>
                        {adminUser?.isAdmin && (
                          <Button size="sm" variant="secondary" onClick={handleBulkRetrySync} disabled={isRetryingSync || selectedLockedCount === 0}>
                              {isRetryingSync ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                              연동 재시도{selectedLockedCount > 0 ? ` (${selectedLockedCount})` : ''}
                          </Button>
                        )}
                        <Button size="sm" onClick={() => setIsBulkSendOpen(true)}>
                            <Send className="mr-2 h-4 w-4" />
                            알림톡 일괄 발송
                        </Button>
                    </div>
                </div>
            </div>
        </div>
      )}

      
      {notificationTarget && (
        <SendAlimtalkDialog
          submission={notificationTarget}
          open={!!notificationTarget}
          onOpenChange={() => setNotificationTarget(null)}
        />
      )}

      {selectedSubmissions.length > 0 && (
          <BulkAlimtalkDialog 
            submissions={selectedSubmissions}
            open={isBulkSendOpen}
            onOpenChange={setIsBulkSendOpen}
          />
      )}

      <AlertDialog open={!!unlockTarget} onOpenChange={(o) => !isSubmittingAction && setUnlockTarget(null)}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>{unlockTarget?.branchName} 제출을 잠금 해제하시겠습니까?</AlertDialogTitle>
                <AlertDialogDescription>
                    잠금을 해제하면 해당 지점에서 파일을 다시 추가하거나 삭제할 수 있게 됩니다. 이 작업은 로그에 기록됩니다.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel disabled={isSubmittingAction}>취소</AlertDialogCancel>
                <AlertDialogAction onClick={handleUnlockSubmission} disabled={isSubmittingAction}>
                    {isSubmittingAction && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {isSubmittingAction ? '처리 중...' : '확인 및 잠금 해제'}
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
       <AlertDialog open={!!lockTarget} onOpenChange={(o) => !isSubmittingAction && setLockTarget(null)}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>{lockTarget?.branchName} 제출을 잠그시겠습니까?</AlertDialogTitle>
                <AlertDialogDescription>
                    제출을 잠그면 해당 지점에서 더 이상 파일을 수정하거나 제출할 수 없게 됩니다.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel disabled={isSubmittingAction}>취소</AlertDialogCancel>
                <AlertDialogAction onClick={handleLockSubmission} disabled={isSubmittingAction}>
                    {isSubmittingAction && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {isSubmittingAction ? '처리 중...' : '확인 및 잠금'}
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={!!resetTarget} onOpenChange={(o) => !isSubmittingAction && setResetTarget(null)}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>{resetTarget?.branchName}의 {resetTarget?.month}월 제출 자료를 초기화하시겠습니까?</AlertDialogTitle>
                <AlertDialogDescription>
                    업로드된 모든 파일이 Storage에서 삭제되며, 제출 기록이 초기화됩니다. 이 작업은 되돌릴 수 없습니다.
                </AlertDialogDescription>
            </AlertDialogHeader>
             <div className="flex items-center space-x-2 my-4">
                <Checkbox id="delete-drive-files" checked={deleteDriveFiles} onCheckedChange={c => setDeleteDriveFiles(!!c)} />
                <Label htmlFor="delete-drive-files" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                    Google Drive 파일도 함께 삭제합니다.
                </Label>
            </div>
            <AlertDialogFooter>
                <AlertDialogCancel disabled={isSubmittingAction}>취소</AlertDialogCancel>
                <AlertDialogAction onClick={handleResetSubmission} disabled={isSubmittingAction} className="bg-destructive hover:bg-destructive/90">
                    {isSubmittingAction && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {isSubmittingAction ? '초기화 중...' : '확인 및 초기화'}
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={!!deleteFileTarget} onOpenChange={(o) => !isSubmittingAction && setDeleteFileTarget(null)}>
          <AlertDialogContent>
              <AlertDialogHeader>
                  <AlertDialogTitle>파일을 삭제하시겠습니까?</AlertDialogTitle>
                  <AlertDialogDescription>
                      '{deleteFileTarget?.file.filename.substring(deleteFileTarget.file.filename.indexOf('_') + 1)}' 파일을 삭제합니다. 이 작업은 되돌릴 수 없습니다.
                  </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                  <AlertDialogCancel disabled={isSubmittingAction}>취소</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDeleteFile} disabled={isSubmittingAction} className="bg-destructive hover:bg-destructive/90">
                      {isSubmittingAction && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      삭제
                  </AlertDialogAction>
              </AlertDialogFooter>
          </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
