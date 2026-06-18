file = r'C:\Users\Healthboygym\monthly report\functions\src\index.ts'

with open(file, 'r', encoding='utf-8') as f:
    content = f.read()

old = """      // G13遺??二쇱＜紐?湲덉븸 ?쎄린
      const shareholders: { name: string; amount: number }[] = [];
      let row = 13;
      while (true) {
        const nameCell = sheet[`G${row}`];
        const amountCell = sheet[`H${row}`];
        if (!nameCell || !nameCell.v) break;
        const name = String(nameCell.v).trim();
        const amount = amountCell ? Number(amountCell.v) || 0 : 0;
        if (name) {
          shareholders.push({ name, amount });
        }
        row++;
        if (row > 30) break; // 理쒕? 30紐?
      }"""

new = """      // K~M 병합된 주주명(L열)과 N열 금액 읽기 (14행부터, 13행은 헤더)
      const shareholders: { name: string; amount: number }[] = [];
      let row = 14;
      while (row <= 30) {
        // K~M 병합된 셀: L열에서 값 읽기 (병합된 경우 첫 번째 셀인 K열에 값이 있을 수 있음)
        const nameCell = sheet[`L${row}`] || sheet[`K${row}`];
        const amountCell = sheet[`N${row}`];
        if (!nameCell || !nameCell.v) break;
        const name = String(nameCell.v).trim();
        const amount = amountCell ? Number(amountCell.v) || 0 : 0;
        if (name) {
          shareholders.push({ name, amount });
        }
        row++;
      }"""

if old in content:
    content = content.replace(old, new)
    with open(file, 'w', encoding='utf-8') as f:
        f.write(content)
    print('완료')
else:
    print('매칭 실패 - 직접 찾기')
    # 위치 찾기
    lines = content.split('\n')
    for i, line in enumerate(lines):
        if 'G${row}' in line or 'H${row}' in line:
            print(f'Line {i+1}: {line}')
