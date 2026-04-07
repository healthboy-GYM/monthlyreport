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
import { PlusCircle } from "lucide-react"
import { useState } from "react"
import { useFirestore } from "@/firebase"
import { collection, addDoc, serverTimestamp } from "firebase/firestore"
import { useToast } from "@/hooks/use-toast"
import { Branch } from "@/lib/types"

export function AddBranchDialog() {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [region, setRegion] = useState('');
  const [open, setOpen] = useState(false);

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
    if (!name || !region || !phone) {
        toast({
            variant: "destructive",
            title: "입력 오류",
            description: "모든 필드를 입력해주세요."
        })
        return;
    }

    try {
      const branchData: Omit<Branch, 'id'> = {
        name,
        phone,
        region,
        active: true,
        createdAt: serverTimestamp() as any,
      };

      await addDoc(collection(db, "branches"), branchData);
      
      toast({
        title: "성공",
        description: `'${name}' 지점이 추가되었습니다.`
      })
      setOpen(false);
      // Reset form
      setName('');
      setPhone('');
      setRegion('');

    } catch (error: any) {
        console.error("Error adding branch: ", error);
        toast({
            variant: "destructive",
            title: "추가 실패",
            description: error.message || "지점 추가 중 오류가 발생했습니다."
        })
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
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
            새로운 지점의 정보를 입력합니다.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="name" className="text-right">
              지점명
            </Label>
            <Input id="name" placeholder="예: 강남본점" className="col-span-3" value={name} onChange={e => setName(e.target.value)} />
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="phone" className="text-right">
              담당자 연락처
            </Label>
            <Input id="phone" placeholder="010-1234-5678" className="col-span-3" value={phone} onChange={e => setPhone(e.target.value)}/>
          </div>
           <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="region" className="text-right">
              지역
            </Label>
            <Input id="region" placeholder="서울" className="col-span-3" value={region} onChange={e => setRegion(e.target.value)}/>
          </div>
        </div>
        <DialogFooter>
          <Button type="submit" onClick={handleAddBranch}>지점 추가</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
