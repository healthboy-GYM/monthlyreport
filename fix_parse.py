file = r'C:\Users\Healthboygym\monthly report\functions\src\index.ts'

with open(file, 'r', encoding='utf-8') as f:
    lines = f.readlines()

# 찾기: G${row} 와 H${row} 부분을 L${row} 와 N${row} 로 변경
# 또한 row 시작을 13 -> 14로 변경, 헤더행(13행) 스킵

old_block = None
start_idx = None

for i, line in enumerate(lines):
    if 'const shareholders' in line and 'name: string' in line:
        start_idx = i
        break

print(f"shareholders 선언 위치: {start_idx+1}번줄")
for i in range(start_idx, start_idx+20):
    print(f"Line {i+1}: {repr(lines[i])}")
