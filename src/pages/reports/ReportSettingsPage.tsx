import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Info } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

export const ReportSettingsPage: React.FC = () => {
  const reportSettings = useAppStore((s) => s.reportSettings);
  const updateReportSettings = useAppStore((s) => s.updateReportSettings);

  const [mode, setMode] = useState<'account' | 'custom'>(reportSettings.mode);
  const [lines, setLines] = useState<[string, string, string, string, string]>([
    ...reportSettings.lines,
  ]);
  const [showLogo, setShowLogo] = useState<boolean>(reportSettings.showLogo);
  const [savedNotice, setSavedNotice] = useState<boolean>(false);

  const handleLineChange = (index: number, value: string) => {
    setLines((prev) => {
      const next = [...prev] as [string, string, string, string, string];
      next[index] = value;
      return next;
    });
    setSavedNotice(false);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateReportSettings({
      mode,
      lines,
      showLogo,
      accountName: mode === 'custom' && lines[0].trim() ? lines[0].trim() : reportSettings.accountName,
      lastSavedAt: new Date().toISOString(),
    });
    setSavedNotice(true);
  };

  return (
    <div className="px-7 pt-6 pb-12" data-testid="reports.settings.page">
      {/* Breadcrumb + Heading matching 05-report-settings-defaults.png */}
      <div className="mb-5">
        <div className="flex items-center gap-1.5 text-[14px] font-medium text-[#5c6873]">
          <Link to="/reports" className="text-[#2974a6] hover:underline">
            Reports
          </Link>
          <span>&gt;</span>
          <span className="text-[#22292f]">Report settings</span>
        </div>
        <h1
          data-testid="reports.settings.header.title"
          className="mt-1.5 text-[24px] font-normal text-[#22292f]"
        >
          Report settings
        </h1>
      </div>

      {savedNotice && (
        <div
          role="status"
          data-testid="reports.settings.saved-notice"
          className="mb-4 flex items-center gap-2 rounded-[4px] border border-[#b8e0c2] bg-[#eef9f1] px-4 py-2.5 text-[13px] text-[#2c723c]"
        >
          <Check className="h-4 w-4" />
          <span>
            Report settings saved locally in this training sandbox. Exported PDFs and owner packets
            will use this header configuration.
          </span>
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="max-w-[780px] rounded-[4px] border border-[#dce1e6] bg-white p-6 shadow-[0_1px_3px_rgba(16,38,56,0.06)]"
      >
        {/* Prepared by section */}
        <div>
          <h2 className="text-[15px] font-semibold text-[#22292f]">Prepared by</h2>
          <p className="mt-1 text-[12.5px] text-[#5c6873]">
            Choose the company name and address lines printed in the header of exported reports.
          </p>

          <div className="mt-4 space-y-2.5 text-[13px] text-[#22292f]">
            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="radio"
                name="prepared-by-mode"
                data-testid="reports.settings.radio.account"
                checked={mode === 'account'}
                onChange={() => {
                  setMode('account');
                  setSavedNotice(false);
                }}
                className="h-4 w-4 accent-[#66b376]"
              />
              <span>Account name ({reportSettings.accountName})</span>
            </label>

            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="radio"
                name="prepared-by-mode"
                data-testid="reports.settings.radio.custom"
                checked={mode === 'custom'}
                onChange={() => {
                  setMode('custom');
                  setSavedNotice(false);
                }}
                className="h-4 w-4 accent-[#66b376]"
              />
              <span>Custom</span>
            </label>
          </div>

          {/* 5 Prepared By Text Fields matching 05-report-settings-defaults.png */}
          <div className="mt-4 max-w-[460px] space-y-2.5">
            {lines.map((val, idx) => (
              <div key={idx}>
                <input
                  type="text"
                  aria-label={`Prepared by line ${idx + 1}`}
                  data-testid={`reports.settings.input.line-${idx + 1}`}
                  value={val}
                  disabled={mode !== 'custom'}
                  onChange={(e) => handleLineChange(idx, e.target.value)}
                  placeholder={idx === 0 ? 'Company or training account name' : `Header line ${idx + 1}`}
                  className={`h-[36px] w-full rounded-[3px] border px-3 text-[13px] ${
                    mode !== 'custom'
                      ? 'border-[#e2e7ec] bg-[#f4f6f8] text-[#7a8692]'
                      : 'border-[#cfd6dd] bg-white text-[#22292f] focus:border-[#2974a6] focus:outline-none'
                  }`}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Logo section */}
        <div className="mt-7 border-t border-[#e8edf1] pt-6">
          <h2 className="text-[15px] font-semibold text-[#22292f]">Logo</h2>
          <p className="mt-1 text-[12.5px] text-[#5c6873]">
            This logo appears on generated PDF reports and owner packets.
          </p>

          <div className="mt-4 flex items-center gap-5">
            {showLogo ? (
              <div
                data-testid="reports.settings.logo-preview"
                className="flex h-[74px] w-[196px] items-center justify-center rounded-[4px] border border-[#dce1e6] bg-[#f7f9fa] px-4"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-[4px] bg-[#66b376] text-[13px] font-bold text-white">
                    BT
                  </div>
                  <div className="text-left leading-tight">
                    <div className="text-[12px] font-semibold text-[#102638]">
                      Buildium Training
                    </div>
                    <div className="text-[10px] text-[#5c6873]">Sandbox Simulator</div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex h-[74px] w-[196px] items-center justify-center rounded-[4px] border border-dashed border-[#cfd6dd] bg-[#fafbfc] text-[12px] text-[#7a8692]">
                No logo selected
              </div>
            )}

            <div className="flex flex-col gap-1.5 text-[13px]">
              <button
                type="button"
                data-testid="reports.settings.action.toggle-logo"
                onClick={() => {
                  setShowLogo((prev) => !prev);
                  setSavedNotice(false);
                }}
                className="text-left font-medium text-[#2974a6] hover:underline"
              >
                {showLogo ? 'Remove logo image...' : 'Restore default training logo...'}
              </button>
            </div>
          </div>
        </div>

        {/* Honest local persistence disclosure */}
        <div className="mt-6 flex items-start gap-2 rounded-[4px] border border-[#cde0ee] bg-[#f3f8fc] px-3.5 py-2.5 text-[12px] text-[#35536b]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Reference note (Lesson 20): The default Report settings screen layout was verified from
            the Buildium trial, while live trial save persistence was not modified during capture.
            Saving here persists locally in browser storage for training exports.
          </span>
        </div>

        {/* Actions */}
        <div className="mt-6 flex items-center gap-3 border-t border-[#e8edf1] pt-5">
          <button
            type="submit"
            data-testid="reports.settings.action.save"
            className="h-[38px] rounded-[4px] bg-[#66b376] px-5 text-[13px] font-medium text-white hover:bg-[#55a265]"
          >
            Save
          </button>
          <Link
            to="/reports"
            className="px-3 py-2 text-[13px] font-medium text-[#2974a6] hover:underline"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
};
