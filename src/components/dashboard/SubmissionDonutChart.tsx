'use client';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface SubmissionDonutChartProps {
  completed: number;
  partial: number;
  missing: number;
  total: number;
}

const COLORS = {
  completed: 'hsl(var(--success))',
  partial: 'hsl(var(--warning))',
  missing: 'hsl(var(--destructive))',
};

export function SubmissionDonutChart({ completed, partial, missing, total }: SubmissionDonutChartProps) {
  const data = [
    { name: '완료', value: completed, color: COLORS.completed },
    { name: '부분제출', value: partial, color: COLORS.partial },
    { name: '미제출', value: missing, color: COLORS.missing },
  ].filter(item => item.value > 0);
  
  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-medium">제출률 현황</CardTitle>
      </CardHeader>
      <CardContent className="relative h-[150px]">
        {total > 0 ? (
          <>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      return (
                        <div className="rounded-lg border bg-background p-2 shadow-sm">
                          <p className="font-bold">{`${payload[0].name}: ${payload[0].value}`}</p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Pie
                  data={data}
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={60}
                  paddingAngle={data.length > 1 ? 2 : 0}
                  dataKey="value"
                  stroke="hsl(var(--background))"
                  strokeWidth={2}
                >
                  {data.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-2xl font-bold text-success">{completionRate}%</span>
                <span className="text-xs text-muted-foreground mt-1">완료 {completed} / {total}</span>
            </div>
          </>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <p className="text-sm text-muted-foreground">데이터 없음</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
