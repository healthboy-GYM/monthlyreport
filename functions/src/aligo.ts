import * as functions from 'firebase-functions/v2';

export async function sendSms(receiver: string, msg: string): Promise<any> {
  const formData = new URLSearchParams();
  formData.append('key',          process.env.ALIGO_API_KEY!);
  formData.append('user_id',      process.env.ALIGO_USER_ID!);
  formData.append('sender',       process.env.ALIGO_SENDER_PHONE!);
  formData.append('receiver',     receiver);
  formData.append('msg',          msg);
  formData.append('msg_type',     msg.length > 90 ? 'LMS' : 'SMS');
  formData.append('testmode_yn',  'N'); // 테스트: Y, 실제: N

  try {
    const res = await fetch('https://apis.aligo.in/send/', {
      method: 'POST',
      body: formData,
    });
    const result = await res.json();
    if (result.result_code !== '1') {
      console.error(`Aligo Error Response:`, result);
      throw new functions.https.HttpsError('internal', `알리고 SMS 발송 오류: ${result.message}`);
    }
    console.log(`SMS sent successfully to ${receiver}. Result:`, result);
    return result;
  } catch (error) {
    console.error(`Failed to send SMS to ${receiver}:`, error);
    // Don't rethrow as it might stop a bulk operation. The error is already logged.
    throw error;
  }
}

export async function sendSmsBulk(
  receivers: string[],
  msg: string
): Promise<void> {
  if(receivers.length === 0) return;
  
  const formData = new URLSearchParams();
  formData.append('key',         process.env.ALIGO_API_KEY!);
  formData.append('user_id',     process.env.ALIGO_USER_ID!);
  formData.append('sender',      process.env.ALIGO_SENDER_PHONE!);
  formData.append('receiver',    receivers.join(','));
  formData.append('msg',         msg);
  formData.append('msg_type',    msg.length > 90 ? 'LMS' : 'SMS');
  formData.append('testmode_yn', 'N');

  try {
    const res = await fetch('https://apis.aligo.in/send/', {
      method: 'POST',
      body: formData,
    });
    const result = await res.json();
    if (result.result_code !== '1') {
      console.error(`Aligo Bulk SMS Error:`, result);
      throw new functions.https.HttpsError('internal', `알리고 대량 발송 오류: ${result.message}`);
    }
    console.log(`Bulk SMS sent successfully to ${receivers.length} receivers. Result:`, result);
  } catch (error) {
     console.error(`Failed to send bulk SMS:`, error);
  }
}
