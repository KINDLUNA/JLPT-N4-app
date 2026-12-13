import { getKV, setKV } from './db';

export const DEFAULT_SETTINGS = { dailyMinutes: 60 };
export type Settings = typeof DEFAULT_SETTINGS;

export const getSettings = () => getKV<Settings>('settings', DEFAULT_SETTINGS).then((s) => ({ ...DEFAULT_SETTINGS, ...s }));

/** 쉬는 날 (훈련·근무 등으로 공부 못 하는 날), 'YYYY-MM-DD' 목록 */
export const getRestDays = () => getKV<string[]>('restDays', []).then((a) => new Set(a));
export const setRestDays = (days: Set<string>) => setKV('restDays', [...days].sort());
