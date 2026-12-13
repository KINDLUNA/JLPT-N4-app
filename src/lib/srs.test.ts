import { describe, expect, it } from 'vitest';
import { buildQueue, grade, MIN_EASE, weakCards } from './srs';
import { addDays, diffDays } from './date';
import type { Item, Review } from './types';

const T = '2026-12-14';

describe('grade', () => {
  it('새 카드: 다시=오늘, 좋음=1일, 쉬움=3일', () => {
    expect(grade('a', undefined, 0, T).due).toBe(T);
    expect(grade('a', undefined, 2, T).due).toBe('2026-12-15');
    expect(grade('a', undefined, 3, T).due).toBe('2026-12-17');
    expect(grade('a', grade('a', undefined, 2, T), 2, '2026-12-15').added).toBe(T);
  });

  it('좋음 반복 시 간격이 계속 늘어난다 (1 → 3 → 8 …)', () => {
    let r: Review | undefined;
    let day = T;
    const intervals: number[] = [];
    for (let i = 0; i < 5; i++) {
      r = grade('a', r, 2, day);
      intervals.push(r.intervalDays);
      day = r.due;
    }
    expect(intervals.slice(0, 3)).toEqual([1, 3, 8]);
    for (let i = 1; i < intervals.length; i++) expect(intervals[i]).toBeGreaterThan(intervals[i - 1]);
  });

  it('다시: reps 초기화, lapses 증가(학습된 카드만), EF 하한 유지', () => {
    let r = grade('a', undefined, 0, T);
    expect(r.lapses).toBe(0);
    r = grade('a', grade('a', grade('a', undefined, 2, T), 2, T), 0, T);
    expect(r.reps).toBe(0);
    expect(r.lapses).toBe(1);
    for (let i = 0; i < 20; i++) r = grade('a', r, 0, T);
    expect(r.ease).toBe(MIN_EASE);
  });

  it('어려움도 간격은 줄지 않는다', () => {
    const r: Review = { itemId: 'a', ease: 1.3, intervalDays: 10, due: T, reps: 4, lapses: 0, lastGrade: 2, added: T };
    expect(grade('a', r, 1, T).intervalDays).toBeGreaterThan(10);
  });
});

describe('date', () => {
  it('월·연·윤년 경계', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(diffDays('2026-12-14', '2027-04-10')).toBe(117);
  });
});

describe('buildQueue', () => {
  const item = (id: string, stage: 1 | 2 | 3, order: number): Item => ({ id, kind: 'vocab', level: 'N5', stage, order, front: id, meaningKo: id });
  const items = [item('n2', 2, 0), item('n1', 1, 5), item('d1', 1, 0), item('d2', 1, 1), item('later', 1, 2)];
  const rv = (itemId: string, due: string): Review => ({ itemId, ease: 2.5, intervalDays: 1, due, reps: 1, lapses: 0, lastGrade: 2, added: T });
  const reviews = new Map([['d1', rv('d1', T)], ['d2', rv('d2', '2026-12-10')], ['later', rv('later', '2026-12-20')]]);

  it('밀린 복습 먼저(오래된 순), 미래 카드 제외, 신규는 단계 순서로 상한까지', () => {
    expect(buildQueue(items, reviews, T, { vocab: 1 }).map((i) => i.id)).toEqual(['d2', 'd1', 'n1']);
    expect(buildQueue(items, reviews, T, { vocab: 0, kanji: 5 }).map((i) => i.id)).toEqual(['d2', 'd1']);
  });
  it('자주 틀린 카드가 먼저, reviewLimit장까지만', () => {
    const lapsed = new Map(reviews).set('d1', { ...rv('d1', T), lapses: 3 });
    expect(buildQueue(items, lapsed, T, {}).map((i) => i.id)).toEqual(['d1', 'd2']);
    expect(buildQueue(items, lapsed, T, { vocab: 1 }, 1).map((i) => i.id)).toEqual(['d1', 'n1']);
  });
});

describe('weakCards', () => {
  const item = (id: string, order: number): Item => ({ id, kind: 'vocab', level: 'N5', stage: 2, order, front: id, meaningKo: id });
  const rv = (itemId: string, p: Partial<Review>): Review => ({ itemId, ease: 2.5, intervalDays: 3, due: '2027-01-20', reps: 3, lapses: 0, lastGrade: 2, added: T, ...p });
  const items = [item('ok', 0), item('hard', 1), item('lapsed', 2), item('again', 3), item('new', 4)];
  const reviews = new Map([
    ['ok', rv('ok', {})],
    ['hard', rv('hard', { lastGrade: 1, ease: 2.35 })],
    ['lapsed', rv('lapsed', { lapses: 3, ease: 1.9 })],
    ['again', rv('again', { lastGrade: 0, lapses: 1 })],
  ]);
  it('약점 점수 높은 순, 잘 아는 카드·안 배운 카드 제외, 상한', () => {
    expect(weakCards(items, reviews, 10).map((i) => i.id)).toEqual(['lapsed', 'again', 'hard']);
    expect(weakCards(items, reviews, 1).map((i) => i.id)).toEqual(['lapsed']);
  });
});
