"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Users, CheckCircle2, AlertCircle, XCircle, Clock } from "lucide-react"
import { cn } from "@/lib/utils";

type FilterType = 'all' | 'onTime' | 'late' | 'partial' | 'missing';

interface StatCardsProps {
    total: number;
    onTime: number;
    late: number;
    partial: number;
    missing: number;
    activeFilter: FilterType;
    onFilterClick: (filter: FilterType) => void;
}

export function StatCards({ total, onTime, late, partial, missing, activeFilter, onFilterClick }: StatCardsProps) {
    
  const cardClasses = "hover:border-primary transition-colors cursor-pointer";
  const activeCardClasses = "border-primary ring-2 ring-primary/50";
    
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <Card onClick={() => onFilterClick('all')} className={cn(cardClasses, activeFilter === 'all' && activeCardClasses)}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">전체 지점</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
            <div className="text-2xl font-bold">{total}</div>
            <p className="text-xs text-muted-foreground">관리중인 모든 지점</p>
            </CardContent>
        </Card>
        <Card onClick={() => onFilterClick('onTime')} className={cn(cardClasses, "hover:border-green-500", activeFilter === 'onTime' && "border-green-500 ring-2 ring-green-500/50")}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">기한내 완료</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-success" />
            </CardHeader>
            <CardContent>
            <div className="text-2xl font-bold">{onTime}</div>
            <p className="text-xs text-muted-foreground">마감일 내 제출 완료</p>
            </CardContent>
        </Card>
        <Card onClick={() => onFilterClick('late')} className={cn(cardClasses, "hover:border-red-500", activeFilter === 'late' && "border-red-500 ring-2 ring-red-500/50")}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">지각 제출</CardTitle>
            <Clock className="h-4 w-4 text-destructive" />
            </CardHeader>
            <CardContent>
            <div className="text-2xl font-bold">{late}</div>
            <p className="text-xs text-muted-foreground">마감일 이후 제출 완료</p>
            </CardContent>
        </Card>
        <Card onClick={() => onFilterClick('partial')} className={cn(cardClasses, "hover:border-yellow-500", activeFilter === 'partial' && "border-yellow-500 ring-2 ring-yellow-500/50")}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">부분 제출</CardTitle>
            <AlertCircle className="h-4 w-4 text-warning" />
            </CardHeader>
            <CardContent>
            <div className="text-2xl font-bold">{partial}</div>
            <p className="text-xs text-muted-foreground">일부 파일 누락</p>
            </CardContent>
        </Card>
        <Card onClick={() => onFilterClick('missing')} className={cn(cardClasses, "hover:border-gray-400", activeFilter === 'missing' && "border-gray-400 ring-2 ring-gray-400/50")}>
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
