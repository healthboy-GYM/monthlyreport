"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Users, CheckCircle2, AlertCircle, XCircle, Clock } from "lucide-react"
import type { LucideIcon } from "lucide-react"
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

type CardDef = {
    key: FilterType;
    title: string;
    icon: LucideIcon;
    desc: string;
    iconClass: string;
    chipClass: string;
    ringClass: string;
};

const CARD_DEFS: CardDef[] = [
    { key: 'all', title: '전체 지점', icon: Users, desc: '관리중인 모든 지점', iconClass: 'text-muted-foreground', chipClass: 'bg-muted', ringClass: 'border-primary ring-2 ring-primary/40' },
    { key: 'onTime', title: '기한내 완료', icon: CheckCircle2, desc: '마감일 내 제출 완료', iconClass: 'text-green-600', chipClass: 'bg-green-100 dark:bg-green-900/40', ringClass: 'border-green-500 ring-2 ring-green-500/40' },
    { key: 'late', title: '지각 제출', icon: Clock, desc: '마감일 이후 제출 완료', iconClass: 'text-red-600', chipClass: 'bg-red-100 dark:bg-red-900/40', ringClass: 'border-red-500 ring-2 ring-red-500/40' },
    { key: 'partial', title: '부분 제출', icon: AlertCircle, desc: '일부 파일 누락', iconClass: 'text-yellow-600', chipClass: 'bg-yellow-100 dark:bg-yellow-900/40', ringClass: 'border-yellow-500 ring-2 ring-yellow-500/40' },
    { key: 'missing', title: '미제출', icon: XCircle, desc: '제출 내역 없음', iconClass: 'text-gray-500', chipClass: 'bg-gray-100 dark:bg-gray-800', ringClass: 'border-gray-400 ring-2 ring-gray-400/40' },
];

export function StatCards({ total, onTime, late, partial, missing, activeFilter, onFilterClick }: StatCardsProps) {
    const values: Record<FilterType, number> = { all: total, onTime, late, partial, missing };

    const handleClick = (key: FilterType) => {
        // 이미 켜진 필터를 다시 누르면 해제 → 전체
        onFilterClick(activeFilter === key && key !== 'all' ? 'all' : key);
    };

    return (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
            {CARD_DEFS.map((def) => {
                const Icon = def.icon;
                const value = values[def.key];
                const isActive = activeFilter === def.key;
                const pct = def.key !== 'all' && total > 0 ? Math.round((value / total) * 100) : null;
                return (
                    <Card
                        key={def.key}
                        role="button"
                        tabIndex={0}
                        aria-pressed={isActive}
                        onClick={() => handleClick(def.key)}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleClick(def.key); } }}
                        className={cn(
                            "cursor-pointer outline-none transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring",
                            isActive && def.ringClass,
                        )}
                    >
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">{def.title}</CardTitle>
                            <span className={cn("flex h-7 w-7 items-center justify-center rounded-full", def.chipClass)}>
                                <Icon className={cn("h-4 w-4", def.iconClass)} />
                            </span>
                        </CardHeader>
                        <CardContent>
                            <div className="flex items-baseline gap-2">
                                <div className="text-2xl font-bold">{value}</div>
                                {pct !== null && <span className="text-xs font-medium text-muted-foreground">{pct}%</span>}
                            </div>
                            <p className="mt-0.5 text-xs text-muted-foreground">{isActive && def.key !== 'all' ? '필터 적용중 · 다시 눌러 해제' : def.desc}</p>
                        </CardContent>
                    </Card>
                );
            })}
        </div>
    );
}
