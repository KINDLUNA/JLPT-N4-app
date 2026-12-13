import { describe, expect, it } from 'vitest';
import { BADGES, computeStats } from './badges';
import type { DayLog, Review } from './types';

const rv = (itemId: string): Review => ({ itemId, added: '2027-01-01', due: '2027-01-02', ease: 2.5, intervalDays: 1, reps: 1, lapses: 0, lastGrade: 2 });
const day = (date: string, minutes: number): DayLog => ({ date, minutes, newCount: 0, reviewCount: 0, correctRate: 0 });
const earned = (s: ReturnType<typeof computeStats>) => BADGES.filter((b) => b.value(s) >= b.goal).map((b) => b.id);

describe('computeStats / 배지 판정', () => {
  it('빈 기록이면 배지 없음', () => {
    expect(earned(computeStats({ reviews: [], days: [], kana: {}, flags: [], rest: new Set(), date: '2027-01-10' }))).toEqual([]);
  });

  it('학습 수·연속·시간·순간 기록', () => {
    const reviews = [...Array.from({ length: 100 }, (_, i) => rv(`vocab:${i}`)), rv('kanji:一'), rv('kana:あ')];
    const days = [day('2027-01-08', 300), day('2027-01-09', 200), day('2027-01-10', 150)];
    const s = computeStats({ reviews, days, kana: {}, flags: ['perfect'], rest: new Set(), date: '2027-01-10' });
    expect(s).toMatchObject({ vocab: 100, kanji: 1, streak: 3, studyDays: 3, hours: 10 });
    expect(earned(s)).toEqual(['first', 'v100', 's3', 'h10', 'perfect']);
  });

  it('가나는 3번 이상 풀고 80% 이상인 글자만 셈', () => {
    const kana = { あ: { c: 3, w: 0 }, い: { c: 1, w: 0 }, う: { c: 4, w: 2 }, ア: { c: 9, w: 1 } };
    const s = computeStats({ reviews: [], days: [], kana, flags: [], rest: new Set(), date: '2027-01-10' });
    expect(s.hiragana).toBe(1);
    expect(s.katakana).toBe(1);
  });

  it('배지 id 중복 없음', () => expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length));
});
