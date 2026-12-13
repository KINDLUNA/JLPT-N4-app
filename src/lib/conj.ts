// 동사·형용사 활용 (활용 드릴용). 규칙 + 예외, 그리고 흔한 실수로 오답 보기를 만든다
import { shuffle } from './kana';
import type { Item } from './types';

export type Form = 'masu' | 'te' | 'ta' | 'nai' | 'pot' | 'vol' | 'ba' | 'adjNai' | 'adjTa' | 'adjTe' | 'adjNakatta';

export const FORM_KO: Record<Form, string> = {
  masu: 'ます형',
  te: 'て형',
  ta: 'た형',
  nai: 'ない형',
  pot: '가능형',
  vol: '의지형',
  ba: 'ば형(가정)',
  adjNai: '부정 (~지 않다)',
  adjTa: '과거 (~었다)',
  adjTe: 'て형 (~고)',
  adjNakatta: '과거 부정',
};
export const VERB_FORMS_N5: Form[] = ['masu', 'te', 'ta', 'nai'];
export const VERB_FORMS_N4: Form[] = ['pot', 'vol', 'ba'];
export const ADJ_FORMS: Form[] = ['adjNai', 'adjTa', 'adjTe', 'adjNakatta'];

// 사전 품사 태그만으로는 な형용사가 부정확해서(大人·たくさん 등) 실제로 「〜な」로 쓰는 것만
export const NA_ADJ = new Set(
  '綺麗 静か 賑やか 有名 親切 元気 暇 便利 不便 好き 嫌い 大好き 上手 下手 大丈夫 大切 大変 丈夫 嫌 残念 真面目 丁寧 適当 特別 熱心 複雑 普通 変 無理 大事 簡単 立派 得意 苦手 幸せ 安全 危険 自由 必要 新鮮 素敵 不安 楽 面倒 迷惑 正直 様々 平気 退屈 派手 地味 豊か 意外'.split(' '),
);
// 경어 동사는 ます형이 불규칙(いらっしゃいます 등)이라 드릴에서 제외
const SKIP_VERBS = new Set(['いらっしゃる', 'おっしゃる', '下さる', 'おいでになる', 'ご覧になる']);

const ROW = { u: 'うくぐすつぬぶむる', i: 'いきぎしちにびみり', a: 'わかがさたなばまら', e: 'えけげせてねべめれ', o: 'おこごそとのぼもろ' };
const shift = (c: string, to: keyof typeof ROW) => ROW[to][ROW.u.indexOf(c)];

export type Kind = 'g1' | 'g2' | 'g3' | 'i' | 'na';

export function kindOf(item: Item): Kind | undefined {
  const t = item.tags?.[0];
  if (t === '동사-1그룹' && !SKIP_VERBS.has(item.front)) return 'g1';
  if (t === '동사-2그룹') return 'g2';
  if (t === '동사-3그룹') return 'g3';
  if (t === 'い형용사') return 'i';
  if (NA_ADJ.has(item.front)) return 'na';
}

/** 활용형과 규칙 설명. word는 표기(食べる) 또는 읽기(たべる) 어느 쪽이든 끝 글자 기준으로 변형 */
export function conjugate(word: string, kind: Kind, form: Form): { form: string; rule: string } | undefined {
  const base = word.slice(0, -1);
  const c = word.at(-1)!;
  if (kind === 'g1') {
    if (!ROW.u.includes(c)) return;
    const iku = word.endsWith('行く') || word === 'いく';
    const onbin = (t: string) => {
      if (iku) return { form: base + 'っ' + t, rule: `예외: 行く → 行っ${t}` };
      const [end, how] = 'うつる'.includes(c) ? ['っ', 'う·つ·る'] : 'むぶぬ'.includes(c) ? ['ん', 'む·ぶ·ぬ'] : c === 'く' ? ['い', 'く'] : c === 'ぐ' ? ['い', 'ぐ'] : ['し', 'す'];
      const voiced = 'むぶぬぐ'.includes(c);
      const suffix = voiced ? (t === 'て' ? 'で' : 'だ') : t;
      return { form: base + end + suffix, rule: `1그룹: 〜${how} → 〜${end}${suffix}` };
    };
    switch (form) {
      case 'masu': return { form: base + shift(c, 'i') + 'ます', rule: `1그룹: 끝 〜${c}를 い단(${shift(c, 'i')})으로 + ます` };
      case 'te': return onbin('て');
      case 'ta': return onbin('た');
      case 'nai':
        if (word === 'ある') return { form: 'ない', rule: '예외: ある의 부정은 ない' };
        return { form: base + shift(c, 'a') + 'ない', rule: c === 'う' ? '1그룹: 〜う는 あ가 아니라 わ + ない' : `1그룹: 끝 〜${c}를 あ단(${shift(c, 'a')})으로 + ない` };
      case 'pot': return { form: base + shift(c, 'e') + 'る', rule: `1그룹: 끝 〜${c}를 え단(${shift(c, 'e')})으로 + る` };
      case 'vol': return { form: base + shift(c, 'o') + 'う', rule: `1그룹: 끝 〜${c}를 お단(${shift(c, 'o')})으로 + う` };
      case 'ba': return { form: base + shift(c, 'e') + 'ば', rule: `1그룹: 끝 〜${c}를 え단(${shift(c, 'e')})으로 + ば` };
    }
  }
  if (kind === 'g2') {
    if (c !== 'る') return;
    const end = { masu: 'ます', te: 'て', ta: 'た', nai: 'ない', pot: 'られる', vol: 'よう', ba: 'れば' }[form as string];
    if (!end) return;
    return { form: base + end, rule: `2그룹: る를 떼고 + ${end}` };
  }
  if (kind === 'g3') {
    const suru = { masu: 'します', te: 'して', ta: 'した', nai: 'しない', pot: 'できる', vol: 'しよう', ba: 'すれば' } as Record<string, string>;
    const kuru = { masu: 'きます', te: 'きて', ta: 'きた', nai: 'こない', pot: 'こられる', vol: 'こよう', ba: 'くれば' } as Record<string, string>;
    if (word === 'する' && suru[form]) return { form: suru[form], rule: `3그룹(불규칙): する → ${suru[form]}` };
    if ((word === 'くる' || word === '来る') && kuru[form]) {
      const k = kuru[form];
      return { form: word === '来る' ? '来' + k.slice(1) : k, rule: `3그룹(불규칙): くる → ${k}` };
    }
    return;
  }
  if (kind === 'i') {
    if (c !== 'い') return;
    const ii = word === 'いい';
    const stem = ii ? 'よ' : base;
    const end = { adjNai: 'くない', adjTa: 'かった', adjTe: 'くて', adjNakatta: 'くなかった' }[form as string];
    if (!end) return;
    return { form: stem + end, rule: ii ? `예외: いい → よ${end}` : `い형용사: い를 떼고 + ${end}` };
  }
  if (kind === 'na') {
    const end = { adjNai: 'じゃない', adjTa: 'だった', adjTe: 'で', adjNakatta: 'じゃなかった' }[form as string];
    if (!end) return;
    return { form: word + end, rule: `な형용사: + ${end}` };
  }
}

const ADJ_END_I: Partial<Record<Form, string>> = { adjNai: 'くない', adjTa: 'かった', adjTe: 'くて', adjNakatta: 'くなかった' };
const ADJ_END_NA: Partial<Record<Form, string>> = { adjNai: 'じゃない', adjTa: 'だった', adjTe: 'で', adjNakatta: 'じゃなかった' };

/** 흔한 실수로 만든 오답 후보: 다른 그룹 규칙, 음편 혼동, 단 혼동, 형용사 종류 혼동 */
function mistakes(word: string, kind: Kind, form: Form): string[] {
  const base = word.slice(0, -1);
  const c = word.at(-1)!;
  const out: string[] = [];
  const add = (...xs: (string | undefined)[]) => xs.forEach((x) => x && out.push(x));
  if (kind === 'g1') add(conjugate(word, 'g2', form)?.form); // 帰る → 帰ます
  if (kind === 'g2') add(conjugate(word, 'g1', form)?.form); // 食べる → 食べります
  if (kind === 'g3') {
    // する·くる 첫 글자의 모음을 틀리게 (こない ↔ きない·くない)
    const right = conjugate(word, 'g3', form)!.form;
    if (word === 'する' && form === 'pot') add('される', 'しれる'); // できる는 모양이 달라 수동형 등과 혼동
    else for (const h of word === 'する' ? 'さしすせ' : 'きくこ') add(h + right.slice(1));
    add(conjugate(word, 'g1', form)?.form, conjugate(word, 'g2', form)?.form);
    add(word + { masu: 'ます', te: 'て', ta: 'た', nai: 'ない', pot: 'れる', vol: 'よう', ba: 'ば' }[form as string]); // 사전형에 그대로 붙이는 실수
  }
  if (kind === 'g1' || kind === 'g2') {
    if (form === 'te' || form === 'ta') add(...(form === 'te' ? ['って', 'んで', 'いて', 'いで', 'して'] : ['った', 'んだ', 'いた', 'いだ', 'した']).map((e) => base + e));
    const g1 = kind === 'g1';
    if (form === 'masu') add(word + 'ます', g1 ? base + shift(c, 'e') + 'ます' : base + 'ります', g1 ? base + shift(c, 'a') + 'ます' : base + 'れます');
    if (form === 'nai') add(...(g1 ? [base + shift(c, 'i') + 'ない', base + shift(c, 'e') + 'ない', base + shift(c, 'o') + 'ない'] : [base + 'らない', base + 'れない', word + 'ない']), c === 'う' ? base + 'あない' : undefined);
    if (form === 'pot') add(g1 ? base + shift(c, 'a') + 'れる' : base + 'れる', base + 'れれる', g1 ? base + shift(c, 'a') + 'せる' : base + 'させる'); // 수동·ら抜き·사역과 혼동
    if (form === 'vol') add(word + 'よう', g1 ? base + shift(c, 'i') + 'よう' : base + 'ろう', g1 ? base + shift(c, 'a') + 'う' : base + 'らう');
    if (form === 'ba') add(word + 'ば', g1 ? base + shift(c, 'a') + 'ば' : base + 'ければ', g1 ? base + shift(c, 'i') + 'ば' : base + 'らば');
  }
  if (kind === 'i') add(word + ADJ_END_NA[form]!, word + ADJ_END_I[form]!, base + ADJ_END_NA[form]!); // 高いじゃない·高いくない·高じゃない
  if (kind === 'na') add(word + ADJ_END_I[form]!, word + 'な' + ADJ_END_NA[form]!, word + 'だ' + ADJ_END_NA[form]!); // 綺麗くない (きれい는 い로 끝나도 な형용사)
  return out;
}

export interface ConjQuestion {
  item: Item;
  form: Form;
  answer: string;
  answerReading?: string; // 한자 표기일 때 읽기
  options: string[];
  rule: string;
}

export function conjQuestion(item: Item, form: Form, rand = Math.random): ConjQuestion | undefined {
  const kind = kindOf(item);
  if (!kind) return;
  const isVerbForm = !ADJ_FORMS.includes(form);
  if (isVerbForm !== (kind === 'g1' || kind === 'g2' || kind === 'g3')) return;
  // 3그룹은 한자(来)로 쓰면 こない·きない가 똑같이 보이므로 가나로
  const word = kind === 'g3' ? (item.reading ?? item.front) : item.front;
  const r = conjugate(word, kind, form);
  if (!r) return;
  const wrong = [...new Set(mistakes(word, kind, form))].filter((w) => w !== r.form);
  if (wrong.length < 3) return;
  const reading = item.reading && kind !== 'g3' ? conjugate(item.reading, kind, form)?.form : undefined;
  return { item, form, answer: r.form, answerReading: reading !== r.form ? reading : undefined, options: shuffle([r.form, ...shuffle(wrong, rand).slice(0, 3)], rand), rule: r.rule };
}
