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
import { useAuth, useFirestore } from "@/firebase"
import { createUserWithEmailAndPassword } from "firebase/auth"
import { collection, addDoc, serverTimestamp } from "firebase/firestore"
import { useToast } from "@/hooks/use-toast"
import { Branch } from "@/lib/types"

export function AddBranchDialog() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [region, setRegion] = useState('');
  const [open, setOpen] = useState(false);

  const auth = useAuth();
  const db = useFirestore();
  const { toast } = useToast();

  const handleAddBranch = async () => {
    if (!auth || !db) {
        toast({
            variant: "destructive",
            title: "오류",
            description: "Firebase가 초기화되지 않았습니다."
        })
        return;
    }

    try {
      // 1. Create user in Firebase Auth
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // 2. Add branch info to Firestore
      const branchData: Omit<Branch, 'id'> = {
        uid: user.uid,
        name,
        email,
        phone,
        region,
        role: "branch",
        aliases: name.replace('본점', '').replace('입구', '').replace('점', ''),
        createdAt: serverTimestamp() as any,
      };

      await addDoc(collection(db, "branches"), branchData);
      
      toast({
        title: "성공",
        description: `'${name}' 지점 계정이 생성되었습니다.`
      })
      setOpen(false);
      // Reset form
      setName('');
      setEmail('');
      setPassword('');
      setPhone('');
      setRegion('');

    } catch (error: any) {
        console.error("Error adding branch: ", error);
        toast({
            variant: "destructive",
            title: "계정 생성 실패",
            description: error.message || "지점 계정 생성 중 오류가 발생했습니다."
        })
    }
  }


  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <PlusCircle className="mr-2 h-4 w-4" />
          지점 계정 추가
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>신규 지점 계정 추가</DialogTitle>
          <DialogDescription>
            새로운 지점의 정보를 입력하고 계정을 생성합니다.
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
            <Label htmlFor="email" className="text-right">
              이메일
            </Label>
            <Input id="email" type="email" placeholder="branch@healthboy.com" className="col-span-3" value={email} onChange={e => setEmail(e.target.value)} />
          </div>
           <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="password" className="text-right">
              초기 비밀번호
            </Label>
            <Input id="password" type="password" className="col-span-3" value={password} onChange={e => setPassword(e.target.value)}/>
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="phone" className="text-right">
              전화번호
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
          <Button type="submit" onClick={handleAddBranch}>계정 생성</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
