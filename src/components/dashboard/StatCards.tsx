"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Users, CheckCircle2, AlertCircle, XCircle, Clock } from "lucide-react"

interface StatCardsProps {
    total: number;
    onTime: number;
    late: number;
    partial: number;
    missing: number;
}

export function StatCards({ total, onTime, late, partial, missing }: StatCardsProps) {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <Card className="hover:border-primary transition-colors cursor-pointer">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">전체 지점</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
            <div className="text-2xl font-bold">{total}</div>
            <p className="text-xs text-muted-foreground">관리중인 모든 지점</p>
            </CardContent>
        </Card>
        <Card className="hover:border-success transition-colors cursor-pointer">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">기한내 완료</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-success" />
            </CardHeader>
            <CardContent>
            <div className="text-2xl font-bold">{onTime}</div>
            <p className="text-xs text-muted-foreground">마감일 내 제출 완료</p>
            </CardContent>
        </Card>
        <Card className="hover:border-destructive transition-colors cursor-pointer">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">지각 제출</CardTitle>
            <Clock className="h-4 w-4 text-destructive" />
            </CardHeader>
            <CardContent>
            <div className="text-2xl font-bold">{late}</div>
            <p className="text-xs text-muted-foreground">마감일 이후 제출 완료</p>
            </CardContent>
        </Card>
        <Card className="hover:border-warning transition-colors cursor-pointer">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">부분 제출</CardTitle>
            <AlertCircle className="h-4 w-4 text-warning" />
            </CardHeader>
            <CardContent>
            <div className="text-2xl font-bold">{partial}</div>
            <p className="text-xs text-muted-foreground">일부 파일 누락</p>
            </CardContent>
        </Card>
        <Card className="hover:border-gray-400 transition-colors cursor-pointer">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">미제출</CardTitle>
            <XCircle className="h-4 w-4 text-gray-500" />
            </CardHeader>
            <CardContent>
            <div className="text-2xl font-bold">{missing}</div>
            <p className="text-xs text-muted-foreground">제출 내역 없음</p>
            </CardContent>
        </Card>
    </div>
  )
}
