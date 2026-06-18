import subprocess, sys, json, base64

subprocess.check_call([sys.executable, '-m', 'pip', 'install',
    'firebase-admin', 'openpyxl',
    '--break-system-packages', '-q'])

import firebase_admin
from firebase_admin import credentials, firestore, storage
import openpyxl
import io
import re

MONTH = '2026-05'
PROJECT_ID = 'healthboy-branches'
BUCKET_NAME = f'{PROJECT_ID}.firebasestorage.app'

result = subprocess.run([
    r'C:\Users\Healthboygym\AppData\Local\Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd',
    'secrets', 'versions', 'access', 'latest',
    '--secret=GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY',
    '--project=healthboy-branches'
], capture_output=True, text=True)

sa_key = json.loads(base64.b64decode(result.stdout.strip()).decode('utf-8'))

if not firebase_admin._apps:
    cred = credentials.Certificate(sa_key)
    firebase_admin.initialize_app(cred, {
        'projectId': PROJECT_ID,
        'storageBucket': BUCKET_NAME
    })

db = firestore.client()
bucket = storage.bucket()

def normalize_name(raw):
    """주주명 정규화: 앞 3글자만 추출 (숫자/특수문자면 None)"""
    if not raw:
        return None
    s = str(raw).strip()
    # 숫자만 있거나 숫자로 시작하는 경우 제외
    if re.match(r'^-?\d', s):
        return None
    # '주주', '지점장' 같은 일반명사 제외
    skip_words = ['주주', '지점장', '납부여부', '완납', '미납', '완료', '미완료', 
                  '납부', '없음', 'O', 'X', 'o', 'x', '-', 'ㅇ']
    if s in skip_words:
        return None
    # 앞 3글자만 추출
    name = s[:3].strip()
    if len(name) < 2:
        return None
    return name

docs = list(db.collection('submissions').document(MONTH).collection('data').get())
print(f"총 {len(docs)}개 지점")

total_updated = 0

for doc in docs:
    data = doc.to_dict()
    branch_name = data.get('branchName', doc.id)
    files_data = data.get('files', {})
    
    settlement_category = files_data.get('\uc815\uc0b0\ud45c', {})
    settlement_files = settlement_category.get('files', [])
    
    # xlsx 파일 찾기
    excel_file = None
    for f in settlement_files:
        if f.get('filename', '').endswith('.xlsx'):
            excel_file = f
            break
    
    if not excel_file:
        print(f"  [{branch_name}] xlsx 없음 - 건너뜀")
        continue
    
    filename = excel_file.get('filename', '')
    storage_path = f"submissions/{MONTH}/{doc.id}/\uc815\uc0b0\ud45c/{filename}"
    
    try:
        blob = bucket.blob(storage_path)
        file_bytes = blob.download_as_bytes()
        
        wb = openpyxl.load_workbook(io.BytesIO(file_bytes), data_only=True)
        ws = wb.active
        
        shareholders = []
        for row in range(14, 31):
            k_val = ws[f'K{row}'].value
            l_val = ws[f'L{row}'].value
            n_val = ws[f'N{row}'].value
            
            raw_name = k_val or l_val
            if not raw_name:
                break
            
            name = normalize_name(raw_name)
            if not name:
                # K열이 숫자면 L열 시도
                name = normalize_name(l_val)
            if not name:
                continue
                
            amount = float(n_val) if n_val and str(n_val).strip() else 0
            shareholders.append({'name': name, 'amount': amount})
        
        if shareholders:
            doc.reference.update({'shareholders': shareholders})
            print(f"  [{branch_name}] {len(shareholders)}명: {[s['name'] for s in shareholders]}")
            total_updated += 1
        else:
            print(f"  [{branch_name}] 유효한 주주 없음")
            
    except Exception as e:
        print(f"  [{branch_name}] 오류: {e}")

print(f"\n완료: {total_updated}개 지점 업데이트")
