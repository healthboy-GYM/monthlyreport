file = r'C:\Users\Healthboygym\monthly report\functions\src\index.ts'

with open(file, 'r', encoding='utf-8') as f:
    lines = f.readlines()

# 362~382번줄(index 361~381) 교체
replacement = [
    '      // K~M 병합된 주주명(K열)과 N열 금액 읽기 (14행부터, 13행은 헤더)\n',
    '      const shareholders: { name: string; amount: number }[] = [];\n',
    '      let row = 14;\n',
    '\n',
    '      while (row <= 30) {\n',
    '        const nameCell = sheet[`K${row}`] || sheet[`L${row}`];\n',
    '        const amountCell = sheet[`N${row}`];\n',
    '\n',
    '        if (!nameCell || !nameCell.v) break;\n',
    '\n',
    '        const name = String(nameCell.v).trim();\n',
    '        const amount = amountCell ? Number(amountCell.v) || 0 : 0;\n',
    '\n',
    '        if (name) {\n',
    '          shareholders.push({ name, amount });\n',
    '        }\n',
    '        row++;\n',
]

# 끝 찾기 (row > 30 break 포함)
end_idx = None
for i in range(378, 390):
    if 'break' in lines[i] and 'row' in lines[i]:
        end_idx = i + 2  # break; } 포함
        break

print(f"교체 범위: 362~{end_idx+1}번줄")
for i in range(377, min(end_idx+2, len(lines))):
    print(f"  {i+1}: {repr(lines[i])}")
