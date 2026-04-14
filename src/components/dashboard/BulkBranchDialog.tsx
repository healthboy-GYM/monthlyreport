
"use client"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Users, Loader2 } from "lucide-react"
import { useState } from "react"
import { useFirestore } from "@/firebase"
import { collection, writeBatch, getDocs, doc, serverTimestamp } from "firebase/firestore"
import { useToast } from "@/hooks/use-toast"

export function BulkBranchDialog() {
  const [textValue, setTextValue] = useState('');
  const [open, setOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const db = useFirestore();
  const { toast } = useToast();

  const handleSave = async () => {
    if (!db) {
        toast({ variant: "destructive", title: "오류", description: "Firebase가 초기화되지 않았습니다." });
        return;
    }
    if (!textValue.trim()) {
        toast({ variant: "destructive", title: "입력 오류", description: "등록할 지점 정보를 입력해주세요." });
        return;
    }

    setIsSaving(true);
    
    try {
        const batch = writeBatch(db);
        const lines = textValue.trim().split('\n').map(line => line.trim()).filter(line => line);

        const branchCollection = collection(db, "branches");
        const existingBranchesSnapshot = await getDocs(branchCollection);
        const existingBranchesMap = new Map(existingBranchesSnapshot.docs.map(doc => [doc.data().name, doc.id]));

        let updateCount = 0;
        let createCount = 0;
        const processedNames = new Set<string>();

        for (const line of lines) {
            const parts = line.split(',').map(p => p.trim());
            const name = parts[0];

            if (!name || processedNames.has(name)) {
                continue; // Skip empty names or duplicates within the input
            }
            
            const region = parts[1] || '';
            const phone = parts[2] || '';

            if (existingBranchesMap.has(name)) {
                // Update existing branch
                const branchId = existingBranchesMap.get(name)!;
                const branchRef = doc(db, "branches", branchId);
                batch.update(branchRef, { region, phone });
                updateCount++;
            } else {
                // Create new branch
                const newBranchRef = doc(branchCollection);
                batch.set(newBranchRef, {
                    name,
                    region,
                    phone,
                    active: true,
                    createdAt: serverTimestamp(),
                });
                createCount++;
            }
            processedNames.add(name);
        }

        await batch.commit();
        
        let descriptionParts = [];
        if (updateCount > 0) descriptionParts.push(`${updateCount}개 지점 정보 업데이트`);
        if (createCount > 0) descriptionParts.push(`${createCount}개 신규 지점 등록`);

        toast({
            title: "대량 처리 완료",
            description: descriptionParts.join(', ') + ' 완료되었습니다.',
        });

        setOpen(false);
        setTextValue('');

    } catch (error: any) {
        console.error("Error bulk processing branches: ", error);
        toast({
            variant: "destructive",
            title: "대량 처리 실패",
            description: error.message || "지점 정보 처리 중 오류가 발생했습니다."
        });
    } finally {
        setIsSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Users className="mr-2 h-4 w-4" />
          지점 대량 등록/수정
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>지점 대량 등록 및 수정</DialogTitle>
          <DialogDescription>
            지점 정보를 한 줄에 하나씩 입력하세요. 지점명이 일치하면 정보가 업데이트되고, 없으면 새로 등록됩니다.
            <br />
            <span className="font-semibold text-foreground">형식: 지점명,지역,연락처</span> (지역, 연락처는 생략 가능)
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
            <Label htmlFor="branch-list">
              지점 정보 목록
            </Label>
            <Textarea 
                id="branch-list"
                placeholder={
`예시)
강남본점,서울,010-1234-5678
홍대입구점,서울,010-1111-2222
부산서면점,부산`
                }
                className="col-span-3 min-h-[200px] font-mono text-sm" 
                value={textValue} 
                onChange={e => setTextValue(e.target.value)} />
        </div>
        <DialogFooter>
          <Button type="submit" onClick={handleSave} disabled={isSaving}>
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isSaving ? '처리 중...' : '저장하기'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
