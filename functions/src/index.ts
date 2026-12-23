
import * as functions from 'firebase-functions/v2';
import { https } from 'firebase-functions/v2';
import { HttpsError } from 'firebase-functions/v2/https';
import { onDocumentUpdated } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onObjectFinalized } from 'firebase-functions/v2/storage';
import { parseByFileType, crossValidate, expenseBankDiff, PARSABLE_TYPES } from './parsers';
import * as admin from 'firebase-admin';
import { google } from 'googleapis';
import { Readable } from 'stream';
import * as XLSX from 'xlsx';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { sendAlimtalk, sendAlimtalkBulk, AlimtalkButton } from './aligo';

// 타입 직접 정의
type FileType = string;
type UploadedFile = { filename: string; storageUrl: string; driveFileId?: string; driveUrl?: string; uploadedAt: any; };
type FileCategory = { files: UploadedFile[]; isComplete: boolean; requirement: any; };
type SubmissionFiles = Record<FileType, FileCategory>;
const fileTypes: readonly string[] = ['사업자·예비비 계좌 거래내역','급여대장','업무일지','지출내역서','환불 리스트','미수금 관리 내역','정산표'];

// 타입 직접 정의 (types.ts에서 가져옴)
const fileRequirements: Record<FileType, { type: 'min' | 'exact'; value: number; description: string; }> = {
  '사업자·예비비 계좌 거래내역': { type: 'min', value: 2, description: '최소 2개' },
  '급여대장': { type: 'exact', value: 3, description: '3개' },
  '업무일지': { type: 'exact', value: 1, description: '1개' },
  '지출내역서': { type: 'exact', value: 1, description: '1개' },
  '환불 리스트': { type: 'exact', value: 1, description: '1개' },
  '미수금 관리 내역': { type: 'exact', value: 1, description: '1개' },
  '정산표': { type: 'exact', value: 1, description: '1개' },
};


admin.initializeApp();
const db = admin.firestore();
db.settings({ ignoreUndefinedProperties: true }); // 파서 결과의 undefined 필드 무시
const storage = admin.storage();


const checkRequirement = (fileType: FileType, count: number): boolean => {
    const req = fileRequirements[fileType];
    if (!req) return false;
    if (req.type === 'min') {
        return count >= req.value;
    }
    return count === req.value;
};


// 프론트엔드/백엔드 동기화 상수 (src/lib/types.ts의 DEADLINE_DAY와 값 변경 시 양쪽 같이 수정해야 함)
const DEADLINE_DAY = 17; // 매월 17일 23:59:00

function getDriveFolder(fileType: string): 'accounting' | 'worklog' {
  return fileType === '업무일지' ? 'worklog' : 'accounting';
}

async function getDriveClient() {
  const keyBase64 = process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY;
  if (!keyBase64) throw new Error('GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY 환경변수가 없습니다. Secret Manager에서 설정해주세요.');

  const keyJson = JSON.parse(
    Buffer.from(keyBase64, 'base64').toString('utf-8')
  );

  const auth = new google.auth.GoogleAuth({
    credentials: keyJson,
    scopes: ['https://www.googleapis.com/auth/drive'],
  });

  return google.drive({ version: 'v3', auth });
}

async function getOrCreateFolder(
  drive: any,
  name: string,
  parentId: string
): Promise<string | null> {
    if (!name) {
        console.error("Folder name cannot be empty. ParentID:", parentId);
        return null;
    }
  const res = await drive.files.list({
    supportsAllDrives: true,
    includeItemsFromAllDrives: true,
    q: `name='${name.replace(/'/g, "\\'")}' and '${parentId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
    fields: 'files(id, name)',
  });

  if (res.data.files && res.data.files.length > 0) {
    return res.data.files[0].id;
  }

  const folder = await drive.files.create({
      supportsAllDrives: true,
    requestBody: {
      name,
      mimeType: 'application/vnd.google-apps.folder',
      parents: [parentId],
    },
    fields: 'id',
  });

  return folder.data.id;
}

async function grantViewerAccess(
  drive: any,
  folderId: string,
  emails: string[]
): Promise<void> {
  for (const email of emails) {
    if (!email.trim()) continue;
    try {
      await drive.permissions.create({
        fileId: folderId,
        requestBody: {
          type: 'user',
          role: 'reader',
          emailAddress: email.trim(),
        },
        sendNotificationEmail: false,
      });
    } catch (e) {
      console.log(`권한 부여 건너뜀 (이미 있거나 오류): ${e}`);
    }
  }
}

function calcDeadlineStatus(
  status: string,
  lastUploadAt: Date,
  month: string // "2026-04"
): { deadlineStatus: string; daysOverdue: number } {
  const [year, mon] = month.split('-').map(Number);
  const deadline = new Date(`${year}-${String(mon).padStart(2,'0')}-${DEADLINE_DAY}T23:59:00+09:00`);
  const now = lastUploadAt;

  if (status === '미제출') {
    return { deadlineStatus: '미제출', daysOverdue: 0 };
  }

  if (now <= deadline) {
    return {
      deadlineStatus: status === '완료' ? '기한내' : '부분제출',
      daysOverdue: 0,
    };
  } else {
    const days = Math.ceil((now.getTime() - deadline.getTime()) / 86400000);
    return {
      deadlineStatus: status === '완료' ? '지각' : '부분지각',
      daysOverdue: days,
    };
  }
}

function getPathFromStorageUrl(url: string): string {
    const urlObject = new URL(url);
    const pathName = urlObject.pathname;
    // Firebase storage URL path is /v0/b/BUCKET_NAME/o/URL_ENCODED_PATH
    const path = pathName.substring(pathName.indexOf('/o/') + 3);
    return decodeURIComponent(path);
}

export const processSubmissionOnComplete = onDocumentUpdated(
  {
    document: 'submissions/{month}/data/{branchId}',
    memory: '1GiB',
    timeoutSeconds: 540,
    secrets: [
      'GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY',
      'GOOGLE_DRIVE_ROOT_FOLDER_ID',
      'GOOGLE_DRIVE_ACCOUNTING_EMAILS',
      'GOOGLE_DRIVE_WORKLOG_EMAILS',
    ],
  },
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    
    if (!before || !after) return;
    
    // 최종 제출(잠금) 상태로 변할 때, 또는 관리자가 명시적으로 재시도를 요청(pending)할 때만 동작
    const isLockedTransition = !before.locked && after.locked;
    const isPendingRetry = before.driveSyncStatus !== 'pending' && after.driveSyncStatus === 'pending';

    if (!isLockedTransition && !isPendingRetry) {
        return;
    }

    const month = event.params.month;
    const branchId = event.params.branchId;
    const branchName = after.branchName;
    
    const filesData = after.files as SubmissionFiles;

    // 동기화 시작 표시
    await event.data?.after.ref.update({ driveSyncStatus: 'syncing' });

    try {
        const drive = await getDriveClient();
        const rootFolderId = process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID!;
        const [yearStr] = month.split('-');
        
        const yearFolderId = await getOrCreateFolder(drive, yearStr, rootFolderId);
        if (!yearFolderId) throw new Error("연도 폴더 생성 실패");
        const monthFolderId = await getOrCreateFolder(drive, month, yearFolderId);
        if (!monthFolderId) throw new Error("월 폴더 생성 실패");

        let hasUpdates = false;
        const grantedTypeFolderIds = new Set<string>();

        for (const fileType of fileTypes) {
           const category = filesData[fileType as FileType];
           if (!category || !Array.isArray(category.files)) continue;

           for (let i = 0; i < category.files.length; i++) {
              const file = category.files[i];
              
              // 멱등성: 이미 올라간 파일은 건너뜀
              if (file.driveFileId) continue;
              
              const folderType = getDriveFolder(fileType);
              const folderName = folderType === 'accounting' ? '회계자료' : '업무일지';
              const typeFolderId = await getOrCreateFolder(drive, folderName, monthFolderId);
              if (!typeFolderId) continue;

              // 열람 권한 부여 (담당자 이메일, 폴더당 1회만 호출되도록 캐싱 적용)
              if (!grantedTypeFolderIds.has(typeFolderId)) {
                  const targetEmails = folderType === 'accounting' 
                    ? (process.env.GOOGLE_DRIVE_ACCOUNTING_EMAILS || '').split(',') 
                    : (process.env.GOOGLE_DRIVE_WORKLOG_EMAILS || '').split(',');
                  await grantViewerAccess(drive, typeFolderId, targetEmails);
                  grantedTypeFolderIds.add(typeFolderId);
              }

              const branchFolderId = await getOrCreateFolder(drive, branchName, typeFolderId);
              if (!branchFolderId) continue;
              
              const fileTypeFolderId = await getOrCreateFolder(drive, fileType, branchFolderId);
              if (!fileTypeFolderId) continue;
              
              const targetFilename = file.filename;
              
              // 동명 파일 삭제 로직 (기존 예외 경로 대비 안전망 - 복원된 fileTypeFolderId 대상)
              const existingFiles = await drive.files.list({
                supportsAllDrives: true,
                includeItemsFromAllDrives: true,
                q: `name='${targetFilename.replace(/'/g, "\\'")}' and '${fileTypeFolderId}' in parents and trashed=false`,
                fields: 'files(id)',
              });
              for (const f of existingFiles.data.files || []) {
                if (f.id) await drive.files.delete({ supportsAllDrives: true, fileId: f.id });
              }

              // 파일 다운로드 및 업로드
              const filePath = `submissions/${month}/${branchId}/${fileType}/${file.filename}`;
              const bucket = storage.bucket();
              
              const [fileBuffer] = await bucket.file(filePath).download();
              const stream = Readable.from(fileBuffer);
              
              const [metadata] = await bucket.file(filePath).getMetadata();
              const contentType = metadata.contentType || 'application/octet-stream';

              const uploaded = await drive.files.create({
                supportsAllDrives: true,
                requestBody: {
                    name: targetFilename,
                    parents: [fileTypeFolderId],
                },
                media: {
                    mimeType: contentType,
                    body: stream,
                },
                fields: 'id, webViewLink',
              });
              
              category.files[i].driveFileId = uploaded.data.id!;
              category.files[i].driveUrl = uploaded.data.webViewLink!;
              hasUpdates = true;
              console.log(`Drive 업로드 완료: ${uploaded.data.webViewLink!}`);
           }
        }

        // 성공 시 완료 처리
        const updateData: any = { driveSyncStatus: 'completed' };
        if (hasUpdates) {
           updateData.files = filesData;
        }
        await event.data?.after.ref.update(updateData);
        await updateMonthlyStats(month);

    } catch (error) {
        console.error("processSubmissionOnComplete Error:", error);
        // 실패 시 failed 로 표시하여 관리자가 알 수 있게 함
        await event.data?.after.ref.update({ driveSyncStatus: 'failed' });
        await updateMonthlyStats(month);
    }
  }
);

/**
 * 제출된 엑셀을 자동 파싱해 집계값·경고를 Firestore에 적재한다.
 * 대상: 지출내역서 / 환불 리스트 / 미수금 관리 내역 / 정산표
 * 목적: 본사 담당자가 80개 지점 파일을 전수 열람하지 않고 이상 지점만 확인하게 함.
 */
/**
 * 열기 암호(암호화)가 걸린 Office 파일 감지 — 서버 백스톱.
 * 정상 xlsx(PK zip)는 false, 평범한 .xls(CFB지만 암호표식 없음)도 false → 열기 암호만 true.
 */
function isEncryptedOfficeBuffer(buf: Buffer): boolean {
  if (buf.length < 8) return false;
  if (buf[0] === 0x50 && buf[1] === 0x4b) return false; // PK(zip) = 정상
  const CFB = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
  if (!buf.subarray(0, 8).equals(CFB)) return false;
  const scan = buf.subarray(0, Math.min(buf.length, 512 * 1024));
  return (
    scan.includes(Buffer.from('EncryptedPackage', 'utf16le')) ||
    scan.includes(Buffer.from('EncryptionInfo', 'utf16le'))
  );
}

export const parseSubmittedFile = onObjectFinalized(
  {
    region: 'us-central1',
    memory: '512MiB',
    timeoutSeconds: 300,
  },
  async (event) => {
    const filePath = event.data.name;
    if (!filePath) return;

    // 경로 구조: submissions/{month}/{branchId}/{fileType}/{filename}
    const parts = filePath.split('/');
    if (parts.length < 5 || parts[0] !== 'submissions') return;
    const [, month, branchId, fileType] = parts;

    if (!(PARSABLE_TYPES as readonly string[]).includes(fileType)) return;

    const subDocRef = db.collection('submissions').doc(month).collection('data').doc(branchId);

    try {
      const [fileBuffer] = await storage.bucket().file(filePath).download();

      // 서버 백스톱: 암호(열기 암호) 걸린 파일이면 분석하지 않고 오류 경고로 기록
      if (isEncryptedOfficeBuffer(fileBuffer)) {
        await db.runTransaction(async (tx) => {
          const snap = await tx.get(subDocRef);
          if (!snap.exists) return;
          const analysis: any = { ...(snap.data()?.analysis || {}) };
          analysis[fileType] = {
            encrypted: true,
            warnings: [{
              file: fileType,
              type: '암호걸림',
              message: '🔒 암호(열기 암호)가 걸린 파일입니다. 암호를 해제하고 다시 업로드해야 분석됩니다.',
              severity: '오류',
            }],
            updatedAt: admin.firestore.Timestamp.now(),
          };
          const allWarnings: any[] = [];
          for (const t of PARSABLE_TYPES) {
            const w = analysis?.[t]?.warnings;
            if (Array.isArray(w)) allWarnings.push(...w);
          }
          tx.update(subDocRef, {
            analysis,
            analysisWarnings: allWarnings,
            analysisUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
          });
        });
        console.warn(`암호 파일 감지, 분석 건너뜀: ${filePath}`);
        return;
      }

      const result = parseByFileType(fileType, fileBuffer);
      if (!result) return;

      // 트랜잭션으로 해당 종류 결과를 병합하고 전체 경고를 재취합한다.
      await db.runTransaction(async (tx) => {
        const snap = await tx.get(subDocRef);
        if (!snap.exists) {
          console.warn(`제출 문서 없음, 파싱 결과 저장 건너뜀: ${month}/${branchId}`);
          return;
        }

        const analysis: any = { ...(snap.data()?.analysis || {}) };
        analysis[fileType] = {
          ...result.data,
          warnings: result.warnings,
          updatedAt: admin.firestore.Timestamp.now(),
        };

        const allWarnings: any[] = [];
        for (const t of PARSABLE_TYPES) {
          const w = analysis?.[t]?.warnings;
          if (Array.isArray(w)) allWarnings.push(...w);
        }
        allWarnings.push(...crossValidate(analysis));

        const update: any = {
          analysis,
          analysisWarnings: allWarnings,
          analysisExpenseBankDiff: expenseBankDiff(analysis),
          analysisUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
        };

        // 주주 정산: 이름이 확인된 사람만 집계 (역할 라벨 '주주/지점장', 항목명, 숫자는 제외)
        const 정산인원 = analysis?.['정산표']?.정산인원;
        if (Array.isArray(정산인원)) {
          update.shareholders = 정산인원.map((x: any) => ({ name: x.이름, amount: x.금액 }));
        }

        tx.update(subDocRef, update);
      });

      console.log(`파싱 완료: ${month}/${branchId}/${fileType} (경고 ${result.warnings.length}건)`);
    } catch (error) {
      console.error(`파싱 실패: ${filePath}`, error);
    }
  }
);

async function updateMonthlyStats(month: string): Promise<void> {
  // 1. Get all active branches to establish the ground truth for "total".
  const activeBranchesSnap = await db.collection('branches').where('active', '==', true).get();
  const total = activeBranchesSnap.docs.length;
  const activeBranchesMap = new Map(activeBranchesSnap.docs.map(doc => [doc.id, doc.data()]));

  // 2. Get all submissions for the month.
  const submissionsSnap = await db
    .collection('submissions')
    .doc(month)
    .collection('data')
    .get();
  const submissionDataMap = new Map(submissionsSnap.docs.map(doc => [doc.id, doc.data()]));

  // 3. Calculate stats by iterating through active branches.
  let completed = 0, partial = 0, missing = 0;
  let onTime = 0, late = 0;
  const lateSubmissions: string[]    = [];
  const missingBranches: string[]    = [];
  let totalSubmitDay = 0;
  let submitDayCount = 0;
  
  for (const branchId of activeBranchesMap.keys()) {
      const branchData = activeBranchesMap.get(branchId)!;
      const subData = submissionDataMap.get(branchId);

      if (!subData || subData.status === '미제출') {
          missing++;
          missingBranches.push(branchData.name);
      } else {
          if (subData.status === '완료') {
              completed++;
              if (subData.deadlineStatus === '기한내') {
                  onTime++;
              } else if (subData.deadlineStatus === '지각') {
                  late++;
                  lateSubmissions.push(branchData.name);
              }
          } else if (subData.status === '부분제출') {
              partial++;
          }

          if (subData.submittedAt) {
            const day = subData.submittedAt.toDate().getDate();
            totalSubmitDay += day;
            submitDayCount++;
          }
      }
  }

  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
  const onTimeRate     = total > 0 ? Math.round((onTime    / total) * 100) : 0;
  const avgSubmitDay   = submitDayCount > 0 ? Math.round(totalSubmitDay / submitDayCount) : 0;

  const [year, mon] = month.split('-').map(Number);
  const deadline = admin.firestore.Timestamp.fromDate(
    new Date(`${year}-${String(mon).padStart(2,'0')}-${DEADLINE_DAY}T23:59:00+09:00`)
  );

  // 4. Set the new stats.
  await db.collection('monthlyStats').doc(month).set({
    month, deadline, total,
    completed, partial, missing,
    onTime, late,
    completionRate, onTimeRate, avgSubmitDay,
    lateSubmissions, missingBranches,
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  }, { merge: true });
}

export const startMonthlySubmission = https.onCall(
  {},
  async (request) => {
    try {
      if (!request.auth?.uid) {
        throw new HttpsError('unauthenticated', '로그인 필요');
      }
      const adminDoc = await db.collection('admins').doc(request.auth.uid).get();
      if (!adminDoc.exists || !adminDoc.data()?.isAdmin) {
        throw new HttpsError('permission-denied', '관리자만 실행 가능');
      }

      const now = new Date();
      const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

      // Get all active branches
      const activeBranchesSnap = await db
        .collection('branches')
        .where('active', '==', true)
        .get();
      const activeBranchesMap = new Map(activeBranchesSnap.docs.map(doc => [doc.id, doc.data()]));

      // Get all existing submission docs for the month
      const submissionsSnap = await db.collection('submissions').doc(month).collection('data').get();
      const existingSubmissionBranchIds = new Set(submissionsSnap.docs.map(doc => doc.id));

      // Determine which branches are new
      const newBranchIds = [...activeBranchesMap.keys()].filter(id => !existingSubmissionBranchIds.has(id));

      if (newBranchIds.length === 0 && !submissionsSnap.empty) {
        // Even if no new branches, we should re-run stats in case a branch was deactivated.
        await updateMonthlyStats(month);
        return {
          success: true,
          message: '모든 활성 지점에 대한 제출이 이미 시작되었습니다. 새로 추가할 지점이 없습니다.',
          count: 0
        };
      }
      
      const initialFiles: Partial<SubmissionFiles> = {};
      fileTypes.forEach((type: FileType) => {
          initialFiles[type] = {
              files: [],
              isComplete: false,
              requirement: fileRequirements[type],
          };
      });

      if (newBranchIds.length > 0) {
        const batch = db.batch();
        newBranchIds.forEach(branchId => {
          const branchData = activeBranchesMap.get(branchId);
          if (!branchData) return;

          const ref = db.collection('submissions').doc(month).collection('data').doc(branchId);
          batch.set(ref, {
            branchName    : branchData.name,
            status        : '미제출',
            deadlineStatus: '미제출',
            daysOverdue   : 0,
            files         : initialFiles,
            createdAt     : admin.firestore.FieldValue.serverTimestamp(),
            updatedAt     : admin.firestore.FieldValue.serverTimestamp(),
            submittedAt: null, lastUploadAt: null, submitterName: null,
            locked: false, lockedAt: null, unlockedAt: null, unlockedBy: null,
          });
        });
        await batch.commit();
      }

      // Always update stats at the end.
      await updateMonthlyStats(month);
      
      const [year, mon] = month.split('-').map(Number);
      const deadline = admin.firestore.Timestamp.fromDate(
        new Date(`${year}-${String(mon).padStart(2,'0')}-${DEADLINE_DAY}T23:59:00+09:00`)
      );

      if (newBranchIds.length > 0 && !submissionsSnap.empty) {
        console.log(`${month} 제출 업데이트 완료: ${newBranchIds.length}개 신규 지점 추가`);
        return {
          success : true, month, count : newBranchIds.length,
          deadline: deadline.toDate().toISOString(),
          message : `신규/활성화된 ${newBranchIds.length}개 지점에 대한 제출을 시작했습니다.`,
        };
      } else {
         console.log(`${month} 제출 첫 시작 완료: ${activeBranchesMap.size}개 지점`);
         return {
          success: true, month, count: activeBranchesMap.size,
          deadline: deadline.toDate().toISOString(),
          message: '이번달 보고서 제출이 시작되었습니다.',
        };
      }
    } catch (error: any) {
        console.error("Error starting monthly submission:", error);
        throw new HttpsError('internal', error.message || '월별 제출 시작 중 오류가 발생했습니다.');
    }
  }
);


export const analyzeSubmission = https.onCall(
  {
    memory: '512MiB',
    timeoutSeconds: 120,
    secrets: ['GEMINI_API_KEY'],
    vpcConnector: 'projects/healthboy-branches/locations/us-central1/connectors/hbportal-connector-us',
    vpcConnectorEgressSettings: 'ALL_TRAFFIC',
  },
  async (request) => {
    const { month, branchId } = request.data;

    if (!process.env.GEMINI_API_KEY) {
      console.error('GEMINI_API_KEY secret is not set.');
      throw new HttpsError('failed-precondition', 'AI 분석 기능이 설정되지 않았습니다. 관리자에게 문의하세요.');
    }

    // 1. 권한 확인
    if (!request.auth?.uid) {
      throw new HttpsError('unauthenticated', '로그인이 필요합니다.');
    }
    const adminDoc = await db.collection('admins').doc(request.auth.uid).get();
    if (!adminDoc.exists || !adminDoc.data()?.isAdmin) {
      throw new HttpsError('permission-denied', '관리자만 실행 가능합니다.');
    }

    // 2. Firestore에서 파일 URL 조회
    const submissionRef = db.collection('submissions').doc(month).collection('data').doc(branchId);
    const submissionDoc = await submissionRef.get();
    if (!submissionDoc.exists) {
      throw new HttpsError('not-found', '제출 데이터를 찾을 수 없습니다.');
    }
    const submissionData = submissionDoc.data()!;

    // 3. 분석 대상 파일 다운로드 및 텍스트 변환
    const targetFiles = ['지출내역서', '미수금 관리 내역', '급여대장'];
    const fileTexts: Record<string, string> = {};

    for (const fileType of targetFiles) {
      const fileCategory = submissionData.files[fileType];
      if (!fileCategory?.files?.length) continue;

      // 이미지 파일은 분석에서 제외 (엑셀 파일만 처리)
      const excelFile = fileCategory.files.find(
          (f: UploadedFile) => f.filename.endsWith('.xlsx') || f.filename.endsWith('.xls')
      );
      if (!excelFile) continue;

      try {
        const filePath = getPathFromStorageUrl(excelFile.storageUrl);
        const file = storage.bucket().file(filePath);
        const [buffer] = await file.download();

        const workbook = XLSX.read(buffer, { type: 'buffer' });
        let text = '';
        workbook.SheetNames.forEach(sheetName => {
          const sheet = workbook.Sheets[sheetName];
          text += `[${sheetName}]\n`;
          text += XLSX.utils.sheet_to_csv(sheet) + '\n';
        });

        // 개인정보 마스킹 및 텍스트 길이 제한
        text = text
          .replace(/\d{6}-[1-4]\d{6}/g, '******-*******') // 주민번호
          .replace(/\d{3}-\d{2,3}-\d{6,}/g, '***-**-******') // 계좌번호
          .replace(/\d{4}-\d{4}-\d{4}-\d{4}/g, '****-****-****-****') // 카드번호
          .slice(0, 10000); // 토큰 제한

        fileTexts[fileType] = text;

      } catch (e) {
          console.error(`Error processing file ${fileType} for ${branchId}:`, e);
          // 개별 파일 처리 실패 시 계속 진행
      }
    }

    // 4. Gemini API 호출
    if (Object.keys(fileTexts).length === 0) {
        throw new HttpsError('invalid-argument', '분석할 수 있는 엑셀 파일이 없습니다.');
    }

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash"});

    const prompt = `
      다음은 헬스보이짐 ${submissionData.branchName}의 ${month} 재무 자료입니다.
      아래 항목을 한국어로 간결하게 분석해 주세요.
      숫자는 반드시 원(₩) 단위로 표시하세요.

      분석 항목:
      1. 총 지출액과 주요 항목 TOP 3
      2. 전월과 비교할 수 없는 경우 항목별 비중만 분석
      3. 미수금 현황 (PT/FC 구분, 합계)
      4. 급여 총액과 인원 수
      5. 주의가 필요한 이상 항목 (있는 경우만)

      [지출내역서]
      ${fileTexts['지출내역서'] || '데이터 없음'}

      [미수금 내역]
      ${fileTexts['미수금 관리 내역'] || '데이터 없음'}

      [급여대장]
      ${fileTexts['급여대장'] || '데이터 없음'}

      응답 형식:
      💰 지출 요약: (2-3줄)
      💳 미수금: (1-2줄)
      👥 급여: (1줄)
      ⚠️ 주의사항: (있으면 1-2줄, 없으면 생략)
    `;

    try {
        const result = await model.generateContent(prompt);
        const response = result.response;
        const aiSummary = response.text();

        // 5. Firestore 저장
        await submissionRef.update({
          aiSummary,
          aiAnalyzedAt: admin.firestore.FieldValue.serverTimestamp(),
        });

        return { success: true, aiSummary };
    } catch(e: any) {
        console.error("Gemini API call failed:", e);
        let errorMessage = 'AI 요약 생성 중 서버에서 알 수 없는 오류가 발생했습니다.';
        if (e instanceof Error) {
            if (e.message.includes('API key not valid')) {
                errorMessage = '설정된 Gemini API 키가 유효하지 않습니다. 관리자에게 문의하세요.';
            } else if (e.message.includes('429')) {
                errorMessage = 'AI 분석 요청 한도를 초과했습니다. 잠시 후 다시 시도해주세요.';
            } else {
                errorMessage = `AI 분석 API 호출 중 오류가 발생했습니다: ${e.message}`;
            }
        }
        throw new HttpsError('internal', errorMessage);
    }
  }
);



// --- Notification Functions ---

export const sendSubmitCompleteNotification = onDocumentUpdated(
  { document: 'submissions/{month}/data/{branchId}',
    secrets: ['ALIGO_API_KEY','ALIGO_USER_ID','ALIGO_SENDER_KEY', 'ALIGO_SENDER_PHONE'],
    vpcConnector: 'projects/healthboy-branches/locations/us-central1/connectors/hbportal-connector-us',
    vpcConnectorEgressSettings: 'ALL_TRAFFIC',
   },
  async (event) => {
    const before = event.data?.before.data();
    const after  = event.data?.after.data();
    if (!before || !after) return;
    // Trigger only when locked status changes from false to true
    if (before.locked === after.locked || !after.locked) return;

    const branch = (await db.collection('branches')
      .doc(event.params.branchId).get()).data();
    if (!branch?.phone) {
        console.log(`SMS not sent: Phone number for branch ${branch?.name} not found.`);
        return;
    }

    const [year, mon] = event.params.month.split('-');
    const sentAt = new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' });
    const message = `${branch.name} ${year}년 ${mon}월 보고서 제출이 완료되었습니다.\n제출 시각: ${sentAt}`;
    
    try {
        await sendAlimtalk({
            receiver: branch.phone,
            tplCode: 'UG_9088',
            subject: '보고서 제출 완료',
            message,
            failMsg: message,
        });

        await db.collection('smsLogs').add({
            type: 'complete',
            branchName: branch.name,
            phone: branch.phone,
            month: event.params.month,
            message,
            tplCode: 'UG_9088',
            sentAt: admin.firestore.FieldValue.serverTimestamp(),
            success: true,
            sentBy: 'system'
        });
    } catch(e: any) {
        console.error(`[Alimtalk] SubmitComplete send failed for ${branch.name}`, e);
        await db.collection('smsLogs').add({
            type: 'complete',
            branchName: branch.name,
            phone: branch.phone,
            month: event.params.month,
            message: `발송 실패: ${e.message}`,
            tplCode: 'UG_9088',
            sentAt: admin.firestore.FieldValue.serverTimestamp(),
            success: false,
            sentBy: 'system'
        });
    }
  }
);

export const sendUnlockNotification = onDocumentUpdated(
  { document: 'submissions/{month}/data/{branchId}',
    secrets: ['ALIGO_API_KEY','ALIGO_USER_ID','ALIGO_SENDER_KEY', 'ALIGO_SENDER_PHONE'],
    vpcConnector: 'projects/healthboy-branches/locations/us-central1/connectors/hbportal-connector-us',
    vpcConnectorEgressSettings: 'ALL_TRAFFIC',
  },
  async (event) => {
    const before = event.data?.before.data();
    const after  = event.data?.after.data();
    if (!before || !after) return;
    // Trigger only when locked status changes from true to false
    if (!before.locked || after.locked) return;
    
    const branch = (await db.collection('branches')
      .doc(event.params.branchId).get()).data();
    if (!branch?.phone) {
        console.log(`Alimtalk not sent: Phone number for branch ${branch?.name} not found.`);
        return;
    }

    const [year, mon] = event.params.month.split('-');
    const message = `${branch.name} 보고서 재제출 안내\n${year}년 ${mon}월 보고서 잠금이 해제되었습니다.\n파일 수정 후 다시 제출해 주세요.`;
    
    const submitUrl = "https://studio--healthboy-branches.us-central1.hosted.app/submit";
    const failMsg = `${message}\n제출: ${submitUrl}`;
    const button: AlimtalkButton = {
        button: [
          { name: '채널추가', linkType: 'AC', linkTypeName: '채널 추가' },
          { name: '제출하기', linkType: 'WL', linkTypeName: '웹링크', linkMo: submitUrl, linkPc: submitUrl }
        ]
    };

    try {
        await sendAlimtalk({
            receiver: branch.phone,
            tplCode: 'UG_9094',
            subject: '보고서 재제출 안내',
            message,
            button,
            failMsg,
        });

        await db.collection('smsLogs').add({
            type: 'unlock',
            branchName: branch.name,
            phone: branch.phone,
            month: event.params.month,
            message,
            tplCode: 'UG_9094',
            sentAt: admin.firestore.FieldValue.serverTimestamp(),
            success: true,
            sentBy: 'system'
        });
    } catch(e: any) {
        console.error(`[Alimtalk] Unlock notification send failed for ${branch.name}`, e);
         await db.collection('smsLogs').add({
            type: 'unlock',
            branchName: branch.name,
            phone: branch.phone,
            month: event.params.month,
            message: `발송 실패: ${e.message}`,
            tplCode: 'UG_9094',
            sentAt: admin.firestore.FieldValue.serverTimestamp(),
            success: false,
            sentBy: 'system'
        });
    }
  }
);

export const sendDeadlineReminder = onSchedule(
  {
    schedule: '0 9 14,16,17 * *',  // KST 09:00 on 14th, 16th, 17th of every month
    timeZone: 'Asia/Seoul',
    secrets: ['ALIGO_API_KEY','ALIGO_USER_ID','ALIGO_SENDER_KEY', 'ALIGO_SENDER_PHONE'],
    vpcConnector: 'projects/healthboy-branches/locations/us-central1/connectors/hbportal-connector-us',
    vpcConnectorEgressSettings: 'ALL_TRAFFIC',
  },
  async () => {
    const now = new Date();
    const month = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
    const day = now.getDate();
    const dLabel = day === 14 ? 'D-3 (3일 후 마감)' : day === 16 ? 'D-1 (내일 마감)' : '오늘 자정 마감';

    const snap = await db
      .collection('submissions').doc(month)
      .collection('data')
      .where('status', '!=', '완료')
      .get();
    
    if (snap.empty) {
        console.log(`[Alimtalk] No branches to remind for ${month} (${dLabel})`);
        return;
    }
    
    const [year, mon] = month.split('-');
    const receivers: Array<{ phone: string; name: string; message: string; button?: AlimtalkButton, failMsg?: string }> = [];

    const submitUrl = "https://studio--healthboy-branches.us-central1.hosted.app/submit";
    const button: AlimtalkButton = {
        button: [
          { name: '채널추가', linkType: 'AC', linkTypeName: '채널 추가' },
          { name: '제출하기', linkType: 'WL', linkTypeName: '웹링크', linkMo: submitUrl, linkPc: submitUrl }
        ]
    };
    const failMsgAppendix = `\n제출: ${submitUrl}`;


    for (const doc of snap.docs) {
      const branch = (await db.collection('branches').doc(doc.id).get()).data();
      if (!branch?.phone) continue;

      const message = `${branch.name} 담당자님, ${year}년 ${mon}월 보고서 마감이 ${dLabel}입니다.\n미제출 항목을 확인하고 제출해 주세요.`;
      receivers.push({ 
          phone: branch.phone, 
          name:  branch.name, 
          message,
          button,
          failMsg: message + failMsgAppendix
      });
    }

    if (receivers.length === 0) return;

    // 500명씩 나눠서 발송
    const chunks = [];
    for (let i = 0; i < receivers.length; i += 500) {
      chunks.push(receivers.slice(i, i + 500));
    }

    try {
        for (const chunk of chunks) {
          await sendAlimtalkBulk(chunk, 'UG_9091', '보고서 마감 알림');
          const batch = db.batch();
          for (const receiver of chunk) {
            const logRef = db.collection('smsLogs').doc();
            batch.set(logRef, {
                type: 'reminder', branchName: receiver.name, phone: receiver.phone,
                month, message: receiver.message, tplCode: 'UG_9091',
                sentAt: admin.firestore.FieldValue.serverTimestamp(), success: true, sentBy: 'system'
            });
          }
          await batch.commit();
          await new Promise(r => setTimeout(r, 1000));
        }
        console.log(`마감 알림 발송: ${receivers.length}명 (${dLabel})`);
    } catch(e: any) {
        console.error(`[Alimtalk] Deadline reminder bulk send failed.`, e);
        const batch = db.batch();
        for (const receiver of receivers) {
            const logRef = db.collection('smsLogs').doc();
            batch.set(logRef, {
                type: 'reminder', branchName: receiver.name, phone: receiver.phone,
                month, message: `발송 실패: ${e.message}`, tplCode: 'UG_9091',
                sentAt: admin.firestore.FieldValue.serverTimestamp(), success: false, sentBy: 'system'
            });
        }
        await batch.commit();
    }
  }
);


export const sendOverdueNotification = onSchedule(
  {
    schedule: '0 9 18 * *',  // KST 09:00 on 18th of every month
    timeZone: 'Asia/Seoul',
    secrets: ['ALIGO_API_KEY','ALIGO_USER_ID','ALIGO_SENDER_KEY', 'ALIGO_SENDER_PHONE'],
    vpcConnector: 'projects/healthboy-branches/locations/us-central1/connectors/hbportal-connector-us',
    vpcConnectorEgressSettings: 'ALL_TRAFFIC',
  },
  async () => {
    const now = new Date();
    const month = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
    const [year, mon] = month.split('-');

    const snap = await db
      .collection('submissions').doc(month)
      .collection('data')
      .where('status', '==', '미제출')
      .get();

    if (snap.empty) {
        console.log(`[Alimtalk] No overdue branches to notify for ${month}`);
        return;
    }

    const receivers: Array<{ phone: string; name: string; message: string; button?: AlimtalkButton; failMsg?: string; }> = [];

    const submitUrl = "https://studio--healthboy-branches.us-central1.hosted.app/submit";
    const button: AlimtalkButton = {
        button: [
            { name: '채널추가', linkType: 'AC', linkTypeName: '채널 추가' },
            { name: '제출하기', linkType: 'WL', linkTypeName: '웹링크', linkMo: submitUrl, linkPc: submitUrl }
        ]
    };
    const failMsgAppendix = `\n제출: ${submitUrl}`;

    for (const doc of snap.docs) {
      const branch = (await db.collection('branches').doc(doc.id).get()).data();
      if (!branch?.phone) continue;

      const message = `${branch.name} ${year}년 ${mon}월 보고서가 아직 미제출 상태입니다.\n즉시 제출 후 본사에 연락해 주세요.`;
      receivers.push({ 
          phone: branch.phone, 
          name: branch.name, 
          message,
          button,
          failMsg: message + failMsgAppendix
      });
    }
    
    if (receivers.length === 0) return;

    const chunks = [];
    for (let i = 0; i < receivers.length; i += 500) {
      chunks.push(receivers.slice(i, i + 500));
    }
    
    try {
        for (const chunk of chunks) {
          await sendAlimtalkBulk(chunk, 'UG_9092', '보고서 마감 초과 안내');
          const batch = db.batch();
          for (const receiver of chunk) {
            const logRef = db.collection('smsLogs').doc();
            batch.set(logRef, {
                type: 'overdue', branchName: receiver.name, phone: receiver.phone,
                month, message: receiver.message, tplCode: 'UG_9092',
                sentAt: admin.firestore.FieldValue.serverTimestamp(), success: true, sentBy: 'system'
            });
          }
          await batch.commit();
          await new Promise(r => setTimeout(r, 1000));
        }
    } catch(e: any) {
        console.error(`[Alimtalk] Overdue notification bulk send failed.`, e);
        const batch = db.batch();
        for (const receiver of receivers) {
            const logRef = db.collection('smsLogs').doc();
            batch.set(logRef, {
                type: 'overdue', branchName: receiver.name, phone: receiver.phone,
                month, message: `발송 실패: ${e.message}`, tplCode: 'UG_9092',
                sentAt: admin.firestore.FieldValue.serverTimestamp(), success: false, sentBy: 'system'
            });
        }
        await batch.commit();
    }
  }
);

export const sendManualAlimtalk = https.onCall(
  {
    secrets: ['ALIGO_API_KEY', 'ALIGO_USER_ID', 'ALIGO_SENDER_KEY', 'ALIGO_SENDER_PHONE'],
    vpcConnector: 'projects/healthboy-branches/locations/us-central1/connectors/hbportal-connector-us',
    vpcConnectorEgressSettings: 'ALL_TRAFFIC',
  },
  async (request) => {
    // 1. Auth check
    if (!request.auth?.uid) {
      throw new HttpsError('unauthenticated', '로그인 필요');
    }
    const adminDoc = await db.collection('admins').doc(request.auth.uid).get();
    if (!adminDoc.exists || !adminDoc.data()?.isAdmin) {
      throw new HttpsError('permission-denied', '관리자만 발송 가능');
    }
    const adminData = adminDoc.data();
    const sentBy = adminData?.name || adminData?.email || '관리자';

    // 2. Get data
    const { branchId, branchIds, month, message, tplCode, subject } = request.data;
    const submitUrl = "https://studio--healthboy-branches.us-central1.hosted.app/submit";

    // 3. Handle Bulk Send
    if (branchIds && Array.isArray(branchIds) && branchIds.length > 0) {
      if (!message || !tplCode || !subject) {
        throw new HttpsError('invalid-argument', '일괄 발송 시 메시지, 템플릿 코드, 제목은 필수입니다.');
      }
      
      const allBranchDocs = await db.collection('branches').where(admin.firestore.FieldPath.documentId(), 'in', branchIds).get();

      const receivers: Array<{ phone: string; name: string; message: string; button?: AlimtalkButton; failMsg?: string; }> = [];
      allBranchDocs.forEach(doc => {
        const branch = doc.data();
        if (branch.phone) {
           const mon = month && month.includes('-') ? month.split('-')[1] : '';
           const personalizedMessage = message
            .replace(/#\{지점명\}/g, branch.name)
            .replace(/#\{월\}/g, mon ? mon + '월' : '');
           
           let button: AlimtalkButton | undefined = undefined;
            if (tplCode === 'UG_9095' || tplCode === 'UG_9091' || tplCode === 'UG_9092') {
                button = {
                    button: [
                        { name: '채널추가', linkType: 'AC', linkTypeName: '채널 추가' },
                        { name: '제출하기', linkType: 'WL', linkTypeName: '웹링크', linkMo: submitUrl, linkPc: submitUrl }
                    ]
                };
            }
            
            const failMsg = `${personalizedMessage}\n제출: ${submitUrl}`;

           receivers.push({ phone: branch.phone, name: branch.name, message: personalizedMessage, button, failMsg });
        }
      });

      if (receivers.length === 0) {
        return { message: '발송 대상 중 유효한 연락처를 가진 지점이 없습니다.'};
      }

      try {
        await sendAlimtalkBulk(receivers, tplCode, subject);
        const batch = db.batch();
        receivers.forEach(receiver => {
          const logRef = db.collection('smsLogs').doc();
          batch.set(logRef, {
            type: 'manual', branchName: receiver.name, phone: receiver.phone,
            month, message: receiver.message, tplCode,
            sentAt: admin.firestore.FieldValue.serverTimestamp(), success: true, sentBy,
          });
        });
        await batch.commit();
        return { message: `${receivers.length}개 지점에 알림톡을 성공적으로 발송했습니다.`};
      } catch (e: any) {
        throw new HttpsError('internal', `일괄 발송 중 오류 발생: ${e.message}`);
      }
    }
    
    // 4. Handle Single Send
    if (branchId) {
        if (!month) throw new HttpsError('invalid-argument', '월 정보가 필요합니다.');
        const branchDoc = await db.collection('branches').doc(branchId).get();
        const branch = branchDoc.data();
        if (!branch?.phone) throw new HttpsError('not-found', '연락처가 등록되지 않은 지점입니다');

        const singleMessage = `#{지점명} #{월} 보고서가 아직 미제출 상태입니다.\n즉시 제출 후 본사에 연락해 주세요.`.replace(/#\{지점명\}/g, branch.name).replace(/#\{월\}/g, month.split('-')[1] + '월');
        const failMsg = `${singleMessage}\n제출: ${submitUrl}`;
        
        const button: AlimtalkButton = {
            button: [
                { name: '채널추가', linkType: 'AC', linkTypeName: '채널 추가' },
                { name: '제출하기', linkType: 'WL', linkTypeName: '웹링크', linkMo: submitUrl, linkPc: submitUrl }
            ]
        };

        try {
            await sendAlimtalk({ receiver: branch.phone, tplCode: 'UG_9095', subject: '헬스보이짐 안내', message: singleMessage, button, failMsg });
            await db.collection('smsLogs').add({
              type: 'manual', branchId, branchName: branch.name, phone: branch.phone, month,
              message: singleMessage, tplCode: 'UG_9095', sentAt: admin.firestore.FieldValue.serverTimestamp(),
              success: true, sentBy
            });
            return { success: true };
        } catch (e: any) {
            throw new HttpsError('internal', `알림톡 발송 실패: ${e.message}`);
        }
    }

    throw new HttpsError('invalid-argument', 'branchId 또는 branchIds 파라미터가 필요합니다.');
  }
);


export const createAdminAccount = https.onCall(
  {
    vpcConnector: 'projects/healthboy-branches/locations/us-central1/connectors/hbportal-connector-us',
    vpcConnectorEgressSettings: 'ALL_TRAFFIC',
  },
  async (request) => {
    const callerUid = request.auth?.uid;
    if (!callerUid) {
      throw new HttpsError('unauthenticated', '로그인이 필요합니다.');
    }

    const adminDoc = await db.collection('admins').doc(callerUid).get();
    if (!adminDoc.exists || adminDoc.data()?.role !== 'master') {
      throw new HttpsError('permission-denied', '마스터 관리자만 계정을 생성할 수 있습니다.');
    }

    const { email, name, role } = request.data;
    if (!email || !name || !role) {
      throw new HttpsError('invalid-argument', '이름, 이메일, 역할은 필수 항목입니다.');
    }

    try {
      const userRecord = await admin.auth().createUser({
        email,
        displayName: name,
      });

      await db.collection('admins').doc(userRecord.uid).set({
        name,
        email,
        isAdmin: true,
        role, // 'admin' or 'master'
        active: true,
        createdBy: callerUid,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      return { success: true, uid: userRecord.uid };

    } catch (error: any) {
      console.error("Error creating admin account:", error);
      throw new HttpsError('internal', error.message || '계정 생성 중 서버에서 알 수 없는 오류가 발생했습니다.');
    }
  }
);

export const getOutboundIp = https.onCall(
  {
    vpcConnector: 'projects/healthboy-branches/locations/us-central1/connectors/hbportal-connector-us',
    vpcConnectorEgressSettings: 'ALL_TRAFFIC' as const,
  },
  async (request) => {
    // Only allow master admins to call this
    if (!request.auth?.uid) {
      throw new HttpsError('unauthenticated', '로그인이 필요합니다.');
    }
    const adminDoc = await db.collection('admins').doc(request.auth.uid).get();
    if (!adminDoc.exists || adminDoc.data()?.role !== 'master') {
      throw new HttpsError('permission-denied', '마스터 관리자만 실행 가능합니다.');
    }

    try {
      const response = await fetch('https://api.ipify.org?format=json');
      if (!response.ok) {
        throw new HttpsError('internal', 'IP 조회 서비스에서 오류가 발생했습니다.');
      }
      const data = await response.json();
      return { ip: data.ip };
    } catch (error: any) {
      console.error("Error fetching outbound IP:", error);
      throw new HttpsError('internal', error.message || 'IP 조회 중 알 수 없는 오류가 발생했습니다.');
    }
  }
);

export const getAligoRemain = https.onCall(
  { 
    secrets: ['ALIGO_API_KEY', 'ALIGO_USER_ID'],
    vpcConnector: 'projects/healthboy-branches/locations/us-central1/connectors/hbportal-connector-us',
    vpcConnectorEgressSettings: 'ALL_TRAFFIC' as const,
  },
  async (request) => {
    // Only allow admins to call this
    if (!request.auth?.uid) {
        throw new HttpsError('unauthenticated', '로그인이 필요합니다.');
    }
    const adminDoc = await db.collection('admins').doc(request.auth.uid).get();
    if (!adminDoc.exists || !adminDoc.data()?.isAdmin) {
        throw new HttpsError('permission-denied', '관리자만 실행 가능합니다.');
    }
    
    const formData = new URLSearchParams();
    formData.append('apikey',  process.env.ALIGO_API_KEY!);
    formData.append('userid',  process.env.ALIGO_USER_ID!);

    try {
        const res = await fetch('https://kakaoapi.aligo.in/akv10/heartinfo/', {
          method: 'POST', body: formData
        });
        const result = await res.json();
        if (result.code !== 0) {
            throw new Error(result.message || '알리고 잔여량 조회에 실패했습니다.');
        }
        return result;
    } catch (error: any) {
        console.error("Error fetching aligo remain points:", error);
        throw new HttpsError('internal', error.message || '잔여량 조회 중 오류가 발생했습니다.');
    }
  }
);

const KAKAO_API_BASE = 'https://kakaoapi.aligo.in';

const checkMasterAdmin = async (uid: string | undefined) => {
    if (!uid) {
        throw new https.HttpsError('unauthenticated', '로그인이 필요합니다.');
    }
    const adminDoc = await db.collection('admins').doc(uid).get();
    if (!adminDoc.exists || adminDoc.data()?.role !== 'master') {
        throw new https.HttpsError('permission-denied', '마스터 관리자만 이 기능을 사용할 수 있습니다.');
    }
};

export const getAlimtalkTemplates = https.onCall(
  { secrets: ['ALIGO_API_KEY', 'ALIGO_USER_ID', 'ALIGO_SENDER_KEY'],
    vpcConnector: 'projects/healthboy-branches/locations/us-central1/connectors/hbportal-connector-us',
    vpcConnectorEgressSettings: 'ALL_TRAFFIC',
   },
  async (request) => {
    await checkMasterAdmin(request.auth?.uid);
    const formData = new URLSearchParams();
    formData.append('apikey', process.env.ALIGO_API_KEY!);
    formData.append('userid', process.env.ALIGO_USER_ID!);
    formData.append('senderkey', process.env.ALIGO_SENDER_KEY!);
    
    try {
        const res = await fetch(`${KAKAO_API_BASE}/akv10/template/list/`, { method: 'POST', body: formData });
        const result = await res.json();
        if (result.code !== 0) throw new Error(result.message);
        return result;
    } catch (e: any) {
        console.error("Error fetching Alimtalk templates:", e);
        throw new https.HttpsError('internal', e.message || '템플릿 목록 조회에 실패했습니다.');
    }
  }
);

export const addAlimtalkTemplate = https.onCall(
  { secrets: ['ALIGO_API_KEY', 'ALIGO_USER_ID', 'ALIGO_SENDER_KEY'],
    vpcConnector: 'projects/healthboy-branches/locations/us-central1/connectors/hbportal-connector-us',
    vpcConnectorEgressSettings: 'ALL_TRAFFIC',
   },
  async (request) => {
    await checkMasterAdmin(request.auth?.uid);
    const { tpl_name, tpl_content, buttons } = request.data;

    const formData = new URLSearchParams();
    formData.append('apikey', process.env.ALIGO_API_KEY!);
    formData.append('userid', process.env.ALIGO_USER_ID!);
    formData.append('senderkey', process.env.ALIGO_SENDER_KEY!);
    formData.append('tpl_name', tpl_name);
    formData.append('tpl_content', tpl_content);
    if (buttons) {
        formData.append('buttons', JSON.stringify(buttons));
    }

    try {
        // 1. Add template
        const addRes = await fetch(`${KAKAO_API_BASE}/akv10/template/add/`, { method: 'POST', body: formData });
        const addResult = await addRes.json();
        if (addResult.code !== 0) throw new Error(`템플릿 추가 실패: ${addResult.message}`);
        
        const tpl_code = addResult.data.templtCode;

        // 2. Request inspection
        const requestFormData = new URLSearchParams();
        requestFormData.append('apikey', process.env.ALIGO_API_KEY!);
        requestFormData.append('userid', process.env.ALIGO_USER_ID!);
        requestFormData.append('senderkey', process.env.ALIGO_SENDER_KEY!);
        requestFormData.append('tpl_code', tpl_code);
        
        const reqRes = await fetch(`${KAKAO_API_BASE}/akv10/template/request/`, { method: 'POST', body: requestFormData });
        const reqResult = await reqRes.json();
        if (reqResult.code !== 0) throw new Error(`검수 요청 실패: ${reqResult.message}`);

        return { success: true, tpl_code, message: "템플릿 추가 및 검수 요청이 완료되었습니다."};
    } catch (e: any) {
        console.error("Error adding Alimtalk template:", e);
        throw new https.HttpsError('internal', e.message || '템플릿 추가에 실패했습니다.');
    }
  }
);

export const modifyAlimtalkTemplate = https.onCall(
  { secrets: ['ALIGO_API_KEY', 'ALIGO_USER_ID', 'ALIGO_SENDER_KEY'],
    vpcConnector: 'projects/healthboy-branches/locations/us-central1/connectors/hbportal-connector-us',
    vpcConnectorEgressSettings: 'ALL_TRAFFIC',
   },
  async (request) => {
     await checkMasterAdmin(request.auth?.uid);
    const { tpl_code, tpl_name, tpl_content, buttons } = request.data;

    const formData = new URLSearchParams();
    formData.append('apikey', process.env.ALIGO_API_KEY!);
    formData.append('userid', process.env.ALIGO_USER_ID!);
    formData.append('senderkey', process.env.ALIGO_SENDER_KEY!);
    formData.append('tpl_code', tpl_code);
    formData.append('tpl_name', tpl_name);
    formData.append('tpl_content', tpl_content);
    if (buttons) {
        formData.append('buttons', JSON.stringify(buttons));
    }
    
    try {
        // 1. Modify template
        const modRes = await fetch(`${KAKAO_API_BASE}/akv10/template/modify/`, { method: 'POST', body: formData });
        const modResult = await modRes.json();
        if (modResult.code !== 0) throw new Error(`템플릿 수정 실패: ${modResult.message}`);
        
        // 2. Request inspection
        const requestFormData = new URLSearchParams();
        requestFormData.append('apikey', process.env.ALIGO_API_KEY!);
        requestFormData.append('userid', process.env.ALIGO_USER_ID!);
        requestFormData.append('senderkey', process.env.ALIGO_SENDER_KEY!);
        requestFormData.append('tpl_code', tpl_code);

        const reqRes = await fetch(`${KAKAO_API_BASE}/akv10/template/request/`, { method: 'POST', body: requestFormData });
        const reqResult = await reqRes.json();
        if (reqResult.code !== 0) throw new Error(`검수 요청 실패: ${reqResult.message}`);
        
        return { success: true, message: "템플릿 수정 및 검수 요청이 완료되었습니다." };
    } catch (e: any) {
        console.error("Error modifying Alimtalk template:", e);
        throw new https.HttpsError('internal', e.message || '템플릿 수정에 실패했습니다.');
    }
  }
);

export const deleteAlimtalkTemplate = https.onCall(
  { secrets: ['ALIGO_API_KEY', 'ALIGO_USER_ID', 'ALIGO_SENDER_KEY'],
    vpcConnector: 'projects/healthboy-branches/locations/us-central1/connectors/hbportal-connector-us',
    vpcConnectorEgressSettings: 'ALL_TRAFFIC',
   },
  async (request) => {
    await checkMasterAdmin(request.auth?.uid);
    const { tpl_code } = request.data;

    const formData = new URLSearchParams();
    formData.append('apikey', process.env.ALIGO_API_KEY!);
    formData.append('userid', process.env.ALIGO_USER_ID!);
    formData.append('senderkey', process.env.ALIGO_SENDER_KEY!);
    formData.append('tpl_code', tpl_code);

    try {
        const res = await fetch(`${KAKAO_API_BASE}/akv10/template/del/`, { method: 'POST', body: formData });
        const result = await res.json();
        if (result.code !== 0) throw new Error(result.message);
        return { success: true, message: "템플릿이 삭제되었습니다." };
    } catch (e: any) {
        console.error("Error deleting Alimtalk template:", e);
        throw new https.HttpsError('internal', e.message || '템플릿 삭제에 실패했습니다.');
    }
  }
);


export const resetSubmission = https.onCall({
  secrets: ['GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY', 'GOOGLE_DRIVE_ROOT_FOLDER_ID'],
  vpcConnector: 'projects/healthboy-branches/locations/us-central1/connectors/hbportal-connector-us',
  vpcConnectorEgressSettings: 'ALL_TRAFFIC',
}, async (request) => {
  // 1. Auth check for master admin
  const callerUid = request.auth?.uid;
  if (!callerUid) {
    throw new HttpsError('unauthenticated', '로그인이 필요합니다.');
  }
  const adminDocCaller = await db.collection('admins').doc(callerUid).get();
  if (!adminDocCaller.exists || adminDocCaller.data()?.role !== 'master') {
    throw new HttpsError('permission-denied', '마스터 관리자만 실행할 수 있습니다.');
  }
  const adminName = adminDocCaller.data()?.name || adminDocCaller.data()?.email;

  // 2. Get data
  const { month, branchId, deleteFromDrive } = request.data;
  if (!month || !branchId) {
    throw new HttpsError('invalid-argument', '월과 지점 ID는 필수입니다.');
  }

  const submissionRef = db.collection('submissions').doc(month).collection('data').doc(branchId);
  const submissionSnap = await submissionRef.get();
  if (!submissionSnap.exists) {
    throw new HttpsError('not-found', '해당 제출 데이터를 찾을 수 없습니다.');
  }
  const branchName = submissionSnap.data()!.branchName;

  // 3. Storage Deletion
  const prefix = `submissions/${month}/${branchId}/`;
  await storage.bucket().deleteFiles({ prefix });

  // 4. Drive Deletion (Optional)
  if (deleteFromDrive) {
    try {
      const drive = await getDriveClient();
      const rootFolderId = process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID!;
      const [yearStr] = month.split('-');
      
      const getFolderId = async (name: string, parentId: string) => {
         const res = await drive.files.list({
            supportsAllDrives: true,
            includeItemsFromAllDrives: true,
            q: `name='${name.replace(/'/g, "\\'")}' and '${parentId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
            fields: 'files(id)',
        });
        return res.data.files && res.data.files.length > 0 ? res.data.files[0].id : null;
      }
      
      const yearFolderId = await getFolderId(yearStr, rootFolderId);
      if (yearFolderId) {
        const monthFolderId = await getFolderId(month, yearFolderId);
        if (monthFolderId) {
          const accountingFolderId = await getFolderId('회계자료', monthFolderId);
          const worklogFolderId = await getFolderId('업무일지', monthFolderId);

          const findAndDelete = async (parentId: string | null, name: string) => {
            if (!parentId) return;
            const folderIdToDelete = await getFolderId(name, parentId);
            if (folderIdToDelete) {
                await drive.files.delete({ fileId: folderIdToDelete, supportsAllDrives: true });
            }
          };

          await findAndDelete(accountingFolderId, branchName);
          await findAndDelete(worklogFolderId, branchName);
        }
      }
    } catch (e: any) {
      console.error("Google Drive deletion failed:", e.message);
    }
  }
  
  // 5. Firestore Reset
  const initialFiles: Partial<SubmissionFiles> = {};
  fileTypes.forEach((type: FileType) => {
    initialFiles[type] = {
      files: [],
      isComplete: false,
      requirement: fileRequirements[type],
    };
  });

  await submissionRef.update({
    status: '미제출',
    deadlineStatus: '미제출',
    locked: false,
    lockedAt: null,
    unlockedAt: null,
    unlockedBy: null,
    submittedAt: null,
    lastUploadAt: null,
    daysOverdue: 0,
    aiSummary: null,
    aiAnalyzedAt: null,
    files: initialFiles,
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  // 6. Logging
  await db.collection('remindLogs').add({
      type: '초기화',
      branchName: branchName,
      branchId: branchId,
      month: month,
      sentAt: admin.firestore.FieldValue.serverTimestamp(),
      messageContent: `${adminName}님이 초기화했습니다. (Drive 파일 삭제: ${deleteFromDrive ? '예' : '아니오'})`,
  });
  
  await updateMonthlyStats(month);

  return { success: true, message: `${branchName}의 ${month}월 제출이 초기화되었습니다.` };
});


export const deleteSubmissionFile = https.onCall({
  secrets: ['GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY'],
  vpcConnector: 'projects/healthboy-branches/locations/us-central1/connectors/hbportal-connector-us',
  vpcConnectorEgressSettings: 'ALL_TRAFFIC',
}, async (request) => {
    const callerUid = request.auth?.uid;
    if (!callerUid) {
      throw new HttpsError('unauthenticated', '로그인이 필요합니다.');
    }
    const adminDoc = await db.collection('admins').doc(callerUid).get();
    if (!adminDoc.exists || !adminDoc.data()?.isAdmin) {
      throw new HttpsError('permission-denied', '관리자만 실행할 수 있습니다.');
    }
    const adminName = adminDoc.data()?.name || adminDoc.data()?.email;

    const { month, branchId, fileType, file: fileToDelete } = request.data as { month: string, branchId: string, fileType: string, file: UploadedFile };
    if (!month || !branchId || !fileType || !fileToDelete || !fileToDelete.filename) {
        throw new HttpsError('invalid-argument', '필수 파라미터가 누락되었습니다.');
    }

    const submissionRef = db.collection('submissions').doc(month).collection('data').doc(branchId);
    
    const storagePath = `submissions/${month}/${branchId}/${fileType}/${fileToDelete.filename}`;
    try {
        await storage.bucket().file(storagePath).delete();
    } catch(e: any) {
        console.warn(`Storage file deletion failed (might be already deleted): ${storagePath}`, e.message);
    }

    if (fileToDelete.driveFileId) {
        try {
            const drive = await getDriveClient();
            await drive.files.delete({ fileId: fileToDelete.driveFileId, supportsAllDrives: true });
        } catch(e: any) {
            console.warn(`Drive file deletion failed: ${fileToDelete.driveFileId}`, e.message);
        }
    }

    await db.runTransaction(async (transaction) => {
        const submissionDoc = await transaction.get(submissionRef);
        if (!submissionDoc.exists) {
            throw new HttpsError('not-found', '제출 데이터를 찾을 수 없습니다.');
        }
        
        const submissionData = submissionDoc.data()!;
        const filesData = submissionData.files as SubmissionFiles;
        const category = filesData[fileType as FileType];
        
        if (!category || !Array.isArray(category.files)) return;

        const fileToRemove = category.files.find(f => f.filename === fileToDelete.filename);
        if (!fileToRemove) return;

        transaction.update(submissionRef, { [`files.${fileType}.files`]: admin.firestore.FieldValue.arrayRemove(fileToRemove) });
    });
    
     await db.collection('remindLogs').add({
      type: '파일삭제',
      branchName: (await submissionRef.get()).data()!.branchName,
      branchId: branchId,
      month: month,
      sentAt: admin.firestore.FieldValue.serverTimestamp(),
      messageContent: `${adminName}님이 [${fileType}] '${fileToDelete.filename.substring(fileToDelete.filename.indexOf('_') + 1)}' 파일을 삭제했습니다.`,
     });

    await updateMonthlyStats(month);

    return { success: true };
});


export const deleteDriveFileByBranch = https.onCall(
  { secrets: ['GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY'] },
  async (request) => {
    const { driveFileId } = request.data;
    if (!driveFileId) return { success: false };
    try {
      const drive = await getDriveClient();
      await drive.files.delete({ fileId: driveFileId, supportsAllDrives: true });
      console.log(`Drive 파일 삭제 완료: ${driveFileId}`);
      return { success: true };
    } catch (e: any) {
      console.warn(`Drive 파일 삭제 실패: ${driveFileId}`, e.message);
      return { success: false };
    }
  }
);

export const updateSubmissionStatus = onDocumentUpdated(
  {
    document: 'submissions/{month}/data/{branchId}',
  },
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();

    if (!before || !after) return;

    // files 맵이 변경되었는지 깊은 비교
    if (JSON.stringify(before.files) === JSON.stringify(after.files)) {
      return;
    }

    const filesData = after.files as SubmissionFiles;
    const now = new Date();
    const month = event.params.month;

    // files 맵을 통째로 덮어쓰면 동시 업로드와 경쟁 시 파일이 유실될 수 있으므로,
    // 변경된 필드만 dot-path로 갱신한다. (deleteSubmissionFile 등 기존 패턴과 동일)
    const fieldUpdates: { [key: string]: any } = {};
    let allComplete = true;
    let someComplete = false;

    for (const fileType of fileTypes) {
      const category = filesData[fileType as FileType];
      if (!category) {
        allComplete = false;
        continue;
      }
      const isComplete = checkRequirement(fileType as FileType, category.files ? category.files.length : 0);
      if (category.isComplete !== isComplete) {
        fieldUpdates[`files.${fileType}.isComplete`] = isComplete;
      }
      if (isComplete) {
        someComplete = true;
      } else {
        allComplete = false;
      }
    }

    const calculatedStatus = allComplete ? '완료' : someComplete ? '부분제출' : '미제출';
    // 파일이 지워져 '완료' -> '부분제출'로 강등되거나, 새 파일을 올려 '완료'가 될 때만 재계산된다.
    const { deadlineStatus, daysOverdue } = calcDeadlineStatus(calculatedStatus, now, month);

    if (after.status !== calculatedStatus) fieldUpdates.status = calculatedStatus;
    if (after.deadlineStatus !== deadlineStatus) fieldUpdates.deadlineStatus = deadlineStatus;
    if (after.daysOverdue !== daysOverdue) fieldUpdates.daysOverdue = daysOverdue;
    if (calculatedStatus === '완료' && !after.submittedAt) {
      fieldUpdates.submittedAt = admin.firestore.Timestamp.fromDate(now);
    }

    if (Object.keys(fieldUpdates).length > 0) {
      fieldUpdates.updatedAt = admin.firestore.FieldValue.serverTimestamp();
      await event.data?.after.ref.update(fieldUpdates);
      await updateMonthlyStats(month);
    }
  }
);



/**
 * 관리자 재분석 버튼: 선택한 월의 제출 파일을 다시 파싱해 analysis를 갱신한다.
 * 파서 로직을 개선한 뒤 기존 제출분에 소급 적용할 때 사용 (지점 재제출은 트리거로 자동 반영됨).
 * 타임아웃 방지를 위해 지점 배치(offset) 단위로 처리하며, 프론트가 done까지 반복 호출한다.
 */
export const reanalyzeMonth = https.onCall(
  { memory: '1GiB', timeoutSeconds: 300 },
  async (request) => {
    const uid = request.auth?.uid;
    if (!uid) throw new https.HttpsError('unauthenticated', '로그인이 필요합니다.');
    const adminDoc = await db.collection('admins').doc(uid).get();
    if (!adminDoc.exists || !adminDoc.data()?.isAdmin) {
      throw new https.HttpsError('permission-denied', '관리자만 실행할 수 있습니다.');
    }

    const month = String(request.data?.month || '').trim();
    if (!/^\d{4}-\d{2}$/.test(month)) throw new https.HttpsError('invalid-argument', '월 형식(YYYY-MM)이 올바르지 않습니다.');
    const offset = Math.max(0, Number(request.data?.offset) || 0);
    const BATCH = 8;

    const bucket = admin.storage().bucket();
    const [files] = await bucket.getFiles({ prefix: `submissions/${month}/` });

    // 지점별 최신 파일 (종류별) 수집
    const groups = new Map<string, Map<string, any>>();
    for (const f of files) {
      const p = f.name.split('/');
      if (p.length < 5 || p[0] !== 'submissions' || p[1] !== month) continue;
      const [, , branchId, fileType, filename] = p;
      if (!(PARSABLE_TYPES as readonly string[]).includes(fileType)) continue;
      if (!/\.xlsx?$/i.test(filename)) continue;
      if (!groups.has(branchId)) groups.set(branchId, new Map());
      groups.get(branchId)!.set(fileType, f); // 뒤 = 최신
    }

    const branchIds = [...groups.keys()].sort();
    const slice = branchIds.slice(offset, offset + BATCH);
    let processed = 0, skipped = 0, failed = 0;

    for (const branchId of slice) {
      const byType = groups.get(branchId)!;
      const subRef = db.collection('submissions').doc(month).collection('data').doc(branchId);
      const snap = await subRef.get();
      if (!snap.exists) { skipped++; continue; }
      const analysis: any = { ...(snap.data()?.analysis || {}) };
      let parsedAny = false;
      for (const [fileType, f] of byType) {
        try {
          const [buf] = await f.download();
          const res = parseByFileType(fileType, buf);
          if (!res) continue;
          analysis[fileType] = { ...res.data, warnings: res.warnings, updatedAt: admin.firestore.Timestamp.now() };
          parsedAny = true;
        } catch (e) { failed++; }
      }
      if (!parsedAny) { skipped++; continue; }

      const allWarnings: any[] = [];
      for (const t of PARSABLE_TYPES) {
        const w = analysis?.[t]?.warnings;
        if (Array.isArray(w)) allWarnings.push(...w);
      }
      allWarnings.push(...crossValidate(analysis));
      const update: any = {
        analysis,
        analysisWarnings: allWarnings,
        analysisExpenseBankDiff: expenseBankDiff(analysis),
        analysisUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
      };
      const 정산인원 = analysis?.['정산표']?.정산인원;
      if (Array.isArray(정산인원)) update.shareholders = 정산인원.map((x: any) => ({ name: x.이름, amount: x.금액 }));
      await subRef.update(update);
      processed++;
    }

    const nextOffset = offset + slice.length;
    return { total: branchIds.length, processed, skipped, failed, nextOffset, done: nextOffset >= branchIds.length };
  }
);

// ========================= 데이터 내보내기 =========================
import * as archiver from 'archiver';
import { randomUUID } from 'crypto';

/** 서명URL 대신 Firebase Storage 다운로드 토큰 URL (signBlob 권한 불필요) */
function downloadUrl(file: any, token: string): string {
  return `https://firebasestorage.googleapis.com/v0/b/${file.bucket.name}/o/${encodeURIComponent(file.name)}?alt=media&token=${token}`;
}

const ALL_FILE_TYPES = [
  '지출내역서', '환불 리스트', '미수금 관리 내역', '정산표',
  '급여대장', '업무일지', '사업자·예비비 계좌 거래내역',
];
// 분석(엑셀) 지원 종류 — 파싱되는 4종만
const ANALYSIS_TYPES = ['정산표', '지출내역서', '미수금 관리 내역', '환불 리스트'];

async function assertAdmin(uid?: string) {
  if (!uid) throw new https.HttpsError('unauthenticated', '로그인이 필요합니다.');
  const adminDoc = await db.collection('admins').doc(uid).get();
  if (!adminDoc.exists || !adminDoc.data()?.isAdmin) {
    throw new https.HttpsError('permission-denied', '관리자만 실행할 수 있습니다.');
  }
}
async function branchNameMap(): Promise<Map<string, string>> {
  const snap = await db.collection('branches').get();
  const m = new Map<string, string>();
  snap.forEach((d) => m.set(d.id, d.data()?.name || d.id));
  return m;
}
const safeName = (s: string) => String(s).replace(/[\\/:*?"<>|]/g, '_').trim();

/** (A) 원본 파일 일괄 ZIP */
export const exportFiles = https.onCall(
  { memory: '2GiB', timeoutSeconds: 540 },
  async (request) => {
    await assertAdmin(request.auth?.uid);
    const month = String(request.data?.month || '').trim();
    if (!/^\d{4}-\d{2}$/.test(month)) throw new https.HttpsError('invalid-argument', '월 형식(YYYY-MM)이 올바르지 않습니다.');
    const fileType = String(request.data?.fileType || '전체').trim();
    if (fileType !== '전체' && !ALL_FILE_TYPES.includes(fileType)) throw new https.HttpsError('invalid-argument', '알 수 없는 문서종류입니다.');
    const types = fileType === '전체' ? ALL_FILE_TYPES : [fileType];

    const bucket = admin.storage().bucket();
    const names = await branchNameMap();
    const [files] = await bucket.getFiles({ prefix: `submissions/${month}/` });

    const picked: { file: any; branchId: string; fileType: string; filename: string }[] = [];
    for (const f of files) {
      const p = f.name.split('/');
      if (p.length < 5 || p[0] !== 'submissions' || p[1] !== month) continue;
      const [, , branchId, ft, filename] = p;
      if (!filename || !types.includes(ft)) continue;
      picked.push({ file: f, branchId, fileType: ft, filename });
    }
    if (picked.length === 0) throw new https.HttpsError('not-found', '해당 월/종류의 파일이 없습니다.');

    const token = randomUUID();
    const outPath = `exports/${month}/원본_${safeName(fileType)}_${Date.now()}.zip`;
    const outFile = bucket.file(outPath);
    const ws = outFile.createWriteStream({
      contentType: 'application/zip',
      resumable: false,
      metadata: { metadata: { firebaseStorageDownloadTokens: token } },
    });
    const archive = archiver.create('zip', { zlib: { level: 9 } });
    const done = new Promise<void>((resolve, reject) => {
      ws.on('finish', resolve); ws.on('error', reject); archive.on('error', reject);
    });
    archive.pipe(ws);

    const used = new Set<string>();
    for (const it of picked) {
      const bn = safeName(names.get(it.branchId) || it.branchId);
      const ext = it.filename.match(/\.[^.]+$/)?.[0] || '';
      let entry = (fileType === '전체')
        ? `${safeName(it.fileType)}/${bn}_${safeName(it.fileType)}${ext}`
        : `${bn}_${safeName(it.fileType)}${ext}`;
      let n = 2;
      while (used.has(entry)) { entry = entry.replace(/(\.[^.]+)?$/, `_${n}$1`); n++; }
      used.add(entry);
      archive.append(it.file.createReadStream(), { name: entry });
    }
    await archive.finalize();
    await done;

    return { url: downloadUrl(outFile, token), count: picked.length, month, fileType };
  }
);

/** 종류별 엑셀 1행(지점) 구성 */
function analysisRow(fileType: string, name: string, a: any): any {
  if (!a) return { 지점: name, 비고: '데이터 없음' };
  if (a.양식 === '불일치') return { 지점: name, 비고: '양식 불일치: ' + (a.사유 || '') };
  if (fileType === '정산표') {
    return {
      지점: name, 정산기간: a.정산기간 || '',
      매출: a.매출 ?? '', 영업이익: a.영업이익 ?? '',
      통장입금액: a.통장입금액 ?? '', 통장지출액: a.통장지출액 ?? '', 통장이월금: a.통장이월금 ?? '',
      계좌잔액: a.계좌잔액 ?? '', 현금보유액: a.현금보유액 ?? '', 미납요금: a.미납요금 ?? '',
      정산가능금액: a.정산가능금액 ?? '', 정산인원수: Array.isArray(a.정산인원) ? a.정산인원.length : '',
    };
  }
  if (fileType === '지출내역서') {
    const row: any = { 지점: name, 총지출: a.총액 ?? '', 건수: a.건수 ?? '' };
    const cat = a.대분류별 || {};
    for (const k of Object.keys(cat)) row[k] = cat[k];
    return row;
  }
  if (fileType === '미수금 관리 내역') {
    return { 지점: name, 총미수금: a.총액 ?? '', PT잔액: a.PT?.잔액 ?? '', PT건수: a.PT?.건수 ?? '', FC잔액: a.FC?.잔액 ?? '', FC건수: a.FC?.건수 ?? '' };
  }
  if (fileType === '환불 리스트') {
    return { 지점: name, 총환불: a.요약총합 ?? a.거래합 ?? '', 건수: a.건수 ?? '' };
  }
  return { 지점: name };
}

/** (B) 파싱 데이터 통합 엑셀 — 문서종류별 개별 파일 (전체는 zip) */
export const exportAnalysis = https.onCall(
  { memory: '1GiB', timeoutSeconds: 300 },
  async (request) => {
    await assertAdmin(request.auth?.uid);
    const month = String(request.data?.month || '').trim();
    if (!/^\d{4}-\d{2}$/.test(month)) throw new https.HttpsError('invalid-argument', '월 형식(YYYY-MM)이 올바르지 않습니다.');
    const fileType = String(request.data?.fileType || '전체').trim();
    let types: string[];
    if (fileType === '전체') types = ANALYSIS_TYPES;
    else if (ANALYSIS_TYPES.includes(fileType)) types = [fileType];
    else throw new https.HttpsError('invalid-argument', `분석 엑셀은 ${ANALYSIS_TYPES.join(' / ')}만 지원합니다. 원본은 파일 다운로드를 이용하세요.`);

    const names = await branchNameMap();
    const dataSnap = await db.collection('submissions').doc(month).collection('data').get();
    const branches: { id: string; analysis: any }[] = [];
    dataSnap.forEach((d) => branches.push({ id: d.id, analysis: d.data()?.analysis || {} }));
    if (branches.length === 0) throw new https.HttpsError('not-found', '해당 월의 제출 데이터가 없습니다.');
    branches.sort((a, b) => (names.get(a.id) || a.id).localeCompare(names.get(b.id) || b.id, 'ko'));

    const bucket = admin.storage().bucket();
    const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

    const built: { type: string; buf: Buffer }[] = [];
    for (const t of types) {
      const rows = branches.map((b) => analysisRow(t, names.get(b.id) || b.id, b.analysis?.[t]));
      const sheet = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, sheet, t.slice(0, 31));
      built.push({ type: t, buf: XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer });
    }

    if (built.length === 1) {
      const token = randomUUID();
      const outPath = `exports/${month}/분석_${safeName(built[0].type)}_${Date.now()}.xlsx`;
      const outFile = bucket.file(outPath);
      await outFile.save(built[0].buf, {
        contentType: XLSX_MIME,
        resumable: false,
        metadata: { metadata: { firebaseStorageDownloadTokens: token } },
      });
      return { url: downloadUrl(outFile, token), files: 1, month, fileType };
    }

    const token = randomUUID();
    const outPath = `exports/${month}/분석_전체_${Date.now()}.zip`;
    const outFile = bucket.file(outPath);
    const ws = outFile.createWriteStream({
      contentType: 'application/zip',
      resumable: false,
      metadata: { metadata: { firebaseStorageDownloadTokens: token } },
    });
    const archive = archiver.create('zip', { zlib: { level: 9 } });
    const done = new Promise<void>((resolve, reject) => {
      ws.on('finish', resolve); ws.on('error', reject); archive.on('error', reject);
    });
    archive.pipe(ws);
    for (const b of built) archive.append(b.buf, { name: `분석_${safeName(b.type)}_${month}.xlsx` });
    await archive.finalize();
    await done;

    return { url: downloadUrl(outFile, token), files: built.length, month, fileType };
  }
);

/** 선택한 지점들의 Drive 동기화를 한 번에 재시도 (driveSyncStatus=pending → 트리거 재실행) */
export const retryDriveSync = https.onCall(
  { memory: '256MiB', timeoutSeconds: 120 },
  async (request) => {
    await assertAdmin(request.auth?.uid);
    const month = String(request.data?.month || '').trim();
    if (!/^\d{4}-\d{2}$/.test(month)) throw new https.HttpsError('invalid-argument', '월 형식(YYYY-MM)이 올바르지 않습니다.');
    const branchIds: string[] = Array.isArray(request.data?.branchIds) ? request.data.branchIds.map(String) : [];
    if (branchIds.length === 0) throw new https.HttpsError('invalid-argument', '재시도할 지점을 선택하세요.');

    let queued = 0, skipped = 0;
    const skippedReasons: Record<string, number> = {};
    const mark = (r: string) => { skippedReasons[r] = (skippedReasons[r] || 0) + 1; skipped++; };

    for (const branchId of branchIds) {
      const ref = db.collection('submissions').doc(month).collection('data').doc(branchId);
      const snap = await ref.get();
      if (!snap.exists) { mark('문서없음'); continue; }
      const d = snap.data()!;
      if (!d.locked) { mark('미잠금'); continue; }                         // 잠긴 제출만 동기화 대상
      if (d.driveSyncStatus === 'pending' || d.driveSyncStatus === 'syncing') { mark('진행중'); continue; }
      await ref.update({ driveSyncStatus: 'pending' });                    // → processSubmissionOnComplete 재실행
      queued++;
    }
    return { queued, skipped, total: branchIds.length, skippedReasons };
  }
);
