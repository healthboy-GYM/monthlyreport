"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Users, CheckCircle2, AlertCircle, XCircle } from "lucide-react"

interface StatCardsProps {
    total: number;
    completed: number;
    partial: number;
    pending: number;
}

export function StatCards({ total, completed, partial, pending }: StatCardsProps) {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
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
            <CardTitle className="text-sm font-medium">완료</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-success" />
            </CardHeader>
            <CardContent>
            <div className="text-2xl font-bold">{completed}</div>
            <p className="text-xs text-muted-foreground">5개 파일 모두 제출 완료</p>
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
        <Card className="hover:border-destructive transition-colors cursor-pointer">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">미제출</CardTitle>
            <XCircle className="h-4 w-4 text-destructive" />
            </CardHeader>
            <CardContent>
            <div className="text-2xl font-bold">{pending}</div>
            <p className="text-xs text-muted-foreground">제출 내역 없음</p>
            </CardContent>
        </Card>
    </div>
  )
}
