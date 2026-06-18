file = r'C:\Users\Healthboygym\monthly report\functions\src\index.ts'

with open(file, 'r', encoding='utf-8') as f:
    lines = f.readlines()

# rootFolderId 선언 줄 찾기
for i, line in enumerate(lines):
    if 'const rootFolderId = process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID' in line:
        print(f"Line {i+1}: {repr(line)}")
        # 다음 줄에 로그 추가
        lines.insert(i + 1, "    console.log(`rootFolderId: '${rootFolderId}' length: ${rootFolderId?.length}`);\n")
        print(f"로그 추가: {i+2}번줄")
        break

with open(file, 'w', encoding='utf-8') as f:
    f.writelines(lines)

print('완료')
