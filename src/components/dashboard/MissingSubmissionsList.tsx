'use client';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ArrowRight } from "lucide-react"
import type { Submission } from "@/lib/types";

interface MissingSubmissionsListProps {
    submissions: Submission[];
    onItemClick: (submissionId: string) => void;
    onViewAllClick: () => void;
}

export function MissingSubmissionsList({ submissions, onItemClick, onViewAllClick }: MissingSubmissionsListProps) {
  const missingSubmissions = submissions
    .filter(s => s.status === '미제출')
    .slice(0, 5);

  return (
    <Card className="flex flex-col">
      <CardHeader>
        <CardTitle className="text-base font-medium">미제출 TOP 5</CardTitle>
      </CardHeader>
      <CardContent className="flex-grow">
        {missingSubmissions.length > 0 ? (
          <ul className="space-y-2">
            {missingSubmissions.map((sub, index) => (
              <li key={sub.id}>
                <button
                  onClick={() => onItemClick(sub.id)}
                  className="flex items-center gap-3 text-sm hover:font-semibold w-full text-left p-1 rounded-md hover:bg-muted"
                >
                  <span className="font-bold text-muted-foreground">{index + 1}.</span>
                  <span>{sub.branchName}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex items-center justify-center h-full">
            <p className="text-center text-sm text-muted-foreground">
              미제출 지점이 없습니다.
            </p>
          </div>
        )}
      </CardContent>
      <CardFooter>
        <Button variant="link" className="p-0 h-auto text-sm" onClick={onViewAllClick}>
          전체 보기
          <ArrowRight className="ml-1 h-4 w-4" />
        </Button>
      </CardFooter>
    </Card>
  )
}
