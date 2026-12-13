import { describe, expect, it } from 'vitest';
import { mockAdvice, MOCKS, score } from './mock';
import type { Question } from './quiz';

const q = (answer: string): Question => ({ type: 'kanjiRead', prompt: answer, options: [answer, 'x', 'y', 'z'], answer, itemIds: [], tags: [] });
const attempt = { date: '2027-01-31', sections: [], pct: 0.8, pass: true };

describe('mockAdvice', () => {
  it('추천일 3일 전부터 예고, 당일·이후엔 풀 차례, 풀면 사라짐', () => {
    expect(mockAdvice('2027-01-27', {})).toBeUndefined();
    expect(mockAdvice('2027-01-28', {})).toMatchObject({ mock: { id: 'm1' }, status: 'soon', days: 3 });
    expect(mockAdvice('2027-01-31', {})).toMatchObject({ mock: { id: 'm1' }, status: 'due' });
    expect(mockAdvice('2027-02-05', {})).toMatchObject({ mock: { id: 'm1' }, status: 'due' }); // 놓쳐도 계속 추천
    expect(mockAdvice('2027-02-05', { m1: [attempt] })).toBeUndefined();
  });
  it('여러 회 밀리면 가장 최근 회차만', () => {
    expect(mockAdvice('2027-03-15', {})).toMatchObject({ mock: { id: 'm2' }, status: 'due' });
  });
  it('추천일은 모두 일요일, 목표일(4/10) 전', () => {
    for (const m of MOCKS) {
      const [y, mo, d] = m.date.split('-').map(Number);
      expect(new Date(y, mo - 1, d).getDay(), m.date).toBe(0);
      expect(m.date < '2027-04-10').toBe(true);
    }
  });
});

describe('score', () => {
  const sections = [[q('a'), q('b'), q('c'), q('d'), q('e')], [q('f'), q('g'), q('h'), q('i'), q('j')]];
  it('전체 70% 이상 + 영역별 40% 이상이면 합격', () => {
    const r = score(sections, [['a', 'b', 'c', 'd', 'e'], ['f', 'g', null, 'x', 'x']]);
    expect(r.sections).toEqual([{ c: 5, t: 5 }, { c: 2, t: 5 }]);
    expect(r.pct).toBe(0.7);
    expect(r.pass).toBe(true);
  });
  it('전체는 넘어도 한 영역이 40% 미만이면 불합격(과락)', () => {
    const r = score([[q('a'), q('b'), q('c'), q('d'), q('e')], [q('f'), q('g'), q('h')]], [['a', 'b', 'c', 'd', 'e'], ['f', 'x', 'x']]);
    expect(r.pct).toBe(0.75);
    expect(r.pass).toBe(false);
  });
  it('문항 없는 영역(청해 불가)은 과락 판정에서 제외', () => {
    expect(score([[q('a')], []], [['a'], []]).pass).toBe(true);
  });
});
