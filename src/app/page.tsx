'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import Logo from '@/components/Logo';
import { useAuth, useUser, useFirestore } from '@/firebase';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  
  const auth = useAuth();
  const db = useFirestore();
  const { user, admin, loading: userLoading } = useUser();
  const { toast } = useToast();

  useEffect(() => {
    if (user && admin) {
      router.push('/dashboard');
    }
  }, [user, admin, router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth || !db) return;

    setIsLoading(true);
    setError('');

    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const loggedInUser = userCredential.user;

      const adminDocRef = doc(db, 'admins', loggedInUser.uid);
      const adminDocSnap = await getDoc(adminDocRef);

      if (adminDocSnap.exists() && adminDocSnap.data().active === true) {
        toast({
          title: "로그인 성공",
          description: `${loggedInUser.email}님, 환영합니다.`
        });
        // useEffect will handle redirection
      } else {
        let message = '관리자 계정이 아니거나 접근 권한이 없습니다.';
        if (adminDocSnap.exists() && adminDocSnap.data().active === false) {
          message = '비활성화된 계정입니다. 관리자에게 문의하세요.';
        }
        await signOut(auth);
        setError(message);
        toast({
          variant: 'destructive',
          title: '로그인 실패',
          description: message,
        });
        setIsLoading(false);
      }
    } catch (error: any) {
      setError('이메일 또는 비밀번호가 올바르지 않습니다.');
      toast({
        variant: 'destructive',
        title: '로그인 실패',
        description: '이메일 또는 비밀번호를 확인해주세요.',
      });
      setIsLoading(false);
    }
  };

  if (userLoading || (user && admin)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gray-100 dark:bg-gray-900 p-4">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="mt-4 text-muted-foreground">로그인 정보 확인 중...</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gray-100 dark:bg-gray-900 p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <Card className="rounded-lg shadow-xl">
          <CardHeader>
            <CardTitle className="text-2xl font-bold text-center">로그인</CardTitle>
            <CardDescription className="text-center">헬스보이짐 보고서 자동화 시스템</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">이메일</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="email@example.com"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-12 rounded-md"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">비밀번호</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-12 rounded-md"
                  placeholder="비밀번호"
                />
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button type="submit" className="w-full h-12 text-base font-bold rounded-md" disabled={isLoading || !auth}>
                {isLoading ? <Loader2 className="animate-spin" /> : '로그인'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
       <footer className="mt-8 text-center text-sm text-muted-foreground">
        © {new Date().getFullYear()} HealthBoy Gym. All rights reserved.
      </footer>
    </div>
  );
}
