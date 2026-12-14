import React, { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { screenRegistry } from './screens/registry';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { useAppStore } from './store/useAppStore';
import { PracticeModeProvider } from './components/practice/PracticeModeProvider';

function isDevResetAllowed(): boolean {
  if (import.meta.env.DEV) return true;
  if (import.meta.env.VITE_ALLOW_DEV_RESET === 'true') return true;
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1' || host === '::1') {
      return true;
    }
  }
  return false;
}

const DevResetRoute: React.FC = () => {
  const navigate = useNavigate();
  const resetState = useAppStore((s) => s.resetState);
  const [status, setStatus] = useState<'resetting' | 'error' | 'disabled'>(() =>
    isDevResetAllowed() ? 'resetting' : 'disabled'
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const runReset = useCallback(async () => {
    if (!isDevResetAllowed()) {
      setStatus('disabled');
      return;
    }
    setStatus('resetting');
    setErrorMessage(null);

    const capturedEnvId = useAppStore.getState().activeEnvironmentId;
    const result = await resetState();
    const latestEnvId = useAppStore.getState().activeEnvironmentId;

    if (!result.ok) {
      setStatus('error');
      setErrorMessage(
        result.error ?? `Failed to reset environment "${capturedEnvId}". Please retry.`
      );
      return;
    }

    // Only redirect if we are still in the environment that requested reset
    if (latestEnvId === capturedEnvId) {
      navigate('/rentals/rent-roll', { replace: true });
    }
  }, [navigate, resetState]);

  useEffect(() => {
    void runReset();
  }, [runReset]);

  if (status === 'disabled') {
    return (
      <div
        data-testid="dev-reset.disabled"
        className="mx-auto mt-12 max-w-[520px] rounded-[4px] border border-[#dce1e6] bg-white p-6 text-[13px] text-[#3d4852] shadow-sm"
      >
        <h1 className="text-[18px] font-medium text-[#22292f]">Development reset disabled</h1>
        <p className="mt-2 text-[#5c6873]">
          The development reset route is restricted in non-local production builds. Use the
          environment reset control in the top training mode bar instead.
        </p>
        <button
          type="button"
          onClick={() => navigate('/dashboard', { replace: true })}
          className="mt-4 h-[34px] rounded-[4px] bg-[#66b376] px-4 text-[13px] font-medium text-white hover:bg-[#55a265]"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div
        role="alert"
        data-testid="dev-reset.error"
        className="mx-auto mt-12 max-w-[520px] rounded-[4px] border border-[#f0c2be] bg-[#fdf2f1] p-6 text-[13px] text-[#a32c22]"
      >
        <h1 className="text-[17px] font-medium">Environment reset failed</h1>
        <p className="mt-2">{errorMessage}</p>
        <div className="mt-4 flex items-center gap-2.5">
          <button
            type="button"
            data-testid="dev-reset.retry"
            onClick={() => void runReset()}
            className="h-[34px] rounded-[4px] bg-[#a32c22] px-4 text-[13px] font-medium text-white hover:bg-[#87231a]"
          >
            Retry reset
          </button>
          <button
            type="button"
            onClick={() => navigate('/dashboard', { replace: true })}
            className="h-[34px] rounded-[4px] border border-[#cfd7de] bg-white px-4 text-[13px] font-medium text-[#22292f]"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="dev-reset.loading"
      className="mx-auto mt-12 max-w-[420px] rounded-[4px] border border-[#dce1e6] bg-white p-6 text-center text-[13px] text-[#5c6873]"
    >
      Resetting active training environment and clearing stored artifacts…
    </div>
  );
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
