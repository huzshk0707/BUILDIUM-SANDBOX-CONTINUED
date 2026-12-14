import React, { useState } from 'react';

const ANALYTICS_TOPICS = [
  'Resident Center usage',
  'ePay adoption',
  'Maintenance',
  'Expenses',
  'Leasing performance',
  'Company revenue',
] as const;

export const AnalyticsHubPage: React.FC = () => {
  const [selectedTopic, setSelectedTopic] = useState<(typeof ANALYTICS_TOPICS)[number]>(
    'Resident Center usage'
  );
  const [noticeVisible, setNoticeVisible] = useState(false);

  return (
    <div data-testid="analytics-hub.page" className="pb-14">
      <div className="mb-5">
        <h1 className="text-[26px] leading-tight font-normal text-[#22292f]">Analytics Hub</h1>
      </div>

      {/* Exact two-column card matching screenshots/reports-settings/06-analytics-hub-upgrade.png (1363x936) */}
      <section
        data-testid="analytics-hub.trial-gate"
        className="flex h-[618px] overflow-hidden rounded-[4px] border border-[#dce2e8] bg-white shadow-[0_1px_2px_rgba(16,38,56,0.04)]"
      >
        {/* Left topic rail: 245px wide, 6 stacked 103px topic panels */}
        <aside
          aria-label="Analytics Hub topics"
          className="flex w-[245px] shrink-0 flex-col border-r border-[#e4e8ec] bg-[#f8f9fa]"
        >
          {ANALYTICS_TOPICS.map((topic, idx) => {
            const isSelected = selectedTopic === topic;
            return (
              <button
                key={topic}
                type="button"
                data-testid={`analytics-hub.topic.${idx}`}
                onClick={() => setSelectedTopic(topic)}
                className={`flex h-[103px] items-center border-b border-[#e4e8ec] px-8 text-left text-[15px] transition-colors last:border-b-0 ${
                  isSelected
                    ? 'bg-[#f1f4f7] font-medium text-[#22292f]'
                    : 'bg-[#f8f9fa] font-normal text-[#55616d] hover:bg-[#f2f5f7]'
                }`}
              >
                {topic}
              </button>
            );
          })}
        </aside>

        {/* Right upgrade illustration + callout */}
        <div className="flex flex-1 flex-col items-center justify-center bg-white px-12 py-10 text-center">
          {/* Larger centered analytics illustration (~375x310) matching 06-analytics-hub-upgrade.png */}
          <svg
            width="375"
            height="306"
            viewBox="0 0 375 306"
            fill="none"
            aria-hidden="true"
            className="mb-6 max-w-full"
          >
            {/* Soft organic background blob */}
            <path
              d="M78 52C130 22 198 24 240 68C276 106 340 138 330 198C319 258 246 288 174 288C104 288 38 234 43 154C47 102 50 70 78 52Z"
              fill="#E8EDF1"
            />
            {/* Laptop screen frame */}
            <rect x="78" y="76" width="224" height="148" rx="5" fill="#CBD4DC" />
            <rect x="90" y="88" width="200" height="124" rx="2" fill="#FFFFFF" />
            {/* Top mock text lines inside screen */}
            <rect x="142" y="102" width="116" height="6" rx="2" fill="#DCE3E9" />
            <rect x="142" y="115" width="92" height="6" rx="2" fill="#E6ECF1" />
            {/* Bar chart inside screen */}
            <rect x="114" y="160" width="20" height="40" rx="1.5" fill="#DCE3E9" />
            <rect x="143" y="138" width="20" height="62" rx="1.5" fill="#DCE3E9" />
            <rect x="172" y="148" width="20" height="52" rx="1.5" fill="#DCE3E9" />
            <rect x="201" y="128" width="20" height="72" rx="1.5" fill="#DCE3E9" />
            <rect x="230" y="136" width="20" height="64" rx="1.5" fill="#DCE3E9" />
            {/* Laptop base */}
            <path
              d="M44 224H332V234C332 239.5 327.5 244 322 244H54C48.5 244 44 239.5 44 234V224Z"
              fill="#7D93A5"
            />
            {/* Dark navy lightbulb insight badge (top-left) */}
            <rect x="46" y="66" width="72" height="70" rx="4" fill="#183A52" />
            <rect x="38" y="58" width="72" height="70" rx="4" fill="#2A4D65" />
            {/* Lightbulb icon */}
            <circle cx="74" cy="87" r="11" fill="#DCE6EE" />
            <rect x="69" y="98" width="10" height="5" rx="1" fill="#DCE6EE" />
            <rect x="70.5" y="105" width="7" height="3" rx="1" fill="#DCE6EE" />
            <line x1="74" y1="68" x2="74" y2="72" stroke="#DCE6EE" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="56" y1="87" x2="60" y2="87" stroke="#DCE6EE" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="88" y1="87" x2="92" y2="87" stroke="#DCE6EE" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="61" y1="74" x2="64" y2="77" stroke="#DCE6EE" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="84" y1="77" x2="87" y2="74" stroke="#DCE6EE" strokeWidth="2.4" strokeLinecap="round" />
            {/* Magnifying glass over right side of chart */}
            <circle
              cx="256"
              cy="165"
              r="46"
              fill="#B5C4D0"
              fillOpacity="0.65"
              stroke="#183A52"
              strokeWidth="8.5"
            />
            <rect x="228" y="156" width="21" height="44" rx="1.5" fill="#7D93A5" />
            <rect x="258" y="138" width="21" height="62" rx="1.5" fill="#637E94" />
            <line
              x1="288"
              y1="200"
              x2="322"
              y2="238"
              stroke="#183A52"
              strokeWidth="12"
              strokeLinecap="round"
            />
          </svg>

          <h2 className="text-[22px] font-bold tracking-tight text-[#3d4852]">
            Upgrade to unlock data and insights!
          </h2>

          <p className="mt-2.5 max-w-[540px] text-[14px] leading-relaxed text-[#5c6873]">
            Get access to powerful metrics, industry benchmarks, tips, and more.{' '}
            <button
              type="button"
              data-testid="analytics-hub.learn-more"
              onClick={() => setNoticeVisible(true)}
              className="font-medium text-[#2974a6] hover:underline"
            >
              Learn more
            </button>
          </p>

          <div className="mt-5">
            <button
              type="button"
              data-testid="analytics-hub.upgrade-button"
              onClick={() => setNoticeVisible(true)}
              className="h-[38px] rounded-[4px] bg-[#66b376] px-6 text-[13.5px] font-medium text-white transition-colors hover:bg-[#56a366]"
            >
              Buy now
            </button>
          </div>

          {noticeVisible && (
            <div
              role="status"
              data-testid="analytics-hub.non-transactional-notice"
              className="mt-5 max-w-[520px] rounded-[4px] border border-[#cad7e3] bg-[#f4f8fc] px-4 py-3 text-left text-[12.5px] text-[#334e68]"
            >
              <strong>Training sandbox boundary ({selectedTopic}):</strong> Analytics Hub requires a
              paid plan upgrade in the Buildium trial and is strictly read-only/non-transactional in
              this independent staff training simulator.
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
