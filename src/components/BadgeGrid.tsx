import { useEffect, useState } from 'react';
import { BADGES, checkBadges } from '../lib/badges';

type Data = Awaited<ReturnType<typeof checkBadges>>;

/** 진도 화면의 배지 목록: 딴 배지는 날짜와 함께, 못 딴 배지는 흐리게 + 진척 */
export default function BadgeGrid() {
  const [d, setD] = useState<Data>();
  useEffect(() => void checkBadges().then(setD), []);
  if (!d) return null;
  const got = BADGES.filter((b) => d.earned[b.id]).length;
  return (
    <section className="card">
      <h2 className="h2">배지 {got} / {BADGES.length}</h2>
      <div className="badges">
        {BADGES.map((b) => {
          const date = d.earned[b.id];
          const v = Math.min(b.value(d.stats), b.goal);
          return (
            <div key={b.id} className={`badge-cell ${date ? 'got' : ''}`} title={b.desc}>
              <span className="badge-icon">{b.icon}</span>
              <span className="badge-name">{b.name}</span>
              <span className="badge-sub">{date ? date.slice(5).replace('-', '/') : b.goal > 1 ? `${v}/${b.goal}` : b.desc}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
