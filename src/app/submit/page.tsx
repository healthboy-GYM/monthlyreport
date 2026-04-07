'use client';
import React, { useState, useMemo, useEffect } from 'react';
import { SummaryCard } from '@/components/submit/SummaryCard';
import { FileUploadCard } from '@/components/submit/FileUploadCard';
import { fileTypes, FileType, FileEntry, Submission, Branch } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { PartyPopper, Loader2, Building } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useFirestore, useCollection } from '@/firebase';
import { uploadFile } from '@/firebase/storage';
import { collection, doc, setDoc, serverTimestamp, getDoc, query, orderBy } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { getMonthsForSelector } from '@/lib/mock-data';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type FilesState = { [K in FileType]?: FileEntry };

export default function SubmitPage() {
  const db = useFirestore();
  const { toast } = useToast();

  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
  const [files, setFiles] = useState<FilesState>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const month = useMemo(() => getMonthsForSelector()[0].value, []);
  
  const branchesQuery = useMemo(() => {
    if (!db) return null;
    return query(collection(db, 'branches'), orderBy('name', 'asc'));
  }, [db]);
  const { data: branches, loading: branchesLoading } = useCollection<Branch>(branchesQuery);

  useEffect(() => {
    if (selectedBranch) {
      const fetchExistingSubmission = async () => {
        if (!db) return;
        setIsLoading(true);
        const subDocRef = doc(db, 'submissions', month, 'data', selectedBranch.id);
        const docSnap = await getDoc(subDocRef);
        if (docSnap.exists()) {
          const submissionData = docSnap.data() as Omit<Submission, 'id'>;
          setFiles(submissionData.files);
        } else {
          setFiles({});
        }
        setIsLoading(false);
      };
      fetchExistingSubmission();
    }
  }, [selectedBranch, db, month]);

  const completedFilesCount = useMemo(() => Object.values(files).filter(f => f?.uploaded).length, [files]);
  const allFilesUploaded = useMemo(() => completedFilesCount === fileTypes.length, [completedFilesCount]);

  const handleFileUpload = async (fileType: FileType, file: File) => {
    if (!selectedBranch) return;
    
    const filePath = `submissions/${month}/${selectedBranch.id}/${fileType}/${file.name}`;
    
    try {
      const downloadURL = await uploadFile(file, filePath);
      const newFileEntry: FileEntry = {
        uploaded: true,
        filename: file.name,
        storageUrl: downloadURL,
        uploadedAt: new Date().toISOString(),
      };
      const updatedFiles = { ...files, [fileType]: newFileEntry };
      setFiles(updatedFiles);

      // Instantly save file progress to Firestore
      const subDocRef = doc(db!, 'submissions', month, 'data', selectedBranch.id);
      await setDoc(subDocRef, { 
          branchName: selectedBranch.name,
          files: updatedFiles, 
          status: allFilesUploaded ? '완료' : '부분제출',
          updatedAt: serverTimestamp(),
      }, { merge: true });

      toast({ title: `${fileType} 업로드 성공!`, description: file.name });
    } catch (error) {
      console.error("File upload error:", error);
      toast({ variant: 'destructive', title: '업로드 실패', description: '파일 업로드 중 오류가 발생했습니다.' });
    }
  };

  const handleFinalSubmit = async () => {
    if (!db || !selectedBranch || completedFilesCount === 0) return;

    setIsSubmitting(true);
    const subDocRef = doc(db, 'submissions', month, 'data', selectedBranch.id);
    
    try {
      await setDoc(subDocRef, {
        submittedAt: serverTimestamp(),
        status: allFilesUploaded ? '완료' : '부분제출',
      }, { merge: true });
      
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
            <CardDescription>{selectedBranch?.name} {month} 보고서가 성공적으로 제출되었습니다.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">수고하셨습니다. 수정을 원하시면 파일을 다시 업로드 후 제출해주세요.</p>
            <Button onClick={() => window.location.reload()}>새로 제출하기</Button>
          </CardContent>
        </Card>
      </div>
    );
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
                          {branches?.map(branch => (
                              <SelectItem key={branch.id} value={branch.id} disabled={!branch.active}>{branch.name}</SelectItem>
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
      <SummaryCard
        branchName={selectedBranch.name}
        month={new Date(month).getMonth() + 1 + ''}
        completedFiles={completedFilesCount}
        totalFiles={fileTypes.length}
      />
      {isLoading ? (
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
      </>
      )}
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
