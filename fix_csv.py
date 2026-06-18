file = r'C:\Users\Healthboygym\monthly report\src\app\dashboard\page.tsx'

with open(file, 'r', encoding='utf-8') as f:
    lines = f.readlines()

replacement = [
    "    const fileTypeList = ['\uc0ac\uc5c5\uc790\u00b7\uc608\ube44\ube44 \uacc4\uc88c \uac70\ub798\ub0b4\uc5ed','\uae09\uc5ec\ub300\uc7a5','\uc5c5\ubb34\uc77c\uc9c0','\uc9c0\ucd9c\ub0b4\uc5ed\uc11c','\ud658\ubd88 \ub9ac\uc2a4\ud2b8','\ubbf8\uc218\uae08 \uad00\ub9ac \ub0b4\uc5ed','\uc815\uc0b0\ud45c'];\n",
    "    const getDriveLinks = (sub: Submission, ft: string): string => {\n",
    "      const cat = (sub.files as any)?.[ft];\n",
    "      if (!cat?.files || cat.files.length === 0) return '-';\n",
    "      return cat.files.map((f: any) => f.driveUrl || f.storageUrl || '-').join(' | ');\n",
    "    };\n",
    "    const headers = ['\uc9c0\uc810\uba85','\uc81c\ucd9c\uc0c1\ud0dc','\ub9c8\uac10\uc0c1\ud0dc','\ucd5c\uc885 \uc81c\ucd9c\uc2dc\uac01','\uc81c\ucd9c\uc790','\uc7a0\uae08\uc0c1\ud0dc',...fileTypeList];\n",
    "    const rows = filteredSubmissions.map(sub => [\n",
    '      `"${sub.branchName}"`,\n',
    '      `"${sub.status}"`,\n',
    "      `\"${sub.deadlineStatus || '\ubbf8\uc81c\ucd9c'}\"`,\n",
    '      `"${getSubmittedAt(sub)}"`,\n',
    "      `\"${sub.submitterName || '-'}\"`,\n",
    "      `\"${sub.locked ? '\uc7a0\uae40' : '\uc5f4\ub9bc'}\"`,\n",
    '      ...fileTypeList.map(ft => `"${getDriveLinks(sub, ft)}"`) \n',
    "    ]);\n",
    "\n",
    '    const csvContent = "data:text/csv;charset=utf-8,\\uFEFF"\n',
    "      + headers.join(',') + '\\n'\n",
    "      + rows.map(e => e.join(',')).join('\\n');\n",
]

new_lines = lines[:229] + replacement + lines[242:]

with open(file, 'w', encoding='utf-8') as f:
    f.writelines(new_lines)

print('완료')
