import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"

interface SummaryCardProps {
    branchName: string;
    month: string;
    completedCategories: number;
    totalCategories: number;
}

export function SummaryCard({ branchName, month, completedCategories, totalCategories }: SummaryCardProps) {
  const progress = (completedCategories / totalCategories) * 100;

  const getStatusInfo = () => {
    if (completedCategories === 0) {
      return { text: '미제출', color: 'text-destructive', bgColor: 'bg-destructive/10' };
    }
    if (completedCategories === totalCategories) {
      return { text: '완료', color: 'text-success', bgColor: 'bg-success/10' };
    }
    return { text: '부분 제출', color: 'text-warning', bgColor: 'bg-warning/10' };
  };

  const statusInfo = getStatusInfo();

  return (
    <Card className="shadow-md">
      <CardHeader>
        <div className="flex flex-col md:flex-row md:items-center md:justify-between">
            <div>
                <CardTitle className="text-2xl">{branchName} - {month}월 보고서</CardTitle>
                <CardDescription>제출 마감일: 매월 17일 자정</CardDescription>
            </div>
            <div className={`mt-2 md:mt-0 text-sm font-semibold py-1 px-3 rounded-full ${statusInfo.bgColor} ${statusInfo.color}`}>
                {statusInfo.text}
            </div>
        </div>
      </CardHeader>
      <CardContent>
        <div>
          <div className="flex justify-between items-center mb-1">
            <span className="text-sm font-medium text-primary">제출 항목 완료율</span>
            <span className="text-sm font-semibold">{completedCategories} / {totalCategories}개 항목 완료</span>
          </div>
          <Progress value={progress} aria-label={`${completedCategories} out of ${totalCategories} categories completed`}/>
        </div>
      </CardContent>
    </Card>
  )
}
