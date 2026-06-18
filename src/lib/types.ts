import { Timestamp } from "firebase/firestore";

export const fileTypes = [
  '사업자·예비비 계좌 거래내역',
  '급여대장',
  '업무일지',
  '지출내역서',
  '환불 리스트',
  '미수금 관리 내역',
  '정산표',
] as const;
export type FileType = (typeof fileTypes)[number];

// 프론트엔드/백엔드 동기화 상수 (functions/src/index.ts의 DEADLINE_DAY와 일치해야 함)
export const DEADLINE_DAY = 17; // 매월 17일 23:59:00

export interface UploadedFile {
  filename: string;
  storageUrl: string;
  uploadedAt: Timestamp | string;
  driveFileId?: string | null;
  driveUrl?: string | null;
}

export interface FileCategory {
  files: UploadedFile[];
  isComplete: boolean;
  requirement: {
    type: 'min' | 'exact';
    value: number;
    description: string;
  };
}

export type SubmissionFiles = {
  [K in FileType]?: FileCategory;
};

export type SubmissionStatus = "완료" | "부분제출" | "미제출";
export type DeadlineStatus = "기한내" | "지각" | "부분지각" | "미제출";


export interface Submission {
  id: string; // Document ID is branchId
  branchName: string;
  region?: string; // region from Branch
  status: SubmissionStatus;
  deadlineStatus?: DeadlineStatus;
  submittedAt: Timestamp | string | null; // all categories complete time
  lastUploadAt?: Timestamp | string | null; // last uploaded file time
  daysOverdue?: number;
  updatedAt: Timestamp | string;
  files: SubmissionFiles;
  month?: string;
  submitterName?: string;
  locked?: boolean;
  lockedAt?: Timestamp | string | null;
  unlockedAt?: Timestamp | string | null;
  unlockedBy?: string | null;
  aiSummary?: string;
  aiAnalyzedAt?: Timestamp | string | null;
  driveSyncStatus?: 'pending' | 'syncing' | 'completed' | 'failed' | null;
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
  role: 'master' | 'admin';
  active: boolean;
  createdBy?: string;
  createdAt: Timestamp | string;
}

export interface MonthlyStats {
    id: string; // YYYY-MM
    month: string;
    deadline: Timestamp | string;
    total: number;
    completed: number;         // 7종 모두 제출
    onTime: number;            // 기한내 제출
    late: number;              // 지각 제출
    partial: number;           // 부분제출
    missing: number;           // 미제출
    completionRate: number;    // 완료율 0~100
    onTimeRate: number;        // 기한내 제출율 0~100
    avgSubmitDay: number;      // 평균 제출일 (1~31)
    lateSubmissions: string[]; // 지각 제출 지점 목록
    missingBranches: string[]; // 최종 미제출 지점 목록
    updatedAt: Timestamp | string;
}

export type RemindLogType = "시작알림" | "1차" | "2차" | "수동" | "잠금해제" | "초기화" | "파일삭제";

export interface RemindLog {
  branchId: string;
  branchName: string;
  phone?: string;
  sentAt: Timestamp | string;
  month: string;
  type: RemindLogType;
  messageContent: string;
}

export interface SmsLog {
  id?: string;
  type: 'complete' | 'reminder' | 'overdue' | 'unlock' | 'manual';
  branchId?: string;
  branchName: string;
  phone: string;
  month?: string;
  message: string;
  sentAt: Timestamp | string;
  success: boolean;
  sentBy: string; // 'system' or admin name/email
  tplCode?: string;
}

export interface AlimtalkTemplateButton {
  name: string;
  linkType: 'DS' | 'WL' | 'AL' | 'BK' | 'MD' | 'AC';
  linkTypeName?: string; // This is needed for the API but not stored in Aligo's response
  linkMo?: string;
  linkPc?: string;
  linkIos?: string;
  linkAnd?: string;
}

export interface AlimtalkTemplate {
  tpl_code: string;
  tpl_name: string;
  tpl_content: string;
  status: string; // "A" for active etc.
  inspStatus: "REG" | "REQ" | "APR" | "REJ"; // 등록, 검수요청, 승인, 반려
  reg_dt: string; // "YYYY-MM-DD HH:MM:SS"
  buttons?: {
    button: AlimtalkTemplateButton[];
  }
}
