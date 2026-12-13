import { useEffect, useState } from 'react';
import Confetti from '../components/Confetti';
import StrokeOrder from '../components/StrokeOrder';
import { loadSrsItems } from '../lib/content';
import { today } from '../lib/date';
import { getReviews, saveGrade } from '../lib/db';
import { todayPlan } from '../lib/plan';
import { buildQueue, grade, GRADE_LABELS, type Grade } from '../lib/srs';
import { speak, useJaVoice } from '../lib/tts';
import type { Item, Review as R } from '../lib/types';

const KIND_KO = { kana: '가나', vocab: '어휘', kanji: '한자', grammar: '문법' };

export default function Review() {
  const voice = useJaVoice();
  const [reviews, setReviews] = useState<Map<string, R>>();
  const [queue, setQueue] = useState<Item[]>([]);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    Promise.all([getReviews(), loadSrsItems()]).then(([rv, items]) => {
      setReviews(rv);
      setQueue(buildQueue(items, rv, today(), todayPlan(rv.values(), today()).newLeft));
    });
  }, []);

  if (!reviews) return null;
  const item = queue[0];
  if (!item)
    return (
      <section className="card center pop-in">
        <Confetti />
        <p className="big float">✅</p>
        <p>오늘 복습할 카드를 모두 끝냈습니다.</p>
        <a className="btn primary wide" href="#/quiz">퀴즈로 확인하기</a>
      </section>
    );

  const prev = reviews.get(item.id);
  const d = today();
  const rate = (g: Grade) => {
    const r = grade(item.id, prev, g, d);
    setReviews(new Map(reviews).set(item.id, r));
    saveGrade(r, !prev, g >= 2, d);
    setQueue((q) => (g === 0 ? [...q.slice(1), item] : q.slice(1))); // 다시 → 세션 끝에 한 번 더
    setShown(false);
  };

  return (
    <>
      <p className="muted small">남은 카드 {queue.length}</p>
      <section key={item.id + queue.length} className="card flash slide-in">
        <p className="muted small">
          {KIND_KO[item.kind]}
          {!prev && ' · 신규'}
        </p>
        <div className="flash-front ja">{item.front}</div>
        {shown && (
          <div className="flash-back flip-in">
            {item.emoji && <p className="card-emoji pop-in" aria-hidden="true">{item.emoji}</p>}
            {item.kind === 'kanji' && <StrokeOrder kanji={item.front} />}
            {item.reading && <p className="ja reading">{item.reading}</p>}
            <p className="meaning">{item.meaningKo}</p>
            {item.examples?.map((e) => (
              <p key={e.ja} className="example">
                <span className="ja">{e.ja}</span>
                {voice && <button className="icon" onClick={() => speak(e.ja)} aria-label="예문 듣기">🔊</button>}
                <br />
                <span className="muted small">{e.ko}</span>
              </p>
            ))}
          </div>
        )}
        {shown && voice && item.kind === 'vocab' && (
          <button className="icon" onClick={() => speak(item.front)} aria-label="발음 듣기">🔊</button>
        )}
      </section>
      {shown ? (
        <div className="grades">
          {([0, 1, 2, 3] as Grade[]).map((g) => {
            const days = grade(item.id, prev, g, d).intervalDays;
            return (
              <button key={g} className={`grade g${g}`} onClick={() => rate(g)}>
                {GRADE_LABELS[g]}
                <span className="small">{days === 0 ? '오늘' : `${days}일`}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <button className="primary wide tall" onClick={() => setShown(true)}>정답 보기</button>
      )}
    </>
  );
}
