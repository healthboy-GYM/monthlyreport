/**
 * 열기 암호(암호화)가 걸린 Office 파일(xlsx 등) 감지 — 브라우저용.
 *
 * 원리:
 *  - 정상 .xlsx/.docx = ZIP 컨테이너 → 시작 바이트가 'PK'(0x50 0x4B)
 *  - 열기 암호가 걸리면 OOXML이 CFB(OLE2) 컨테이너로 감싸지며(시작 0xD0CF11E0),
 *    내부에 'EncryptedPackage' / 'EncryptionInfo' 스트림(이름은 UTF-16LE)이 생긴다.
 *  - 평범한 레거시 .xls도 CFB라서, CFB만으로 판정하면 오탐한다.
 *    따라서 '암호 표식' 문자열을 실제로 확인해 오탐을 피한다(= 열기 암호만 차단).
 */

const CFB_SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
// CFB 디렉터리는 파일 앞쪽에 있으므로 앞부분만 검사해도 충분하고 빠르다.
const SCAN_BYTES = 512 * 1024;

function hasUtf16Marker(buf: Uint8Array, marker: string): boolean {
  const pat = new Uint8Array(marker.length * 2);
  for (let i = 0; i < marker.length; i++) {
    pat[i * 2] = marker.charCodeAt(i) & 0xff;
    pat[i * 2 + 1] = 0;
  }
  const limit = Math.min(buf.length, SCAN_BYTES) - pat.length;
  outer: for (let i = 0; i <= limit; i++) {
    for (let j = 0; j < pat.length; j++) {
      if (buf[i + j] !== pat[j]) continue outer;
    }
    return true;
  }
  return false;
}

/** 바이트 버퍼가 '열기 암호'로 암호화된 Office 파일인지 판정 */
export function detectEncryptedOffice(buf: Uint8Array): boolean {
  if (buf.length < 8) return false;
  // PK(zip) = 정상 xlsx/docx → 암호 아님
  if (buf[0] === 0x50 && buf[1] === 0x4b) return false;
  // CFB 컨테이너가 아니면 열기-암호 OOXML 아님(레거시 .xls도 여기서 통과시키되 표식으로 재확인)
  for (let i = 0; i < 8; i++) {
    if (buf[i] !== CFB_SIGNATURE[i]) return false;
  }
  return hasUtf16Marker(buf, 'EncryptedPackage') || hasUtf16Marker(buf, 'EncryptionInfo');
}

/** File/Blob이 열기 암호가 걸린 Office 파일이면 true. 판정 불가/오류 시 false(차단하지 않음). */
export async function isEncryptedOfficeFile(file: Blob): Promise<boolean> {
  try {
    const slice = file.slice(0, SCAN_BYTES);
    const buf = new Uint8Array(await slice.arrayBuffer());
    return detectEncryptedOffice(buf);
  } catch {
    return false;
  }
}
