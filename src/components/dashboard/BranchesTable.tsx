'use client';

import React from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { MoreHorizontal, Edit } from 'lucide-react';
import { Branch } from '@/lib/types';
import { useFirestore } from '@/firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';

interface BranchesTableProps {
  branches: Branch[];
}

export function BranchesTable({ branches }: BranchesTableProps) {
  const db = useFirestore();
  const { toast } = useToast();

  const handleToggleActive = async (branch: Branch) => {
    if (!db) return;
    const branchRef = doc(db, 'branches', branch.id);
    try {
      await updateDoc(branchRef, { active: !branch.active });
      toast({
        title: "상태 변경 완료",
        description: `${branch.name} 지점의 상태가 ${!branch.active ? '활성' : '비활성'}으로 변경되었습니다.`,
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "오류",
        description: "상태 변경 중 오류가 발생했습니다.",
      });
    }
  };
  
  // TODO: Implement Edit functionality with a dialog
  const handleEdit = (branch: Branch) => {
    toast({
        title: "기능 준비 중",
        description: "지점 정보 수정 기능은 현재 개발 중입니다.",
    })
  }

  return (
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>지점명</TableHead>
              <TableHead>지역</TableHead>
              <TableHead>담당자 연락처</TableHead>
              <TableHead className="text-center">활성 여부</TableHead>
              <TableHead className="text-right">액션</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {branches.map((branch) => (
              <TableRow key={branch.id}>
                <TableCell className="font-medium">{branch.name}</TableCell>
                <TableCell>{branch.region}</TableCell>
                <TableCell>{branch.phone}</TableCell>
                <TableCell className="text-center">
                    <div className="flex flex-col items-center gap-1.5">
                        <Switch
                            checked={branch.active}
                            onCheckedChange={() => handleToggleActive(branch)}
                            aria-label="활성 여부 토글"
                        />
                        <Badge variant={branch.active ? "secondary" : "outline"} className={branch.active ? 'bg-green-100 text-green-800' : ''}>
                            {branch.active ? '활성' : '비활성'}
                        </Badge>
                    </div>
                </TableCell>
                <TableCell className="text-right">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                        </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                            <DropdownMenuItem onClick={() => handleEdit(branch)}>
                                <Edit className="mr-2 h-4 w-4" />
                                <span>수정</span>
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
  );
}
