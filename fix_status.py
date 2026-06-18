# Firebase Admin SDK로 2026-05 전체 제출 문서 status 업데이트
# 실행 전: pip install firebase-admin --break-system-packages

import subprocess
import sys

subprocess.check_call([sys.executable, '-m', 'pip', 'install', 'firebase-admin', '--break-system-packages', '-q'])

import firebase_admin
from firebase_admin import credentials, firestore
from datetime import datetime, timezone, timedelta
import base64
import json

# Secret에서 서비스 계정 키 가져오기
result = subprocess.run([
    r'C:\Users\Healthboygym\AppData\Local\Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd',
    'secrets', 'versions', 'access', 'latest',
    '--secret=GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY',
    '--project=healthboy-branches'
], capture_output=True, text=True)

sa_key = json.loads(base64.b64decode(result.stdout.strip()).decode('utf-8'))

cred = credentials.Certificate(sa_key)
firebase_admin.initialize_app(cred, {'projectId': 'healthboy-branches'})

db = firestore.client()

# 2026-05 전체 제출 문서 조회
docs = db.collection('submissions').document('2026-05').collection('data').stream()

KST = timezone(timedelta(hours=9))
deadline = datetime(2026, 5, 17, 23, 59, 0, tzinfo=KST)
now = datetime.now(KST)

updated = 0
for doc in docs:
    data = doc.to_dict()
    if data.get('locked') == True and data.get('status') != '완료':
        locked_at = data.get('lockedAt')
        if locked_at:
            if hasattr(locked_at, 'timestamp'):
                locked_dt = datetime.fromtimestamp(locked_at.timestamp(), tz=KST)
            else:
                locked_dt = now
            deadline_status = '기한내' if locked_dt <= deadline else '지각'
        else:
            deadline_status = '지각'
        
        doc.reference.update({
            'status': '완료',
            'deadlineStatus': deadline_status,
        })
        print(f"업데이트: {data.get('branchName')} → 완료 / {deadline_status}")
        updated += 1

print(f"\n총 {updated}개 지점 업데이트 완료")
