'use client';
import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { SummaryCard } from '@/components/submit/SummaryCard';
import { FileUploadCard } from '@/components/submit/FileUploadCard';
import { fileTypes, FileType, UploadedFile, Submission, Branch, SubmissionFiles, DEADLINE_DAY, fileNameMatchesKeyword, fileNameRecommendText } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Loader2, Building, AlertTriangle, User, ArrowLeft, Lock, FileText } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useFirestore, useCollection, useDoc, useFirebaseApp } from '@/firebase';
import { uploadFile, deleteFileFromStorage } from '@/firebase/storage';
import { isEncryptedOfficeFile } from '@/lib/file-encryption';
import { collection, doc, updateDoc, serverTimestamp, getDoc, query, orderBy, arrayUnion, arrayRemove } from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { useToast } from '@/hooks/use-toast';
import { getMonthsForSelector } from '@/lib/mock-data';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DeadlineInfo } from '@/components/submit/DeadlineInfo';
import { CompletionCard } from '@/components/submit/CompletionCard';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

const fileRequirements: Record<FileType, { type: 'min' | 'exact', value: number, description: string }> = {
  '사업자·예비비 계좌 거래내역': { type: 'min', value: 2, description: '최소 2개' },
  '급여대장': { type: 'exact', value: 3, description: '3개' },
  '업무일지': { type: 'exact', value: 1, description: '1개' },
  '지출내역서': { type: 'exact', value: 1, description: '1개' },
  '환불 리스트': { type: 'exact', value: 1, description: '1개' },
  '미수금 관리 내역': { type: 'exact', value: 1, description: '1개' },
  '정산표': { type: 'exact', value: 1, description: '1개' },
};

const checkRequirement = (fileType: FileType, count: number): boolean => {
  const req = fileRequirements[fileType];
  if (!req) return false;
  if (req.type === 'min') {
    return count >= req.value;
  }
  return count === req.value;
};

// 파일명에 지점명이 없으면 확장자 앞에 지점명을 덧붙인다 (경로에 안전한 문자만 사용)
const appendBranchName = (filename: string, branchName: string): string => {
  const normalize = (s: string) => s.replace(/\s+/g, '');
  const safeBranch = branchName.replace(/[/\\:*?"<>|]/g, '').trim();
  if (!safeBranch || normalize(filename).includes(normalize(safeBranch))) return filename;
  const dot = filename.lastIndexOf('.');
  return dot > 0
    ? `${filename.slice(0, dot)}_${safeBranch}${filename.slice(dot)}`
    : `${filename}_${safeBranch}`;
};

const createInitialFilesState = (): SubmissionFiles => {
  const initialState: SubmissionFiles = {};
  fileTypes.forEach(type => {
    initialState[type] = {
      files: [],
      isComplete: false,
      requirement: fileRequirements[type]
    };
  });
  return initialState;
};

export default function SubmitPage() {
  const db = useFirestore();
  const app = useFirebaseApp();
  const { toast } = useToast();

  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
  const [submitterName, setSubmitterName] = useState('');
  const [files, setFiles] = useState<SubmissionFiles>(createInitialFilesState());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isConfirmingSubmit, setIsConfirmingSubmit] = useState(false);
  const [deletingFilename, setDeletingFilename] = useState<string | null>(null);
  
  const [month, setMonth] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const months = getMonthsForSelector();
    if (months.length > 0) {
      setMonth(months[0].value);
    }
    setIsLoading(false);
  }, []);
  
  const branchesQuery = useMemo(() => {
    if (!db) return null;
    return query(collection(db, 'branches'), orderBy('name', 'asc'));
  }, [db]);
  const { data: branches, loading: branchesLoading } = useCollection<Branch>(branchesQuery);

  const subDocRef = useMemo(() => {
    if (!db || !selectedBranch || !month) return null;
    return doc(db, 'submissions', month, 'data', selectedBranch.id);
  }, [db, selectedBranch, month]);
  const { data: submissionData, loading: submissionLoading } = useDoc<Submission>(subDocRef);

  useEffect(() => {
    if (submissionData) {
      const newFilesState = createInitialFilesState();
      for (const type of fileTypes) {
        const serverCategory = submissionData.files?.[type];
        const currentFiles = serverCategory?.files || [];
        const isComplete = checkRequirement(type, currentFiles.length);

        newFilesState[type] = {
          ...newFilesState[type]!,
          ...serverCategory,
          files: currentFiles,
          isComplete: isComplete,
        };
      }
      setFiles(newFilesState);
      setSubmitterName(submissionData.submitterName || '');
    } else if (!submissionLoading) { // Only reset if not loading and no data
      setFiles(createInitialFilesState());
      setSubmitterName('');
    }
  }, [submissionData, submissionLoading]);

  const { completedCategoriesCount, allCategoriesComplete } = useMemo(() => {
    const fileTypesArray = Object.keys(fileRequirements) as FileType[];
    
    const completedCount = fileTypesArray.filter(fileType => {
      const category = files[fileType];
      return checkRequirement(fileType, category?.files?.length ?? 0);
    }).length;

    const allComplete = completedCount === fileTypesArray.length;

    return {
      completedCategoriesCount: completedCount,
      allCategoriesComplete: allComplete,
    };
  }, [files]);
  
  const handleFileUpload = async (fileType: FileType, newFiles: File[]) => {
    if (!selectedBranch || !subDocRef || newFiles.length === 0) return;

    const submissionDoc = await getDoc(subDocRef);
    if (!submissionDoc.exists()) {
        toast({ variant: 'destructive', title: '오류', description: '해당 월의 제출이 시작되지 않았습니다. 관리자에게 문의하세요.' });
        return;
    }

    // 하드 차단: 열기 암호가 걸린 엑셀은 업로드 자체를 막는다 (암호 해제 후 재제출 유도)
    const encryptedNames: string[] = [];
    const uploadable: File[] = [];
    for (const f of newFiles) {
        if (await isEncryptedOfficeFile(f)) {
            encryptedNames.push(f.name);
        } else {
            uploadable.push(f);
        }
    }
    if (encryptedNames.length > 0) {
        toast({
            variant: 'destructive',
            title: '🔒 암호가 걸린 파일입니다',
            description: `${encryptedNames.join(', ')} — 엑셀에서 [파일 → 정보 → 통합문서 보호 → 암호 설정]을 해제하고 다시 올려주세요. (암호 파일은 분석이 불가합니다)`,
        });
    }
    if (uploadable.length === 0) return;
    newFiles = uploadable;

    // 소프트 경고: 파일명에 권장 키워드가 없으면 안내만 하고 업로드는 그대로 진행
    const unmatched = newFiles.filter((f) => !fileNameMatchesKeyword(fileType, f.name)).map((f) => f.name);
    if (unmatched.length > 0) {
        toast({
            title: '⚠️ 파일명 확인 권장',
            description: `${fileNameRecommendText(fileType)}. (${unmatched.join(', ')} 파일은 그대로 첨부되었습니다)`,
        });
    }

    // 한 번에 여러 파일을 선택해도 index가 겹치지 않도록, 기존 파일들의 최대 index를 기준으로 순번 부여
    // (배열 길이를 쓰면 다중 선택 시 stale state로 같은 index가 중복되어 Storage 경로가 덮어써질 수 있음)
    const existingForType = files[fileType]?.files || [];
    const maxIndex = existingForType.reduce((m, f) => {
        const n = parseInt(f.filename.split('_')[0], 10);
        return Number.isNaN(n) ? m : Math.max(m, n);
    }, -1);

    for (let i = 0; i < newFiles.length; i++) {
        const file = newFiles[i];
        const index = maxIndex + 1 + i;
        const storedBaseName = appendBranchName(file.name, selectedBranch.name);
        const indexedFilename = `${index}_${storedBaseName}`;
        const filePath = `submissions/${month}/${selectedBranch.id}/${fileType}/${indexedFilename}`;
        
        try {
            const downloadURL = await uploadFile(file, filePath);
            
            const newFileEntry: UploadedFile = {
                filename: indexedFilename,
                storageUrl: downloadURL,
                uploadedAt: new Date().toISOString(),
            };
            
            await updateDoc(subDocRef, { 
                [`files.${fileType}.files`]: arrayUnion(newFileEntry),
                lastUploadAt: serverTimestamp(),
                ...(submitterName.trim() && { submitterName: submitterName.trim() })
            });

            // Optimistic update of local state
            setFiles(prev => {
                const newState = { ...prev };
                const category = newState[fileType];
                const newFileList = [...(category?.files || []), newFileEntry];
                
                newState[fileType] = {
                    ...category!,
                    files: newFileList,
                };
                
                // Recalculate completion for all categories
                for (const type of fileTypes) {
                    const categoryToUpdate = newState[type];
                    if (categoryToUpdate) {
                        categoryToUpdate.isComplete = checkRequirement(type, (categoryToUpdate.files ?? []).length);
                    }
                }
                return newState;
            });

            toast({ title: `${fileType} 파일 추가 성공!`, description: file.name });
        } catch (error) {
            console.error("File upload error:", error);
            toast({ variant: 'destructive', title: '업로드 실패', description: `${file.name} 업로드 중 오류가 발생했습니다.` });
            break; 
        }
    }
  };

  const handleFileDelete = async (fileType: FileType, filename: string) => {
    if (!selectedBranch || !subDocRef) return;

    const fileToDelete = files[fileType]?.files?.find(f => f.filename === filename);
    if (!fileToDelete) {
      toast({ variant: 'destructive', title: '오류', description: '삭제할 파일을 찾을 수 없습니다.' });
      return;
    }

    setDeletingFilename(filename);

    try {
      const filePath = `submissions/${month}/${selectedBranch.id}/${fileType}/${filename}`;
      await deleteFileFromStorage(filePath);
      // Drive 파일 삭제
      if (fileToDelete.driveFileId && app) {
        try {
          const fns = getFunctions(app, 'us-central1');
          const deleteDriveFn = httpsCallable(fns, 'deleteDriveFileByBranch');
          await deleteDriveFn({ driveFileId: fileToDelete.driveFileId });
        } catch (driveErr) {
          console.warn('Drive 파일 삭제 실패:', driveErr);
        }
      }

      await updateDoc(subDocRef, {
        [`files.${fileType}.files`]: arrayRemove(fileToDelete),
        lastUploadAt: serverTimestamp(),
      });
      
      toast({ title: '파일 삭제 성공', description: `${filename}이(가) 삭제되었습니다.` });
    } catch (error) {
      console.error("File delete error:", error);
      toast({ variant: 'destructive', title: '삭제 실패', description: `${filename} 삭제 중 오류가 발생했습니다.` });
    } finally {
      setDeletingFilename(null);
    }
  };


  const handleFinalSubmit = async () => {
    if (!submitterName.trim()) {
      toast({
        variant: 'destructive',
        title: '제출자 정보 누락',
        description: '제출자 성함을 입력해주세요.',
      });
      return;
    }
    if (!subDocRef || !allCategoriesComplete) return;

    setIsSubmitting(true);
    setIsConfirmingSubmit(false);

    try {
      const now = new Date();
      const deadline = new Date(`${month}-${String(DEADLINE_DAY).padStart(2, '0')}T23:59:00+09:00`);
      const newDeadlineStatus = now <= deadline ? '기한내' : '지각';
      await updateDoc(subDocRef, {
        submittedAt: serverTimestamp(),
        submitterName: submitterName.trim(),
        locked: true,
        lockedAt: serverTimestamp(),
        status: '완료',
        deadlineStatus: newDeadlineStatus,
        driveSyncStatus: 'pending',
      });
      // UI will update via `useDoc` listener and show completion card
    } catch (error) {
      console.error("Submit error: ", error);
      toast({ variant: 'destructive', title: '제출 실패', description: '최종 제출 중 오류가 발생했습니다.' });
    } finally {
        setIsSubmitting(false);
    }
  }

  const handleGoBackToBranchSelection = () => {
    setSelectedBranch(null);
    setFiles(createInitialFilesState());
    setSubmitterName('');
  };
  
  if (branchesLoading || isLoading) {
    return (
        <div className="flex items-center justify-center h-[60vh]">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="ml-4 text-lg">데이터를 불러오는 중입니다...</p>
        </div>
    );
  }

  const isLocked = submissionData?.locked === true;

  if (submissionData && isLocked) {
    return <CompletionCard submission={{ ...submissionData, month: submissionData.month || month }} onReset={handleGoBackToBranchSelection} />;
  }
  
  return (
    <div className="container mx-auto max-w-5xl space-y-8">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Building className="h-6 w-6 text-primary" />1. 지점 및 제출 월 선택</CardTitle>
          <CardDescription>보고서를 제출할 지점과 해당 월을 선택해주세요.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Select onValueChange={(branchId) => setSelectedBranch(branches?.find(b => b.id === branchId) || null)} value={selectedBranch?.id}>
            <SelectTrigger className="w-full h-12 text-base">
                <SelectValue placeholder="지점을 선택하세요..." />
            </SelectTrigger>
            <SelectContent>
                {branches?.filter(b => b.active).map(branch => (
                    <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>
                ))}
            </SelectContent>
          </Select>
          <Select value={month} onValueChange={setMonth} disabled={isLoading || getMonthsForSelector().length === 0}>
            <SelectTrigger className="w-full h-12 text-base">
                <SelectValue placeholder="제출 월 선택" />
            </SelectTrigger>
            <SelectContent>
                {getMonthsForSelector().map(m => (
                    <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>
      
      <div className={cn(!selectedBranch && "opacity-30 pointer-events-none")}>
        <div className="space-y-8">
          <DeadlineInfo month={month} />
           {process.env.NEXT_PUBLIC_GUIDE_URL && (
                <Card className="bg-blue-50 border-blue-200 dark:bg-blue-950 dark:border-blue-800">
                    <div className="flex flex-wrap items-center justify-between gap-4 p-4">
                        <div className="flex items-center gap-3">
                            <span className="text-2xl" role="img" aria-label="clipboard">📋</span>
                            <div>
                                <h3 className="font-semibold text-blue-900 dark:text-blue-200">제출 방법을 모르시나요?</h3>
                                <p className="text-sm text-muted-foreground">상세한 작성 가이드를 노션에서 확인하세요.</p>
                            </div>
                        </div>
                        <Button asChild>
                            <Link href={process.env.NEXT_PUBLIC_GUIDE_URL} target="_blank" rel="noopener noreferrer">
                                가이드 보기 &rarr;
                            </Link>
                        </Button>
                    </div>
                </Card>
            )}
          <SummaryCard
            branchName={selectedBranch?.name || "지점"}
            month={new Date(month).getMonth() + 1 + ''}
            completedCategories={completedCategoriesCount}
            totalCategories={fileTypes.length}
          />
           <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                <Card className="md:col-span-2">
                    <CardHeader>
                        <CardTitle className="text-lg flex items-center gap-2">
                            <User className="h-5 w-5 text-primary" />
                            2. 제출자 정보 입력
                        </CardTitle>
                        <CardDescription>보고서를 제출하는 담당자분의 성함을 입력해주세요.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Input
                            placeholder="예: 홍길동"
                            value={submitterName}
                            onChange={(e) => setSubmitterName(e.target.value)}
                            disabled={isLocked}
                        />
                    </CardContent>
                </Card>

                <Button variant="outline" onClick={handleGoBackToBranchSelection} className="h-14">
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    지점 다시 선택
                </Button>
            </div>
          {submissionLoading ? (
            <div className="flex items-center justify-center h-64">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="ml-4 text-lg">제출 내역을 불러오는 중입니다...</p>
            </div>
          ) : submissionData === null ? (
            <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>제출이 시작되지 않았습니다</AlertTitle>
                <AlertDescription>
                  해당 월의 보고서 제출이 아직 시작되지 않았습니다. 관리자에게 문의하여 제출을 시작해달라고 요청하세요.
                </AlertDescription>
            </Alert>
          ) : isLocked ? (
            <Alert>
                <Lock className="h-4 w-4" />
                <AlertTitle>제출이 완료되어 잠겼습니다</AlertTitle>
                <AlertDescription>
                    제출이 최종 완료되어 더 이상 수정할 수 없습니다. 변경사항이 있는 경우 본사 담당자에게 연락하여 잠금 해제를 요청하세요.
                </AlertDescription>
            </Alert>
          ) : (
          <>
            <h3 className="text-xl font-bold flex items-center gap-2"><FileText className="h-6 w-6 text-primary"/>3. 파일 업로드</h3>
            <div className="grid gap-6">
              {fileTypes.map((type, index) => (
                <FileUploadCard
                  key={type}
                  fileType={type}
                  description={fileDescriptions[type]}
                  guidance={fileGuidance[type]}
                  fileNumber={index + 1}
                  categoryData={files[type]}
                  requirement={fileRequirements[type]}
                  onFileUpload={(newFiles) => handleFileUpload(type, newFiles)}
                  onFileDelete={handleFileDelete}
                  deletingFilename={deletingFilename}
                  isLocked={isLocked}
                />
              ))}
            </div>
            <div className="flex justify-end pt-4">
              <Button
                size="lg"
                className="w-full md:w-auto font-bold text-lg"
                disabled={!allCategoriesComplete || !submitterName.trim() || isSubmitting || submissionLoading || isLocked}
                onClick={() => setIsConfirmingSubmit(true)}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    제출 중...
                  </>
                ) : '최종 제출하기'}
              </Button>
            </div>
          </>
          )}
        </div>
      </div>
      <AlertDialog open={isConfirmingSubmit} onOpenChange={setIsConfirmingSubmit}>
        <AlertDialogContent>
            <AlertDialogHeader>
            <AlertDialogTitle>최종 제출하시겠습니까?</AlertDialogTitle>
            <AlertDialogDescription>
                제출 후에는 더 이상 수정할 수 없습니다. 모든 파일이 올바르게 첨부되었는지 다시 한번 확인해주세요.
            </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
            <AlertDialogCancel disabled={isSubmitting}>취소</AlertDialogCancel>
            <AlertDialogAction onClick={handleFinalSubmit} disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                확인 및 제출
            </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

const fileDescriptions: Record<FileType, string> = {
  '사업자·예비비 계좌 거래내역': '사업자 계좌 + 세금 예비비 계좌 거래 내역',
  '급여대장': '총페이롤, 개인페이롤, 지점 급여 리스트 3개 파일',
  '업무일지': '이번 달 주요 업무 내역, 특이사항',
  '지출내역서': '항목별 지출 내역 (전월 16일 ~ 당월 15일)',
  '환불 리스트': '당월 환불 처리 내역',
  '미수금 관리 내역': 'PT, FC 미수금 누적 관리',
  '정산표': '월별 최종 정산 내역',
};

// 각 항목별 첨부 안내 문구 (파일명 규칙 등)
const fileGuidance: Record<FileType, string[]> = {
  '사업자·예비비 계좌 거래내역': [
    '개인지점: 사업자 계좌 + 세금 예비비 계좌 + 예비비 계좌 거래내역',
    '법인지점: 사업자 계좌 + 세금 예비비 계좌 거래내역',
    '모든 계좌 거래 내역은 정산기간 기준으로 첨부해 주세요.',
    '사업자 계좌에는 정산 당일 주주 정산금 이체 내역이 포함되어 있어야 합니다.',
    "각 계좌 거래내역을 별도 파일로 올리고, 파일명에 '사업자 계좌' / '세금 예비비 계좌' / '예비비 계좌'를 각각 포함해 주세요. (개인지점 3개 / 법인지점 2개)",
  ],
  '급여대장': [
    '개인 페이롤의 경우 폴더를 첨부하는 방식이 아닌, 알집으로 묶어 zip 파일로 첨부해 주세요.',
    "3개 파일을 각각 '급여리스트' / '총페이롤' / '개인 페이롤' 이름으로 나누어 첨부해 주세요.",
  ],
  '업무일지': [
    "파일명에 반드시 '업무일지' 단어를 포함해 주세요.",
  ],
  '지출내역서': [
    "파일명에 반드시 '지출내역서' 단어를 포함해 주세요.",
  ],
  '환불 리스트': [
    "파일명에 반드시 '환불리스트' 단어를 포함해 주세요.",
  ],
  '미수금 관리 내역': [
    "파일명에 반드시 '미수금 관리 내역' 단어를 포함해 주세요.",
  ],
  '정산표': [
    "파일명에 반드시 '정산표' 단어를 포함해 주세요.",
  ],
};
