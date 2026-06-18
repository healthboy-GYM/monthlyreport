import subprocess, sys, json, base64

subprocess.check_call([sys.executable, '-m', 'pip', 'install',
    'firebase-admin', 'openpyxl', 'xlrd',
    '--break-system-packages', '-q'])

import firebase_admin
from firebase_admin import credentials, firestore, storage
import openpyxl
import io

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

docs = list(db.collection('submissions').document(MONTH).collection('data').get())
print(f"총 {len(docs)}개 지점")

total_updated = 0

for doc in docs:
    data = doc.to_dict()
    branch_name = data.get('branchName', doc.id)
    files_data = data.get('files', {})
    
    settlement_category = files_data.get('\uc815\uc0b0\ud45c', {})
    settlement_files = settlement_category.get('files', [])
    
    if not settlement_files:
        print(f"  [{branch_name}] 정산표 없음 - 건너뜀")
        continue
    
    # 첫 번째 정산표 파일 사용
    settlement_file = settlement_files[0]
    filename = settlement_file.get('filename', '')
    
    if not filename.endswith('.xlsx') and not filename.endswith('.xls'):
        print(f"  [{branch_name}] 엑셀 파일 아님: {filename}")
        continue
    
    storage_path = f"submissions/{MONTH}/{doc.id}/\uc815\uc0b0\ud45c/{filename}"
    
    try:
        blob = bucket.blob(storage_path)
        file_bytes = blob.download_as_bytes()
        
        wb = openpyxl.load_workbook(io.BytesIO(file_bytes), data_only=True)
        ws = wb.active
        
        shareholders = []
        for row in range(14, 31):
            # K열 또는 L열에서 주주명 읽기
            k_val = ws[f'K{row}'].value
            l_val = ws[f'L{row}'].value
            n_val = ws[f'N{row}'].value
            
            name = k_val or l_val
            if not name:
                break
            
            name = str(name).strip()
            amount = float(n_val) if n_val else 0
            
            if name:
                shareholders.append({'name': name, 'amount': amount})
        
        if shareholders:
            doc.reference.update({'shareholders': shareholders})
            print(f"  [{branch_name}] 주주 {len(shareholders)}명 저장: {[s['name'] for s in shareholders]}")
            total_updated += 1
        else:
            print(f"  [{branch_name}] 주주 데이터 없음")
            
    except Exception as e:
        print(f"  [{branch_name}] 오류: {e}")

print(f"\n완료: {total_updated}개 지점 업데이트")
