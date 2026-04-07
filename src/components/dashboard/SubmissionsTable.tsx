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
import { CheckCircle2, XCircle, MoreHorizontal, FileDown, Send, Bot, AlertCircle } from 'lucide-react';
import { Submission, fileTypes, SubmissionStatus } from '@/lib/types';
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

interface SubmissionsTableProps {
  submissions: Submission[];
}

const statusStyles: { [key in SubmissionStatus]: string } = {
  완료: 'bg-success/20 text-green-700 border-success/30 hover:bg-success/30 dark:text-green-300',
  부분제출: 'bg-warning/20 text-yellow-800 border-warning/30 hover:bg-warning/30 dark:text-yellow-300',
  미제출: 'bg-destructive/10 text-destructive border-destructive/20 hover:bg-destructive/20',
};

const fileStatusIcon = (uploaded: boolean) => {
  return uploaded ? (
    <CheckCircle2 className="h-5 w-5 text-green-500" />
  ) : (
    <XCircle className="h-5 w-5 text-red-500" />
  );
};

export function SubmissionsTable({ submissions }: SubmissionsTableProps) {
  const [openRow, setOpenRow] = useState<string | null>(null);

  const toggleRow = (id: string) => {
    setOpenRow(openRow === id ? null : id);
  };
  
  const getUpdatedAt = (sub: Submission) => {
    if (sub.status === '미제출' || !sub.updatedAt) return 'N/A';
    
    let date;
    if (typeof sub.updatedAt === 'string') {
        date = parseISO(sub.updatedAt);
    } else if (sub.updatedAt && 'toDate' in sub.updatedAt) {
        date = (sub.updatedAt as any).toDate();
    } else {
        return 'N/A';
    }
    return format(date, 'PP p', { locale: ko });
  }

  return (
    <Card>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[120px]">지점명</TableHead>
              <TableHead className="w-[80px]">지역</TableHead>
              {fileTypes.map((type) => (
                <TableHead key={type} className="hidden lg:table-cell text-center">{type}</TableHead>
              ))}
              <TableHead className="text-center">상태</TableHead>
              <TableHead className="hidden md:table-cell">최종 제출일</TableHead>
              <TableHead className="text-right">액션</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {submissions.map((sub) => (
              <Collapsible asChild key={sub.id} open={openRow === sub.id} onOpenChange={() => toggleRow(sub.id)}>
                <>
                  <TableRow className="cursor-pointer hover:bg-muted/50" onClick={() => toggleRow(sub.id)}>
                      <TableCell className="font-medium">{sub.branchName}</TableCell>
                      <TableCell>{sub.region}</TableCell>
                      {fileTypes.map((type) => (
                        <TableCell key={type} className="hidden lg:table-cell text-center">
                          {fileStatusIcon(sub.files?.[type]?.uploaded ?? false)}
                        </TableCell>
                      ))}
                      <TableCell className="text-center">
                        <Badge variant="outline" className={statusStyles[sub.status]}>
                          {sub.status === '부분제출' && <AlertCircle className="mr-1 h-3 w-3" />}
                          {sub.status}
                        </Badge>
                      </TableCell>
                       <TableCell className="hidden md:table-cell">
                        {getUpdatedAt(sub)}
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
                            <DropdownMenuItem disabled={sub.status === '완료'}>
                              <Send className="mr-2 h-4 w-4" />
                              <span>리마인드 발송</span>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  <CollapsibleContent asChild>
                    <TableRow>
                      <TableCell colSpan={10} className="p-0">
                          <div className="p-4 bg-gray-50 dark:bg-gray-800/50">
                            <h4 className="font-semibold mb-2">{sub.branchName} 제출 상세</h4>
                            {sub.status === '미제출' ? (
                                <p className="text-muted-foreground text-sm">해당 월의 제출 내역이 없습니다.</p>
                            ) : (
                            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                              {fileTypes.map((type) => {
                                const file = sub.files?.[type];
                                return (
                                <div key={type} className={`p-3 rounded-lg ${file?.uploaded ? 'bg-green-100 dark:bg-green-900/50' : 'bg-red-100 dark:bg-red-900/50'}`}>
                                  <p className="font-semibold text-sm">{type}</p>
                                  {file?.uploaded ? (
                                    <>
                                      <p className="text-xs text-muted-foreground truncate" title={file.filename || ''}>{file.filename}</p>
                                      <p className="text-xs text-muted-foreground">{format(parseISO(file.uploadedAt!), 'yy-MM-dd HH:mm')}</p>
                                      <div className="flex gap-2 mt-2">
                                        <Button variant="link" size="sm" className="h-auto p-0" onClick={() => window.open(file.storageUrl!, '_blank')}>다운로드</Button>
                                        {type === '업무일지' && file.storageUrl && (
                                            <WorkLogSummary fileUrl={file.storageUrl} fileName={file.filename!} />
                                        )}
                                      </div>
                                    </>
                                  ) : (
                                    <p className="text-xs text-destructive mt-1">미제출</p>
                                  )}
                                </div>
                                )
                              })}
                            </div>
                            )}
                          </div>
                      </TableCell>
                    </TableRow>
                  </CollapsibleContent>
                </>
              </Collapsible>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
