export const TABS = [
  { path: '/', label: '오늘', icon: '📅' },
  { path: '/kana', label: '가나', icon: 'あ' },
  { path: '/review', label: '복습', icon: '🔁' },
  { path: '/quiz', label: '퀴즈', icon: '✏️' },
  { path: '/progress', label: '진도', icon: '📈' },
  { path: '/settings', label: '설정', icon: '⚙️' },
];

export default function TabBar({ route }: { route: string }) {
  return (
    <nav className="tabbar">
      {TABS.map((t) => (
        <a key={t.path} href={`#${t.path}`} className={isActive(route, t.path) ? 'active' : ''} aria-current={isActive(route, t.path) ? 'page' : undefined}>
          <span aria-hidden="true">{t.icon}</span>
          {t.label}
        </a>
      ))}
    </nav>
  );
}

const isActive = (route: string, path: string) =>
  route === path || (['/weekly', '/mock', '/conj'].includes(route) && path === '/quiz') || (['/quick', '/weak'].includes(route) && path === '/review');
