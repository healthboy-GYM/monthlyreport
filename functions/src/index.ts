// functions/src/index.ts
// Firebase Storage → Google Drive 자동 동기화 Cloud Function
//
// 설치 필요 패키지:
// cd functions
// npm install googleapis @google-cloud/storage

import * as functions from 'firebase-functions/v2';
import * as admin from 'firebase-admin';
import { google } from 'googleapis';
import { Readable } from 'stream';

admin.initializeApp();
const db      = admin.firestore();
const storage = admin.storage();

// ──────────────────────────────────────────
//  파일 분류 규칙
//  업무일지 → 업무일지 폴더
//  나머지 6종 → 회계자료 폴더
// ──────────────────────────────────────────
const FILE_TYPES = [
  '사업자·예비비 계좌 거래내역',
  '급여대장',
  '업무일지',
  '지출내역서',
  '환불 리스트',
  '미수금 관리 내역',
  '정산표',
];

const DEADLINE_DAY = 17; // 매월 17일 자정

function getDriveFolder(fileType: string): 'accounting' | 'worklog' {
  return fileType === '업무일지' ? 'worklog' : 'accounting';
}

// ──────────────────────────────────────────
//  Google Drive 인증 (Service Account)
// ──────────────────────────────────────────
async function getDriveClient() {
  const keyBase64 = process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY;
  if (!keyBase64) throw new Error('GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY 환경변수가 없습니다.');

  const keyJson = JSON.parse(
    Buffer.from(keyBase64, 'base64').toString('utf-8')
  );

  const auth = new google.auth.GoogleAuth({
    credentials: keyJson,
    scopes: ['https://www.googleapis.com/auth/drive'],
  });

  return google.drive({ version: 'v3', auth });
}

// ──────────────────────────────────────────
//  Drive 폴더 찾기 또는 생성
// ──────────────────────────────────────────
async function getOrCreateFolder(
  drive: any,
  name: string,
  parentId: string
): Promise<string> {
  // 기존 폴더 검색
  const res = await drive.files.list({
    q: `name='${name}' and '${parentId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
    fields: 'files(id, name)',
  });

  if (res.data.files && res.data.files.length > 0) {
    return res.data.files[0].id;
  }

  // 없으면 새로 생성
  const folder = await drive.files.create({
    requestBody: {
      name,
      mimeType: 'application/vnd.google-apps.folder',
      parents: [parentId],
    },
    fields: 'id',
  });

  return folder.data.id;
}

// ──────────────────────────────────────────
//  Drive 폴더에 권한 부여
// ──────────────────────────────────────────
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
      // 이미 권한 있는 경우 오류 무시
      console.log(`권한 부여 건너뜀 (이미 있거나 오류): ${email}`);
    }
  }
}

// ──────────────────────────────────────────
//  마감 상태 계산
// ──────────────────────────────────────────
function calcDeadlineStatus(
  status: string,
  lastUploadAt: Date,
  month: string // "2026-04"
): { deadlineStatus: string; daysOverdue: number } {
  const [year, mon] = month.split('-').map(Number);
  const deadline = new Date(`${year}-${String(mon).padStart(2,'0')}-${DEADLINE_DAY}T00:00:00+09:00`);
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

// ──────────────────────────────────────────
//  메인 Cloud Function
//  Firebase Storage 파일 업로드 감지 → Drive 복사
// ──────────────────────────────────────────
export const syncFileToGoogleDrive = functions.storage.onObjectFinalized(
  {
    secrets: [
      'GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY',
      'GOOGLE_DRIVE_ROOT_FOLDER_ID',
      'GOOGLE_DRIVE_ACCOUNTING_EMAILS',
      'GOOGLE_DRIVE_WORKLOG_EMAILS',
    ],
  },
  async (event) => {
    const filePath = event.data.name; // 전체 경로
    if (!filePath) return;

    // 경로 파싱: submissions/{month}/{branchId}/{fileType}/{fileName}
    const parts = filePath.split('/');
    if (parts.length < 5 || parts[0] !== 'submissions') {
      console.log(`처리 대상 아님: ${filePath}`);
      return;
    }

    const [, month, branchId, fileType, fileName] = parts;

    if (!FILE_TYPES.includes(fileType)) {
      console.log(`알 수 없는 파일 종류: ${fileType}`);
      return;
    }

    console.log(`처리 시작: ${month} / ${branchId} / ${fileType} / ${fileName}`);

    // ① 지점명 조회
    let branchName: string;
    try {
      const branchDoc = await db.collection('branches').doc(branchId).get();
      if (!branchDoc.exists) {
        console.error(`지점 없음: ${branchId}`);
        return;
      }
      branchName = branchDoc.data()!.name as string;
    } catch (error) {
        const serviceAccountEmail = `service-${process.env.GCP_PROJECT}@gcp-sa-cloudfunctions.iam.gserviceaccount.com`;
        const computeServiceAccount = `${process.env.GCP_PROJECT}-compute@developer.gserviceaccount.com`;
        console.error('Firestore에서 지점 정보 조회 실패. IAM 권한을 확인하세요.', error);
        console.error(`권한 문제일 가능성이 높습니다. Google Cloud IAM 페이지에서 다음 서비스 계정에 'Cloud Datastore 사용자' 역할이 부여되었는지 확인해주세요: ${computeServiceAccount} 또는 ${serviceAccountEmail}`);
        return;
    }


    // ② Storage에서 파일 다운로드
    const bucket = storage.bucket(event.data.bucket);
    const file   = bucket.file(filePath);
    const [fileBuffer] = await file.download();

    // ③ Drive 클라이언트
    const drive = await getDriveClient();
    const rootFolderId = process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID!;

    // ④ 폴더 구조 생성: root → YYYY → YYYY-MM → (회계자료|업무일지) → 지점명
    const [yearStr] = month.split('-');
    const yearFolderId    = await getOrCreateFolder(drive, yearStr, rootFolderId);
    const monthFolderId   = await getOrCreateFolder(drive, month, yearFolderId);

    const folderType      = getDriveFolder(fileType);
    const folderName      = folderType === 'accounting' ? '회계자료' : '업무일지';
    const typeFolderId    = await getOrCreateFolder(drive, folderName, monthFolderId);

    // 타입 폴더에 처음 생성할 때 권한 부여
    const accountingEmails = (process.env.GOOGLE_DRIVE_ACCOUNTING_EMAILS || '').split(',');
    const worklogEmails    = (process.env.GOOGLE_DRIVE_WORKLOG_EMAILS    || '').split(',');
    const targetEmails     = folderType === 'accounting' ? accountingEmails : worklogEmails;
    await grantViewerAccess(drive, typeFolderId, targetEmails);

    const branchFolderId  = await getOrCreateFolder(drive, branchName, typeFolderId);

    // ⑤ Drive에 파일 업로드 (동일 파일명이면 덮어쓰기)
    // 기존 파일 삭제
    const existingFiles = await drive.files.list({
      q: `name='${fileName}' and '${branchFolderId}' in parents and trashed=false`,
      fields: 'files(id)',
    });
    for (const f of existingFiles.data.files || []) {
      await drive.files.delete({ fileId: f.id });
    }

    // 새 파일 업로드
    const contentType = event.data.contentType || 'application/octet-stream';
    const stream = Readable.from(fileBuffer);

    const uploaded = await drive.files.create({
      requestBody: {
        name: fileName,
        parents: [branchFolderId],
      },
      media: {
        mimeType: contentType,
        body: stream,
      },
      fields: 'id, webViewLink',
    });

    const driveFileId = uploaded.data.id!;
    const driveUrl    = uploaded.data.webViewLink!;

    console.log(`Drive 업로드 완료: ${driveUrl}`);

    // ⑥ Firestore 업데이트
    const submissionRef = db
      .collection('submissions')
      .doc(month)
      .collection('data')
      .doc(branchId);

    const submissionDoc = await submissionRef.get();
    if (!submissionDoc.exists) {
      console.error(`제출 문서 없음: ${month}/${branchId}`);
      return;
    }

    const submissionData = submissionDoc.data()!;
    const now            = new Date();

    // 파일 상태 업데이트
    const updatedFiles = {
      ...submissionData.files,
      [fileType]: {
        uploaded   : true,
        filename   : fileName,
        storageUrl : `gs://${event.data.bucket}/${filePath}`,
        driveFileId: driveFileId,
        driveUrl   : driveUrl,
        uploadedAt : admin.firestore.Timestamp.fromDate(now),
      },
    };

    // status 재계산 (7종 기준)
    const uploadedCount = FILE_TYPES.filter(
      t => updatedFiles[t]?.uploaded
    ).length;
    const status =
      uploadedCount === FILE_TYPES.length ? '완료' :
      uploadedCount > 0                   ? '부분제출' : '미제출';

    // deadlineStatus + daysOverdue 계산
    const { deadlineStatus, daysOverdue } = calcDeadlineStatus(
      status, now, month
    );

    // submittedAt: 완료 시각
    const submittedAt = status === '완료'
      ? admin.firestore.Timestamp.fromDate(now)
      : submissionData.submittedAt || null;

    await submissionRef.update({
      files         : updatedFiles,
      status        : status,
      deadlineStatus: deadlineStatus,
      daysOverdue   : daysOverdue,
      lastUploadAt  : admin.firestore.Timestamp.fromDate(now),
      submittedAt   : submittedAt,
      updatedAt     : admin.firestore.FieldValue.serverTimestamp(),
    });

    // ⑦ monthlyStats 재집계
    await updateMonthlyStats(month);

    console.log(`완료: ${branchName} / ${fileType} / ${status} / ${deadlineStatus}`);
  }
);

// ──────────────────────────────────────────
//  월별 통계 집계
// ──────────────────────────────────────────
async function updateMonthlyStats(month: string): Promise<void> {
  const dataSnap = await db
    .collection('submissions')
    .doc(month)
    .collection('data')
    .get();

  let total = 0, completed = 0, partial = 0, missing = 0;
  let onTime = 0, late = 0;
  const lateSubmissions: string[]    = [];
  const missingBranches: string[]    = [];
  let   totalSubmitDay               = 0;
  let   submitDayCount               = 0;

  dataSnap.docs.forEach(doc => {
    const d = doc.data();
    total++;

    if (d.status === '완료')        { completed++; }
    else if (d.status === '부분제출') { partial++;  }
    else                            { missing++; missingBranches.push(d.branchName); }

    if (d.deadlineStatus === '기한내') { onTime++; }
    if (d.deadlineStatus === '지각')   { late++; lateSubmissions.push(d.branchName); }

    if (d.submittedAt) {
      const day = d.submittedAt.toDate().getDate();
      totalSubmitDay += day;
      submitDayCount++;
    }
  });

  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
  const onTimeRate     = total > 0 ? Math.round((onTime    / total) * 100) : 0;
  const avgSubmitDay   = submitDayCount > 0
    ? Math.round(totalSubmitDay / submitDayCount)
    : 0;

  const [year, mon] = month.split('-').map(Number);
  const deadline = admin.firestore.Timestamp.fromDate(
    new Date(`${year}-${String(mon).padStart(2,'0')}-${DEADLINE_DAY}T00:00:00+09:00`)
  );

  await db.collection('monthlyStats').doc(month).set({
    month, deadline, total,
    completed, partial, missing,
    onTime, late,
    completionRate, onTimeRate, avgSubmitDay,
    lateSubmissions, missingBranches,
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  }, { merge: true });
}

// ──────────────────────────────────────────
//  이번달 제출 시작 (Callable)
// ──────────────────────────────────────────
export const startMonthlySubmission = functions.https.onCall(
  { secrets: [] },
  async (request) => {
    // 관리자 확인
    if (!request.auth?.uid) {
      throw new functions.https.HttpsError('unauthenticated', '로그인 필요');
    }
    const adminDoc = await db.collection('admins').doc(request.auth.uid).get();
    if (!adminDoc.exists || !adminDoc.data()?.isAdmin) {
      throw new functions.https.HttpsError('permission-denied', '관리자만 실행 가능');
    }

    // 이번달 계산
    const now   = new Date();
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    // 중복 실행 방지
    const existing = await db.collection('submissions').doc(month).get();
    if (existing.exists) {
      throw new functions.https.HttpsError(
        'already-exists',
        `${month} 제출이 이미 시작되었습니다.`
      );
    }

    // 전체 지점 조회
    const branchSnap = await db
      .collection('branches')
      .where('active', '==', true)
      .get();

    // 파일 초기값
    const emptyFiles: Record<string, object> = {};
    FILE_TYPES.forEach(t => { emptyFiles[t] = { uploaded: false }; });

    // 배치 쓰기
    const batch = db.batch();

    branchSnap.docs.forEach(branchDoc => {
      const ref = db
        .collection('submissions')
        .doc(month)
        .collection('data')
        .doc(branchDoc.id);

      batch.set(ref, {
        branchName    : branchDoc.data().name,
        status        : '미제출',
        deadlineStatus: '미제출',
        daysOverdue   : 0,
        files         : emptyFiles,
        createdAt     : admin.firestore.FieldValue.serverTimestamp(),
        updatedAt     : admin.firestore.FieldValue.serverTimestamp(),
      });
    });

    await batch.commit();

    // monthlyStats 초기화
    const [year, mon] = month.split('-').map(Number);
    const deadline = admin.firestore.Timestamp.fromDate(
      new Date(`${year}-${String(mon).padStart(2,'0')}-${DEADLINE_DAY}T00:00:00+09:00`)
    );

    await db.collection('monthlyStats').doc(month).set({
      month,
      deadline,
      total    : branchSnap.docs.length,
      completed: 0, partial: 0,
      missing  : branchSnap.docs.length,
      onTime   : 0, late: 0,
      completionRate: 0, onTimeRate: 0, avgSubmitDay: 0,
      lateSubmissions: [], missingBranches: [],
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    console.log(`${month} 제출 시작 완료: ${branchSnap.docs.length}개 지점`);

    return {
      success : true,
      month   : month,
      count   : branchSnap.docs.length,
      deadline: deadline.toDate().toISOString(),
      message : `${month} 제출 시작 완료 (${branchSnap.docs.length}개 지점)`,
    };
  }
);
