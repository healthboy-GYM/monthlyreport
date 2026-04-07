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
        const lines = textValue.trim().split('\n').filter(line => line.trim() !== '');

        const branchCollection = collection(db, "branches");
        const existingBranchesSnapshot = await getDocs(branchCollection);
        const existingBranches = new Map(existingBranchesSnapshot.docs.map(d => [d.data().name, d.id]));

        let successCount = 0;
        const invalidLines = [];

        for (const line of lines) {
            const parts = line.split(',').map(item => item.trim());
            if (parts.length < 3) {
                invalidLines.push(line);
                continue;
            }
            const [name, region, phone] = parts;
            
            const existingId = existingBranches.get(name);

            if (existingId) {
                // Update existing branch
                const branchRef = doc(db, "branches", existingId);
                batch.set(branchRef, { name, region, phone }, { merge: true });
            } else {
                // Add new branch
                const newBranchRef = doc(branchCollection);
                batch.set(newBranchRef, {
                    name,
                    region,
                    phone,
                    active: true,
                    createdAt: serverTimestamp(),
                });
            }
            successCount++;
        }

        await batch.commit();
        
        let description = `${successCount}개 지점 정보가 처리되었습니다.`;
        if (invalidLines.length > 0) {
            description += ` ${invalidLines.length}개의 잘못된 형식의 라인을 건너뛰었습니다.`;
        }

        toast({
            title: "성공",
            description,
        });

        setOpen(false);
        setTextValue('');

    } catch (error: any) {
        console.error("Error bulk updating branches: ", error);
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
          지점 대량 관리
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>지점 대량 등록 및 수정</DialogTitle>
          <DialogDescription>
            아래 형식에 맞게 지점 정보를 입력해주세요. 한 줄에 한 지점씩 입력합니다.
            이미 존재하는 지점명은 정보가 업데이트되고, 없는 지점명은 새로 추가됩니다.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
            <Label htmlFor="branch-list">
              지점 목록 (형식: 지점명,지역,담당자연락처)
            </Label>
            <Textarea 
                id="branch-list"
                placeholder="예시)
강남본점,서울,010-1234-5678
홍대입구점,서울,010-9876-5432
부산서면점,부산,010-1111-2222"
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
