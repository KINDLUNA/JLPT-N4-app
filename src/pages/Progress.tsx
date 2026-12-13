import { useEffect, useState } from 'react';
import kanaData from '../data/kana.json';
import PlanBars from '../components/PlanBars';
import BadgeGrid from '../components/BadgeGrid';
import { today } from '../lib/date';
import { getDays, getKV, getReviews, type TagStats } from '../lib/db';
import { accuracy, type Stats } from '../lib/kana';
import { stageOf, todayPlan } from '../lib/plan';
import { weekLabel, weeklyReports, type WeekReport } from '../lib/report';
import { useCountUp } from '../lib/useCountUp';

const DOW = ['월', '화', '수', '목', '금', '토', '일'];
const pct = (r?: number) => (r === undefined ? '–' : `${Math.round(r * 100)}%`);

export default function Progress() {
  const date = today();
  const [data, setData] = useState<{ weeks: WeekReport[]; learned: ReturnType<typeof todayPlan>['learned']; kana: number; weak: [string, number, number][] }>();

  useEffect(() => {
    Promise.all([getDays(), getReviews(), getKV<Stats>('kanaStats', {}), getKV<TagStats>('quizStats', {})]).then(([days, rv, kana, quiz]) => {
      const reviews = [...rv.values()];
      const weak = Object.entries(quiz)
        .filter(([, s]) => s.c + s.w >= 3)
        .map(([t, s]) => [t, s.c / (s.c + s.w), s.c + s.w] as [string, number, number])
        .sort((a, b) => a[1] - b[1])
        .slice(0, 5);
      setData({
        weeks: weeklyReports(days, reviews, date),
        learned: todayPlan(reviews, date).learned,
        kana: kanaData.filter((k) => (accuracy(kana[k.front]) ?? 0) >= 0.8).length,
        weak,
      });
    });
  }, [date]);

  if (!data) return null;
  const [cur, ...past] = data.weeks;
  return (
    <div className="stagger">
      <section className="card">
        <h2 className="h2">전체 진척 · {stageOf(date).n}단계</h2>
        <KanaMeter n={data.kana} total={kanaData.length} />
        <PlanBars learned={data.learned} date={date} />
      </section>

      <BadgeGrid />

      {cur ? <Week w={cur} current /> : <p className="card muted">12/14부터 주간 리포트가 쌓입니다.</p>}

      <section className="card">
        <h2 className="h2">약점 태그</h2>
        {data.weak.length ? (
          <ul className="weak">
            {data.weak.map(([t, r, n]) => (
              <li key={t}>
                <span>{t}</span>
                <span className={r < 0.6 ? 'bad' : ''}>{pct(r)} <span className="muted small">({n}문항)</span></span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted small">퀴즈를 풀면 자주 틀리는 유형·품사가 여기에 모입니다.</p>
        )}
        <a className="btn primary wide" href="#/weak">🎯 자주 틀린 카드 집중 복습</a>
      </section>

      {/* 지난 주는 기록 있는 주만, 최근 8주 */}
      {past.filter((w) => w.minutes || w.newCount || w.reviewCount || w.quizRate !== undefined).slice(0, 8).map((w) => (
        <Week key={w.start} w={w} />
      ))}
    </div>
  );
}

function KanaMeter({ n, total }: { n: number; total: number }) {
  const v = useCountUp(n);
  return (
    <div className="prog">
      <div className="row small">
        <span>가나 (정답률 80% 이상)</span>
        <span>{v} / {total}</span>
      </div>
      <div className="bar"><div style={{ width: `${(100 * n) / total}%` }} /></div>
    </div>
  );
}

function Week({ w, current = false }: { w: WeekReport; current?: boolean }) {
  const max = Math.max(30, ...w.dailyMinutes);
  const diff = w.learned - w.planned;
  const minutes = useCountUp(w.minutes);
  return (
    <section className="card">
      <h2 className="h2">{current ? '이번 주 · ' : ''}{weekLabel(w)}</h2>
      <div className="chart" aria-label="요일별 학습 시간(분)">
        {w.dailyMinutes.map((m, i) => (
          <div key={i} className="col">
            <span className="small muted">{m || ''}</span>
            <div className="colbar" style={{ height: `${(100 * m) / max}%`, animationDelay: `${i * 0.05}s` }} />
            <span className="small">{DOW[i]}</span>
          </div>
        ))}
      </div>
      <div className="stats">
        <div><b>{minutes}</b><span>분</span></div>
        <div><b>{w.newCount}</b><span>신규</span></div>
        <div><b>{w.reviewCount}</b><span>복습</span></div>
        <div><b>{pct(w.cardRate)}</b><span>카드 정답</span></div>
        <div><b>{pct(w.quizRate)}</b><span>퀴즈 정답</span></div>
        <div><b className={diff < 0 ? 'bad' : 'good'}>{diff >= 0 ? '+' : ''}{diff}</b><span>계획 대비</span></div>
      </div>
    </section>
  );
}
