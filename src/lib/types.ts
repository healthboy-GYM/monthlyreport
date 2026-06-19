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

// 항목별 파일명 권장 키워드 (소프트 경고용). 파일명에 아래 단어 중 하나라도 포함되면 통과.
export const fileNameKeywords: Record<FileType, string[]> = {
  '사업자·예비비 계좌 거래내역': ['사업자', '세금', '예비비'],
  '급여대장': ['급여', '페이롤'],
  '업무일지': ['업무'],
  '지출내역서': ['지출'],
  '환불 리스트': ['환불'],
  '미수금 관리 내역': ['미수금'],
  '정산표': ['정산'],
};

// 파일명이 해당 항목의 권장 키워드를 포함하는지 검사 (공백 제거 후 부분일치)
export function fileNameMatchesKeyword(fileType: FileType, filename: string): boolean {
  const keywords = fileNameKeywords[fileType];
  if (!keywords || keywords.length === 0) return true;
  const normalized = filename.replace(/\s+/g, '');
  return keywords.some((k) => normalized.includes(k.replace(/\s+/g, '')));
}

// 사용자에게 안내할 권장 파일명(전체 단어). 검증 키워드는 짧지만, 안내는 전체 단어로 보여준다.
export const fileNameRecommendation: Record<FileType, string[]> = {
  '사업자·예비비 계좌 거래내역': ['사업자 계좌', '세금 예비비 계좌', '예비비 계좌'],
  '급여대장': ['급여리스트', '총페이롤', '개인 페이롤'],
  '업무일지': ['업무일지'],
  '지출내역서': ['지출내역서'],
  '환불 리스트': ['환불리스트'],
  '미수금 관리 내역': ['미수금 관리 내역'],
  '정산표': ['정산표'],
};

// 권장 파일명 안내 문구 생성 (예: "파일명에 '업무일지' 단어를 포함해 주세요")
export function fileNameRecommendText(fileType: FileType): string {
  const terms = fileNameRecommendation[fileType] || [];
  if (terms.length === 0) return '';
  const list = terms.map((t) => `'${t}'`).join(' / ');
  return terms.length === 1
    ? `파일명에 ${list} 단어를 포함해 주세요`
    : `각 파일을 별도로 올리고, 파일명에 다음을 각각 포함해 주세요: ${list}`;
}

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
