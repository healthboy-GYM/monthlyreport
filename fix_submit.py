file = r'C:\Users\Healthboygym\monthly report\src\app\submit\page.tsx'

with open(file, 'r', encoding='utf-8') as f:
    lines = f.readlines()

# 226번줄(index 225)부터 확인
for i in range(224, 255):
    print(f"Line {i+1}: {repr(lines[i])}")
