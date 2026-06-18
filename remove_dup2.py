file = r'C:\Users\Healthboygym\monthly report\functions\src\index.ts'

with open(file, 'r', encoding='utf-8') as f:
    lines = f.readlines()

# 1589번줄(index 1588)부터 끝까지 제거
new_lines = lines[:1588]

with open(file, 'w', encoding='utf-8') as f:
    f.writelines(new_lines)

print(f'완료 - 총 {len(new_lines)}줄')
