import { describe, expect, it } from 'vitest';
import n5 from '../data/n5-vocab.json';
import n4 from '../data/n4-vocab.json';
import { ADJ_FORMS, conjQuestion, conjugate, kindOf, VERB_FORMS_N4, VERB_FORMS_N5, type Form, type Kind } from './conj';
import type { Item } from './types';

const c = (w: string, k: Kind, f: Form) => conjugate(w, k, f)?.form;

describe('conjugate', () => {
  it('1그룹 ます·ない·가능·의지·ば', () => {
    expect(c('書く', 'g1', 'masu')).toBe('書きます');
    expect(c('買う', 'g1', 'nai')).toBe('買わない'); // う → わ
    expect(c('待つ', 'g1', 'nai')).toBe('待たない');
    expect(c('読む', 'g1', 'pot')).toBe('読める');
    expect(c('話す', 'g1', 'vol')).toBe('話そう');
    expect(c('帰る', 'g1', 'ba')).toBe('帰れば');
    expect(c('ある', 'g1', 'nai')).toBe('ない');
  });
  it('1그룹 て·た 음편 + 行く 예외', () => {
    const te: [string, string][] = [['会う', '会って'], ['待つ', '待って'], ['帰る', '帰って'], ['飲む', '飲んで'], ['遊ぶ', '遊んで'], ['死ぬ', '死んで'], ['書く', '書いて'], ['泳ぐ', '泳いで'], ['話す', '話して'], ['行く', '行って'], ['いく', 'いって']];
    for (const [w, t] of te) expect(c(w, 'g1', 'te'), w).toBe(t);
    expect(c('飲む', 'g1', 'ta')).toBe('飲んだ');
    expect(c('泳ぐ', 'g1', 'ta')).toBe('泳いだ');
    expect(c('行く', 'g1', 'ta')).toBe('行った');
    expect(c('聞く', 'g1', 'ta')).toBe('聞いた');
  });
  it('2그룹', () => {
    expect(c('食べる', 'g2', 'te')).toBe('食べて');
    expect(c('見る', 'g2', 'nai')).toBe('見ない');
    expect(c('起きる', 'g2', 'pot')).toBe('起きられる');
    expect(c('寝る', 'g2', 'vol')).toBe('寝よう');
    expect(c('食べる', 'g2', 'ba')).toBe('食べれば');
  });
  it('3그룹', () => {
    expect(c('する', 'g3', 'te')).toBe('して');
    expect(c('する', 'g3', 'pot')).toBe('できる');
    expect(c('くる', 'g3', 'nai')).toBe('こない');
    expect(c('くる', 'g3', 'masu')).toBe('きます');
    expect(c('来る', 'g3', 'ba')).toBe('来れば');
  });
  it('형용사 (いい 예외, な형용사)', () => {
    expect(c('高い', 'i', 'adjNai')).toBe('高くない');
    expect(c('高い', 'i', 'adjTa')).toBe('高かった');
    expect(c('いい', 'i', 'adjTa')).toBe('よかった');
    expect(c('いい', 'i', 'adjTe')).toBe('よくて');
    expect(c('綺麗', 'na', 'adjNai')).toBe('綺麗じゃない');
    expect(c('静か', 'na', 'adjTe')).toBe('静かで');
  });
});

describe('conjQuestion (실제 데이터 전체)', () => {
  const all = [...n5, ...n4] as Item[];
  it('출제 가능한 단어마다 모든 형태에서 보기 4개·중복 없음·정답 1개', () => {
    let made = 0;
    for (const item of all) {
      const k = kindOf(item);
      if (!k) continue;
      const forms = k === 'i' || k === 'na' ? ADJ_FORMS : [...VERB_FORMS_N5, ...VERB_FORMS_N4];
      for (const f of forms) {
        const q = conjQuestion(item, f);
        expect(q, `${item.front} ${f}`).toBeDefined();
        expect(new Set(q!.options).size, `${item.front} ${f} ${q!.options}`).toBe(4);
        expect(q!.options.filter((o) => o === q!.answer)).toHaveLength(1);
        made++;
      }
    }
    expect(made).toBeGreaterThan(1500);
  });
  it('な형용사는 고른 목록만 (大人·たくさん 제외), 경어 동사 제외', () => {
    const k = (f: string) => kindOf(all.find((i) => i.front === f)!);
    expect(k('綺麗')).toBe('na');
    expect(k('大人')).toBeUndefined();
    expect(k('たくさん')).toBeUndefined();
    expect(k('いらっしゃる')).toBeUndefined();
  });
  it('する 가능형 오답은 실제 혼동 형태', () => {
    for (let i = 0; i < 30; i++) {
      const q = conjQuestion(all.find((x) => x.front === 'する')!, 'pot')!;
      expect(q.options).toContain('できる');
      expect(q.options.some((o) => /^[さしすせ]きる$/.test(o))).toBe(false);
    }
  });
  it('来る는 가나로 출제', () => {
    const q = conjQuestion(all.find((i) => i.front === '来る')!, 'nai')!;
    expect(q.answer).toBe('こない');
    expect(q.options).toEqual(expect.arrayContaining(['こない']));
  });
});
