import { Timestamp } from "firebase/firestore";

export const fileTypes = ["업무일지", "지출내역서", "급여파일", "지점 총페이롤", "개인페이롤"] as const;
export type FileType = (typeof fileTypes)[number];

export interface FileEntry {
  uploaded: boolean;
  filename: string | null;
  storageUrl: string | null;
  driveFileId?: string | null;
  driveUrl?: string | null;
  uploadedAt: string | null;
}

export type SubmissionFiles = {
  [K in FileType]?: FileEntry;
};

export type SubmissionStatus = "완료" | "부분제출" | "미제출";

export interface Submission {
  id: string; // Document ID is branchId
  branchName: string;
  region?: string; // region from Branch
  status: SubmissionStatus;
  submittedAt: Timestamp | string | null;
  updatedAt: Timestamp | string;
  files: SubmissionFiles;
  month?: string;
}

export interface Branch {
  id: string;
  name: string;
  phone: string;
  region: string;
  active: boolean;
  createdAt: Timestamp | string;
}

export interface Admin {
  id: string; // UID
  email: string;
  name: string;
  isAdmin: boolean;
  createdAt: Timestamp | string;
}

export interface MonthlyStats {
    id: string; // YYYY-MM
    month: string;
    total: number;
    completed: number;
    partial: number;
    missing: number;
    completionRate: number;
    updatedAt: Timestamp | string;
}
