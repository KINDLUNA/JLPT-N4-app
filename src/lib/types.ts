export type CardKind = 'kana' | 'vocab' | 'kanji' | 'grammar';

export interface Example {
  ja: string;
  ko: string;
  chunks?: string[]; // 문법 예문: 문장 배열(★) 문제용 덩어리
  target?: string; // 문법 예문: 빈칸이 될 부분
  distractors?: string[]; // 문법 예문: 직접 지정한 오답
}

/** 정적 콘텐츠 (빌드에 포함) */
export interface Item {
  id: string; // 'vocab:食べる'
  kind: CardKind;
  level: 'N5' | 'N4';
  stage: 1 | 2 | 3;
  order: number;
  front: string;
  reading?: string;
  meaningKo: string;
  examples?: Example[];
  emoji?: string; // 어휘 카드 뒷면 그림
  tags?: string[];
}

/** 사용자 진행 (IndexedDB) */
export interface Review {
  itemId: string;
  ease: number;
  intervalDays: number;
  due: string; // YYYY-MM-DD
  reps: number;
  lapses: number;
  lastGrade: 0 | 1 | 2 | 3;
  added: string; // 처음 학습한 날 (할당량·주간 리포트용)
}

export interface DayLog {
  date: string; // YYYY-MM-DD
  minutes: number;
  newCount: number;
  reviewCount: number;
  correctRate: number; // 카드 평가 정답률(좋음 이상)
  quizTotal?: number;
  quizCorrect?: number;
}
