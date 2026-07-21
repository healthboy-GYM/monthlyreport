/**
 * 기존 제출 파일 일괄 재파싱 (백필)
 *
 * parseSubmittedFile 트리거는 "업로드 시점"에만 동작하므로, 이미 올라간 파일은
 * analysis 가 비어 있다. 이 스크립트로 과거 제출분을 일괄 파싱해 채운다.
 *
 * 사용법 (functions 디렉터리에서):
 *   npx ts-node --compiler-options '{"module":"commonjs","esModuleInterop":true}' \
 *     scripts/backfill_analysis.ts <월,월...> [--write]
 *
 *   예) 미리보기(쓰기 없음): scripts/backfill_analysis.ts 2026-06,2026-07
 *       실제 반영          : scripts/backfill_analysis.ts 2026-06,2026-07 --write
 *
 * 기본은 DRY-RUN(읽기 전용). --write 를 붙여야 Firestore에 기록한다.
 */
import * as admin from 'firebase-admin';
import * as fs from 'fs';
import * as path from 'path';
import { parseByFileType, crossValidate, expenseBankDiff, PARSABLE_TYPES } from '../src/parsers';

const KEY = path.join(__dirname, '..', '..', 'healthboy-branches-27094a0b9e2f.json');
const BUCKET = 'healthboy-branches.firebasestorage.app';

const months = (process.argv[2] || '').split(',').map((s) => s.trim()).filter(Boolean);
const WRITE = process.argv.includes('--write');

if (months.length === 0) {
  console.error('사용법: backfill_analysis.ts <2026-06,2026-07> [--write]');
  process.exit(1);
}

admin.initializeApp({
  credential: admin.credential.cert(JSON.parse(fs.readFileSync(KEY, 'utf8'))),
  storageBucket: BUCKET,
});
const db = admin.firestore();
db.settings({ ignoreUndefinedProperties: true });

async function main() {
  console.log(`대상 월: ${months.join(', ')}`);
  console.log(WRITE ? '*** 쓰기 모드 (Firestore에 반영) ***' : '--- DRY RUN (쓰기 없음) ---');

  const bucket = admin.storage().bucket();
  const branchSnap = await db.collection('branches').get();
  const branchName = new Map<string, string>();
  branchSnap.forEach((d) => branchName.set(d.id, d.data()?.name || d.id));

  const [files] = await bucket.getFiles({ prefix: 'submissions/' });

  // {month}/{branchId} 단위로 파싱 대상 파일을 모은다
  const groups = new Map<string, { month: string; branchId: string; files: any[] }>();
  for (const f of files) {
    const p = f.name.split('/');
    if (p.length < 5 || p[0] !== 'submissions') continue;
    const [, month, branchId, fileType, filename] = p;
    if (!months.includes(month)) continue;
    if (!(PARSABLE_TYPES as readonly string[]).includes(fileType)) continue;
    if (!/\.xlsx?$/i.test(filename)) continue;
    const key = `${month}/${branchId}`;
    if (!groups.has(key)) groups.set(key, { month, branchId, files: [] });
    groups.get(key)!.files.push(f);
  }

  console.log(`대상 지점-월 조합: ${groups.size}건`);

  let done = 0, skipped = 0, failed = 0, totalWarnings = 0;
  const failures: string[] = [];

  for (const [key, g] of groups) {
    const bname = branchName.get(g.branchId) || g.branchId;
    const subRef = db.collection('submissions').doc(g.month).collection('data').doc(g.branchId);
    const snap = await subRef.get();
    if (!snap.exists) {
      skipped++;
      continue;
    }

    const analysis: any = { ...(snap.data()?.analysis || {}) };
    let parsedAny = false;

    // 같은 종류가 여러 개면 가장 마지막(최신) 파일을 사용
    const latestByType = new Map<string, any>();
    for (const f of g.files) {
      const fileType = f.name.split('/')[3];
      latestByType.set(fileType, f);
    }

    for (const [fileType, f] of latestByType) {
      try {
        const [buf] = await f.download();
        const res = parseByFileType(fileType, buf);
        if (!res) continue;
        analysis[fileType] = {
          ...res.data,
          warnings: res.warnings,
          updatedAt: admin.firestore.Timestamp.now(),
        };
        parsedAny = true;
      } catch (e: any) {
        failed++;
        failures.push(`${g.month}/${bname}/${fileType}: ${e.message}`);
      }
    }

    if (!parsedAny) {
      skipped++;
      continue;
    }

    const allWarnings: any[] = [];
    for (const t of PARSABLE_TYPES) {
      const w = analysis?.[t]?.warnings;
      if (Array.isArray(w)) allWarnings.push(...w);
    }
    allWarnings.push(...crossValidate(analysis));
    totalWarnings += allWarnings.length;

    const update: any = {
      analysis,
      analysisWarnings: allWarnings,
      analysisExpenseBankDiff: expenseBankDiff(analysis),
      analysisUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };
    const 정산인원 = analysis?.['정산표']?.정산인원;
    if (Array.isArray(정산인원)) {
      update.shareholders = 정산인원.map((x: any) => ({ name: x.이름, amount: x.금액 }));
    }

    if (WRITE) {
      await subRef.update(update);
    }
    done++;
    if (done % 20 === 0) console.log(`  ...${done}/${groups.size}`);
  }

  console.log('\n===== 결과 =====');
  console.log(`처리 ${done} / 건너뜀 ${skipped} / 파일 파싱 실패 ${failed}`);
  console.log(`생성된 경고 총 ${totalWarnings}건`);
  if (failures.length) {
    console.log('\n[실패 목록]');
    failures.slice(0, 30).forEach((s) => console.log('  - ' + s));
  }
  if (!WRITE) {
    console.log('\nDRY RUN 이었습니다. 실제 반영하려면 끝에 --write 를 붙여 다시 실행하세요.');
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
