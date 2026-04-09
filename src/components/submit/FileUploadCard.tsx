"use client";

import React, { useState, useCallback, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FileEntry, FileType } from '@/lib/types';
import { UploadCloud, FileCheck, Info, Loader2, RefreshCw } from 'lucide-react';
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
  fileData?: FileEntry;
  onFileUpload: (file: File) => Promise<void>;
}

const allowedFileTypes = ".xlsx, .xls, .pdf, .hwp, .hwpx, .doc, .docx, .zip";

export function FileUploadCard({ fileType, description, fileNumber, fileData, onFileUpload }: FileUploadCardProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const guideInfo = guides[fileType];

  const handleFileSelect = async (file: File | null) => {
    if (file) {
      setIsUploading(true);
      try {
        await onFileUpload(file);
      } finally {
        setIsUploading(false);
      }
    }
  };

  const onDragEnter = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const onDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);
  
  const onDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const onDrop = useCallback(async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await handleFileSelect(e.dataTransfer.files[0]);
      e.dataTransfer.clearData();
    }
  }, [handleFileSelect]);

  const handleButtonClick = () => {
    fileInputRef.current?.click();
  }

  return (
    <>
      <Card className="shadow-sm transition-all hover:shadow-md">
        <CardHeader className="flex flex-row items-start justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <span className="flex items-center justify-center h-6 w-6 rounded-full bg-primary text-primary-foreground font-bold text-sm">
                {fileNumber}
              </span>
              {fileType}
            </CardTitle>
            <CardDescription className="mt-1 ml-8">{description}</CardDescription>
          </div>
          {guideInfo && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8 flex-shrink-0 text-primary hover:bg-primary/10" onClick={() => setShowGuide(true)}>
                    <Info className="h-5 w-5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                  <p>작성 가이드 보기</p>
              </TooltipContent>
            </Tooltip>
          )}
        </CardHeader>
        <CardContent>
          {isUploading ? (
            <div className="flex flex-col items-center justify-center gap-2 text-primary p-8 rounded-lg border-2 border-dashed">
              <Loader2 className="h-8 w-8 animate-spin" />
              <p className="font-semibold">업로드 중...</p>
            </div>
          ) : fileData?.uploaded ? (
            <div className="flex flex-col md:flex-row md:items-center md:justify-between p-4 rounded-lg bg-green-50 dark:bg-green-900/50 border border-green-200 dark:border-green-800">
              <div className="flex items-center gap-3 overflow-hidden">
                <FileCheck className="h-6 w-6 text-success flex-shrink-0" />
                <div className="overflow-hidden">
                  <p className="font-semibold text-green-800 dark:text-green-200 truncate" title={fileData.filename || ''}>{fileData.filename}</p>
                  <p className="text-xs text-muted-foreground">
                    {fileData.uploadedAt ? format(parseISO(fileData.uploadedAt), 'yyyy-MM-dd HH:mm') : ''} 업로드
                  </p>
                </div>
              </div>
              <Button variant="outline" size="sm" className="mt-2 md:mt-0 flex-shrink-0" onClick={handleButtonClick}>
                <RefreshCw className="mr-2 h-4 w-4" />
                재업로드
              </Button>
            </div>
          ) : (
            <div
              className={cn("flex flex-col items-center justify-center p-8 rounded-lg border-2 border-dashed cursor-pointer transition-colors",
                  isDragging ? "border-primary bg-primary/10" : "border-gray-300 dark:border-gray-700 hover:border-primary/50"
              )}
              onDragEnter={onDragEnter}
              onDragLeave={onDragLeave}
              onDragOver={onDrop}
              onDrop={onDrop}
              onClick={handleButtonClick}
            >
              <UploadCloud className="h-8 w-8 text-gray-400" />
              <p className="mt-2 font-semibold">파일을 클릭하거나 드래그하여 업로드</p>
              <p className="text-xs text-muted-foreground">{allowedFileTypes} 허용</p>
            </div>
          )}
          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            onChange={async (e) => await handleFileSelect(e.target.files ? e.target.files[0] : null)}
            accept={allowedFileTypes}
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
