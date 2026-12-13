import { describe, expect, it } from 'vitest';
import n5 from '../data/n5-vocab.json';
import grammar from '../data/grammar.json';
import reading from '../data/reading.json';
import type { Passage } from './content';
import { buildQuiz, order } from './quiz';
import type { Item } from './types';

// 재현 가능한 난수
function seeded(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

const vocab = (n5 as Item[]).slice(0, 120);
const learnedGrammar = (grammar as Item[]).slice(0, 30);
const pool = { vocab, grammar: learnedGrammar, allGrammar: grammar as Item[], passages: (reading as Passage[]).filter((p) => p.stage === 2), canListen: true };

describe('buildQuiz', () => {
  it('보기 4개·중복 없음·정답 포함, 학습한 카드만 출제, 여러 유형 섞임', () => {
    const learned = new Set([...vocab, ...learnedGrammar].map((i) => i.id));
    for (let s = 1; s <= 30; s++) {
      const qs = buildQuiz(pool, 20, seeded(s));
      expect(qs.length).toBe(20);
      for (const q of qs) {
        expect(q.options).toHaveLength(4);
        expect(new Set(q.options).size).toBe(4);
        expect(q.options).toContain(q.answer);
        for (const id of q.itemIds) expect(learned.has(id), id).toBe(true);
        if (q.type === 'grammarBlank' || q.type === 'context') expect(q.prompt).toContain('（　　）');
      }
      expect(new Set(qs.map((q) => q.type)).size).toBeGreaterThanOrEqual(5);
    }
  });

  it('한 유형이 1/3을 넘지 않음 (배운 게 적어 문항이 모자라면 짧아짐)', () => {
    const few = { ...pool, vocab: vocab.slice(0, 5), grammar: learnedGrammar.slice(0, 3), canListen: false };
    const qs = buildQuiz(few, 10, seeded(1));
    const counts: Record<string, number> = {};
    for (const q of qs) counts[q.type] = (counts[q.type] ?? 0) + 1;
    for (const c of Object.values(counts)) expect(c).toBeLessThanOrEqual(4);
  });

  it('배운 게 없으면 빈 퀴즈', () => {
    expect(buildQuiz({ vocab: [], grammar: [], allGrammar: [], passages: [], canListen: false }, 10)).toEqual([]);
  });

  it('음성이 없으면 청해 제외', () => {
    const qs = buildQuiz({ ...pool, canListen: false }, 40, seeded(7));
    expect(qs.some((q) => q.type === 'listen')).toBe(false);
  });
});

describe('order(★)', () => {
  it('★ 자리 정답 = 원문에서 그 위치의 덩어리, 보기는 빈칸 4덩어리', () => {
    for (const g of grammar as Item[])
      for (const ex of g.examples!) {
        const q = order(g, ex, seeded(ex.ja.length));
        if (!q) continue;
        const tokens = q.prompt.split(' ');
        const start = tokens.indexOf('＿＿');
        expect(tokens.indexOf('★')).toBe(start + 2);
        expect(q.answer).toBe(ex.chunks![start + 2]);
        expect([...q.options].sort()).toEqual(ex.chunks!.slice(start, start + 4).sort());
      }
  });
});
