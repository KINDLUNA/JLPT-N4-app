import type { ComponentType } from 'react';
import { useRoute } from './lib/router';
import TabBar, { TABS } from './components/TabBar';
import Today from './pages/Today';
import Kana from './pages/Kana';
import Review from './pages/Review';
import Quiz from './pages/Quiz';
import Progress from './pages/Progress';
import Settings from './pages/Settings';

const PAGES: Record<string, ComponentType> = {
  '/': Today,
  '/kana': Kana,
  '/review': Review,
  '/quiz': Quiz,
  '/progress': Progress,
  '/settings': Settings,
};

export default function App() {
  const route = useRoute();
  const Page = PAGES[route] ?? Today;
  return (
    <>
      <main>
        <h1 className="page-title">{TABS.find((t) => t.path === route)?.label ?? '오늘'}</h1>
        <Page />
      </main>
      <TabBar route={route} />
    </>
  );
}
