import React from 'react';

export const AppFooter: React.FC = () => {
  return (
    <footer
      data-testid="sandbox.footer"
      className="mt-14 mb-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-[#e8edf1] pt-5 text-[12px] text-[#5c6873]"
    >
      <span className="inline-flex items-center gap-2">
        <span
          aria-hidden="true"
          className="inline-flex h-[15px] w-[15px] items-center justify-center rounded-[3px] bg-[#14364d] text-[9px] font-bold text-white"
        >
          T
        </span>
        <span>
          Independent Staff Training Simulator — Fictional Data Only. Not affiliated with Buildium
          or RealPage.
        </span>
      </span>
      <a
        href="#privacy"
        onClick={(e) => e.preventDefault()}
        className="text-[#2974a6] hover:underline"
      >
        Privacy Policy
      </a>
      <a
        href="#security"
        onClick={(e) => e.preventDefault()}
        className="text-[#2974a6] hover:underline"
      >
        Security
      </a>
      <a
        href="#terms"
        onClick={(e) => e.preventDefault()}
        className="text-[#2974a6] hover:underline"
      >
        Terms of Use
      </a>
    </footer>
  );
};
