file = r'C:\Users\Healthboygym\monthly report\functions\src\index.ts'

with open(file, 'r', encoding='utf-8') as f:
    content = f.read()

old = """    const branchFolderId = await getOrCreateFolder(drive, branchName, typeFolderId);
    if (!branchFolderId) {
        console.error(`지점 폴더 생성 실패: ${branchName}`);
        return;
    }
    
    const cleanFilename = indexedFilename.substring(indexedFilename.indexOf('_') + 1);"""

new = """    const branchFolderId = await getOrCreateFolder(drive, branchName, typeFolderId);
    if (!branchFolderId) {
        console.error(`지점 폴더 생성 실패: ${branchName}`);
        return;
    }

    // 파일 종류 하위 폴더 생성 (사업자·예비비 계좌 거래내역, 급여대장 등)
    const fileTypeFolderId = await getOrCreateFolder(drive, fileType, branchFolderId);
    if (!fileTypeFolderId) {
        console.error(`파일 종류 폴더 생성 실패: ${fileType}`);
        return;
    }
    
    const cleanFilename = indexedFilename.substring(indexedFilename.indexOf('_') + 1);"""

# 업로드 시 parents도 fileTypeFolderId로 변경
old2 = """      requestBody: {
        name: cleanFilename,
        parents: [branchFolderId],
      },"""

new2 = """      requestBody: {
        name: cleanFilename,
        parents: [fileTypeFolderId],
      },"""

# 기존 파일 검색도 fileTypeFolderId에서 하도록 변경
old3 = """      q: `name='${cleanFilename.replace(/'/g, "\\\\'")}' and '${branchFolderId}' in parents and trashed=false`,"""
new3 = """      q: `name='${cleanFilename.replace(/'/g, "\\\\'")}' and '${fileTypeFolderId}' in parents and trashed=false`,"""

if old in content:
    content = content.replace(old, new)
    print('폴더 생성 코드 수정 완료')
else:
    print('폴더 생성 코드 매칭 실패')

if old2 in content:
    content = content.replace(old2, new2)
    print('업로드 parents 수정 완료')
else:
    print('업로드 parents 매칭 실패')

if old3 in content:
    content = content.replace(old3, new3)
    print('파일 검색 수정 완료')
else:
    print('파일 검색 매칭 실패 (수동 확인 필요)')

with open(file, 'w', encoding='utf-8') as f:
    f.write(content)

print('완료')
