import type { ReactNode } from 'react';
import Confetti from './Confetti';
import { useCountUp } from '../lib/useCountUp';

/** 드릴 상단: n번째 / 전체 · 정답 수 · 연속 정답 + 진행 막대 */
export function SessionBar({ n, total, score, combo = 0 }: { n: number; total: number; score: number; combo?: number }) {
  return (
    <>
      <p className="muted small">
        {n + 1} / {total} · 정답 {score}
        {combo >= 3 && <span key={combo} className="combo pop-in"> · 🔥{combo}연속</span>}
      </p>
      <div className="qbar"><div style={{ width: `${(100 * n) / total}%` }} /></div>
    </>
  );
}

/** 드릴 끝 화면: 80% 이상이면 색종이, 만점이면 칭찬, 아니면 tip. children = 버튼들 */
export function SessionDone({ score, total, tip, children }: { score: number; total: number; tip: ReactNode; children: ReactNode }) {
  return (
    <section className="card center pop-in">
      {score >= total * 0.8 && <Confetti />}
      <p className="big">{score} / {total}</p>
      <p>{score === total ? '완벽해요! 🏆' : tip}</p>
      {children}
    </section>
  );
}

/** 결과 원형 그래프 (0 → pct% 로 차오름) */
export function ScoreRing({ pct }: { pct: number }) {
  const shown = useCountUp(pct);
  return (
    <div className="ring pop-in" style={{ ['--p' as string]: `${shown}%` }}>
      <span>{shown}%</span>
    </div>
  );
}
