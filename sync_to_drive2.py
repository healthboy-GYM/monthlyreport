import subprocess, sys, json, base64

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
ROOT_FOLDER_ID = '0AEsNktlSvzjSUk9PVA'
PROJECT_ID = 'healthboy-branches'
BUCKET_NAME = f'{PROJECT_ID}.firebasestorage.app'

result = subprocess.run([
    r'C:\Users\Healthboygym\AppData\Local\Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd',
    'secrets', 'versions', 'access', 'latest',
    '--secret=GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY',
    '--project=healthboy-branches'
], capture_output=True, text=True)

sa_key = json.loads(base64.b64decode(result.stdout.strip()).decode('utf-8'))

# Firebase 초기화 - asia-east2 데이터베이스 위치 지정
cred = credentials.Certificate(sa_key)
firebase_admin.initialize_app(cred, {
    'projectId': PROJECT_ID,
    'storageBucket': BUCKET_NAME,
    'databaseURL': f'https://{PROJECT_ID}.firebaseio.com'
})

db = firestore.client(database_id='(default)')

bucket = storage.bucket()

drive_creds = service_account.Credentials.from_service_account_info(
    sa_key,
    scopes=['https://www.googleapis.com/auth/drive']
)
drive = build('drive', 'v3', credentials=drive_creds)

def get_or_create_folder(name, parent_id):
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

year_folder_id = get_or_create_folder('2026', ROOT_FOLDER_ID)
month_folder_id = get_or_create_folder(MONTH, year_folder_id)
accounting_folder_id = get_or_create_folder('\ud68c\uacc4\uc790\ub8cc', month_folder_id)
print(f"기본 폴더 구조 생성 완료")

# Firestore 조회 - 타임아웃 설정
from google.api_core import retry
docs = list(db.collection('submissions').document(MONTH).collection('data').get())
print(f"총 {len(docs)}개 지점 발견")

for doc in docs:
    data = doc.to_dict()
    branch_name = data.get('branchName', doc.id)
    files_data = data.get('files', {})
    
    print(f"\n처리 중: {branch_name}")
    branch_folder_id = get_or_create_folder(branch_name, accounting_folder_id)
    
    update_data = {}
    
    for file_type, category in files_data.items():
        if not category or not isinstance(category, dict):
            continue
        files_list = category.get('files', [])
        if not files_list:
            continue
        
        type_folder_id = get_or_create_folder(file_type, branch_folder_id)
        updated_files = []
        
        for file_entry in files_list:
            filename = file_entry.get('filename', '')
            drive_url = file_entry.get('driveUrl', '')
            
            if drive_url:
                print(f"  건너뜀: {filename}")
                updated_files.append(file_entry)
                continue
            
            storage_path = f"submissions/{MONTH}/{doc.id}/{file_type}/{filename}"
            
            try:
                blob = bucket.blob(storage_path)
                file_bytes = blob.download_as_bytes()
                
                clean_name = filename.split('_', 1)[1] if '_' in filename else filename
                
                media = MediaIoBaseUpload(
                    io.BytesIO(file_bytes),
                    mimetype='application/octet-stream',
                    resumable=True
                )
                
                uploaded = drive.files().create(
                    body={'name': clean_name, 'parents': [type_folder_id]},
                    media_body=media,
                    supportsAllDrives=True,
                    fields='id, webViewLink'
                ).execute()
                
                updated_entry = {
                    **file_entry,
                    'driveUrl': uploaded.get('webViewLink', ''),
                    'driveFileId': uploaded.get('id', '')
                }
                updated_files.append(updated_entry)
                print(f"  \u2713 완료: {filename}")
                
            except Exception as e:
                print(f"  \u2717 실패: {filename} - {e}")
                updated_files.append(file_entry)
        
        update_data[f'files.{file_type}.files'] = updated_files
    
    if update_data:
        doc.reference.update(update_data)
        print(f"  Firestore 업데이트: {branch_name}")

print("\n전체 동기화 완료!")
