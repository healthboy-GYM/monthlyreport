file = r'C:\Users\Healthboygym\monthly report\functions\src\index.ts'

with open(file, 'r', encoding='utf-8') as f:
    lines = f.readlines()

# 확인
print(f"Line 360-380:")
for i in range(358, 378):
    print(f"  {i+1}: {repr(lines[i])}")
