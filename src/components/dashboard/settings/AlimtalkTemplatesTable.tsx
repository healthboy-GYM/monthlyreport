'use client';
import React, { useState } from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableCaption } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MoreHorizontal, Edit, Trash2 } from 'lucide-react';
import { AlimtalkTemplate } from '@/lib/types';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useFirebaseApp } from '@/firebase';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';

interface AlimtalkTemplatesTableProps {
    templates: AlimtalkTemplate[];
    onRefresh: () => void;
    onEdit: (template: AlimtalkTemplate) => void;
}

const getStatusBadge = (inspStatus: string, status: string) => {
    if (inspStatus === 'APR' && status === 'A') {
        return <Badge className="bg-green-100 text-green-800 border-green-200">승인완료</Badge>;
    }
    switch (inspStatus) {
        case 'REQ': return <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200">검수중</Badge>;
        case 'REG': return <Badge className="bg-gray-100 text-gray-800 border-gray-200">등록</Badge>;
        case 'REJ': return <Badge className="bg-red-100 text-red-800 border-red-200">반려</Badge>;
        default: return <Badge variant="secondary">{inspStatus}</Badge>;
    }
};

export function AlimtalkTemplatesTable({ templates, onRefresh, onEdit }: AlimtalkTemplatesTableProps) {
    const [deletingTemplate, setDeletingTemplate] = useState<AlimtalkTemplate | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    
    const app = useFirebaseApp();
    const { toast } = useToast();

    const canModify = (template: AlimtalkTemplate) => template.inspStatus !== 'APR';
    const canDelete = (template: AlimtalkTemplate) => {
        const isApproved = template.inspStatus === 'APR';
        const isShared = template.tpl_code.startsWith('D') || template.tpl_code.startsWith('P');
        return !isApproved && !isShared;
    }
    
    const handleDelete = async () => {
        if (!deletingTemplate || !app) return;
        
        setIsDeleting(true);
        try {
            const functions = getFunctions(app, 'us-central1');
            const deleteTemplateFn = httpsCallable(functions, 'deleteAlimtalkTemplate');
            await deleteTemplateFn({ tpl_code: deletingTemplate.tpl_code });
            toast({ title: '템플릿 삭제 성공' });
            onRefresh();
        } catch(e: any) {
            toast({ variant: 'destructive', title: '템플릿 삭제 실패', description: e.message });
        } finally {
            setIsDeleting(false);
            setDeletingTemplate(null);
        }
    };
    
    return (
        <>
            <div className="rounded-md border">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>코드</TableHead>
                            <TableHead>템플릿명</TableHead>
                            <TableHead>내용</TableHead>
                            <TableHead>상태</TableHead>
                            <TableHead>생성일</TableHead>
                            <TableHead>버튼</TableHead>
                            <TableHead className="text-right">액션</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {templates.map(template => (
                            <TableRow key={template.tpl_code}>
                                <TableCell className="font-mono text-xs">{template.tpl_code}</TableCell>
                                <TableCell className="font-medium">{template.tpl_name}</TableCell>
                                <TableCell className="max-w-xs truncate text-muted-foreground">{template.tpl_content}</TableCell>
                                <TableCell>{getStatusBadge(template.inspStatus, template.status)}</TableCell>
                                <TableCell>{template.reg_dt}</TableCell>
                                <TableCell>{template.buttons?.button?.length ?? 0}개</TableCell>
                                <TableCell className="text-right">
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button variant="ghost" size="icon"><MoreHorizontal /></Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent>
                                            <DropdownMenuItem onClick={() => onEdit(template)} disabled={!canModify(template)}>
                                                <Edit className="mr-2 h-4 w-4" /> 수정
                                            </DropdownMenuItem>
                                            <DropdownMenuItem onClick={() => setDeletingTemplate(template)} disabled={!canDelete(template)} className="text-destructive focus:text-destructive">
                                                <Trash2 className="mr-2 h-4 w-4" /> 삭제
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                    {templates.length === 0 && (
                        <TableCaption>등록된 템플릿이 없습니다.</TableCaption>
                    )}
                </Table>
            </div>
            
            <AlertDialog open={!!deletingTemplate} onOpenChange={(isOpen) => { if (!isOpen) setDeletingTemplate(null); }}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>템플릿을 삭제하시겠습니까?</AlertDialogTitle>
                        <AlertDialogDescription>
                           '{deletingTemplate?.tpl_name}' 템플릿을 삭제합니다. 이 작업은 되돌릴 수 없습니다.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={isDeleting}>취소</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDelete} disabled={isDeleting} className="bg-destructive hover:bg-destructive/90">
                           {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                           삭제
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
