file = r'C:\Users\Healthboygym\monthly report\functions\src\index.ts'

new_function = '''

// ============================================================
// 정산표 파싱 함수 - 업로드 시 주주 데이터 자동 추출
// ============================================================
export const parseSettlementSheet = onObjectFinalized(
  {
    region: 'us-central1',
    timeoutSeconds: 120,
    memory: '512MiB',
  },
  async (event) => {
    const filePath = event.data.name;
    if (!filePath) return;

    // 정산표 파일만 처리
    if (!filePath.includes('/\uc815\uc0b0\ud45c/')) return;

    const pathParts = filePath.split('/');
    // submissions/{month}/{branchId}/정산표/{filename}
    if (pathParts.length < 4) return;

    const month = pathParts[1];
    const branchId = pathParts[2];

    console.log(`\uc815\uc0b0\ud45c \ud30c\uc2f1 \uc2dc\uc791: ${month} / ${branchId} / ${filePath}`);

    try {
      const bucket = admin.storage().bucket();
      const [fileBuffer] = await bucket.file(filePath).download();

      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const XLSX = require('xlsx');
      const workbook = XLSX.read(fileBuffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];

      // G13부터 주주명/금액 읽기
      const shareholders: { name: string; amount: number }[] = [];
      let row = 13;

      while (row <= 30) {
        const nameCell = sheet[`G${row}`];
        const amountCell = sheet[`H${row}`];

        if (!nameCell || !nameCell.v) break;

        const name = String(nameCell.v).trim();
        const amount = amountCell ? Number(amountCell.v) || 0 : 0;

        if (name) {
          shareholders.push({ name, amount });
        }
        row++;
      }

      if (shareholders.length === 0) {
        console.log(`\uc8fc\uc8fc \ub370\uc774\ud130 \uc5c6\uc74c: ${branchId}`);
        return;
      }

      // Firestore에 저장
      const subDocRef = admin.firestore()
        .collection('submissions')
        .doc(month)
        .collection('data')
        .doc(branchId);

      await subDocRef.update({ shareholders });

      console.log(`\uc8fc\uc8fc \ub370\uc774\ud130 \uc800\uc7a5 \uc644\ub8cc: ${branchId} / ${month} / ${shareholders.length}\uba85`);
      console.log(JSON.stringify(shareholders));
    } catch (error) {
      console.error('\uc815\uc0b0\ud45c \ud30c\uc2f1 \uc624\ub958:', error);
    }
  }
);
'''

with open(file, 'r', encoding='utf-8') as f:
    content = f.read()

content = content + new_function

with open(file, 'w', encoding='utf-8') as f:
    f.write(content)

print('완료')
