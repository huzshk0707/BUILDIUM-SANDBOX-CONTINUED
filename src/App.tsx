import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { screenRegistry } from './screens/registry';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { STORAGE_KEY, useAppStore } from './store/useAppStore';
import { PracticeModeProvider } from './components/practice/PracticeModeProvider';

const DevResetRoute: React.FC = () => {
  const navigate = useNavigate();
  const resetState = useAppStore((s) => s.resetState);

  useEffect(() => {
    window.localStorage.removeItem(STORAGE_KEY);
    resetState();
    navigate('/rentals/rent-roll', { replace: true });
  }, [navigate, resetState]);

  return null;
};

export default function App() {
  return (
    <BrowserRouter>
      <PracticeModeProvider>
        <AppShell>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/__dev/reset" element={<DevResetRoute />} />
            {screenRegistry.map((entry) => {
              const Component = entry.component;
              return <Route key={entry.path} path={entry.path} element={<Component />} />;
            })}
            <Route path="*" element={<PlaceholderPage title="Not found" />} />
          </Routes>
        </AppShell>
      </PracticeModeProvider>
    </BrowserRouter>
  );
}
