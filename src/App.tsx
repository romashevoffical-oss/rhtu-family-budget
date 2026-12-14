import { useEffect, useState } from 'react';
import { loadSavedTheme, saveTheme } from './core/storage';
import type { ThemeMode } from './core/types';
import { PersonalApp } from './modes/personal/PersonalApp';
import { SeminarApp } from './modes/seminar/SeminarApp';

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => loadSavedTheme());

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveTheme(theme);
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  return __APP_CONTOUR__ === 'personal' ? (
    <PersonalApp theme={theme} onToggleTheme={handleToggleTheme} />
  ) : (
    <SeminarApp theme={theme} onToggleTheme={handleToggleTheme} />
  );
}