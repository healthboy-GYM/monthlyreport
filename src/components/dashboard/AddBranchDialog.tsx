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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PlusCircle, Loader2 } from "lucide-react"
import { useState } from "react"
import { useFirestore } from "@/firebase"
import { collection, addDoc, serverTimestamp, query, where, getDocs } from "firebase/firestore"
import { useToast } from "@/hooks/use-toast"

export function AddBranchDialog() {
  const [name, setName] = useState('');
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const db = useFirestore();
  const { toast } = useToast();

  const handleAddBranch = async () => {
    if (!db) {
        toast({
            variant: "destructive",
            title: "오류",
            description: "Firebase가 초기화되지 않았습니다."
        })
        return;
    }
    if (!name.trim()) {
        toast({
            variant: "destructive",
            title: "입력 오류",
            description: "지점명을 입력해주세요."
        })
        return;
    }

    setIsLoading(true);
    try {
      const branchesRef = collection(db, "branches");
      const q = query(branchesRef, where("name", "==", name.trim()));
      const querySnapshot = await getDocs(q);

      if (!querySnapshot.empty) {
        toast({
          variant: "destructive",
          title: "중복 오류",
          description: "이미 존재하는 지점명입니다."
        });
        return;
      }

      const branchData = {
        name: name.trim(),
        phone: '',
        region: '',
        active: true,
        createdAt: serverTimestamp() as any,
      };

      await addDoc(branchesRef, branchData);
      
      toast({
        title: "성공",
        description: `'${name.trim()}' 지점이 추가되었습니다.`
      })
      setOpen(false);
      setName('');

    } catch (error: any) {
        console.error("Error adding branch: ", error);
        toast({
            variant: "destructive",
            title: "추가 실패",
            description: error.message || "지점 추가 중 오류가 발생했습니다."
        })
    } finally {
        setIsLoading(false);
    }
  }
  
  const onOpenChange = (isOpen: boolean) => {
    if (isLoading) return;
    if (!isOpen) {
        setName('');
    }
    setOpen(isOpen);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <PlusCircle className="mr-2 h-4 w-4" />
          신규 지점 추가
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>신규 지점 추가</DialogTitle>
          <DialogDescription>
            새로운 지점의 이름을 입력합니다. 상세 정보는 목록에서 수정할 수 있습니다.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="name" className="text-right">
              지점명
            </Label>
            <Input id="name" placeholder="예: 강남본점" className="col-span-3" value={name} onChange={e => setName(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button type="submit" onClick={handleAddBranch} disabled={isLoading}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isLoading ? '추가 중...' : '지점 추가'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
