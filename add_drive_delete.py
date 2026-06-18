# 1. functions/src/index.ts 끝에 새 함수 추가
file_fn = r'C:\Users\Healthboygym\monthly report\functions\src\index.ts'

new_function = """
export const deleteDriveFileByBranch = https.onCall(
  { secrets: ['GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY'] },
  async (request) => {
    const { driveFileId } = request.data;
    if (!driveFileId) return { success: false };
    try {
      const drive = await getDriveClient();
      await drive.files.delete({ fileId: driveFileId, supportsAllDrives: true });
      console.log(`Drive \ud30c\uc77c \uc0ad\uc81c \uc644\ub8cc: ${driveFileId}`);
      return { success: true };
    } catch (e: any) {
      console.warn(`Drive \ud30c\uc77c \uc0ad\uc81c \uc2e4\ud328: ${driveFileId}`, e.message);
      return { success: false };
    }
  }
);
"""

with open(file_fn, 'r', encoding='utf-8') as f:
    content = f.read()

content = content + new_function

with open(file_fn, 'w', encoding='utf-8') as f:
    f.write(content)

print('functions/src/index.ts 완료')

# 2. submit/page.tsx의 handleFileDelete 수정
file_submit = r'C:\Users\Healthboygym\monthly report\src\app\submit\page.tsx'

with open(file_submit, 'r', encoding='utf-8') as f:
    lines = f.readlines()

# getFunctions, httpsCallable import 확인
has_getFunctions = any('getFunctions' in l for l in lines)
print(f"getFunctions import: {has_getFunctions}")

# useFirebaseApp import 확인
has_app = any('useFirebaseApp' in l for l in lines)
print(f"useFirebaseApp import: {has_app}")

# 195번줄부터 handleFileDelete 찾기
for i, line in enumerate(lines):
    if 'const handleFileDelete' in line:
        print(f"handleFileDelete 위치: {i+1}번줄")
        break
