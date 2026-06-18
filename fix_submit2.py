file = r'C:\Users\Healthboygym\monthly report\src\app\submit\page.tsx'

with open(file, 'r', encoding='utf-8') as f:
    lines = f.readlines()

# 241~246번줄(index 240~245) 교체
# updateDoc에 status, deadlineStatus 추가
replacement = [
    '    try {\n',
    '      const now = new Date();\n',
    '      const deadline = new Date(`${month}-17T23:59:00+09:00`);\n',
    "      const newDeadlineStatus = now <= deadline ? '\uae30\ud55c\ub0b4' : '\uc9c0\uac01';\n",
    '      await updateDoc(subDocRef, {\n',
    '        submittedAt: serverTimestamp(),\n',
    '        submitterName: submitterName.trim(),\n',
    '        locked: true,\n',
    '        lockedAt: serverTimestamp(),\n',
    "        status: '\uc644\ub8cc',\n",
    '        deadlineStatus: newDeadlineStatus,\n',
    '      });\n',
    '      // UI will update via `useDoc` listener and show completion card\n',
]

new_lines = lines[:240] + replacement + lines[247:]

with open(file, 'w', encoding='utf-8') as f:
    f.writelines(new_lines)

print('완료')
