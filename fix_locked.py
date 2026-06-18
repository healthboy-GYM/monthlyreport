file = r'C:\Users\Healthboygym\monthly report\functions\src\index.ts'

with open(file, 'r', encoding='utf-8') as f:
    lines = f.readlines()

# 206~208번줄(index 205~207) locked 체크 제거
print("수정 전:")
for i in range(204, 210):
    print(f"  {i+1}: {repr(lines[i])}")

# locked 체크 3줄 제거 (index 205, 206, 207)
new_lines = lines[:205] + lines[208:]

print("\n수정 후:")
for i in range(203, 208):
    print(f"  {i+1}: {repr(new_lines[i])}")

with open(file, 'w', encoding='utf-8') as f:
    f.writelines(new_lines)

print('\n완료')
