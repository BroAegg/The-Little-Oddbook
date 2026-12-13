import React, { useEffect } from 'react';
import { DeskLayout } from './components/DeskLayout';
import { useJournalStore } from './store/useJournalStore';

export function App() {
  const hydrate = useJournalStore((s) => s.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  return <DeskLayout />;
}

export default App;
