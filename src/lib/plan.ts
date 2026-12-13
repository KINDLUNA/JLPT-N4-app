import { addDays, diffDays } from './date';
import type { CardKind, DayLog, Review } from './types';

export const START = '2026-12-14';
export const GOAL_DATE = '2027-04-10';
export type SrsKind = Exclude<CardKind, 'kana'>;

export const STAGES = [
  { n: 1, name: '문자', start: '2026-12-14', end: '2026-12-27', goal: '히라가나·가타카나 완벽 (탁음·요음·장음·촉음)', target: { vocab: 0, kanji: 0, grammar: 0 } },
  { n: 2, name: 'N5 기초', start: '2026-12-28', end: '2027-01-31', goal: 'N5 문법, 기본 활용(ます·て·ない형)', target: { vocab: 700, kanji: 100, grammar: 80 } },
  { n: 3, name: 'N4 본과정', start: '2027-02-01', end: '2027-03-14', goal: 'N4 문법(가능·의지·수동·사역·조건·수수)', target: { vocab: 1500, kanji: 300, grammar: 200 } },
  { n: 4, name: '실전', start: '2027-03-15', end: '2027-04-10', goal: '약점 복습·모의 문제 정답률 70% 이상', target: { vocab: 1500, kanji: 300, grammar: 200 } },
] as const;
export type Stage = (typeof STAGES)[number];

export const DAILY_CAP: Record<SrsKind, number> = { vocab: 25, kanji: 8, grammar: 3 };
export const BACKLOG_LIMIT = 100; // 밀린 복습이 이보다 많으면 복귀 모드
export const RECOVERY_REVIEWS = 60; // 복귀 모드: 하루 복습 상한 (나머지는 다음 날로)
export const RECOVERY_NEW_RATIO = 0.25; // 복귀 모드: 신규는 할당량의 1/4만
export const SEC_PER_REVIEW = 10;
export const SEC_PER_NEW = 30;
export const KINDS: SrsKind[] = ['vocab', 'kanji', 'grammar'];

export function stageOf(date: string): Stage {
  return STAGES.find((s) => date <= s.end) ?? STAGES[3];
}

export const dDay = (date: string) => diffDays(date, GOAL_DATE);

const prevTarget = (s: Stage, k: SrsKind) => (s.n === 1 ? 0 : STAGES[s.n - 2].target[k]);

/** 오늘 끝까지 계획상 누적 학습 수 (단계 내 선형) */
export function expected(k: SrsKind, date: string): number {
  if (date < START) return 0;
  const s = stageOf(date);
  const total = diffDays(s.start, s.end) + 1;
  const done = Math.min(total, diffDays(s.start, date) + 1);
  return Math.round(prevTarget(s, k) + ((s.target[k] - prevTarget(s, k)) * done) / total);
}

/** 오늘부터 단계 끝까지 쉬는 날을 뺀 학습일 수 (최소 1) */
function studyDaysLeft(date: string, end: string, rest: Set<string>): number {
  let n = 0;
  for (let d = date; d <= end; d = addDays(d, 1)) if (!rest.has(d)) n++;
  return Math.max(1, n);
}

/**
 * 오늘 신규 할당량 = ceil((단계 목표 − 어제까지 학습 수) / 단계 남은 학습일), 상한 적용.
 * 매일 남은 기간으로 다시 나누므로 뒤처지거나 쉬는 날이 있으면 자동으로 재분배된다.
 * over: 상한 때문에 다 못 채움(뒤처짐 경고용)
 */
export function quota(k: SrsKind, date: string, learnedBefore: number, rest: Set<string> = new Set()): { n: number; over: boolean } {
  const s = stageOf(date);
  const remaining = s.target[k] - learnedBefore;
  if (s.n === 1 || s.n === 4 || remaining <= 0) return { n: 0, over: false };
  const raw = Math.ceil(remaining / studyDaysLeft(date, s.end, rest));
  return { n: Math.min(raw, DAILY_CAP[k]), over: raw > DAILY_CAP[k] };
}

const kindOf = (itemId: string) => itemId.split(':')[0] as CardKind;

/**
 * 오늘 할 양. 밀린 복습이 많으면 복귀 모드: 복습은 하루 RECOVERY_REVIEWS장까지, 신규는 조금만.
 * reviewedToday: 오늘 이미 복습한 수 (아침 기준 밀린 양을 알기 위해 → 하루 중에 모드가 바뀌지 않음)
 * rest: 쉬는 날. 오늘이 쉬는 날이면 신규 0
 */
export function todayPlan(reviews: Iterable<Review>, date: string, { reviewedToday = 0, rest = new Set<string>() } = {}) {
  const before = { vocab: 0, kanji: 0, grammar: 0 };
  const doneToday = { vocab: 0, kanji: 0, grammar: 0 };
  let due = 0;
  for (const r of reviews) {
    const k = kindOf(r.itemId);
    if (k === 'kana') continue;
    if (r.added < date) before[k]++;
    else if (r.added === date) doneToday[k]++;
    if (r.due <= date) due++;
  }
  const recovery = due + reviewedToday > BACKLOG_LIMIT;
  const reviewLeft = recovery ? Math.max(0, RECOVERY_REVIEWS - reviewedToday) : Infinity;
  const restToday = rest.has(date);
  const q = Object.fromEntries(KINDS.map((k) => [k, quota(k, date, before[k], rest)])) as Record<SrsKind, { n: number; over: boolean }>;
  const target = (k: SrsKind) => (restToday ? 0 : recovery ? Math.ceil(q[k].n * RECOVERY_NEW_RATIO) : q[k].n);
  const newLeft = Object.fromEntries(KINDS.map((k) => [k, Math.max(0, target(k) - doneToday[k])])) as Record<SrsKind, number>;
  const learned = Object.fromEntries(KINDS.map((k) => [k, before[k] + doneToday[k]])) as Record<SrsKind, number>;
  return { due, recovery, reviewLeft, restToday, quota: q, newLeft, learned, behind: KINDS.some((k) => q[k].over) };
}

/** 오늘(아직 안 했으면 어제)부터 거꾸로 연속 학습일. 쉬는 날은 건너뜀(끊기지도, 늘지도 않음) */
export function streak(days: DayLog[], date: string, rest: Set<string> = new Set()): number {
  const studied = new Set(days.filter((d) => d.minutes > 0 || d.newCount + d.reviewCount > 0).map((d) => d.date));
  let d = studied.has(date) ? date : addDays(date, -1);
  let n = 0;
  while (studied.has(d) || rest.has(d)) {
    if (studied.has(d)) n++;
    d = addDays(d, -1);
  }
  return n;
}

/** 시작~끝 날짜 목록 (끝 포함) */
export function expandRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/** 날짜 목록을 연속 구간으로 묶음: ['12-20','12-21','12-25'] → [['12-20','12-21'],['12-25','12-25']] */
export function groupRanges(dates: string[]): [string, string][] {
  const out: [string, string][] = [];
  for (const d of [...new Set(dates)].sort()) {
    const last = out.at(-1);
    if (last && addDays(last[1], 1) === d) last[1] = d;
    else out.push([d, d]);
  }
  return out;
}
