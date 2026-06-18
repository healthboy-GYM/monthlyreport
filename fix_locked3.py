file = r'C:\Users\Healthboygym\monthly report\functions\src\index.ts'

with open(file, 'r', encoding='utf-8') as f:
    lines = f.readlines()

# 206~208번줄(index 205~207) 제거
new_lines = lines[:205] + lines[208:]

with open(file, 'w', encoding='utf-8') as f:
    f.writelines(new_lines)

print('완료')
print("확인:")
for i in range(203, 210):
    print(f"  {i+1}: {repr(new_lines[i])}")
