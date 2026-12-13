import { addDays, diffDays } from './date';
import { expected, KINDS, START } from './plan';
import type { DayLog, Review } from './types';

export interface WeekReport {
  start: string; // 월요일
  end: string; // 일요일
  dailyMinutes: number[]; // 월~일
  minutes: number;
  newCount: number;
  reviewCount: number;
  cardRate?: number; // 카드 정답률(좋음 이상)
  quizRate?: number;
  learned: number; // 주말(또는 오늘)까지 누적 학습 카드
  planned: number; // 같은 시점 계획 누적
}

/** 그 날짜가 속한 주의 월요일 */
export function mondayOf(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const dow = (new Date(y, m - 1, d).getDay() + 6) % 7; // 월=0
  return addDays(date, -dow);
}

/** 시작 주부터 이번 주까지 주간 리포트 (최신 주가 앞) */
export function weeklyReports(days: DayLog[], reviews: Review[], today: string): WeekReport[] {
  const byDate = new Map(days.map((d) => [d.date, d]));
  const srs = reviews.filter((r) => !r.itemId.startsWith('kana:'));
  const out: WeekReport[] = [];
  for (let start = mondayOf(START); start <= today; start = addDays(start, 7)) {
    const end = addDays(start, 6);
    const logs = Array.from({ length: 7 }, (_, i) => byDate.get(addDays(start, i)));
    const sum = (f: (d: DayLog) => number) => logs.reduce((a, d) => a + (d ? f(d) : 0), 0);
    const cards = sum((d) => d.newCount + d.reviewCount);
    const quiz = sum((d) => d.quizTotal ?? 0);
    const until = end < today ? end : today;
    out.push({
      start,
      end,
      dailyMinutes: logs.map((d) => Math.round(d?.minutes ?? 0)),
      minutes: Math.round(sum((d) => d.minutes)),
      newCount: sum((d) => d.newCount),
      reviewCount: sum((d) => d.reviewCount),
      cardRate: cards ? sum((d) => d.correctRate * (d.newCount + d.reviewCount)) / cards : undefined,
      quizRate: quiz ? sum((d) => d.quizCorrect ?? 0) / quiz : undefined,
      learned: srs.filter((r) => r.added <= until).length,
      planned: KINDS.reduce((a, k) => a + expected(k, until), 0),
    });
  }
  return out.reverse();
}

export const weekLabel = (w: WeekReport) => `${w.start.slice(5).replace('-', '/')} ~ ${w.end.slice(5).replace('-', '/')} (${Math.floor(diffDays(mondayOf(START), w.start) / 7) + 1}주차)`;
