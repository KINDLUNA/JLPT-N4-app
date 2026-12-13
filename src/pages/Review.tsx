import { useEffect, useState } from 'react';
import Confetti from '../components/Confetti';
import StrokeOrder from '../components/StrokeOrder';
import { today } from '../lib/date';
import { getReviews, logActivity, pullDue, saveGrade } from '../lib/db';
import { loadSrsItems } from '../lib/content';
import { loadToday } from '../lib/session';
import { getReports, setReports } from '../lib/settings';
import { grade, GRADE_LABELS, weakCards, type Grade } from '../lib/srs';
import { speak, useJaVoice } from '../lib/tts';
import type { Item, Review as R } from '../lib/types';

const KIND_KO = { kana: '가나', vocab: '어휘', kanji: '한자', grammar: '문법' };
const QUICK_CARDS = 10; // 5분 모드: 밀린 복습 위주로 이만큼
const WEAK_CARDS = 20; // 약점 집중 복습 한 번에 이만큼

export default function Review({ quick = false, weak = false }: { quick?: boolean; weak?: boolean }) {
  const voice = useJaVoice();
  const [reviews, setReviews] = useState<Map<string, R>>();
  const [queue, setQueue] = useState<Item[]>([]);
  const [recovery, setRecovery] = useState(false);
  const [shown, setShown] = useState(false);
  const [missed, setMissed] = useState<Set<string>>(new Set()); // 약점 모드: 모른 카드
  const [reports, setRep] = useState<Record<string, string>>({});
  useEffect(() => void getReports().then(setRep), []);

  useEffect(() => {
    if (weak)
      Promise.all([getReviews(), loadSrsItems()]).then(([rv, items]) => {
        setReviews(rv);
        setQueue(weakCards(items, rv, WEAK_CARDS));
      });
    else
      loadToday(today()).then(({ rv, plan, queue }) => {
        setReviews(rv);
        setRecovery(plan.recovery);
        setQueue(quick ? queue.slice(0, QUICK_CARDS) : queue);
      });
  }, [quick, weak]);

  if (!reviews) return null;
  const item = queue[0];
  if (!item && weak)
    return (
      <section className="card center pop-in">
        {missed.size === 0 ? (
          <>
            <p className="big float">🎯</p>
            <p>약점 카드가 없어요. 자주 틀리는 카드가 생기면 여기에 모여요.</p>
          </>
        ) : (
          <>
            <Confetti />
            <p className="big float">🎯</p>
            <p>약점 복습 끝! 모른 {missed.size}장은 오늘 복습에 한 번 더 나와요.</p>
          </>
        )}
        <a className="btn primary wide" href="#/review">오늘 복습으로</a>
        <a className="btn wide" href="#/progress">진도 화면으로</a>
      </section>
    );
  if (!item)
    return quick ? (
      <section className="card center pop-in">
        <Confetti />
        <p className="big float">⚡</p>
        <p>5분 복습 끝! 오늘도 이어 갔어요.</p>
        <a className="btn primary wide" href="#/review">여유 있으면 계속하기</a>
        <a className="btn wide" href="#/">오늘 화면으로</a>
      </section>
    ) : (
      <section className="card center pop-in">
        <Confetti />
        <p className="big float">✅</p>
        <p>{recovery ? '오늘 분량 끝! 남은 밀린 카드는 내일 이어서 나와요.' : '오늘 복습할 카드를 모두 끝냈습니다.'}</p>
        <a className="btn primary wide" href="#/quiz">퀴즈로 확인하기</a>
        <a className="btn wide" href="#/weak">🎯 약점 집중 복습</a>
      </section>
    );

  const d = today();
  // 약점 모드: 복습 일정은 바꾸지 않음 (미리 '좋음'을 주면 간격이 잘못 늘어나므로)
  const known = () => {
    logActivity(d);
    setQueue((q) => q.slice(1));
    setShown(false);
  };
  const unknown = () => {
    pullDue(item.id, d);
    setMissed((m) => new Set(m).add(item.id));
    setQueue((q) => [...q.slice(1), item]);
    setShown(false);
  };

  const prev = reviews.get(item.id);
  const rate = (g: Grade) => {
    const r = grade(item.id, prev, g, d);
    setReviews(new Map(reviews).set(item.id, r));
    saveGrade(r, !prev, g >= 2, d);
    setQueue((q) => (g === 0 ? [...q.slice(1), item] : q.slice(1))); // 다시 → 세션 끝에 한 번 더
    setShown(false);
  };

  return (
    <>
      <p className="muted small">
        {quick && '⚡ 5분 모드 · '}
        {weak && '🎯 약점 집중 · '}
        {recovery && '🌱 복귀 모드 · '}남은 카드 {queue.length}
      </p>
      <section key={item.id + queue.length} className="card flash slide-in">
        <p className="muted small">
          {KIND_KO[item.kind]}
          {!prev && ' · 신규'}
          {weak && prev && ` · 틀린 횟수 ${prev.lapses}`}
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
        {shown && (
          <button
            className={`report ${reports[item.id] ? 'on' : ''}`}
            aria-pressed={!!reports[item.id]}
            onClick={() => {
              const { [item.id]: had, ...rest } = reports;
              const next = had ? rest : { ...reports, [item.id]: d };
              setRep(next);
              setReports(next);
            }}
          >
            ⚑ {reports[item.id] ? '이상해요 표시됨' : '이 카드 이상해요'}
          </button>
        )}
      </section>
      {shown && weak ? (
        <div className="grades two">
          <button className="grade g0" onClick={unknown}>몰랐어요<span className="small">오늘 다시</span></button>
          <button className="grade g2" onClick={known}>알았어요<span className="small">일정 유지</span></button>
        </div>
      ) : shown ? (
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
