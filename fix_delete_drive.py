file_submit = r'C:\Users\Healthboygym\monthly report\src\app\submit\page.tsx'

with open(file_submit, 'r', encoding='utf-8') as f:
    lines = f.readlines()

# 1. getFunctions, httpsCallable import 추가
# firebase/functions import 찾기
for i, line in enumerate(lines):
    if 'firebase/firestore' in line:
        # 다음 줄에 추가
        new_import = "import { getFunctions, httpsCallable } from 'firebase/functions';\n"
        lines.insert(i + 1, new_import)
        print(f"import 추가: {i+2}번줄")
        break

# 2. useFirebaseApp import 추가
for i, line in enumerate(lines):
    if 'useFirestore, useCollection, useDoc' in line:
        lines[i] = lines[i].replace(
            'useFirestore, useCollection, useDoc',
            'useFirestore, useCollection, useDoc, useFirebaseApp'
        )
        print(f"useFirebaseApp import 추가: {i+1}번줄")
        break

# 3. useFirebaseApp 훅 사용 추가 (useFirestore 다음에)
for i, line in enumerate(lines):
    if 'const db = useFirestore();' in line:
        lines.insert(i + 1, "  const app = useFirebaseApp();\n")
        print(f"const app 추가: {i+2}번줄")
        break

# 4. handleFileDelete에 Drive 삭제 추가
# deleteFileFromStorage 호출 다음 줄에 추가
for i, line in enumerate(lines):
    if 'await deleteFileFromStorage(filePath);' in line:
        drive_delete_code = (
            "      // Drive 파일 삭제\n"
            "      if (fileToDelete.driveFileId && app) {\n"
            "        try {\n"
            "          const fns = getFunctions(app, 'us-central1');\n"
            "          const deleteDriveFn = httpsCallable(fns, 'deleteDriveFileByBranch');\n"
            "          await deleteDriveFn({ driveFileId: fileToDelete.driveFileId });\n"
            "        } catch (driveErr) {\n"
            "          console.warn('Drive \ud30c\uc77c \uc0ad\uc81c \uc2e4\ud328:', driveErr);\n"
            "        }\n"
            "      }\n"
        )
        lines.insert(i + 1, drive_delete_code)
        print(f"Drive 삭제 코드 추가: {i+2}번줄")
        break

with open(file_submit, 'w', encoding='utf-8') as f:
    f.writelines(lines)

print('완료')
