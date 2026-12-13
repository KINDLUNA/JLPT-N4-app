// 실전 모의고사: 일정(추천일), 영역 구성, 채점. 화면과 분리된 순수 로직
import { diffDays } from './date';
import type { Question, QType } from './quiz';

export interface Mock {
  id: string;
  n: number;
  date: string; // 추천일 (모두 일요일)
  title: string;
  levels: ('N5' | 'N4')[]; // 출제 범위 (학습 여부와 무관하게 그 레벨 전체)
}

export const MOCKS: Mock[] = [
  { id: 'm1', n: 1, date: '2027-01-31', title: 'N5 범위 점검', levels: ['N5'] },
  { id: 'm2', n: 2, date: '2027-03-14', title: 'N4 첫 실전', levels: ['N5', 'N4'] },
  { id: 'm3', n: 3, date: '2027-03-28', title: '실전 2차', levels: ['N5', 'N4'] },
  { id: 'm4', n: 4, date: '2027-04-04', title: '최종 점검', levels: ['N5', 'N4'] },
];

// 실제 N4(문자·어휘 25분 / 문법·독해 55분 / 청해 35분)를 휴대폰용으로 축소
export const SECTIONS: { name: string; types: QType[]; n: number; minutes: number }[] = [
  { name: '언어지식 (문자·어휘)', types: ['kanjiRead', 'kanjiWrite', 'context'], n: 15, minutes: 15 },
  { name: '언어지식 (문법)·독해', types: ['grammarBlank', 'order', 'reading'], n: 15, minutes: 25 },
  { name: '청해', types: ['listen'], n: 10, minutes: 10 },
];

// 앱 자체 합격 기준: 전체 70%(로드맵 목표) + 영역별 40% 이상(실제 시험의 과락 제도를 흉내)
export const PASS_TOTAL = 0.7;
export const PASS_SECTION = 0.4;
export const SOON_DAYS = 3;

export interface Attempt {
  date: string;
  sections: { c: number; t: number }[]; // 영역별 정답 수 / 문항 수 (청해를 못 하면 t=0)
  pct: number;
  pass: boolean;
}
export type MockResults = Record<string, Attempt[]>;

export function score(sections: Question[][], answers: (string | null)[][]): Attempt & { date: '' } {
  const per = sections.map((qs, s) => ({ c: qs.filter((q, i) => answers[s][i] === q.answer).length, t: qs.length }));
  const c = per.reduce((a, x) => a + x.c, 0);
  const t = per.reduce((a, x) => a + x.t, 0);
  const pct = t ? c / t : 0;
  return { date: '', sections: per, pct, pass: pct >= PASS_TOTAL && per.every((x) => !x.t || x.c / x.t >= PASS_SECTION) };
}

/** 오늘 화면 추천: 추천일이 지났는데 안 푼 회차 → due, 3일 안에 다가오는 회차 → soon */
export function mockAdvice(date: string, results: MockResults): { mock: Mock; status: 'due' | 'soon'; days: number } | undefined {
  const pending = MOCKS.filter((m) => !results[m.id]?.length);
  const due = pending.filter((m) => m.date <= date).at(-1); // 여러 회 밀렸으면 가장 최근 회차만
  if (due) return { mock: due, status: 'due', days: 0 };
  const next = pending.find((m) => m.date > date);
  const days = next ? diffDays(date, next.date) : Infinity;
  return next && days <= SOON_DAYS ? { mock: next, status: 'soon', days } : undefined;
}
