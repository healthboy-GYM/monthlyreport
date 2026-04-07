'use client';
import React, { useState, useMemo, useEffect } from 'react';
import { SummaryCard } from '@/components/submit/SummaryCard';
import { FileUploadCard } from '@/components/submit/FileUploadCard';
import { fileTypes, FileType, FileEntry, Submission, Branch } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Loader2, Building } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useFirestore, useCollection, useDoc } from '@/firebase';
import { uploadFile } from '@/firebase/storage';
import { collection, doc, setDoc, serverTimestamp, getDoc, query, orderBy } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { getMonthsForSelector } from '@/lib/mock-data';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DeadlineInfo } from '@/components/submit/DeadlineInfo';
import { CompletionCard } from '@/components/submit/CompletionCard';

type FilesState = { [K in FileType]?: FileEntry };

export default function SubmitPage() {
  const db = useFirestore();
  const { toast } = useToast();

  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
  const [files, setFiles] = useState<FilesState>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const month = useMemo(() => getMonthsForSelector()[0].value, []);
  
  const branchesQuery = useMemo(() => {
    if (!db) return null;
    return query(collection(db, 'branches'), orderBy('name', 'asc'));
  }, [db]);
  const { data: branches, loading: branchesLoading } = useCollection<Branch>(branchesQuery);

  const subDocRef = useMemo(() => {
    if (!db || !selectedBranch) return null;
    return doc(db, 'submissions', month, 'data', selectedBranch.id);
  }, [db, selectedBranch, month]);
  const { data: submissionData, loading: submissionLoading } = useDoc<Submission>(subDocRef);

  useEffect(() => {
    // submissionData가 로드되거나 변경될 때 files 상태 업데이트
    if (submissionData) {
      setFiles(submissionData.files);
      // 최종 제출된 상태인지 확인
      if (submissionData.submittedAt) {
        setIsSubmitted(true);
      } else {
        setIsSubmitted(false);
      }
    } else {
      // 해당 지점의 제출 문서가 없으면 초기화
      setFiles({});
      setIsSubmitted(false);
    }
  }, [submissionData]);

  const completedFilesCount = useMemo(() => Object.values(files).filter(f => f?.uploaded).length, [files]);
  const allFilesUploaded = useMemo(() => completedFilesCount === fileTypes.length, [completedFilesCount]);

  const handleFileUpload = async (fileType: FileType, file: File) => {
    if (!selectedBranch || !subDocRef) return;
    
    const filePath = `submissions/${month}/${selectedBranch.id}/${fileType}/${file.name}`;
    
    try {
      const downloadURL = await uploadFile(file, filePath);
      const newFileEntry: FileEntry = {
        uploaded: true,
        filename: file.name,
        storageUrl: downloadURL,
        driveFileId: null,
        driveUrl: null,
        uploadedAt: new Date().toISOString(),
      };
      const updatedFiles = { ...files, [fileType]: newFileEntry };
      setFiles(updatedFiles);

      // Instantly save file progress to Firestore
      // The Cloud Function will trigger on this change and update statuses
      await setDoc(subDocRef, { 
          branchName: selectedBranch.name,
          files: updatedFiles,
          updatedAt: serverTimestamp(),
          lastUploadAt: serverTimestamp(),
      }, { merge: true });

      toast({ title: `${fileType} 업로드 성공!`, description: file.name });
    } catch (error) {
      console.error("File upload error:", error);
      toast({ variant: 'destructive', title: '업로드 실패', description: '파일 업로드 중 오류가 발생했습니다. Firebase 설정을 확인해주세요.' });
    }
  };

  const handleFinalSubmit = async () => {
    if (!subDocRef || completedFilesCount === 0) return;

    setIsSubmitting(true);
    
    try {
      await setDoc(subDocRef, {
        submittedAt: serverTimestamp(),
        // The final status will be set by the cloud function, but we can set a temporary one
        status: allFilesUploaded ? '완료' : '부분제출',
      }, { merge: true });
      
      // The useDoc hook will automatically receive the update, which sets isSubmitted to true
      // No need for setTimeout
      // setIsSubmitted(true) will be handled by useEffect on submissionData change

    } catch (error) {
      console.error("Submit error: ", error);
      toast({ variant: 'destructive', title: '제출 실패', description: '최종 제출 중 오류가 발생했습니다.' });
    } finally {
        setIsSubmitting(false);
    }
  }

  if (isSubmitted && submissionData) {
    return <CompletionCard submission={submissionData} onReset={() => window.location.reload()} />;
  }

  if (branchesLoading) {
    return (
        <div className="flex items-center justify-center h-[60vh]">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="ml-4 text-lg">지점 목록을 불러오는 중입니다...</p>
        </div>
    );
  }
  
  if (!selectedBranch) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
          <Card className="w-full max-w-md">
              <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Building className="h-6 w-6 text-primary"/>지점 선택</CardTitle>
                  <CardDescription>보고서를 제출할 지점을 선택해주세요.</CardDescription>
              </CardHeader>
              <CardContent>
                  <Select onValueChange={(branchId) => setSelectedBranch(branches?.find(b => b.id === branchId) || null)}>
                      <SelectTrigger className="w-full h-12 text-base">
                          <SelectValue placeholder="지점을 선택하세요..." />
                      </SelectTrigger>
                      <SelectContent>
                          {branches?.filter(b => b.active).map(branch => (
                              <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>
                          ))}
                      </SelectContent>
                  </Select>
              </CardContent>
          </Card>
      </div>
    )
  }

  return (
    <div className="container mx-auto max-w-5xl space-y-8">
      <DeadlineInfo month={month} />
      <SummaryCard
        branchName={selectedBranch.name}
        month={new Date(month).getMonth() + 1 + ''}
        completedFiles={completedFilesCount}
        totalFiles={fileTypes.length}
      />
      {submissionLoading ? (
        <div className="flex items-center justify-center h-64">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="ml-4 text-lg">제출 내역을 불러오는 중입니다...</p>
        </div>
      ) : (
      <>
        <div className="grid gap-6">
          {fileTypes.map((type, index) => (
            <FileUploadCard
              key={type}
              fileType={type}
              description={fileDescriptions[type]}
              fileNumber={index + 1}
              fileData={files[type]}
              onFileUpload={(file) => handleFileUpload(type, file)}
            />
          ))}
        </div>
        <div className="flex justify-end pt-4">
          <Button
            size="lg"
            className="w-full md:w-auto font-bold text-lg"
            disabled={completedFilesCount === 0 || isSubmitting || submissionLoading}
            onClick={handleFinalSubmit}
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
  );
}

const fileDescriptions: Record<FileType, string> = {
  '사업자·예비비 계좌 거래내역': '사업자 계좌 + 세금 예비비 계좌 거래 내역',
  '급여대장': '총페이롤, 개인페이롤, 지점 급여 리스트 통합 파일',
  '업무일지': '이번 달 주요 업무 내역, 특이사항',
  '지출내역서': '항목별 지출 내역 (전월 16일 ~ 당월 15일)',
  '환불 리스트': '당월 환불 처리 내역',
  '미수금 관리 내역': 'PT, FC 미수금 누적 관리',
  '정산표': '월별 최종 정산 내역',
};
