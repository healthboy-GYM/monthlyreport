file = r'C:\Users\Healthboygym\monthly report\functions\src\index.ts'

with open(file, 'r', encoding='utf-8') as f:
    lines = f.readlines()

replacement = [
    '      // K~M \ubcd1\ud569\ub41c \uc8fc\uc8fc\uba85(K\uc5f4)\uacfc N\uc5f4 \uae08\uc561 \uc77d\uae30 (14\ud589\ubd80\ud130, 13\ud589\uc740 \ud5e4\ub354)\n',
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
    '      }\n',
]

# index 361~379 (362~380번줄) 교체
new_lines = lines[:361] + replacement + lines[380:]

with open(file, 'w', encoding='utf-8') as f:
    f.writelines(new_lines)

print('완료')
