const TABS = [
  { path: '/', label: '오늘', icon: '📅' },
  { path: '/kana', label: '가나', icon: 'あ' },
  { path: '/review', label: '복습', icon: '🔁' },
  { path: '/quiz', label: '퀴즈', icon: '✏️' },
  { path: '/progress', label: '진도', icon: '📈' },
  { path: '/settings', label: '설정', icon: '⚙️' },
];

export default function TabBar({ active }: { active: string }) {
  return (
    <nav className="tabbar">
      {TABS.map((t) => (
        <a key={t.path} href={`#${t.path}`} className={active === t.path ? 'active' : ''} aria-current={active === t.path ? 'page' : undefined}>
          <span aria-hidden="true">{t.icon}</span>
          {t.label}
        </a>
      ))}
    </nav>
  );
}
