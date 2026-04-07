import { Timestamp } from "firebase/firestore";

export const fileTypes = ["업무일지", "지출내역서", "급여파일", "지점 총페이롤", "개인페이롤"] as const;
export type FileType = (typeof fileTypes)[number];

export interface FileEntry {
  uploaded: boolean;
  filename: string | null;
  url: string | null;
  uploadedAt: string | null;
}

export type SubmissionFiles = {
  [K in FileType]?: FileEntry;
};

export type SubmissionStatus = "완료" | "부분제출" | "미제출";

export interface Submission {
  id: string;
  branchId: string;
  branchName: string;
  userId: string;
  month: string;
  status: SubmissionStatus;
  submittedAt: string | null;
  updatedAt: Timestamp | string;
  files: SubmissionFiles;
}

export interface Branch {
  id: string;
  uid: string;
  name: string;
  email: string;
  phone: string;
  region: string;
  role: "branch" | "admin";
  aliases: string;
  createdAt: Timestamp | string;
}
