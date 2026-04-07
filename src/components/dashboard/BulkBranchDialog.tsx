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
        const lines = textValue.trim().split('\n').map(line => line.trim()).filter(line => line !== '');

        const branchCollection = collection(db, "branches");
        const existingBranchesSnapshot = await getDocs(branchCollection);
        const existingBranchNames = new Set(existingBranchesSnapshot.docs.map(d => d.data().name));

        let successCount = 0;
        let skippedCount = 0;

        for (const name of lines) {
            if (existingBranchNames.has(name)) {
                skippedCount++;
                continue;
            }
            
            const newBranchRef = doc(branchCollection);
            batch.set(newBranchRef, {
                name,
                region: '',
                phone: '',
                active: true,
                createdAt: serverTimestamp(),
            });
            existingBranchNames.add(name); // Avoid adding duplicates from the input list itself
            successCount++;
        }

        await batch.commit();
        
        let description = `${successCount}개의 신규 지점이 등록되었습니다.`;
        if (skippedCount > 0) {
            description += ` ${skippedCount}개의 이미 존재하는 지점은 건너뛰었습니다.`;
        }

        toast({
            title: "성공",
            description,
        });

        setOpen(false);
        setTextValue('');

    } catch (error: any) {
        console.error("Error bulk adding branches: ", error);
        toast({
            variant: "destructive",
            title: "대량 등록 실패",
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
          지점 대량 등록
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>지점 대량 등록</DialogTitle>
          <DialogDescription>
            추가할 지점명을 한 줄에 하나씩 입력해주세요. 이미 등록된 지점은 건너뜁니다.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
            <Label htmlFor="branch-list">
              지점명 목록
            </Label>
            <Textarea 
                id="branch-list"
                placeholder="예시)
강남본점
홍대입구점
부산서면점"
                className="col-span-3 min-h-[200px] font-mono text-sm" 
                value={textValue} 
                onChange={e => setTextValue(e.target.value)} />
        </div>
        <DialogFooter>
          <Button type="submit" onClick={handleSave} disabled={isSaving}>
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isSaving ? '저장 중...' : '저장하기'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
