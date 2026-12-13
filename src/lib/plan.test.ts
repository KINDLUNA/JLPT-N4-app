import { describe, expect, it } from 'vitest';
import { dDay, expandRange, expected, groupRanges, quota, RECOVERY_REVIEWS, stageOf, streak, todayPlan } from './plan';
import type { Review } from './types';

describe('stageOf / dDay', () => {
  it('단계 경계일', () => {
    expect(stageOf('2026-12-01').n).toBe(1); // 시작 전
    expect(stageOf('2026-12-27').n).toBe(1);
    expect(stageOf('2026-12-28').n).toBe(2);
    expect(stageOf('2027-01-31').n).toBe(2);
    expect(stageOf('2027-02-01').n).toBe(3);
    expect(stageOf('2027-03-14').n).toBe(3);
    expect(stageOf('2027-03-15').n).toBe(4);
    expect(stageOf('2027-05-01').n).toBe(4); // 종료 후
  });
  it('D-day', () => {
    expect(dDay('2027-04-10')).toBe(0);
    expect(dDay('2026-12-14')).toBe(117);
  });
});

describe('quota', () => {
  it('2단계 첫날: 700/35=20, 100/35→3, 80/35→3', () => {
    expect(quota('vocab', '2026-12-28', 0)).toEqual({ n: 20, over: false });
    expect(quota('kanji', '2026-12-28', 0)).toEqual({ n: 3, over: false });
    expect(quota('grammar', '2026-12-28', 0)).toEqual({ n: 3, over: false });
  });
  it('뒤처지면 남은 일수로 재분배, 상한 넘으면 over', () => {
    expect(quota('vocab', '2027-01-22', 500)).toEqual({ n: 20, over: false }); // 200/10
    expect(quota('vocab', '2027-01-31', 600)).toEqual({ n: 25, over: true }); // 100/1
  });
  it('1·4단계, 목표 달성 시 0', () => {
    expect(quota('vocab', '2026-12-20', 0).n).toBe(0);
    expect(quota('vocab', '2027-03-20', 0).n).toBe(0);
    expect(quota('vocab', '2027-01-10', 700).n).toBe(0);
  });
});

describe('expected', () => {
  it('단계 끝에 목표치, 다음 단계는 이전 목표에서 시작', () => {
    expect(expected('vocab', '2027-01-31')).toBe(700);
    expect(expected('vocab', '2027-02-01')).toBe(700 + Math.round(800 / 42));
    expect(expected('vocab', '2026-12-20')).toBe(0);
  });
});

describe('todayPlan', () => {
  const rv = (itemId: string, added: string, due: string): Review => ({ itemId, added, due, ease: 2.5, intervalDays: 1, reps: 1, lapses: 0, lastGrade: 2 });
  it('오늘 학습한 신규는 할당량에서 빠지고, 어제까지 학습 수로 할당량 계산', () => {
    const p = todayPlan([rv('vocab:a', '2026-12-28', '2026-12-28'), rv('vocab:b', '2026-12-27', '2026-12-28')], '2026-12-28');
    expect(p.quota.vocab.n).toBe(Math.ceil(699 / 35));
    expect(p.newLeft.vocab).toBe(Math.ceil(699 / 35) - 1);
    expect(p.due).toBe(2);
    expect(p.learned.vocab).toBe(2);
  });
  const many = Array.from({ length: 101 }, (_, i) => rv(`vocab:${i}`, '2027-01-01', '2027-01-05'));
  it('밀린 복습 100장 초과 → 복귀 모드: 복습 60장 상한, 신규는 할당량의 1/4', () => {
    const p = todayPlan(many, '2027-01-10');
    const full = todayPlan([], '2027-01-10');
    expect(p.recovery).toBe(true);
    expect(p.reviewLeft).toBe(RECOVERY_REVIEWS);
    expect(p.newLeft.vocab).toBe(Math.ceil(p.quota.vocab.n / 4));
    expect(p.newLeft.vocab).toBeLessThan(full.newLeft.vocab);
    expect(full.recovery).toBe(false);
    expect(full.reviewLeft).toBe(Infinity);
  });
  it('복귀 모드는 하루 중에 풀리지 않음 (오늘 복습한 만큼 상한에서 차감)', () => {
    const p = todayPlan(many.slice(0, 60), '2027-01-10', { reviewedToday: 50 }); // 아침엔 110장
    expect(p.recovery).toBe(true);
    expect(p.reviewLeft).toBe(10);
  });
  it('쉬는 날: 오늘이면 신규 0, 앞으로 쉬는 날은 할당량을 남은 학습일로 재분배', () => {
    expect(todayPlan([], '2027-01-22', { rest: new Set(['2027-01-22']) }).newLeft).toEqual({ vocab: 0, kanji: 0, grammar: 0 });
    // 1/22~1/31 = 10일 중 5일 쉬면 남은 200개를 5일로 → 40 → 상한 25, over
    const rest = new Set(expandRange('2027-01-27', '2027-01-31'));
    expect(quota('vocab', '2027-01-22', 500)).toEqual({ n: 20, over: false });
    expect(quota('vocab', '2027-01-22', 500, rest)).toEqual({ n: 25, over: true });
  });
});

describe('streak', () => {
  const day = (date: string, minutes = 5) => ({ date, minutes, newCount: 0, reviewCount: 0, correctRate: 0 });
  it('오늘 안 했어도 어제까지 이어졌으면 유지, 하루 빠지면 끊김, 월 경계', () => {
    const days = [day('2026-12-30'), day('2026-12-31'), day('2027-01-01'), day('2026-12-28')];
    expect(streak(days, '2027-01-01')).toBe(3);
    expect(streak(days, '2027-01-02')).toBe(3);
    expect(streak(days, '2027-01-03')).toBe(0);
    expect(streak([day('2027-01-01', 0)], '2027-01-01')).toBe(0);
  });
  it('쉬는 날은 연속을 끊지 않고 세지도 않음', () => {
    const days = [day('2026-12-28'), day('2026-12-29'), day('2027-01-02')];
    const rest = new Set(expandRange('2026-12-30', '2027-01-01'));
    expect(streak(days, '2027-01-02')).toBe(1);
    expect(streak(days, '2027-01-02', rest)).toBe(3);
    expect(streak(days, '2027-01-01', rest)).toBe(2); // 쉬는 날 당일
  });
});

describe('groupRanges', () => {
  it('연속 날짜를 구간으로 (월말 경계·중복·정렬)', () => {
    expect(groupRanges(['2027-01-01', '2026-12-31', '2026-12-30', '2027-01-05', '2027-01-01'])).toEqual([
      ['2026-12-30', '2027-01-01'],
      ['2027-01-05', '2027-01-05'],
    ]);
    expect(groupRanges([])).toEqual([]);
  });
});
