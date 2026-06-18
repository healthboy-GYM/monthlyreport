# Storage에 있는 2026-05 파일들을 Google Drive로 일괄 동기화
# 실행: python3 sync_to_drive.py

import subprocess, sys, json, base64
import time

subprocess.check_call([sys.executable, '-m', 'pip', 'install', 
    'firebase-admin', 'google-api-python-client', 'google-auth', 
    '--break-system-packages', '-q'])

import firebase_admin
from firebase_admin import credentials, firestore, storage
from googleapiclient.discovery import build
from googleapiclient.http import MediaIoBaseUpload
from google.oauth2 import service_account
import io

MONTH = '2026-05'
ROOT_FOLDER_ID = '0AEsNktlSvzjSUk9PVA' # 이전 정상 작동했던 ID로 원복
PROJECT_ID = 'healthboy-branches'
BUCKET_NAME = f'{PROJECT_ID}.firebasestorage.app'

# Secret에서 서비스 계정 키 가져오기
result = subprocess.run([
    r'C:\Users\Healthboygym\AppData\Local\Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd',
    'secrets', 'versions', 'access', 'latest',
    '--secret=GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY',
    '--project=healthboy-branches'
], capture_output=True, text=True)

sa_key = json.loads(base64.b64decode(result.stdout.strip()).decode('utf-8'))

# Firebase 초기화
if not firebase_admin._apps:
    cred = credentials.Certificate(sa_key)
    firebase_admin.initialize_app(cred, {
        'projectId': PROJECT_ID,
        'storageBucket': BUCKET_NAME
    })

db = firestore.client()
bucket = storage.bucket()

# Google Drive 초기화
drive_creds = service_account.Credentials.from_service_account_info(
    sa_key,
    scopes=['https://www.googleapis.com/auth/drive']
)
drive = build('drive', 'v3', credentials=drive_creds, cache_discovery=False)

def get_or_create_folder(name, parent_id):
    # 기존 폴더 검색
    query = f"name='{name}' and '{parent_id}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false"
    results = drive.files().list(
        q=query,
        supportsAllDrives=True,
        includeItemsFromAllDrives=True,
        fields='files(id, name)'
    ).execute()
    files = results.get('files', [])
    if files:
        return files[0]['id']
    # 없으면 생성
    folder = drive.files().create(
        body={
            'name': name,
            'mimeType': 'application/vnd.google-apps.folder',
            'parents': [parent_id]
        },
        supportsAllDrives=True,
        fields='id'
    ).execute()
    print(f"  폴더 생성: {name}")
    return folder['id']

# 연도/월 폴더 생성
year_folder_id = get_or_create_folder('2026', ROOT_FOLDER_ID)
month_folder_id = get_or_create_folder(MONTH, year_folder_id)
accounting_folder_id = get_or_create_folder('회계자료', month_folder_id)

print(f"기본 폴더 구조 생성 완료")

# 파일 필수조건 정의 (isComplete 판단용)
file_reqs = {
  '사업자·예비비 계좌 거래내역': {'type': 'min', 'value': 2},
  '급여대장': {'type': 'exact', 'value': 3},
  '업무일지': {'type': 'exact', 'value': 1},
  '지출내역서': {'type': 'exact', 'value': 1},
  '환불 리스트': {'type': 'exact', 'value': 1},
  '미수금 관리 내역': {'type': 'exact', 'value': 1},
  '정산표': {'type': 'exact', 'value': 1},
}

def check_req(file_type, count):
    req = file_reqs.get(file_type)
    if not req: return False
    if req['type'] == 'min': return count >= req['value']
    return count == req['value']

# Firestore에서 2026-05 제출 데이터 조회
# Stream timeout 방지 위해 리스트로 미리 변환
docs_stream = db.collection('submissions').document(MONTH).collection('data').stream()
docs = list(docs_stream) 

for doc in docs:
    data = doc.to_dict()
    branch_name = data.get('branchName', doc.id)
    files_data = data.get('files', {})
    
    # 이미 완료된 지점은 건너뛰기 여부 체크 (최적화)
    if data.get('status') == '완료' and all(files_data.get(ft, {}).get('isComplete', False) for ft in file_reqs.keys()):
        all_drive_url_exist = True
        for cat in files_data.values():
            if not all(f.get('driveUrl') for f in cat.get('files', [])):
                all_drive_url_exist = False
                break
        if all_drive_url_exist:
            print(f"\n건너뜀 (이미 완벽히 처리됨): {branch_name}")
            continue

    print(f"\n처리 중: {branch_name}")
    
    # 지점 폴더 생성
    branch_folder_id = get_or_create_folder(branch_name, accounting_folder_id)
    
    updated_files = {}
    
    for file_type, category in files_data.items():
        if not category or not isinstance(category, dict):
            continue
        files_list = category.get('files', [])
        if not files_list:
            continue
        
        # 파일 타입 폴더 생성
        type_folder_id = get_or_create_folder(file_type, branch_folder_id)
        
        # 복사본 생성
        updated_files[file_type] = {'files': list(files_list)}
        
        for i, file_entry in enumerate(files_list):
            filename = file_entry.get('filename', '')
            storage_url = file_entry.get('storageUrl', '')
            drive_url = file_entry.get('driveUrl', '')
            
            if drive_url:
                print(f"  건너뜀 (이미 Drive에 있음): {filename}")
                continue
            
            # Storage에서 파일 경로 추출
            storage_path = f"submissions/{MONTH}/{doc.id}/{file_type}/{filename}"
            
            try:
                # Storage에서 파일 다운로드
                blob = bucket.blob(storage_path)
                if not blob.exists():
                    print(f"  ✗ 실패: Storage에 파일이 존재하지 않음 - {storage_path}")
                    continue
                    
                file_bytes = blob.download_as_bytes()
                
                # Drive에 업로드
                clean_name = filename.split('_', 1)[1] if '_' in filename else filename
                file_metadata = {
                    'name': clean_name,
                    'parents': [type_folder_id]
                }
                
                media = MediaIoBaseUpload(
                    io.BytesIO(file_bytes),
                    mimetype='application/octet-stream',
                    resumable=True
                )
                
                uploaded = drive.files().create(
                    body=file_metadata,
                    media_body=media,
                    supportsAllDrives=True,
                    fields='id, webViewLink'
                ).execute()
                
                # drive_url 추가
                updated_files[file_type]['files'][i]['driveUrl'] = uploaded.get('webViewLink', '')
                updated_files[file_type]['files'][i]['driveFileId'] = uploaded.get('id', '')
                
                print(f"  [OK] 업로드 완료: {clean_name}")
                
            except Exception as e:
                print(f"  [FAIL] 실패: {filename} - {e}")
    
    # Firestore 업데이트 (isComplete, status 등 전부 교정)
    update_data = {}
    all_complete = True
    some_complete = False
    
    for ft in file_reqs.keys():
        # 업데이트된 파일 목록이 있으면 사용, 없으면 기존 목록 사용
        if ft in updated_files:
            file_array = updated_files[ft]['files']
            update_data[f'files.{ft}.files'] = file_array
        else:
            file_array = files_data.get(ft, {}).get('files', [])
            
        is_complete = check_req(ft, len(file_array))
        update_data[f'files.{ft}.isComplete'] = is_complete
        
        if is_complete:
            some_complete = True
        else:
            all_complete = False
            
    new_status = '완료' if all_complete else ('부분제출' if some_complete else '미제출')
    update_data['status'] = new_status
    
    # 최초 제출일이 없는 경우만 저장
    if new_status == '완료' and not data.get('submittedAt'):
        update_data['submittedAt'] = firestore.SERVER_TIMESTAMP

    if update_data:
        try:
            doc.reference.update(update_data)
            print(f"  Firestore 업데이트 완료: {branch_name} (상태: {new_status})")
        except Exception as e:
            print(f"  Firestore 업데이트 실패: {branch_name} - {e}")

print("\n\n전체 동기화 완료!")
