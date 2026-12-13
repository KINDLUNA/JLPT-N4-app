import { db as openDb } from './db';
import type { DayLog, Review } from './types';

export const BACKUP_APP = 'n4-haenggun';
export interface Backup {
  app: typeof BACKUP_APP;
  version: 1;
  exportedAt: string;
  reviews: Review[];
  days: DayLog[];
  kv: [string, unknown][];
}

export async function exportBackup(): Promise<Backup> {
  const tx = (await openDb()).transaction(['reviews', 'days', 'kv']);
  const [reviews, days, keys, values] = await Promise.all([
    tx.objectStore('reviews').getAll(),
    tx.objectStore('days').getAll(),
    tx.objectStore('kv').getAllKeys(),
    tx.objectStore('kv').getAll(),
  ]);
  return { app: BACKUP_APP, version: 1, exportedAt: new Date().toISOString(), reviews, days, kv: keys.map((k, i) => [k, values[i]]) };
}

const isDate = (s: unknown) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const isStrArr = (v: unknown) => Array.isArray(v) && v.every((x) => typeof x === 'string');
const isObj = (v: unknown) => typeof v === 'object' && v !== null && !Array.isArray(v);
// 앱이 읽는 설정값의 모양 (잘못된 값이 들어가면 화면이 열리지 않으므로 복원 전에 확인)
const KV_SHAPE: Record<string, (v: unknown) => boolean> = {
  restDays: isStrArr,
  badgeFlags: isStrArr,
  settings: isObj,
  kanaStats: isObj,
  quizStats: isObj,
  badges: isObj,
  reports: isObj,
  mocks: isObj,
  mockRun: (v) => v === null || isObj(v),
};
const kvOk = (k: string, v: unknown) => (k.startsWith('checks:') ? isStrArr(v) : (KV_SHAPE[k]?.(v) ?? true));

/** 가져온 파일 검증 (신뢰할 수 없는 입력). 문제가 있으면 한국어 메시지로 throw */
export function parseBackup(text: string): Backup {
  let b: Backup;
  try {
    b = JSON.parse(text);
  } catch {
    throw new Error('JSON 파일이 아닙니다.');
  }
  if (!b || b.app !== BACKUP_APP) throw new Error('N4 행군 백업 파일이 아닙니다.');
  if (b.version !== 1) throw new Error('지원하지 않는 백업 버전입니다.');
  if (!Array.isArray(b.reviews) || !Array.isArray(b.days) || !Array.isArray(b.kv)) throw new Error('백업 파일 형식이 올바르지 않습니다.');
  for (const r of b.reviews)
    if (typeof r?.itemId !== 'string' || !isDate(r.due) || !isDate(r.added) || typeof r.ease !== 'number' || typeof r.intervalDays !== 'number')
      throw new Error('복습 기록 형식이 올바르지 않습니다.');
  for (const d of b.days) if (!isDate(d?.date) || typeof d.minutes !== 'number') throw new Error('학습 기록 형식이 올바르지 않습니다.');
  for (const e of b.kv) if (!Array.isArray(e) || typeof e[0] !== 'string' || !kvOk(e[0], e[1])) throw new Error('설정 형식이 올바르지 않습니다.');
  return b;
}

/** 현재 데이터를 백업 내용으로 교체 (한 트랜잭션: 중간 실패 시 기존 데이터 유지) */
export async function importBackup(b: Backup): Promise<void> {
  const tx = (await openDb()).transaction(['reviews', 'days', 'kv'], 'readwrite');
  const [rs, ds, ks] = [tx.objectStore('reviews'), tx.objectStore('days'), tx.objectStore('kv')];
  await Promise.all([rs.clear(), ds.clear(), ks.clear()]);
  await Promise.all([...b.reviews.map((r) => rs.put(r)), ...b.days.map((d) => ds.put(d)), ...b.kv.map(([k, v]) => ks.put(v, k)), tx.done]);
}
