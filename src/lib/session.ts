import { loadSrsItems } from './content';
import { getDay, getReviews } from './db';
import { todayPlan } from './plan';
import { getRestDays } from './settings';
import { buildQueue } from './srs';

/** 오늘 화면·복습 화면이 같은 기준으로 쓰는 오늘의 계획과 카드 순서 */
export async function loadToday(date: string) {
  const [rv, items, day, rest] = await Promise.all([getReviews(), loadSrsItems(), getDay(date), getRestDays()]);
  const plan = todayPlan(rv.values(), date, { reviewedToday: day.reviewCount, rest });
  const queue = buildQueue(items, rv, date, plan.newLeft, plan.reviewLeft);
  const reviewCount = queue.filter((i) => rv.has(i.id)).length;
  return { rv, rest, plan, queue, reviewCount, newCount: queue.length - reviewCount };
}
