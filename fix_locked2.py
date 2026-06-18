file = r'C:\Users\Healthboygym\monthly report\functions\src\index.ts'

with open(file, 'r', encoding='utf-8') as f:
    lines = f.readlines()

# 현재 상태 확인
print("204~215번줄:")
for i in range(203, 215):
    print(f"  {i+1}: {repr(lines[i])}")
