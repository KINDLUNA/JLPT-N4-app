// scripts/src/* (직접 작성한 원본) + JMdict/KANJIDIC2 검증 → src/data/*.json
// 사용: node scripts/build-data.mjs <사전 폴더>   (JMdict_e.gz, kanjidic2.xml.gz: https://www.edrdg.org/)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadJMdict, loadKanjidic } from './dict.mjs';

const dir = process.argv[2];
if (!dir) throw new Error('사전 폴더 경로가 필요합니다: node scripts/build-data.mjs <dir>');
const src = (f) => readFileSync(new URL(`./src/${f}`, import.meta.url), 'utf8');
const out = (f, data) => writeFileSync(new URL(`../src/data/${f}`, import.meta.url), '[\n' + data.map((d) => JSON.stringify(d)).join(',\n') + '\n]\n');
const lines = (f) => src(f).split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
const errors = [];

// ---- 어휘 ----
const jm = loadJMdict(dir);
const POS_TAG = (pos) => {
  const has = (p) => pos.some((x) => x === p || x.startsWith(p));
  const tags = [];
  if (has('vk') || has('vs-i') || has('vs-s')) tags.push('동사-3그룹');
  else if (has('v1')) tags.push('동사-2그룹');
  else if (has('v5')) tags.push('동사-1그룹');
  else if (has('adj-i')) tags.push('い형용사');
  else if (has('adj-na')) tags.push('な형용사');
  else {
    const first = pos[0];
    tags.push(
      { adv: '부사', 'adv-to': '부사', conj: '접속사', int: '감탄사', exp: '표현', ctr: '조수사', pn: '대명사', 'adj-pn': '연체사', suf: '접미사', pref: '접두사' }[first] ?? '명사',
    );
  }
  if (has('vs') && !has('vs-i') && !has('vs-s')) tags.push('する동사');
  return tags;
};

const vocabIds = new Set();
function vocab(file, level, stage) {
  return lines(file).map((l, order) => {
    const [front, reading, meaningKo] = l.split('|');
    const r = reading || front;
    const pos = jm.get(`${front}|${r}`);
    if (!pos) errors.push(`${file}: JMdict에 없음 ${front}|${r}`);
    if (!meaningKo) errors.push(`${file}: 뜻 없음 ${l}`);
    // 표기가 같은 다른 단어(開く あく/ひらく)는 id에 읽기를 붙여 구분
    let id = `vocab:${front}`;
    if (vocabIds.has(id)) id += `(${r})`;
    if (vocabIds.has(id)) errors.push(`${file}: 중복 ${front}|${r}`);
    vocabIds.add(id);
    return { id, kind: 'vocab', level, stage, order, front, ...(reading ? { reading } : {}), meaningKo, tags: POS_TAG(pos ?? []) };
  });
}
const n5 = vocab('vocab-n5.txt', 'N5', 2);
const n4 = vocab('vocab-n4.txt', 'N4', 3);

// ---- 이모지 (단어 카드 뒷면) ----
const emojiFor = new Map();
for (const pair of lines('emoji.txt').flatMap((l) => l.split(/\s+/))) {
  const [front, emoji] = pair.split('|');
  if (!emoji) errors.push(`emoji: 형식 오류 ${pair}`);
  if (emojiFor.has(front)) errors.push(`emoji: 중복 ${front}`);
  emojiFor.set(front, emoji);
}
for (const v of [...n5, ...n4]) if (emojiFor.has(v.front)) v.emoji = emojiFor.get(v.front);
for (const f of emojiFor.keys()) if (![...n5, ...n4].some((v) => v.front === f)) errors.push(`emoji: 어휘 목록에 없음 ${f}`);
out('n5-vocab.json', n5);
out('n4-vocab.json', n4);

// ---- 한자 ----
const kd = loadKanjidic(dir);
const vocabByFront = new Map([...n5, ...n4].map((v) => [v.front, v]));
const warnings = [];
let level = 'N5';
const kanji = [];
for (const l of lines('kanji.txt')) {
  if (l.startsWith('@')) {
    level = l.slice(1);
    continue;
  }
  const [k, hunEum, on, kun, ex] = l.split('|');
  const d = kd.get(k);
  if (!d) {
    errors.push(`kanji: KANJIDIC에 없음 ${k}`);
    continue;
  }
  const ons = on ? on.split(',') : [];
  const kuns = kun ? kun.split(',') : [];
  for (const o of ons) if (!d.on.includes(o)) errors.push(`kanji: ${k} 음독 ${o} 없음 (${d.on})`);
  for (const u of kuns) if (!d.kun.includes(u)) errors.push(`kanji: ${k} 훈독 ${u} 없음 (${d.kun})`);
  const eum = hunEum.split(' ').at(-1);
  if (!d.ko.includes(eum)) warnings.push(`kanji: ${k} 한국 음 ${eum} ≠ KANJIDIC ${d.ko}`);
  const v = vocabByFront.get(ex);
  if (!v) errors.push(`kanji: ${k} 대표 어휘 ${ex}가 어휘 목록에 없음`);
  const reading = [ons.length && `음 ${ons.join('·')}`, kuns.length && `훈 ${kuns.map((u) => u.replace(/\.(.*)/, '($1)')).join('·')}`].filter(Boolean).join(' / ');
  const stage = level === 'N5' ? 2 : 3;
  kanji.push({
    id: `kanji:${k}`, kind: 'kanji', level, stage, order: kanji.filter((x) => x.level === level).length,
    front: k, reading, meaningKo: hunEum,
    examples: v ? [{ ja: v.front, ko: `${v.reading ?? v.front} · ${v.meaningKo}` }] : [],
    tags: [`획수-${d.strokes}`],
  });
}
out('kanji.json', kanji);

// ---- 획순 (KanjiVG, CC BY-SA 3.0): <사전 폴더>/kanjivg/<코드포인트 5자리>.svg ----
const strokes = kanji.map(({ front: k }) => {
  const file = join(dir, 'kanjivg', `${k.codePointAt(0).toString(16).padStart(5, '0')}.svg`);
  if (!existsSync(file)) {
    errors.push(`strokes: ${k} KanjiVG 파일 없음 ${file}`);
    return [k, []];
  }
  // 획 id(-s1, -s2 …) 순서대로 path만 추출
  const paths = [...readFileSync(file, 'utf8').matchAll(/<path id="kvg:[0-9a-f]+-s(\d+)"[^>]*\sd="([^"]+)"/g)]
    .sort((a, b) => a[1] - b[1])
    .map((m) => m[2]);
  const expectedStrokes = kd.get(k).strokes;
  if (paths.length !== expectedStrokes) warnings.push(`strokes: ${k} KanjiVG ${paths.length}획 ≠ KANJIDIC ${expectedStrokes}획`);
  if (!paths.length) errors.push(`strokes: ${k} 획 없음`);
  return [k, paths];
});
out('strokes.json', strokes);
// ---- 문법 ----
const grammar = [];
let cur;
level = 'N5';
for (const l of lines('grammar.txt')) {
  if (l.startsWith('@')) {
    level = l.slice(1);
    continue;
  }
  if (l.startsWith('- ')) {
    const [raw, ko, d] = l.slice(2).split('|');
    const m = [...raw.matchAll(/\{([^}]+)\}/g)];
    if (m.length !== 1 || !ko) errors.push(`grammar: ${cur?.front} 예문 형식 오류 ${l}`);
    const chunks = raw.replace(/[{}]/g, '').split('/');
    cur.examples.push({ ja: chunks.join(''), ko, chunks, target: m[0]?.[1], ...(d ? { distractors: d.split(',') } : {}) });
    continue;
  }
  const [front, conn, meaningKo] = l.split('|');
  if (!meaningKo) errors.push(`grammar: 형식 오류 ${l}`);
  cur = { id: `grammar:${front}`, kind: 'grammar', level, stage: level === 'N5' ? 2 : 3, order: grammar.filter((g) => g.level === level).length, front, reading: conn, meaningKo, examples: [], tags: [] };
  grammar.push(cur);
}
for (const g of grammar) if (!g.examples.length) errors.push(`grammar: 예문 없음 ${g.front}`);
if (new Set(grammar.map((g) => g.id)).size !== grammar.length) errors.push('grammar: id 중복');
out('grammar.json', grammar);

// ---- 독해 ----
const reading = [];
level = 'N5';
for (const l of lines('reading.txt')) {
  if (l.startsWith('@')) level = l.slice(1);
  else if (l.startsWith('= ')) reading.push({ id: `reading:${reading.length}`, level, stage: level === 'N5' ? 2 : 3, title: l.slice(2), ja: '', ko: '', questions: [] });
  else if (l.startsWith('~ ')) reading.at(-1).ko = l.slice(2);
  else if (l.startsWith('? ')) {
    const [q, answer, ...wrong] = l.slice(2).split('|');
    if (wrong.length !== 3) errors.push(`reading: 보기 4개가 아님 ${l}`);
    reading.at(-1).questions.push({ q, answer, wrong });
  } else reading.at(-1).ja += l;
}
for (const r of reading) if (!r.ja || !r.ko || !r.questions.length) errors.push(`reading: 불완전 ${r.title}`);
out('reading.json', reading);

if (warnings.length) console.warn(warnings.join('\n'));

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`어휘 N5 ${n5.length} / N4 ${n4.length} / 합계 ${n5.length + n4.length}`);
console.log(`한자 ${kanji.length} (획순 ${strokes.filter((x) => x[1].length).length}) / 이모지 ${[...n5, ...n4].filter((v) => v.emoji).length}`);
console.log(`독해 ${reading.length}`);
console.log(`문법 N5 ${grammar.filter((g) => g.level === 'N5').length} / N4 ${grammar.filter((g) => g.level === 'N4').length}`);
