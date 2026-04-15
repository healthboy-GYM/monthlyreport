'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import Logo from '@/components/Logo';
import { useAuth, useUser } from '@/firebase';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { useToast } from '@/hooks/use-toast';
import Link from 'next/link';
import { CurrentYear } from '@/components/CurrentYear';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  
  const auth = useAuth();
  const { user, admin, loading: userLoading } = useUser();
  const { toast } = useToast();

  useEffect(() => {
    // This effect handles the logic after a login attempt
    if (userLoading) {
      // Still loading, do nothing
      return;
    }

    if (user && admin) {
      // Success: user is logged in and is an admin, redirect
      router.push('/dashboard');
    } else if (user && !admin) {
      // Failure: user is logged in but not an admin. Log them out.
      const message = '관리자 계정이 아니거나 접근 권한이 없습니다.';
      if (auth) {
        signOut(auth);
      }
      setError(message);
      toast({
        variant: 'destructive',
        title: '로그인 실패',
        description: message,
      });
      // After signing out, useUser will update user to null.
      // The loading state should be reset to allow another login attempt.
      setIsLoading(false);
    }
  }, [user, admin, userLoading, router, auth, toast]);


  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth) return;

    setIsLoading(true);
    setError('');

    try {
      // Just attempt to sign in. The useEffect will handle the rest.
      await signInWithEmailAndPassword(auth, email, password);
    } catch (error: any) {
      // Handle login API errors (e.g., wrong password)
      let errorMessage = '이메일 또는 비밀번호가 올바르지 않습니다.';
      // Check for more specific error codes from Firebase Auth
      if (error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password') {
        errorMessage = '이메일 또는 비밀번호를 확인해주세요.';
      }
      setError(errorMessage);
      toast({
        variant: 'destructive',
        title: '로그인 실패',
        description: errorMessage,
      });
      setIsLoading(false);
    }
  };

  if (userLoading || (user && admin)) {
    // Show a loading spinner while checking auth or during redirection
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
            <CardTitle className="text-2xl font-bold text-center">관리자 로그인</CardTitle>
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
            <div className="mt-4 flex justify-center">
              <Button variant="link" asChild className="text-muted-foreground hover:text-primary">
                <Link href="/submit">
                  지점 자료 제출 페이지로 이동
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
       <footer className="mt-8 text-center text-sm text-muted-foreground">
        © <CurrentYear /> HealthBoy Gym. All rights reserved.
      </footer>
    </div>
  );
}
