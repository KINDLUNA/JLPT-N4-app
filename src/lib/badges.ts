// 성취 배지. 판정은 순수 함수(computeStats), 한 번 딴 배지는 날짜와 함께 저장해 사라지지 않음
import kanaData from '../data/kana.json';
import { today } from './date';
import { getDays, getKV, getReviews, setKV } from './db';
import type { Stats } from './kana';
import { streak } from './plan';
import { getRestDays } from './settings';
import type { DayLog, Review } from './types';

export interface BadgeStats {
  hiragana: number; // 정답률 80% 이상(3번 이상 풀어 본) 글자 수
  katakana: number;
  vocab: number;
  kanji: number;
  grammar: number;
  streak: number;
  studyDays: number;
  hours: number;
  flags: string[]; // 퀴즈 만점 등 순간 기록
}

export interface Badge {
  id: string;
  icon: string;
  name: string;
  desc: string;
  value: (s: BadgeStats) => number;
  goal: number;
}

const flag = (f: string) => (s: BadgeStats) => (s.flags.includes(f) ? 1 : 0);

export const BADGES: Badge[] = [
  { id: 'first', icon: '🐣', name: '첫걸음', desc: '처음으로 공부한 날', value: (s) => s.studyDays, goal: 1 },
  { id: 'hira', icon: 'あ', name: '히라가나 정복', desc: '히라가나 104자 모두 정답률 80% 이상', value: (s) => s.hiragana, goal: 104 },
  { id: 'kata', icon: 'ア', name: '가타카나 정복', desc: '가타카나 104자 모두 정답률 80% 이상', value: (s) => s.katakana, goal: 104 },
  { id: 'v100', icon: '📗', name: '단어 100', desc: '어휘 100개 학습', value: (s) => s.vocab, goal: 100 },
  { id: 'v500', icon: '📘', name: '단어 500', desc: '어휘 500개 학습', value: (s) => s.vocab, goal: 500 },
  { id: 'v1000', icon: '📙', name: '단어 1000', desc: '어휘 1,000개 학습', value: (s) => s.vocab, goal: 1000 },
  { id: 'v1500', icon: '📚', name: '어휘 완주', desc: '어휘 1,500개 학습 (N4 범위)', value: (s) => s.vocab, goal: 1500 },
  { id: 'k100', icon: '🖌️', name: '한자 100', desc: 'N5 한자 100자 학습', value: (s) => s.kanji, goal: 100 },
  { id: 'k300', icon: '🏯', name: '한자 300', desc: '한자 300자 학습 (N4 범위)', value: (s) => s.kanji, goal: 300 },
  { id: 'g80', icon: '🧩', name: 'N5 문법', desc: '문법 80항목 학습', value: (s) => s.grammar, goal: 80 },
  { id: 'g200', icon: '🏛️', name: '문법 완주', desc: '문법 200항목 학습 (N4 범위)', value: (s) => s.grammar, goal: 200 },
  { id: 's3', icon: '🔥', name: '3일 연속', desc: '3일 연속 학습', value: (s) => s.streak, goal: 3 },
  { id: 's7', icon: '🔥', name: '일주일 연속', desc: '7일 연속 학습', value: (s) => s.streak, goal: 7 },
  { id: 's30', icon: '💎', name: '한 달 연속', desc: '30일 연속 학습', value: (s) => s.streak, goal: 30 },
  { id: 's100', icon: '👑', name: '100일 연속', desc: '100일 연속 학습', value: (s) => s.streak, goal: 100 },
  { id: 'h10', icon: '⏱️', name: '10시간', desc: '누적 학습 10시간', value: (s) => s.hours, goal: 10 },
  { id: 'h50', icon: '⏳', name: '50시간', desc: '누적 학습 50시간', value: (s) => s.hours, goal: 50 },
  { id: 'h100', icon: '🏔️', name: '100시간', desc: '누적 학습 100시간', value: (s) => s.hours, goal: 100 },
  { id: 'perfect', icon: '💯', name: '만점', desc: '10문항 이상 퀴즈 만점', value: flag('perfect'), goal: 1 },
  { id: 'weekly', icon: '🎯', name: '합격선 돌파', desc: '주간 테스트 정답률 70% 이상', value: flag('weeklyPass'), goal: 1 },
  { id: 'mock', icon: '🎓', name: '모의고사 합격', desc: '실전 모의고사 합격', value: flag('mockPass'), goal: 1 },
];

const MIN_TRIES = 3;

export function computeStats(input: { reviews: Review[]; days: DayLog[]; kana: Stats; flags: string[]; rest: Set<string>; date: string }): BadgeStats {
  const mastered = (script: string) =>
    kanaData.filter((k) => {
      const s = input.kana[k.front];
      return k.tags[0] === script && s && s.c + s.w >= MIN_TRIES && s.c / (s.c + s.w) >= 0.8;
    }).length;
  const count = (kind: string) => input.reviews.filter((r) => r.itemId.startsWith(kind + ':')).length;
  return {
    hiragana: mastered('hiragana'),
    katakana: mastered('katakana'),
    vocab: count('vocab'),
    kanji: count('kanji'),
    grammar: count('grammar'),
    streak: streak(input.days, input.date, input.rest),
    studyDays: input.days.filter((d) => d.minutes > 0 || d.newCount + d.reviewCount > 0).length,
    hours: Math.floor(input.days.reduce((a, d) => a + d.minutes, 0) / 60),
    flags: input.flags,
  };
}

export type Earned = Record<string, string>; // 배지 id → 딴 날

/** 현재 기록으로 배지를 판정하고, 새로 딴 것을 저장해 돌려줌 */
export async function checkBadges() {
  const date = today();
  const [rv, days, kana, flags, rest, earned] = await Promise.all([
    getReviews(),
    getDays(),
    getKV<Stats>('kanaStats', {}),
    getKV<string[]>('badgeFlags', []),
    getRestDays(),
    getKV<Earned>('badges', {}),
  ]);
  const stats = computeStats({ reviews: [...rv.values()], days, kana, flags, rest, date });
  const newly = BADGES.filter((b) => !earned[b.id] && b.value(stats) >= b.goal);
  if (newly.length) await setKV('badges', { ...earned, ...Object.fromEntries(newly.map((b) => [b.id, date])) });
  return { stats, earned: { ...earned, ...Object.fromEntries(newly.map((b) => [b.id, date])) }, newly };
}

/** 퀴즈 만점처럼 그 순간에만 알 수 있는 기록 */
export async function addBadgeFlag(f: string) {
  const flags = await getKV<string[]>('badgeFlags', []);
  if (!flags.includes(f)) await setKV('badgeFlags', [...flags, f]);
}
