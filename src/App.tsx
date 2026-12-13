import type { ComponentType } from 'react';
import { useRoute } from './lib/router';
import TabBar, { TABS } from './components/TabBar';
import BadgeCelebration from './components/BadgeCelebration';
import Today from './pages/Today';
import Kana from './pages/Kana';
import Review from './pages/Review';
import Quiz from './pages/Quiz';
import Progress from './pages/Progress';
import Settings from './pages/Settings';
import Mock from './pages/Mock';
import Conj from './pages/Conj';

const PAGES: Record<string, ComponentType> = {
  '/': Today,
  '/kana': Kana,
  '/review': Review,
  '/quiz': Quiz,
  '/weekly': () => <Quiz weekly />,
  '/quick': () => <Review quick />,
  '/weak': () => <Review weak />,
  '/mock': Mock,
  '/conj': Conj,
  '/progress': Progress,
  '/settings': Settings,
};

export default function App() {
  const route = useRoute();
  const Page = PAGES[route] ?? Today;
  return (
    <>
      <main key={route} className="page">
        <h1 className="page-title">{route === '/weekly' ? '주간 테스트' : route === '/quick' ? '5분 복습' : route === '/weak' ? '약점 복습' : route === '/mock' ? '실전 모의고사' : route === '/conj' ? '활용 드릴' : (TABS.find((t) => t.path === route)?.label ?? '오늘')}</h1>
        <Page />
      </main>
      <TabBar route={route} />
      <BadgeCelebration route={route} />
    </>
  );
}
