'use client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Submission } from "@/lib/types"
import { PartyPopper, AlertTriangle, CheckCircle2 } from "lucide-react"
import { format, parseISO } from "date-fns";

interface CompletionCardProps {
    submission: Submission;
    onReset: () => void;
}

export function CompletionCard({ submission, onReset }: CompletionCardProps) {
    const isLate = submission.deadlineStatus === '지각' || submission.deadlineStatus === '부분지각';
    const submittedAt = submission.submittedAt 
        ? typeof submission.submittedAt === 'string' ? parseISO(submission.submittedAt) : submission.submittedAt.toDate()
        : new Date();

    return (
        <div className="flex items-center justify-center h-[60vh]">
            <Card className="w-full max-w-lg text-center shadow-lg">
            <CardHeader>
                <div className={`mx-auto rounded-full p-4 w-fit ${isLate ? 'bg-red-100 dark:bg-red-900' : 'bg-green-100 dark:bg-green-900'}`}>
                    {isLate ? <AlertTriangle className="h-12 w-12 text-destructive" /> : <PartyPopper className="h-12 w-12 text-success" />}
                </div>
                <CardTitle className="mt-4 text-2xl">제출 완료!</CardTitle>
                <CardDescription>{submission.branchName} {submission.month} 보고서가 성공적으로 접수되었습니다.</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="mb-4 space-y-1">
                    <p className="text-sm text-muted-foreground">제출 시각: {format(submittedAt, 'yyyy-MM-dd HH:mm')}</p>
                    {isLate ? (
                        <div className="flex items-center justify-center gap-2 text-destructive font-semibold">
                            <AlertTriangle className="h-4 w-4"/>
                            <p>마감일보다 {submission.daysOverdue}일 늦게 제출되었습니다.</p>
                        </div>
                    ) : (
                        <div className="flex items-center justify-center gap-2 text-success font-semibold">
                            <CheckCircle2 className="h-4 w-4"/>
                            <p>기한 내에 제출되었습니다.</p>
                        </div>
                    )}
                </div>
                <Button onClick={onReset}>다른 지점 보고서 제출</Button>
            </CardContent>
            </Card>
      </div>
    )
}
