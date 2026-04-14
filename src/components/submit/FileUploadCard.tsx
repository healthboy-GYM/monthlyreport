"use client";

import React, { useState, useCallback, useRef } from 'react';
import Image from 'next/image';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FileCategory, FileType, UploadedFile } from '@/lib/types';
import { UploadCloud, FileText, Info, Loader2, Check, X, Trash2, Lock, Download } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { cn } from '@/lib/utils';
import { guides } from '@/lib/guides';
import { GuideDialog } from './GuideDialog';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";


interface FileUploadCardProps {
  fileType: FileType;
  description: string;
  fileNumber: number;
  categoryData?: FileCategory;
  requirement: { type: 'min' | 'exact', value: number, description: string };
  onFileUpload: (files: File[]) => Promise<void>;
  onFileDelete: (fileType: FileType, filename: string) => void;
  deletingFilename: string | null;
  isLocked: boolean;
}

const allowedFileTypes = ".xlsx, .xls, .pdf, .hwp, .hwpx, .doc, .docx, .zip";

const formFiles: Record<string, { name: string, path: string }[]> = {
  '미수금 관리 내역': [{ name: '미수금 관리 양식', path: '/guides/26년00월_○○○점_미수금_관리.xlsx' }],
  '정산표': [{ name: '정산표 양식', path: '/guides/26년00월_○○○점_정산표.xlsx' }],
  '지출내역서': [{ name: '지출내역서 양식', path: '/guides/26년00월_○○○점_지출내역서.xlsx' }],
  '환불 리스트': [{ name: '환불 리스트 양식', path: '/guides/26년00월_○○○점_환불리스트.xlsx' }],
  '급여대장': [
    { name: '급여 리스트 양식', path: '/guides/26년00월_○○○지점_급여리스트.xlsx' },
    { name: '총페이롤 양식', path: '/guides/26년01월_○○○지점_총페이롤.xlsx' },
  ],
};


export function FileUploadCard({ fileType, description, fileNumber, categoryData, requirement, onFileUpload, onFileDelete, deletingFilename, isLocked }: FileUploadCardProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const guideInfo = guides[fileType];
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
                        <a href={form.path} download>
                        <Download className="h-5 w-5" />
                        </a>
                    </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                        <p>{form.name} 다운로드</p>
                    </TooltipContent>
                </Tooltip>
            ))}
            {guideInfo && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-9 w-9 flex-shrink-0 text-primary hover:bg-primary/10" onClick={() => setShowGuide(true)}>
                      <Info className="h-5 w-5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                    <p>작성 가이드 보기</p>
                </TooltipContent>
              </Tooltip>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {fileCount > 0 && categoryData?.files && (
              <div className="space-y-2">
                {categoryData.files.map((file, i) => (
                  <div key={i} className="flex items-center justify-between p-2.5 rounded-md bg-muted/70 border">
                    <div className="flex items-center gap-3 overflow-hidden">
                      <FileText className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                      <div className="flex flex-col overflow-hidden">
                        <span className="font-medium text-sm truncate" title={file.filename}>{file.filename}</span>
                        <span className="text-xs text-muted-foreground">
                            {file.uploadedAt ? format(typeof file.uploadedAt === 'string' ? parseISO(file.uploadedAt) : (file.uploadedAt as any).toDate(), 'yyyy-MM-dd HH:mm') : ''}
                        </span>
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
                ))}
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
      {guideInfo && (
        <GuideDialog
          open={showGuide}
          onOpenChange={setShowGuide}
          fileType={fileType}
          fileNumber={fileNumber}
          text={guideInfo.text}
          images={guideInfo.images}
        />
      )}
    </>
  );
}
