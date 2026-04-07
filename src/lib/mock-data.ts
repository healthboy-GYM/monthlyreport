import { Branch, Submission, fileTypes, SubmissionStatus } from "./types";
import { format } from 'date-fns';

const regions = ["서울", "경기", "인천", "부산", "대구", "광주", "대전", "울산", "세종", "강원", "충북", "충남", "전북", "전남", "경북", "경남", "제주"];
const branchNames = [
  "강남본점", "홍대입구점", "부산서면점", "대구동성로점", "인천부평점", "광주상무점",
  "대전둔산점", "울산삼산점", "수원인계점", "성남판교점", "용인죽전점", "고양일산점",
  "청주흥덕점", "천안불당점", "전주효자점", "포항중앙점", "창원상남점", "제주시청점"
];

function getRandomItem<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function createMockBranches(): Branch[] {
  const branches: Branch[] = [];
  for (let i = 0; i < branchNames.length; i++) {
    const name = branchNames[i];
    branches.push({
      id: `branch-${i + 1}`,
      uid: `mock-uid-${i+1}`,
      name,
      email: `${name.replace('점','').toLowerCase()}@healthboy.com`,
      phone: `010-1234-${String(5678 + i).padStart(4, '0')}`,
      region: getRandomItem(regions),
      role: "branch",
      aliases: name.replace('본점', '').replace('입구', '').replace('점', ''),
      createdAt: new Date().toISOString(),
    });
  }
  return branches;
}

export const mockBranches: Branch[] = createMockBranches();

export function createMockSubmissions(month: string, branches: Branch[]): Submission[] {
  const submissions: Submission[] = [];

  branches.forEach(branch => {
    const randomState = Math.random();
    let status: SubmissionStatus;
    let filesUploadedCount: number;

    if (randomState < 0.6) {
      status = "완료";
      filesUploadedCount = 5;
    } else if (randomState < 0.9) {
      status = "부분제출";
      filesUploadedCount = Math.floor(Math.random() * 4) + 1; // 1 to 4
    } else {
      status = "미제출";
      filesUploadedCount = 0;
    }

    const files: any = {};
    const shuffledFileTypes = [...fileTypes].sort(() => Math.random() - 0.5);

    shuffledFileTypes.forEach((type, index) => {
      if (index < filesUploadedCount) {
        files[type] = {
          uploaded: true,
          filename: `${type}_${branch.name}_${month}.xlsx`,
          url: "https://example.com/mock-file.xlsx",
          uploadedAt: new Date().toISOString(),
        };
      } else {
        files[type] = {
          uploaded: false,
          filename: null,
          url: null,
          uploadedAt: null,
        };
      }
    });

    submissions.push({
      id: `sub-${branch.id}-${month}`,
      branchId: branch.id,
      branchName: branch.name,
      status,
      submittedAt: status === "완료" ? new Date().toISOString() : null,
      updatedAt: new Date().toISOString(),
      files,
      month: month,
      userId: branch.uid,
    });
  });

  return submissions;
}


export const getMonthsForSelector = () => {
    const months = [];
    let date = new Date();
    for(let i=0; i<6; i++) {
        months.push({
            value: format(date, 'yyyy-MM'),
            label: format(date, 'yyyy년 MM월')
        });
        date.setMonth(date.getMonth() - 1);
    }
    return months;
}
