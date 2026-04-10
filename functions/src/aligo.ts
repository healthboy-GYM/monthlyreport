const KAKAO_API_URL = 'https://kakaoapi.aligo.in/akv10/alimtalk/send/';
const SENDER_KEY    = '92cff3835512079a571c2f6bf5cabc9c0eb9389f';

interface AlimtalkParams {
  receiver:  string;   // 수신번호
  tplCode:   string;   // 템플릿 코드
  subject:   string;   // 알림톡 제목
  message:   string;   // 알림톡 내용 (템플릿과 동일하게)
  failMsg?:  string;   // 카카오 실패 시 대체 SMS 내용
}

export async function sendAlimtalk(params: AlimtalkParams): Promise<void> {
  const formData = new URLSearchParams();
  formData.append('apikey',      process.env.ALIGO_API_KEY!);
  formData.append('user_id',     process.env.ALIGO_USER_ID!);
  formData.append('senderkey',   SENDER_KEY);
  formData.append('tpl_code',    params.tplCode);
  formData.append('sender',      process.env.ALIGO_SENDER_PHONE!);
  formData.append('receiver_1',  params.receiver);
  formData.append('recvname_1',  '');
  formData.append('subject_1',   params.subject);
  formData.append('message_1',   params.message);

  // 카카오톡 미설치 또는 실패 시 SMS 대체 발송
  if (params.failMsg) {
    formData.append('failover',   'Y');
    formData.append('fsubject_1', params.subject);
    formData.append('fmessage_1', params.failMsg);
  }

  formData.append('testMode', 'N');  // 테스트: Y, 실제: N

  const res = await fetch(KAKAO_API_URL, {
    method: 'POST',
    body: formData,
  });

  const result = await res.json();
  if (result.code !== 0) {
    console.error(`Alimtalk Error Response:`, result);
    throw new Error(`알림톡 발송 실패: ${result.message}`);
  }
  console.log(`알림톡 발송 완료: ${params.receiver} / ${params.tplCode}`);
}

// 일괄 발송 (최대 500명)
export async function sendAlimtalkBulk(
  receivers: Array<{ phone: string; name: string; message: string }>,
  tplCode: string,
  subject: string,
  failMsg?: string
): Promise<void> {
    if (receivers.length === 0) return;

    const formData = new URLSearchParams();
    formData.append('apikey',    process.env.ALIGO_API_KEY!);
    formData.append('user_id',    process.env.ALIGO_USER_ID!);
    formData.append('senderkey', SENDER_KEY);
    formData.append('tpl_code',  tplCode);
    formData.append('sender',    process.env.ALIGO_SENDER_PHONE!);

    receivers.forEach((r, i) => {
        const n = i + 1;
        formData.append(`receiver_${n}`, r.phone);
        formData.append(`recvname_${n}`, r.name);
        formData.append(`subject_${n}`,  subject);
        formData.append(`message_${n}`,  r.message);
        if (failMsg) {
        formData.append(`fsubject_${n}`, subject);
        formData.append(`fmessage_${n}`, failMsg || r.message);
        }
    });

    if (failMsg) formData.append('failover', 'Y');
    formData.append('testMode', 'N');

    const res = await fetch(KAKAO_API_URL, { method: 'POST', body: formData });
    const result = await res.json();
    console.log(`알림톡 일괄 발송: ${receivers.length}명 / code: ${result.code}`);
    if (result.code !== 0) {
        console.error(`Alimtalk Bulk Error Response:`, result);
        throw new Error(`알림톡 일괄 발송 실패: ${result.message}`);
    }
}
