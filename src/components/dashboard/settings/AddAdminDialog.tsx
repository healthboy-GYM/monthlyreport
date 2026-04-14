"use client"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { PlusCircle, Loader2 } from "lucide-react"
import { useState } from "react"
import { useFirebaseApp, useAuth } from "@/firebase"
import { getFunctions, httpsCallable } from "firebase/functions"
import { sendPasswordResetEmail } from "firebase/auth"
import { useToast } from "@/hooks/use-toast"

interface AddAdminDialogProps {
    creatorId: string;
}

export function AddAdminDialog({ creatorId }: AddAdminDialogProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'admin' | 'master'>('admin');
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const app = useFirebaseApp();
  const auth = useAuth();
  const { toast } = useToast();

  const handleAddAdmin = async () => {
    if (!app || !auth) {
        toast({ variant: "destructive", title: "오류", description: "Firebase가 초기화되지 않았습니다." });
        return;
    }
    if (!name.trim() || !email.trim()) {
        toast({ variant: "destructive", title: "입력 오류", description: "이름과 이메일을 모두 입력해주세요." });
        return;
    }
    setIsLoading(true);

    try {
        const functions = getFunctions(app, 'us-central1');
        const createAdminAccount = httpsCallable(functions, 'createAdminAccount');
        
        await createAdminAccount({ name, email, role, creatorId });

        await sendPasswordResetEmail(auth, email);
        
        toast({
            title: "계정 생성 완료",
            description: `${email}으로 비밀번호 설정 이메일이 발송되었습니다.`
        });
        setOpen(false);
        setName('');
        setEmail('');
        setRole('admin');

    } catch (error: any) {
        console.error("Error adding admin: ", error);
        toast({
            variant: "destructive",
            title: "계정 생성 실패",
            description: error.message || "관리자 계정 생성 중 오류가 발생했습니다."
        })
    } finally {
        setIsLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <PlusCircle className="mr-2 h-4 w-4" />
          계정 추가
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>신규 관리자 계정 추가</DialogTitle>
          <DialogDescription>
            계정을 생성하면 해당 이메일로 비밀번호 설정 링크가 발송됩니다.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="name" className="text-right">이름</Label>
            <Input id="name" placeholder="홍길동" className="col-span-3" value={name} onChange={e => setName(e.target.value)} />
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="email" className="text-right">이메일</Label>
            <Input id="email" type="email" placeholder="admin@example.com" className="col-span-3" value={email} onChange={e => setEmail(e.target.value)} />
          </div>
           <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="role" className="text-right">역할</Label>
            <Select value={role} onValueChange={(value) => setRole(value as 'admin' | 'master')}>
                <SelectTrigger className="col-span-3">
                    <SelectValue placeholder="역할 선택" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="admin">관리자</SelectItem>
                    <SelectItem value="master">마스터</SelectItem>
                </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button type="submit" onClick={handleAddAdmin} disabled={isLoading}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
            {isLoading ? '생성 중...' : '계정 생성'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
