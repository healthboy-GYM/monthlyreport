import { FileType } from './types';

export interface GuideInfo {
  text: string;
  images: string[];
}

export const guides: Record<FileType, GuideInfo> = {
  '사업자·예비비 계좌 거래내역': {
    text: `안내: KB국민은행 기업뱅킹 → 조회/이체 → 거래내역조회 →
      사업용 계좌 선택 → 해당 월 조회 → 엑셀 저장 후 제출`,
    images: [
      '/guides/guide_01_거래내역_조회방법.png',
      '/guides/guide_01_거래내역_엑셀저장.png',
    ],
  },
  '급여대장': {
    text: `안내: 지점 총페이롤 + 개인페이롤 + 지점 급여 리스트
      3가지를 하나의 파일로 제출`,
    images: [
      '/guides/guide_02_급여대장_파일목록.png',
      '/guides/guide_02_급여대장_양식.png',
      '/guides/guide_02_급여대장_개인페이롤.png',
    ],
  },
  '업무일지': {
    text: `안내: 제공된 양식 사용. PT정산/FC매출/환불 현황 포함`,
    images: ['/guides/guide_03_업무일지_양식.png'],
  },
  '지출내역서': {
    text: `안내:
• 기간: 전월 16일 ~ 당월 15일
• 대분류/소분류는 양식 과목명 그대로 작성 (자동수식)
• 예금주명, 지출수단(계좌/카드/현금), 변동/고정 구분 기재
• 세금계산서·현금영수증 발행 여부 기재`,
    images: [
      '/guides/guide_04_지출내역서_전체.png',
      '/guides/guide_04_지출내역서_계정과목명세.png',
      '/guides/guide_04_지출내역서_통장잔액.png',
      '/guides/guide_04_지출내역서_기구분납.png',
      '/guides/guide_04_지출내역서_고정지출확인.png',
    ],
  },
  '환불 리스트': {
    text: `안내: 당월 환불 내역 작성
      파일명: YY년MM월 ㅇㅇ점 환불리스트.xlsx`,
    images: [],
  },
  '미수금 관리 내역': {
    text: `안내:
• PT/FC 미수금 누적 작성 (삭제 금지)
• 완납 회원은 변경&완납 영역으로 이동 후 원본 삭제
• 파일명: YY년MM월 ㅇㅇ점 미수금 관리.xlsx`,
    images: [
      '/guides/guide_06_미수금_PT계약금현황.png',
      '/guides/guide_06_미수금_PT완납처리.png',
      '/guides/guide_06_미수금_FC계약금현황.png',
    ],
  },
  '정산표': {
    text: `안내: 월별 최종 정산 내역
      파일명: YY년MM월 ㅇㅇ점 정산표.xlsx`,
    images: ['/guides/guide_07_정산표_투자수익.png'],
  },
};
