import { describe, expect, it } from 'vitest';
import { mondayOf, weeklyReports } from './report';
import type { DayLog, Review } from './types';

describe('mondayOf', () => {
  it('월요일 기준 주 시작 (연말 경계 포함)', () => {
    expect(mondayOf('2026-12-14')).toBe('2026-12-14'); // 월
    expect(mondayOf('2026-12-20')).toBe('2026-12-14'); // 일
    expect(mondayOf('2027-01-01')).toBe('2026-12-28'); // 금
  });
});

describe('weeklyReports', () => {
  const day = (date: string, p: Partial<DayLog>): DayLog => ({ date, minutes: 0, newCount: 0, reviewCount: 0, correctRate: 0, ...p });
  const rv = (itemId: string, added: string): Review => ({ itemId, added, due: added, ease: 2.5, intervalDays: 1, reps: 1, lapses: 0, lastGrade: 2 });

  it('주별 합계·가중 정답률·누적 학습 수', () => {
    const days = [
      day('2026-12-28', { minutes: 30, newCount: 10, reviewCount: 0, correctRate: 1, quizTotal: 10, quizCorrect: 7 }),
      day('2026-12-29', { minutes: 20.4, newCount: 0, reviewCount: 30, correctRate: 0.5 }),
      day('2027-01-04', { minutes: 15 }),
    ];
    const reviews = [rv('vocab:a', '2026-12-28'), rv('vocab:b', '2027-01-04'), rv('kana:あ', '2026-12-28')];
    const r = weeklyReports(days, reviews, '2027-01-05');
    expect(r.map((w) => w.start)).toEqual(['2027-01-04', '2026-12-28', '2026-12-21', '2026-12-14']);
    const w = r[1];
    expect(w.minutes).toBe(50);
    expect(w.dailyMinutes.slice(0, 2)).toEqual([30, 20]);
    expect(w.newCount).toBe(10);
    expect(w.reviewCount).toBe(30);
    expect(w.cardRate).toBeCloseTo((10 * 1 + 30 * 0.5) / 40);
    expect(w.quizRate).toBeCloseTo(0.7);
    expect(w.learned).toBe(1); // 가나 제외, 1/3까지
    expect(r[0].learned).toBe(2);
    expect(r[3].cardRate).toBeUndefined();
  });
});
