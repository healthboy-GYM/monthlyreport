'use client';
import React, { useState, useMemo, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SmsLogTable } from './SmsLogTable';
import { useCollection, useFirestore, useFirebaseApp, useUser } from '@/firebase';
import { SmsLog } from '@/lib/types';
import { collection, query, where, Timestamp, orderBy } from 'firebase/firestore';
import { startOfMonth, endOfMonth, subMonths, format } from 'date-fns';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { useToast } from '@/hooks/use-toast';
import { Loader2, TrendingUp, Check, X, Mail, HeartPulse } from 'lucide-react';

const StatCard = ({ title, value, icon: Icon }: { title: string; value: string | number; icon: React.ElementType }) => (
    <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{title}</CardTitle>
            <Icon className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
            <div className="text-2xl font-bold">{value}</div>
        </CardContent>
    </Card>
);

export function SmsStats() {
    const [selectedMonth, setSelectedMonth] = useState('');
    const [monthOptions, setMonthOptions] = useState<{ value: string, label: string }[]>([]);
    const [aligoPoints, setAligoPoints] = useState<string>('조회');
    const [isFetchingPoints, setIsFetchingPoints] = useState(false);
    
    const db = useFirestore();
    const app = useFirebaseApp();
    const { admin } = useUser();
    const { toast } = useToast();

    useEffect(() => {
        const options = [];
        let date = new Date();
        for (let i = 0; i < 6; i++) {
            options.push({
                value: format(date, 'yyyy-MM'),
                label: format(date, 'yyyy년 MM월')
            });
            date = subMonths(date, 1);
        }
        setMonthOptions(options);
        if (options.length > 0) {
            setSelectedMonth(options[0].value);
        }
    }, []);
    
    const { startDate, endDate } = useMemo(() => {
        if (!selectedMonth) {
            return { startDate: null, endDate: null };
        }
        const date = new Date(`${selectedMonth}-01T00:00:00`);
        return {
            startDate: startOfMonth(date),
            endDate: endOfMonth(date)
        };
    }, [selectedMonth]);

    const smsLogsQuery = useMemo(() => {
        if (!db || !startDate || !endDate) return null;
        return query(
            collection(db, 'smsLogs'),
            where('sentAt', '>=', Timestamp.fromDate(startDate)),
            where('sentAt', '<=', Timestamp.fromDate(endDate)),
            orderBy('sentAt', 'desc')
        );
    }, [db, startDate, endDate]);

    const { data: logs, loading: logsLoading } = useCollection<SmsLog>(smsLogsQuery);

    const stats = useMemo(() => {
        if (!logs) return { total: 0, successRate: '0%', failCount: 0, byType: {} };
        
        const total = logs.length;
        const successCount = logs.filter(log => log.success).length;
        const successRate = total > 0 ? ((successCount / total) * 100).toFixed(1) + '%' : '0%';
        const failCount = total - successCount;

        const byType = logs.reduce((acc, log) => {
            const type = log.type;
            if (!acc[type]) acc[type] = 0;
            acc[type]++;
            return acc;
        }, {} as Record<SmsLog['type'], number>);

        return { total, successRate, failCount, byType };
    }, [logs]);

    const fetchAligoPoints = async () => {
        if (!app) {
            toast({ variant: 'destructive', title: '오류', description: 'Firebase 앱 초기화 실패' });
            return;
        }
        setIsFetchingPoints(true);
        try {
            const functions = getFunctions(app, 'us-central1');
            const getAligoRemain = httpsCallable(functions, 'getAligoRemain');
            const result = await getAligoRemain();
            const data = result.data as { Point: number, AlimTalk: number };
            setAligoPoints(`ALT ${data.AlimTalk.toLocaleString()}`);

        } catch (error: any) {
            console.error(error);
            toast({ variant: 'destructive', title: '잔여 포인트 조회 실패', description: error.message });
            setAligoPoints('실패');
        } finally {
            setIsFetchingPoints(false);
        }
    };

    const typeDisplay: Record<SmsLog['type'], string> = {
        complete: '자동 (제출완료)',
        reminder: '자동 (마감알림)',
        overdue: '자동 (마감초과)',
        unlock: '자동 (잠금해제)',
        manual: '수동 발송'
    };

    if (!admin?.isAdmin) return null;

    if (monthOptions.length === 0) {
        return (
            <Card>
                 <CardHeader>
                    <CardTitle>SMS/알림톡 발송 통계</CardTitle>
                 </CardHeader>
                 <CardContent>
                    <Loader2 className="h-6 w-6 animate-spin"/>
                 </CardContent>
            </Card>
        )
    }

    return (
        <Card>
            <CardHeader className="flex flex-row items-center justify-between">
                <div>
                    <CardTitle>SMS/알림톡 발송 통계</CardTitle>
                    <CardDescription>
                        기간별 발송 현황 및 이력을 확인합니다.
                    </CardDescription>
                </div>
                <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                    <SelectTrigger className="w-[180px]">
                        <SelectValue placeholder="기간 선택" />
                    </SelectTrigger>
                    <SelectContent>
                        {monthOptions.map(opt => (
                            <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </CardHeader>
            <CardContent className="space-y-6">
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <StatCard title="총 발송" value={logsLoading ? '...' : `${stats.total}건`} icon={Mail} />
                    <StatCard title="성공률" value={logsLoading ? '...' : stats.successRate} icon={TrendingUp} />
                    <StatCard title="대체 SMS (실패 건)" value={logsLoading ? '...' : `${stats.failCount}건`} icon={X} />
                     <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">잔여 포인트</CardTitle>
                            <HeartPulse className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                             <Button variant="link" className="p-0 h-auto text-2xl font-bold" onClick={fetchAligoPoints} disabled={isFetchingPoints}>
                                {isFetchingPoints ? <Loader2 className="h-6 w-6 animate-spin" /> : aligoPoints}
                            </Button>
                        </CardContent>
                    </Card>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <h4 className="text-sm font-semibold mb-2">발송 유형별</h4>
                        {logsLoading ? (
                             <div className="space-y-2">
                                <div className="h-5 bg-muted rounded-md w-3/4 animate-pulse"></div>
                                <div className="h-5 bg-muted rounded-md w-1/2 animate-pulse"></div>
                                <div className="h-5 bg-muted rounded-md w-2/4 animate-pulse"></div>
                             </div>
                        ) : (
                        <div className="text-sm text-muted-foreground space-y-1">
                            {Object.entries(stats.byType).map(([type, count]) => (
                                <p key={type}>{typeDisplay[type as SmsLog['type']]}: {count}건</p>
                            ))}
                             {Object.keys(stats.byType).length === 0 && <p>발송 내역이 없습니다.</p>}
                        </div>
                        )}
                    </div>
                     <div>
                        <h4 className="text-sm font-semibold mb-2">발송 이력</h4>
                        {logsLoading ? (
                            <div className="flex items-center justify-center h-48 border rounded-md">
                                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground"/>
                            </div>
                        ): (
                            <SmsLogTable logs={logs || []} />
                        )}
                    </div>
                </div>

            </CardContent>
        </Card>
    );
}
