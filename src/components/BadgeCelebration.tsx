import { useEffect, useState } from 'react';
import type { Badge } from '../lib/badges';
import Confetti from './Confetti';

/** 화면을 옮길 때마다 배지를 판정하고, 새로 딴 배지가 있으면 축하 창을 띄움 */
export default function BadgeCelebration({ route }: { route: string }) {
  const [newly, setNewly] = useState<Badge[]>([]);
  useEffect(() => {
    if (route === '/mock') return; // 시험 중엔 방해하지 않음 → 다른 화면으로 갈 때 축하
    // 화면을 빠르게 옮겨 판정이 겹쳐도 같은 배지는 한 번만
    // 배지 판정(가나 데이터 포함)은 첫 화면 번들에서 빼고 따로 로드
    import('../lib/badges').then((m) => m.checkBadges()).then((r) => r.newly.length && setNewly((n) => [...n, ...r.newly.filter((b) => !n.some((x) => x.id === b.id))]));
  }, [route]);
  if (!newly.length) return null;
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="badge-title" onClick={() => setNewly([])}>
      <Confetti count={60} />
      <div className="card center badge-pop pop-in" onClick={(e) => e.stopPropagation()}>
        <p className="small muted" id="badge-title">새 배지를 얻었어요!</p>
        {newly.map((b) => (
          <div key={b.id} className="badge-new">
            <span className="badge-icon float">{b.icon}</span>
            <b>{b.name}</b>
            <span className="small muted">{b.desc}</span>
          </div>
        ))}
        <button className="primary wide" onClick={() => setNewly([])} autoFocus>
          좋아요!
        </button>
      </div>
    </div>
  );
}
