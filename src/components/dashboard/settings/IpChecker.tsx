'use client';
import { useState } from 'react';
import { useFirebaseApp } from '@/firebase';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, Copy } from 'lucide-react';

export function IpChecker() {
    const app = useFirebaseApp();
    const { toast } = useToast();

    const [ipAddress, setIpAddress] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const handleFetchIp = async () => {
        if (!app) {
            toast({ variant: 'destructive', title: '오류', description: 'Firebase 앱이 초기화되지 않았습니다.' });
            return;
        }
        setIsLoading(true);
        setError('');
        setIpAddress('');

        try {
            const functions = getFunctions(app, 'us-central1');
            const getOutboundIpFn = httpsCallable(functions, 'getOutboundIp');
            const result = await getOutboundIpFn();
            const ip = (result.data as any).ip;
            if (ip) {
                setIpAddress(ip);
            } else {
                throw new Error('IP 주소를 받아오지 못했습니다.');
            }
        } catch (error: any) {
            console.error(error);
            setError(error.message || 'IP 조회 중 오류가 발생했습니다.');
            toast({ variant: 'destructive', title: '오류', description: 'IP 조회에 실패했습니다.' });
        } finally {
            setIsLoading(false);
        }
    };

    const handleCopy = () => {
        if (!ipAddress) return;
        navigator.clipboard.writeText(ipAddress);
        toast({ title: '복사 완료', description: 'IP 주소가 클립보드에 복사되었습니다.' });
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>서버 아웃바운드 IP 확인</CardTitle>
                <CardDescription>
                    알리고(Aligo)와 같은 외부 서비스에 IP 화이트리스트 등록이 필요한 경우, 아래 버튼을 눌러 현재 서버의 고정 IP를 확인하세요.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                 <div className="flex items-center gap-4">
                    <Button onClick={handleFetchIp} disabled={isLoading}>
                        {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                        {isLoading ? '조회 중...' : '현재 서버 IP 조회하기'}
                    </Button>
                    {ipAddress && (
                         <div className="flex items-center gap-2">
                            <code className="text-lg font-bold text-primary">{ipAddress}</code>
                            <Button variant="outline" size="icon" onClick={handleCopy}>
                                <Copy className="h-4 w-4" />
                            </Button>
                         </div>
                    )}
                 </div>
                 {error && <p className="text-sm text-destructive">{error}</p>}
            </CardContent>
        </Card>
    );
}
