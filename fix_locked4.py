file = r'C:\Users\Healthboygym\monthly report\functions\src\index.ts'

with open(file, 'r', encoding='utf-8') as f:
    lines = f.readlines()

# 204번줄(index 203) } 다음에 submissionRef 추가
# 현재 204: '    }\n', 205: '\n', 206: '\n', 207: '    const bucket...'

new_line = "    const submissionRef = db.collection('submissions').doc(month).collection('data').doc(branchId);\n"

# index 205 위치에 삽입 (206번줄 앞)
new_lines = lines[:205] + [new_line] + lines[205:]

with open(file, 'w', encoding='utf-8') as f:
    f.writelines(new_lines)

print('완료')
for i in range(203, 212):
    print(f"  {i+1}: {repr(new_lines[i])}")
