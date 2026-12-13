import { getKV } from './db';

export const DEFAULT_SETTINGS = { dailyMinutes: 60 };
export type Settings = typeof DEFAULT_SETTINGS;

export const getSettings = () => getKV<Settings>('settings', DEFAULT_SETTINGS).then((s) => ({ ...DEFAULT_SETTINGS, ...s }));
