// JMdict_e.gz / kanjidic2.xml.gz 파서 (정규식 기반, 의존성 없음)
// 원본: https://www.edrdg.org/ (CC BY-SA 4.0). 레포에는 포함하지 않는다.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';

const all = (s, tag) => [...s.matchAll(new RegExp(`<${tag}>([^<]*)</${tag}>`, 'g'))].map((m) => m[1]);

/** Map<'표기|읽기', pos[]>. 가나 단어는 '읽기|읽기' */
export function loadJMdict(dir) {
  const xml = gunzipSync(readFileSync(join(dir, 'JMdict_e.gz'))).toString('utf8');
  const map = new Map();
  for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const e = m[1];
    const kebs = all(e, 'keb');
    const rebs = all(e, 'reb');
    const pos = [...new Set(all(e, 'pos').map((p) => p.replace(/[&;]/g, '')))];
    for (const r of rebs) {
      for (const k of kebs) map.set(`${k}|${r}`, [...(map.get(`${k}|${r}`) ?? []), ...pos]);
      map.set(`${r}|${r}`, [...(map.get(`${r}|${r}`) ?? []), ...pos]);
    }
  }
  return map;
}

/** Map<한자, { on: string[], kun: string[], ko: string[], strokes: number }> */
export function loadKanjidic(dir) {
  const xml = gunzipSync(readFileSync(join(dir, 'kanjidic2.xml.gz'))).toString('utf8');
  const map = new Map();
  for (const m of xml.matchAll(/<character>([\s\S]*?)<\/character>/g)) {
    const c = m[1];
    const lit = all(c, 'literal')[0];
    const r = (t) => [...c.matchAll(new RegExp(`<reading r_type="${t}">([^<]*)</reading>`, 'g'))].map((x) => x[1]);
    map.set(lit, { on: r('ja_on'), kun: r('ja_kun'), ko: r('korean_h'), strokes: Number(all(c, 'stroke_count')[0]) });
  }
  return map;
}
