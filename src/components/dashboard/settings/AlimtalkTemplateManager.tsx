'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, PlusCircle, AlertTriangle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useFirebaseApp } from '@/firebase';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { useToast } from '@/hooks/use-toast';
import { AlimtalkTemplate } from '@/lib/types';
import { AlimtalkTemplatesTable } from './AlimtalkTemplatesTable';
import { AlimtalkTemplateDialog } from './AlimtalkTemplateDialog';

export function AlimtalkTemplateManager() {
    const [templates, setTemplates] = useState<AlimtalkTemplate[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingTemplate, setEditingTemplate] = useState<AlimtalkTemplate | null>(null);

    const app = useFirebaseApp();
    const { toast } = useToast();

    const fetchTemplates = useCallback(async () => {
        if (!app) return;
        setIsLoading(true);
        setError(null);
        try {
            const functions = getFunctions(app, 'us-central1');
            const getTemplatesFn = httpsCallable(functions, 'getAlimtalkTemplates');
            const result = await getTemplatesFn();
            const data = result.data as any;
            if (data.list) {
                 const mappedTemplates = data.list.map((t: any) => ({
                    ...t,
                    tpl_code: t.templtCode,
                    reg_dt: t.cdate
                }));
                setTemplates(mappedTemplates);
            } else {
                setTemplates([]);
            }
        } catch (e: any) {
            console.error(e);
            setError(e.message || "템플릿 목록을 불러오는 중 오류가 발생했습니다.");
            toast({ variant: 'destructive', title: '조회 실패', description: e.message });
        } finally {
            setIsLoading(false);
        }
    }, [app, toast]);

    useEffect(() => {
        fetchTemplates();
    }, [fetchTemplates]);

    const handleAddClick = () => {
        setEditingTemplate(null);
        setIsDialogOpen(true);
    }

    const handleEditClick = (template: AlimtalkTemplate) => {
        setEditingTemplate(template);
        setIsDialogOpen(true);
    }
    
    const handleDialogSuccess = () => {
        fetchTemplates();
        setIsDialogOpen(false);
    }

    return (
        <>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                        <CardTitle>카카오 알림톡 템플릿 관리</CardTitle>
                        <CardDescription>
                            알리고(Aligo)에 등록된 알림톡 템플릿을 관리합니다.
                        </CardDescription>
                    </div>
                    <Button onClick={handleAddClick}>
                        <PlusCircle className="mr-2 h-4 w-4" />
                        템플릿 추가
                    </Button>
                </CardHeader>
                <CardContent>
                    {isLoading ? (
                        <div className="flex items-center justify-center h-40">
                            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                        </div>
                    ) : error ? (
                        <Alert variant="destructive">
                            <AlertTriangle className="h-4 w-4" />
                            <AlertTitle>오류 발생</AlertTitle>
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                    ) : (
                        <AlimtalkTemplatesTable 
                            templates={templates} 
                            onRefresh={fetchTemplates}
                            onEdit={handleEditClick}
                        />
                    )}
                </CardContent>
            </Card>
            <AlimtalkTemplateDialog
                open={isDialogOpen}
                onOpenChange={setIsDialogOpen}
                onSuccess={handleDialogSuccess}
                template={editingTemplate}
            />
        </>
    );
}
