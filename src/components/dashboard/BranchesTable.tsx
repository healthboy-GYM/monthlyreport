'use client';

import React, { useState } from 'react';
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
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { MoreHorizontal, Edit, Trash2 } from 'lucide-react';
import { Branch } from '@/lib/types';
import { useFirestore } from '@/firebase';
import { doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface BranchesTableProps {
  branches: Branch[];
}

export function BranchesTable({ branches }: BranchesTableProps) {
  const db = useFirestore();
  const { toast } = useToast();

  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [deletingBranch, setDeletingBranch] = useState<Branch | null>(null);
  
  const [updatedName, setUpdatedName] = useState('');
  const [updatedRegion, setUpdatedRegion] = useState('');
  const [updatedPhone, setUpdatedPhone] = useState('');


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
  
  const handleEditClick = (branch: Branch) => {
    setEditingBranch(branch);
    setUpdatedName(branch.name);
    setUpdatedRegion(branch.region);
    setUpdatedPhone(branch.phone);
  }

  const handleUpdateBranch = async () => {
    if (!db || !editingBranch || !updatedName.trim()) {
        toast({
            variant: "destructive",
            title: "오류",
            description: "지점명을 비워둘 수 없습니다."
        })
        return;
    };
    const branchRef = doc(db, 'branches', editingBranch.id);
    try {
        await updateDoc(branchRef, { 
            name: updatedName.trim(),
            region: updatedRegion.trim(),
            phone: updatedPhone.trim(),
        });
        toast({
            title: "수정 완료",
            description: `${updatedName} 지점 정보가 업데이트되었습니다.`
        });
        setEditingBranch(null);
    } catch (error) {
        toast({
            variant: "destructive",
            title: "수정 실패",
            description: "정보 업데이트 중 오류가 발생했습니다."
        });
    }
  }

  const handleDeleteClick = (branch: Branch) => {
    setDeletingBranch(branch);
  }

  const handleConfirmDelete = async () => {
    if (!db || !deletingBranch) return;
    const branchRef = doc(db, 'branches', deletingBranch.id);
    try {
        await deleteDoc(branchRef);
        toast({
            title: "삭제 완료",
            description: `${deletingBranch.name} 지점이 삭제되었습니다.`
        });
        setDeletingBranch(null);
    } catch (error) {
        toast({
            variant: "destructive",
            title: "삭제 실패",
            description: "지점 삭제 중 오류가 발생했습니다."
        });
    }
  }

  return (
      <>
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
                              <DropdownMenuItem onClick={() => handleEditClick(branch)}>
                                  <Edit className="mr-2 h-4 w-4" />
                                  <span>수정</span>
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem 
                                onClick={() => handleDeleteClick(branch)}
                                className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                              >
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  <span>삭제</span>
                              </DropdownMenuItem>
                          </DropdownMenuContent>
                      </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {/* Edit Dialog */}
        <Dialog open={!!editingBranch} onOpenChange={() => setEditingBranch(null)}>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>지점 정보 수정</DialogTitle>
                    <DialogDescription>
                        '{editingBranch?.name}' 지점의 정보를 수정합니다.
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="name" className="text-right">지점명</Label>
                        <Input id="name" value={updatedName} onChange={e => setUpdatedName(e.target.value)} className="col-span-3" />
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="region" className="text-right">지역</Label>
                        <Input id="region" value={updatedRegion} onChange={e => setUpdatedRegion(e.target.value)} className="col-span-3" />
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="phone" className="text-right">담당자 연락처</Label>
                        <Input id="phone" value={updatedPhone} onChange={e => setUpdatedPhone(e.target.value)} className="col-span-3" />
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => setEditingBranch(null)}>취소</Button>
                    <Button onClick={handleUpdateBranch}>저장</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={!!deletingBranch} onOpenChange={() => setDeletingBranch(null)}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>정말로 삭제하시겠습니까?</AlertDialogTitle>
                    <AlertDialogDescription>
                        '{deletingBranch?.name}' 지점을 삭제합니다. 이 작업은 되돌릴 수 없습니다.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>취소</AlertDialogCancel>
                    <AlertDialogAction onClick={handleConfirmDelete} className="bg-destructive hover:bg-destructive/90">
                        삭제
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
      </>
  );
}
