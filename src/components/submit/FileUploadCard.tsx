"use client";

import React, { useState, useCallback, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FileCategory, FileType, UploadedFile, fileNameMatchesKeyword, fileNameRecommendText } from '@/lib/types';
import { UploadCloud, FileText, Loader2, Check, X, Trash2, Lock, Download, AlertTriangle } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { cn } from '@/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';


interface FileUploadCardProps {
  fileType: FileType;
  description: string;
  guidance?: string[];
  fileNumber: number;
  categoryData?: FileCategory;
  requirement: { type: 'min' | 'exact', value: number, description: string };
  onFileUpload: (files: File[]) => Promise<void>;
  onFileDelete: (fileType: FileType, filename: string) => void;
  deletingFilename: string | null;
  isLocked: boolean;
}

const allowedFileTypes = ".xlsx, .xls, .pdf, .hwp, .hwpx, .doc, .docx, .zip";

const formFiles: Record<string, { name: string; path: string; downloadName: string; }[]> = {
  '미수금 관리 내역': [{ name: '미수금 관리 양식', path: '/guides/26년00월_ㅇㅇ점_미수금_관리.xlsx', downloadName: '미수금_관리_양식.xlsx' }],
  '정산표': [{ name: '정산표 양식', path: '/guides/26년00월_ㅇㅇ점_정산표.xlsx', downloadName: '정산표_양식.xlsx' }],
  '지출내역서': [{ name: '지출내역서 양식', path: '/guides/26년00월_ㅇㅇ점_지출내역서.xlsx', downloadName: '지출내역서_양식.xlsx' }],
  '환불 리스트': [{ name: '환불 리스트 양식', path: '/guides/26년00월_ㅇㅇ점_환불리스트.xlsx', downloadName: '환불리스트_양식.xlsx' }],
  '급여대장': [
    { name: '급여 리스트 양식', path: '/guides/26년00월_ㅇㅇ지점_급여리스트.xlsx', downloadName: '급여리스트_양식.xlsx' },
    { name: '총페이롤 양식', path: '/guides/26년01월_ㅇㅇ점_지점_총페이롤.xlsx', downloadName: '총페이롤_양식.xlsx' },
  ],
};


export function FileUploadCard({ fileType, description, guidance, fileNumber, categoryData, requirement, onFileUpload, onFileDelete, deletingFilename, isLocked }: FileUploadCardProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const downloadableForms = formFiles[fileType];

  const handleFileSelect = async (files: FileList | null) => {
    if (isLocked || (files && files.length === 0)) return;

    if (files && files.length > 0) {
      setIsUploading(true);
      try {
        await onFileUpload(Array.from(files));
      } finally {
        setIsUploading(false);
      }
    }
  };

  const onDragEnter = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    if (isLocked) return;
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, [isLocked]);

  const onDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    if (isLocked) return;
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, [isLocked]);
  
  const onDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    if (isLocked) return;
    e.preventDefault();
    e.stopPropagation();
  }, [isLocked]);

  const onDrop = useCallback(async (e: React.DragEvent<HTMLDivElement>) => {
    if (isLocked) return;
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await handleFileSelect(e.dataTransfer.files);
      e.dataTransfer.clearData();
    }
  }, [isLocked, handleFileSelect]);

  const handleButtonClick = () => {
    if (isLocked) return;
    fileInputRef.current?.click();
  }

  const isComplete = categoryData?.isComplete ?? false;
  const fileCount = categoryData?.files?.length ?? 0;
  const showPasswordWarning = fileType === '급여대장' || fileType === '업무일지';

  return (
    <>
      <Card 
        className={cn(
          "shadow-sm transition-all hover:shadow-md",
          !isComplete && !isLocked && 'border-destructive/50 ring-2 ring-destructive/20',
          isLocked && 'bg-muted/50'
        )}
      >
        <CardHeader className="flex flex-row items-start justify-between">
          <div>
            <CardTitle className="flex items-center gap-3">
              <span className={cn("flex items-center justify-center h-7 w-7 rounded-full bg-primary text-primary-foreground font-bold text-sm flex-shrink-0", !isComplete && !isLocked && "bg-destructive")}>
                {fileNumber}
              </span>
              <span className={cn(!isComplete && !isLocked && "text-destructive")}>{fileType}</span>
               {isLocked && <Lock className="h-4 w-4 text-muted-foreground" />}
            </CardTitle>
            <CardDescription className="mt-1 ml-10">{description}</CardDescription>
          </div>
          <div className="flex items-center gap-1">
             <div className={cn("flex items-center gap-1.5 text-sm font-semibold whitespace-nowrap mr-2", isComplete ? 'text-green-600' : 'text-destructive')}>
                {isComplete ? <Check size={18}/> : <X size={18}/>}
                <span>{fileCount} / {requirement.description}</span>
             </div>
             {downloadableForms && downloadableForms.map((form) => (
                <Tooltip key={form.path}>
                    <TooltipTrigger asChild>
                    <Button asChild variant="ghost" size="icon" className="h-9 w-9 flex-shrink-0 text-muted-foreground hover:text-primary hover:bg-primary/10">
                        <a href={form.path} download={form.downloadName}>
                        <Download className="h-5 w-5" />
                        </a>
                    </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                        <p>{form.name} 다운로드</p>
                    </TooltipContent>
                </Tooltip>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          {showPasswordWarning && (
            <Alert variant="destructive" className="mb-4 bg-destructive/10 text-destructive dark:text-red-200">
                <AlertTitle className="font-bold flex items-center gap-2">🔴 파일 비밀번호를 해제한 후 첨부해 주세요</AlertTitle>
                <AlertDescription className="text-destructive/90 dark:text-red-200/90 mt-2 space-y-2">
                    <p>비밀번호가 설정된 파일은 시스템에서 처리할 수 없습니다.</p>
                    <div>
                        <p className="font-semibold">해제 방법 (엑셀):</p>
                        <ul className="list-disc list-inside text-xs space-y-1 mt-1 pl-2">
                            <li>[검토] → [시트 보호 해제]</li>
                            <li>또는 [파일] → [정보] → [문서 보호] → [암호로 암호화] → 암호 삭제 후 저장</li>
                        </ul>
                    </div>
                </AlertDescription>
            </Alert>
          )}
          {guidance && guidance.length > 0 && (
            <div className="mb-4 rounded-md border border-blue-200 bg-blue-50 p-3 text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-200">
              <p className="font-semibold flex items-center gap-1.5 mb-1.5 text-sm">📌 첨부 안내</p>
              <ul className="list-disc list-inside space-y-1 text-[13px] leading-relaxed">
                {guidance.map((g, i) => (
                  <li key={i}>{g}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="space-y-3">
            {fileCount > 0 && categoryData?.files && (
              <div className="space-y-2">
                {categoryData.files.map((file, i) => {
                  const nameOk = fileNameMatchesKeyword(fileType, file.filename);
                  return (
                  <div key={i} className={cn("flex items-center justify-between p-2.5 rounded-md border", nameOk ? "bg-muted/70" : "bg-amber-50 border-amber-300 dark:bg-amber-950/30 dark:border-amber-900/50")}>
                    <div className="flex items-center gap-3 overflow-hidden">
                      {nameOk
                        ? <FileText className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                        : <AlertTriangle className="h-5 w-5 text-amber-500 flex-shrink-0" />}
                      <div className="flex flex-col overflow-hidden">
                        <span className="font-medium text-sm truncate" title={file.filename}>{file.filename}</span>
                        {nameOk ? (
                          <span className="text-xs text-muted-foreground">
                              {file.uploadedAt ? format(typeof file.uploadedAt === 'string' ? parseISO(file.uploadedAt) : (file.uploadedAt as any).toDate(), 'yyyy-MM-dd HH:mm') : ''}
                          </span>
                        ) : (
                          <span className="text-xs text-amber-600 dark:text-amber-400">
                            {fileNameRecommendText(fileType)}
                          </span>
                        )}
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:bg-destructive/10 shrink-0"
                      onClick={(e) => {
                          e.stopPropagation();
                          onFileDelete(fileType, file.filename);
                      }}
                      disabled={deletingFilename === file.filename || isLocked}
                      aria-label="파일 삭제"
                    >
                      {deletingFilename === file.filename ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                          <Trash2 className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                  );
                })}
              </div>
            )}
            
            {!isLocked && <div
              className={cn("flex flex-col items-center justify-center p-6 rounded-lg border-2 border-dashed transition-colors",
                  isDragging ? "border-primary bg-primary/10" : "border-gray-300 dark:border-gray-700",
                  isLocked ? "cursor-not-allowed bg-muted/50" : "cursor-pointer hover:border-primary/50"
              )}
              onDragEnter={onDragEnter} onDragLeave={onDragLeave} onDragOver={onDragOver} onDrop={onDrop}
              onClick={handleButtonClick}
            >
              {isUploading ? (
                <>
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  <p className="mt-2 font-semibold">업로드 중...</p>
                </>
              ) : (
                <>
                  <UploadCloud className="h-8 w-8 text-gray-400" />
                  <p className="mt-2 font-semibold">파일을 클릭하거나 드래그하여 추가</p>
                  <p className="text-xs text-muted-foreground">{allowedFileTypes} 허용 (여러 파일 선택 가능)</p>
                </>
              )}
            </div>}

          </div>
          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            multiple
            onChange={(e) => handleFileSelect(e.target.files)}
            accept={allowedFileTypes}
            disabled={isLocked}
          />
        </CardContent>
      </Card>
    </>
  );
}
