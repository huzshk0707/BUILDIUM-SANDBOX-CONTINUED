import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Tabs } from '../../primitives/Tabs';
import { Button } from '../../primitives/Button';
import type { Property } from '../../../types/domain';

export type PropertyTabKey =
  | 'summary'
  | 'financials'
  | 'units'
  | 'tasks'
  | 'event-history'
  | 'notes'
  | 'files'
  | 'vendors'
  | 'inventory-and-assets';

interface PropertyDetailChromeProps {
  property: Property;
  unitCount: number;
  activeTab: PropertyTabKey;
  onSelectTab: (tab: PropertyTabKey) => void;
  onEditHeader?: () => void;
  onToggleActive?: () => void;
  children: React.ReactNode;
}

export const PropertyDetailChrome: React.FC<PropertyDetailChromeProps> = ({
  property,
  unitCount,
  activeTab,
  onSelectTab,
  onEditHeader,
  onToggleActive,
  children,
}) => {
  const navigate = useNavigate();
  const subTypeLabel = property.propertySubType
    ? `Residential | ${property.propertySubType}`
    : (property.propertyType ?? 'Residential | Multi-Family');

  return (
    <div data-testid={`rentals.property-chrome.${property.id}`}>
      {/* Header matching 09-property-saved.png */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1
              data-testid="rentals.property.header.title"
              className="text-[24px] leading-[1.2] font-normal tracking-[-0.01em] text-[#22292f]"
            >
              {property.name}
            </h1>
            {!property.isActive && (
              <span className="rounded-[3px] bg-[#edf1f4] px-2 py-0.5 text-[11px] font-semibold text-[#5c6873] uppercase">
                Inactive
              </span>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[12.5px] text-[#5c6873]">
            <span data-testid="rentals.property.header.subtitle">{subTypeLabel}</span>
            {onEditHeader && (
              <button
                type="button"
                data-testid="rentals.property.header.edit"
                onClick={onEditHeader}
                className="font-medium text-[#2974a6] hover:underline"
              >
                Edit
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            data-testid="rentals.property.header.back-to-properties"
            onClick={() => navigate('/rentals/properties')}
          >
            All properties
          </Button>
          {onToggleActive && (
            <Button
              variant="secondary"
              data-testid="rentals.property.header.toggle-active"
              onClick={onToggleActive}
            >
              {property.isActive ? 'Inactivate property' : 'Activate property'}
            </Button>
          )}
        </div>
      </div>

      {/* Exact 9-tab Buildium Property navigation bar */}
      <Tabs
        className="mb-5"
        activeKey={activeTab}
        onChange={(k) => onSelectTab(k as PropertyTabKey)}
        items={[
          { key: 'summary', label: 'Summary', testId: 'rentals.property.tab.summary' },
          { key: 'financials', label: 'Financials', testId: 'rentals.property.tab.financials' },
          {
            key: 'units',
            label: `Units (${unitCount})`,
            testId: 'rentals.property.tab.units',
          },
          { key: 'tasks', label: 'Tasks', testId: 'rentals.property.tab.tasks' },
          {
            key: 'event-history',
            label: 'Event history',
            testId: 'rentals.property.tab.event-history',
          },
          { key: 'notes', label: 'Notes', testId: 'rentals.property.tab.notes' },
          { key: 'files', label: 'Files', testId: 'rentals.property.tab.files' },
          { key: 'vendors', label: 'Vendors', testId: 'rentals.property.tab.vendors' },
          {
            key: 'inventory-and-assets',
            label: 'Inventory and assets',
            testId: 'rentals.property.tab.inventory-and-assets',
          },
        ]}
      />

      {children}
    </div>
  );
};
