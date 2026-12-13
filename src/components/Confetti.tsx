import { useMemo } from 'react';

const COLORS = ['#2f4f3a', '#e8c66a', '#b3402e', '#5b8def', '#2e7d4f', '#f29ac0'];

/** 축하 효과: 잠깐 떨어지는 색종이 (CSS 애니메이션, 끝나면 보이지 않음) */
export default function Confetti({ count = 36 }: { count?: number }) {
  const bits = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.4,
        dur: 1.2 + Math.random() * 0.9,
        rot: Math.random() * 720 - 360,
        drift: Math.random() * 80 - 40,
        color: COLORS[i % COLORS.length],
      })),
    [count],
  );
  return (
    <div className="confetti" aria-hidden="true">
      {bits.map((b, i) => (
        <i
          key={i}
          style={{ left: `${b.left}%`, background: b.color, animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s`, ['--rot' as string]: `${b.rot}deg`, ['--drift' as string]: `${b.drift}px` }}
        />
      ))}
    </div>
  );
}
