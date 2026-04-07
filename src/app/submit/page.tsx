'use client';
import React, { useState, useMemo } from 'react';
import { SummaryCard } from '@/components/submit/SummaryCard';
import { FileUploadCard } from '@/components/submit/FileUploadCard';
import { fileTypes, FileType, FileEntry } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { PartyPopper, Loader2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const fileDescriptions: Record<FileType, string> = {
  업무일지: '이번 달 주요 업무 내역, 특이사항',
  지출내역서: '항목별 지출 내역 및 금액',
  급여파일: '직원별 기본급, 수당, 공제 내역',
  '지점 총페이롤': '지점 전체 급여 합산 집계표',
  '개인페이롤': '직원 개인별 상세 페이롤 명세',
};

type FilesState = { [K in FileType]?: FileEntry };

export default function SubmitPage() {
  const [files, setFiles] = useState<FilesState>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const completedFilesCount = useMemo(() => {
    return Object.values(files).filter((file) => file?.uploaded).length;
  }, [files]);

  const allFilesUploaded = useMemo(() => {
    return completedFilesCount === fileTypes.length;
  }, [completedFilesCount]);

  const handleFileUpload = (fileType: FileType, file: File) => {
    // Simulate upload
    const newFileEntry: FileEntry = {
      uploaded: true,
      filename: `${fileType}_강남본점_2025-04.${file.name.split('.').pop()}`,
      url: URL.createObjectURL(file),
      uploadedAt: new Date().toISOString(),
    };
    setFiles((prev) => ({ ...prev, [fileType]: newFileEntry }));
  };

  const handleFinalSubmit = () => {
    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      setIsSubmitted(true);
    }, 1500);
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
                    <CardDescription>2025년 4월 보고서가 성공적으로 제출되었습니다.</CardDescription>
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

  return (
    <div className="container mx-auto max-w-5xl space-y-8">
      <SummaryCard
        branchName="강남본점"
        month="4"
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
          disabled={!allFilesUploaded || isSubmitting}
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
