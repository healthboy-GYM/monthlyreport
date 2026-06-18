file = r'C:\Users\Healthboygym\monthly report\functions\src\index.ts'

with open(file, 'r', encoding='utf-8') as f:
    content = f.read()

# pathParts[3] -> pathParts[2], length < 5 -> length < 4
# parseSettlementSheet 함수 안에서만 수정

lines = content.split('\n')
in_func = False
fixed = []

for i, line in enumerate(lines):
    if 'export const parseSettlementSheet' in line:
        in_func = True
    if in_func:
        if 'pathParts.length < 5' in line:
            line = line.replace('pathParts.length < 5', 'pathParts.length < 4')
            print(f'Line {i+1}: length 수정')
        if 'const branchId = pathParts[3]' in line:
            line = line.replace('pathParts[3]', 'pathParts[2]')
            print(f'Line {i+1}: branchId 수정')
        if '} catch (error)' in line and in_func:
            in_func = False
    fixed.append(line)

with open(file, 'w', encoding='utf-8') as f:
    f.write('\n'.join(fixed))

print('완료')
