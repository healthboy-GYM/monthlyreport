'use client';
import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { useFirebaseApp } from '@/firebase';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { useToast } from '@/hooks/use-toast';
import { AlimtalkTemplate, AlimtalkTemplateButton } from '@/lib/types';
import { Separator } from '@/components/ui/separator';

interface AlimtalkTemplateDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSuccess: () => void;
    template?: AlimtalkTemplate | null;
}

const defaultButton: AlimtalkTemplateButton = { name: '', linkType: 'WL', linkTypeName: '웹링크', linkMo: '', linkPc: '' };

export function AlimtalkTemplateDialog({ open, onOpenChange, onSuccess, template }: AlimtalkTemplateDialogProps) {
    const [name, setName] = useState('');
    const [content, setContent] = useState('');
    const [buttons, setButtons] = useState<AlimtalkTemplateButton[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    const app = useFirebaseApp();
    const { toast } = useToast();

    const isEditMode = !!template;

    useEffect(() => {
        if (open && template) {
            setName(template.tpl_name);
            setContent(template.tpl_content);
            setButtons(template.buttons?.button || []);
        } else if (open) {
            setName('');
            setContent('');
            setButtons([]);
        }
    }, [template, open]);

    const handleButtonChange = (index: number, field: keyof AlimtalkTemplateButton, value: string) => {
        const newButtons = [...buttons];
        const buttonToUpdate = { ...newButtons[index] };
        (buttonToUpdate as any)[field] = value;
        
        if (field === 'linkType') {
            switch(value) {
                case 'WL': buttonToUpdate.linkTypeName = '웹링크'; break;
                case 'AL': buttonToUpdate.linkTypeName = '앱링크'; break;
                case 'AC': buttonToUpdate.linkTypeName = '채널 추가'; break;
                case 'DS': buttonToUpdate.linkTypeName = '배송 조회'; break;
                case 'BK': buttonToUpdate.linkTypeName = '봇 키워드'; break;
                case 'MD': buttonToUpdate.linkTypeName = '메시지 전달'; break;
            }
        }
        
        newButtons[index] = buttonToUpdate;
        setButtons(newButtons);
    };

    const addButton = () => setButtons([...buttons, { ...defaultButton }]);
    const removeButton = (index: number) => setButtons(buttons.filter((_, i) => i !== index));

    const handleSubmit = async () => {
        if (!name || !content) {
            toast({ variant: 'destructive', title: '입력 오류', description: '템플릿명과 내용은 필수입니다.' });
            return;
        }
        if (!app) return;

        setIsLoading(true);
        try {
            const functions = getFunctions(app, 'us-central1');
            const fnName = isEditMode ? 'modifyAlimtalkTemplate' : 'addAlimtalkTemplate';
            const templateFn = httpsCallable(functions, fnName);
            
            const payload: any = {
                tpl_name: name,
                tpl_content: content,
            };
            if(isEditMode) payload.tpl_code = template.tpl_code;
            if(buttons.length > 0) payload.buttons = { button: buttons };
            
            const result = await templateFn(payload);
            
            toast({ title: '성공', description: (result.data as any).message });
            onSuccess();
            onOpenChange(false);
        } catch (e: any) {
            toast({ variant: 'destructive', title: '오류', description: e.message });
        } finally {
            setIsLoading(false);
        }
    };
    
    const handleOpenChange = (isOpen: boolean) => {
        if (isLoading) return;
        onOpenChange(isOpen);
    }

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>{isEditMode ? '템플릿 수정' : '신규 템플릿 등록'}</DialogTitle>
                    <DialogDescription>
                        템플릿을 {isEditMode ? '수정' : '등록'}합니다. 등록/수정 후에는 자동으로 알리고에 검수 요청이 전송됩니다.
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4 max-h-[70vh] overflow-y-auto pr-4">
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="tpl_name" className="text-right">템플릿명</Label>
                        <Input id="tpl_name" value={name} onChange={(e) => setName(e.target.value)} className="col-span-3" />
                    </div>
                    <div className="grid grid-cols-4 items-start gap-4">
                        <Label htmlFor="tpl_content" className="text-right pt-2">템플릿 내용</Label>
                        <Textarea id="tpl_content" value={content} onChange={(e) => setContent(e.target.value)} className="col-span-3 min-h-[120px]" />
                    </div>
                    <Separator />
                    <div>
                        <Label>버튼 설정 (선택)</Label>
                        <div className="space-y-4 mt-2">
                            {buttons.map((btn, index) => (
                                <div key={index} className="p-3 border rounded-md relative space-y-2">
                                     <Button variant="ghost" size="icon" className="absolute top-1 right-1 h-7 w-7 text-destructive hover:bg-destructive/10" onClick={() => removeButton(index)}>
                                        <Trash2 className="h-4 w-4"/>
                                     </Button>
                                    <div className="grid grid-cols-2 gap-2">
                                        <Input placeholder="버튼명" value={btn.name} onChange={(e) => handleButtonChange(index, 'name', e.target.value)} />
                                        <Select value={btn.linkType} onValueChange={(v) => handleButtonChange(index, 'linkType', v)}>
                                            <SelectTrigger><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="WL">웹 링크</SelectItem>
                                                <SelectItem value="AL">앱 링크</SelectItem>
                                                <SelectItem value="AC">채널 추가</SelectItem>
                                                <SelectItem value="DS">배송 조회</SelectItem>
                                                <SelectItem value="BK">봇 키워드</SelectItem>
                                                <SelectItem value="MD">메시지 전달</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    {(btn.linkType === 'WL' || btn.linkType === 'AL') && (
                                        <>
                                            <Input placeholder="모바일 링크(URL/Scheme)" value={btn.linkMo} onChange={(e) => handleButtonChange(index, 'linkMo', e.target.value)} />
                                            <Input placeholder="PC 링크(URL) - 선택사항" value={btn.linkPc} onChange={(e) => handleButtonChange(index, 'linkPc', e.target.value)} />
                                        </>
                                    )}
                                </div>
                            ))}
                             <Button variant="outline" onClick={addButton}><Plus className="mr-2 h-4 w-4" /> 버튼 추가</Button>
                        </div>
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isLoading}>취소</Button>
                    <Button onClick={handleSubmit} disabled={isLoading}>
                        {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        {isEditMode ? '수정 및 검수 요청' : '등록 및 검수 요청'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
