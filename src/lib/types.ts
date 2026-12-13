export type CardKind = 'kana' | 'vocab' | 'kanji' | 'grammar';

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
  examples?: { ja: string; ko: string }[];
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
  correctRate: number;
}
