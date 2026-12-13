import { useEffect, useState } from 'react';
import kanaData from '../data/kana.json';
import type { Item } from '../lib/types';
import { getKV, logActivity, setKV } from '../lib/db';
import { today } from '../lib/date';
import { accuracy, label, options, pickNext, type Stats } from '../lib/kana';
import { speak, useJaVoice } from '../lib/tts';
import Confetti from '../components/Confetti';
import { loadSrsItems } from '../lib/content';
import { kanaWords, wordQuestion, type WordQuestion } from '../lib/kanaword';

const KANA = kanaData as Item[];
const GROUPS = [
  { id: 'basic', name: '기본' },
  { id: 'dakuon', name: '탁음' },
  { id: 'yoon', name: '요음' },
];
const SESSION = 20;
// 기본 46자를 오십음도 5열 배치로 (-1 = 빈칸)
const BASIC_LAYOUT = [...Array(35).keys(), 35, -1, 36, -1, 37, 38, 39, 40, 41, 42, 43, -1, -1, -1, 44, 45];

type Mode = 'table' | 'read' | 'pick' | 'word'; // 표 / 글자→발음 / 발음→글자 / 단어 읽기

export default function Kana() {
  const [script, setScript] = useState<'hiragana' | 'katakana'>('hiragana');
  const [groups, setGroups] = useState(['basic']);
  const [mode, setMode] = useState<Mode>('table');
  const [stats, setStats] = useState<Stats>({});
  useEffect(() => void getKV<Stats>('kanaStats', {}).then(setStats), []);

  const pool = KANA.filter((k) => k.tags![0] === script && groups.includes(k.tags![1]));
  const toggle = (g: string) =>
    setGroups((gs) => (gs.includes(g) ? (gs.length > 1 ? gs.filter((x) => x !== g) : gs) : [...gs, g]));

  const record = (k: Item, ok: boolean) => {
    const s = stats[k.front] ?? { c: 0, w: 0 };
    const next = { ...stats, [k.front]: ok ? { ...s, c: s.c + 1 } : { ...s, w: s.w + 1 } };
    setStats(next);
    setKV('kanaStats', next); // 답할 때마다 저장 → 중간 이탈해도 유지
    logActivity(today());
  };

  return (
    <>
      <div className="seg">
        <button className={script === 'hiragana' ? 'on' : ''} onClick={() => setScript('hiragana')}>히라가나</button>
        <button className={script === 'katakana' ? 'on' : ''} onClick={() => setScript('katakana')}>가타카나</button>
      </div>
      {mode !== 'word' && (
      <div className="seg">
        {GROUPS.map((g) => (
          <button key={g.id} className={groups.includes(g.id) ? 'on' : ''} onClick={() => toggle(g.id)} aria-pressed={groups.includes(g.id)}>
            {g.name}
          </button>
        ))}
      </div>
      )}
      <div className="seg">
        <button className={mode === 'table' ? 'on' : ''} onClick={() => setMode('table')}>표</button>
        <button className={mode === 'read' ? 'on' : ''} onClick={() => setMode('read')}>글자→음</button>
        <button className={mode === 'pick' ? 'on' : ''} onClick={() => setMode('pick')}>음→글자</button>
        <button className={mode === 'word' ? 'on' : ''} onClick={() => setMode('word')}>단어</button>
      </div>
      {mode === 'table' ? (
        <Table pool={pool} stats={stats} />
      ) : mode === 'word' ? (
        <WordDrill key={script} script={script} />
      ) : (
        <Drill key={mode + script + groups.join()} pool={pool} stats={stats} reverse={mode === 'pick'} onAnswer={record} />
      )}
    </>
  );
}

function Table({ pool, stats }: { pool: Item[]; stats: Stats }) {
  const voice = useJaVoice();
  const cell = (k: Item) => {
    const acc = accuracy(stats[k.front]);
    return (
      <button key={k.id} className="kana-cell" onClick={() => speak(k.front)}>
        <span className="kana-char">{k.front}</span>
        <span className="kana-sub">{label(k)}</span>
        {acc !== undefined && <span className={`kana-acc ${acc >= 0.8 ? 'good' : acc < 0.5 ? 'bad' : ''}`}>{Math.round(acc * 100)}%</span>}
      </button>
    );
  };
  return (
    <>
      {!voice && <p className="muted small">이 기기에 일본어 음성이 없어 발음 재생을 할 수 없습니다. (설정 → 언어에서 일본어 음성을 추가하면 됩니다)</p>}
      {GROUPS.map((g) => {
        const items = pool.filter((k) => k.tags![1] === g.id);
        if (!items.length) return null;
        const yoon = g.id === 'yoon';
        return (
          <section key={g.id} className="card">
            <h2 className="h2">{g.name}</h2>
            <div className={`kana-grid ${yoon ? 'cols3' : ''}`}>
              {g.id === 'basic' ? BASIC_LAYOUT.map((i, n) => (i < 0 ? <span key={'x' + n} /> : cell(items[i]))) : items.map(cell)}
            </div>
          </section>
        );
      })}
      {pool.some((k) => k.tags![1] === 'basic') && <Rules voice={voice} />}
    </>
  );
}

const RULES = [
  { t: '촉음 っ/ッ', d: '작은 つ는 다음 자음 앞에서 한 박자 멈춤', ex: [['きって', '우표'], ['がっこう', '학교']] },
  { t: '장음', d: '모음을 한 박자 더 길게. 가타카나는 ー로 표시', ex: [['おかあさん', '어머니'], ['せんせい', '선생님'], ['コーヒー', '커피']] },
];

function Rules({ voice }: { voice: boolean }) {
  return (
    <section className="card">
      <h2 className="h2">촉음·장음</h2>
      {RULES.map((r) => (
        <div key={r.t} className="rule">
          <b>{r.t}</b> <span className="muted small">{r.d}</span>
          <div className="rule-ex">
            {r.ex.map(([ja, ko]) => (
              <button key={ja} onClick={() => speak(ja)} disabled={!voice}>
                {ja} <span className="muted small">{ko}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

function Drill({ pool, stats, reverse, onAnswer }: { pool: Item[]; stats: Stats; reverse: boolean; onAnswer: (k: Item, ok: boolean) => void }) {
  const voice = useJaVoice();
  const [n, setN] = useState(0);
  const [score, setScore] = useState(0);
  const [wrong, setWrong] = useState<Item[]>([]);
  const [q, setQ] = useState(() => newQ(pool, stats));
  const [picked, setPicked] = useState<Item>();
  const [combo, setCombo] = useState(0);

  const next = () => {
    setPicked(undefined);
    setN((x) => x + 1);
    setQ(newQ(pool, stats, q.target.id));
  };

  const answer = (k: Item) => {
    if (picked) return;
    const ok = label(k) === label(q.target);
    setPicked(k);
    onAnswer(q.target, ok);
    speak(q.target.front);
    setCombo((c) => (ok ? c + 1 : 0));
    if (ok) {
      setScore((s) => s + 1);
      setTimeout(next, 700);
    } else setWrong((w) => (w.includes(q.target) ? w : [...w, q.target]));
  };

  if (n >= SESSION)
    return (
      <section className="card center pop-in">
        {score >= SESSION * 0.8 && <Confetti />}
        <p className="big">{score} / {SESSION}</p>
        <p>{score === SESSION ? '만점! 🏆' : score >= SESSION * 0.8 ? '아주 좋아요! 🎉' : '틀린 글자는 더 자주 나와요 💪'}</p>
        {wrong.length > 0 && <p>틀린 글자: <span className="ja">{wrong.map((k) => k.front).join(' ')}</span></p>}
        <button className="primary" onClick={() => { setN(0); setScore(0); setWrong([]); setCombo(0); setQ(newQ(pool, stats)); setPicked(undefined); }}>한 번 더</button>
      </section>
    );

  const t = q.target;
  return (
    <section className="card">
      <p className="muted small">
        {n + 1} / {SESSION} · 정답 {score}
        {combo >= 3 && <span key={combo} className="combo pop-in"> · 🔥{combo}연속</span>}
      </p>
      <div className="qbar"><div style={{ width: `${(100 * n) / SESSION}%` }} /></div>
      <div key={n} className={`prompt slide-in ${picked ? (label(picked) === label(t) ? 'pop' : 'shake') : ''}`}>
        {reverse ? <span className="prompt-ko">{label(t)}</span> : <span className="kana-char huge">{t.front}</span>}
        {reverse && voice && <button onClick={() => speak(t.front)} aria-label="발음 듣기">🔊</button>}
      </div>
      <div className="opts">
        {q.opts.map((k) => {
          const st = picked && (label(k) === label(t) ? 'good' : k === picked ? 'bad' : '');
          return (
            <button key={k.id} className={`opt ${st || ''} ${st === 'good' ? 'pop' : ''} ${reverse ? 'ja-opt' : ''}`} onClick={() => answer(k)}>
              {reverse ? k.front : label(k)}
            </button>
          );
        })}
      </div>
      {picked && label(picked) !== label(t) && (
        <button className="primary wide" onClick={next}>다음</button>
      )}
    </section>
  );
}

function newQ(pool: Item[], stats: Stats, prevId?: string) {
  const target = pickNext(pool, stats, prevId);
  return { target, opts: options(target, pool) };
}

/** 단어 읽기: N5 단어를 가나로 보고 읽는 법(로마자) 고르기. 오답은 촉음·장음·요음·탁음을 살짝 바꾼 것 */
function WordDrill({ script }: { script: 'hiragana' | 'katakana' }) {
  const voice = useJaVoice();
  const [words, setWords] = useState<{ kana: string; item: Item }[]>();
  const [qs, setQs] = useState<WordQuestion[]>([]);
  const [n, setN] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<string>();
  const [combo, setCombo] = useState(0);

  const newSession = (ws: { kana: string; item: Item }[]) => {
    const pool = [...ws].sort(() => Math.random() - 0.5).slice(0, SESSION);
    setQs(pool.map((w) => wordQuestion(w, ws)!).filter(Boolean));
    setN(0);
    setScore(0);
    setCombo(0);
    setPicked(undefined);
  };
  useEffect(() => {
    loadSrsItems().then((items) => {
      const ws = kanaWords(items.filter((i) => i.level === 'N5'), script);
      setWords(ws);
      newSession(ws);
    });
  }, [script]);

  if (!words) return null;
  const q = qs[n];
  if (!q)
    return (
      <section className="card center pop-in">
        {score >= qs.length * 0.8 && <Confetti />}
        <p className="big">{score} / {qs.length}</p>
        <p>{score === qs.length ? '완벽해요! 🏆' : '틀린 단어는 다시 나왔어요. 촉음(っ)·장음(ー)을 눈여겨보세요 💪'}</p>
        <button className="primary wide" onClick={() => newSession(words)}>새 단어로 한 번 더</button>
      </section>
    );

  const next = () => {
    setPicked(undefined);
    setN((x) => x + 1);
  };
  const answer = (o: string) => {
    if (picked) return;
    const ok = o === q.answer;
    setPicked(o);
    setCombo((c) => (ok ? c + 1 : 0));
    logActivity(today());
    speak(q.kana);
    if (ok) {
      setScore((s) => s + 1);
      setTimeout(next, 1100);
    } else setQs((list) => [...list, wordQuestion({ kana: q.kana, item: q.item }, words)!]); // 틀린 단어는 끝에 한 번 더
  };
  const ok = picked === q.answer;

  return (
    <section className="card">
      <p className="muted small">
        {n + 1} / {qs.length} · 정답 {score}
        {combo >= 3 && <span key={combo} className="combo pop-in"> · 🔥{combo}연속</span>}
      </p>
      <div className="qbar"><div style={{ width: `${(100 * n) / qs.length}%` }} /></div>
      <div key={n} className={`prompt slide-in ${picked ? (ok ? 'pop' : 'shake') : ''}`}>
        <span className="kana-char word">{q.kana}</span>
        {voice && picked && <button className="icon" onClick={() => speak(q.kana)} aria-label="발음 듣기">🔊</button>}
      </div>
      {picked && (
        <p className="center fade-in-block">
          {q.item.emoji && <span aria-hidden="true">{q.item.emoji} </span>}
          <b>{q.item.meaningKo}</b>
          {q.item.front !== q.kana && <span className="ja muted"> · {q.item.front}</span>}
        </p>
      )}
      <div className="opts">
        {q.options.map((o) => (
          <button key={o} className={`opt ${picked ? (o === q.answer ? 'good pop' : o === picked ? 'bad' : '') : ''}`} onClick={() => answer(o)}>
            {o}
          </button>
        ))}
      </div>
      {picked && !ok && <button className="primary wide" onClick={next}>다음</button>}
    </section>
  );
}
