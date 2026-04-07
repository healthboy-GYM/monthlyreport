'use client';
import React, { useState, useMemo, useEffect } from 'react';
import { SummaryCard } from '@/components/submit/SummaryCard';
import { FileUploadCard } from '@/components/submit/FileUploadCard';
import { fileTypes, FileType, FileEntry, Submission } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { PartyPopper, Loader2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useUser, useFirestore, useCollection } from '@/firebase';
import { uploadFile } from '@/firebase/storage';
import { collection, doc, setDoc, serverTimestamp, query, where, getDocs, addDoc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { getMonthsForSelector } from '@/lib/mock-data';

type FilesState = { [K in FileType]?: FileEntry };

export default function SubmitPage() {
  const { user, branch } = useUser();
  const db = useFirestore();
  const { toast } = useToast();
  
  const [files, setFiles] = useState<FilesState>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [existingSubmission, setExistingSubmission] = useState<Submission | null>(null);

  const month = useMemo(() => getMonthsForSelector()[0].value, []);

  useEffect(() => {
    if (!db || !branch) return;
    const findExistingSubmission = async () => {
      const q = query(collection(db, 'submissions'), where('branchId', '==', branch.id), where('month', '==', month));
      const querySnapshot = await getDocs(q);
      if (!querySnapshot.empty) {
        const submissionDoc = querySnapshot.docs[0];
        const submissionData = { id: submissionDoc.id, ...submissionDoc.data() } as Submission;
        setExistingSubmission(submissionData);
        setFiles(submissionData.files);
      }
    };
    findExistingSubmission();
  }, [db, branch, month]);

  const completedFilesCount = useMemo(() => {
    return Object.values(files).filter((file) => file?.uploaded).length;
  }, [files]);

  const allFilesUploaded = useMemo(() => {
    return completedFilesCount === fileTypes.length;
  }, [completedFilesCount]);

  const handleFileUpload = async (fileType: FileType, file: File) => {
    if (!user || !branch) return;
    
    const submissionId = existingSubmission?.id || doc(collection(db!, 'submissions')).id;
    const filePath = `submissions/${submissionId}/${fileType}-${file.name}`;
    
    try {
      const downloadURL = await uploadFile(file, filePath);
      const newFileEntry: FileEntry = {
        uploaded: true,
        filename: file.name,
        url: downloadURL,
        uploadedAt: new Date().toISOString(),
      };
      setFiles((prev) => ({ ...prev, [fileType]: newFileEntry }));
      toast({ title: `${fileType} 업로드 성공!`, description: file.name });
    } catch (error) {
      console.error("File upload error:", error);
      toast({ variant: 'destructive', title: '업로드 실패', description: '파일 업로드 중 오류가 발생했습니다.' });
    }
  };

  const handleFinalSubmit = async () => {
    if (!db || !user || !branch) return;

    setIsSubmitting(true);
    
    const submissionData: Omit<Submission, 'id'> = {
      branchId: branch.id,
      branchName: branch.name,
      userId: user.uid,
      month: month,
      status: allFilesUploaded ? '완료' : '부분제출',
      files: files,
      submittedAt: new Date().toISOString(),
      updatedAt: serverTimestamp() as any, // Will be converted by Firestore
    };
    
    try {
      if (existingSubmission) {
        await setDoc(doc(db, 'submissions', existingSubmission.id), submissionData, { merge: true });
      } else {
        await addDoc(collection(db, 'submissions'), submissionData);
      }
      
      setTimeout(() => {
        setIsSubmitting(false);
        setIsSubmitted(true);
      }, 1000);

    } catch (error) {
      console.error("Submit error: ", error);
      toast({ variant: 'destructive', title: '제출 실패', description: '최종 제출 중 오류가 발생했습니다.' });
      setIsSubmitting(false);
    }
  }

  if (isSubmitted) {
    return (
        <div className="flex items-center justify-center h-[60vh]">
            <Card className="w-full max-w-lg text-center shadow-lg">
                <CardHeader>
                    <div className="mx-auto bg-green-100 dark:bg-green-900 rounded-full p-4 w-fit">
                        <PartyPopper className="h-12 w-12 text-success" />
                    </div>
                    <CardTitle className="mt-4 text-2xl">제출 완료!</CardTitle>
                    <CardDescription>{month} 보고서가 성공적으로 제출되었습니다.</CardDescription>
                </CardHeader>
                <CardContent>
                    <p className="text-sm text-muted-foreground mb-4">
                        수고하셨습니다. 제출 내역은 대시보드에서 확인 가능하며, 수정이 필요한 경우 재업로드 후 다시 제출해주세요.
                    </p>
                    <Button onClick={() => window.location.reload()}>새로 제출하기</Button>
                </CardContent>
            </Card>
        </div>
    );
  }

  if (!branch) {
    return <div>지점 정보를 불러오는 중입니다...</div>
  }

  return (
    <div className="container mx-auto max-w-5xl space-y-8">
      <SummaryCard
        branchName={branch.name}
        month={new Date(month).getMonth() + 1 + ''}
        completedFiles={completedFilesCount}
        totalFiles={fileTypes.length}
      />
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
          disabled={completedFilesCount === 0 || isSubmitting}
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
    </div>
  );
}

const fileDescriptions: Record<FileType, string> = {
  업무일지: '이번 달 주요 업무 내역, 특이사항',
  지출내역서: '항목별 지출 내역 및 금액',
  급여파일: '직원별 기본급, 수당, 공제 내역',
  '지점 총페이롤': '지점 전체 급여 합산 집계표',
  '개인페이롤': '직원 개인별 상세 페이롤 명세',
};
