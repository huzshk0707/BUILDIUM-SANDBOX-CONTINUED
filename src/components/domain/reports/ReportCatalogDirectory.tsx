import React from 'react';
import { SlidersHorizontal, Star } from 'lucide-react';

export type ReportDirectoryCategory =
  | 'Favorites'
  | 'Custom reports'
  | 'Financial'
  | 'Rental'
  | 'Property'
  | 'Transaction'
  | 'Compliance'
  | 'Task'
  | 'Administrative';

const STANDARD_CATEGORIES: Array<{
  id: ReportDirectoryCategory;
  testId: string;
}> = [
  { id: 'Financial', testId: 'reports.catalog.category.financial' },
  { id: 'Rental', testId: 'reports.catalog.category.rental' },
  { id: 'Property', testId: 'reports.catalog.category.property' },
  { id: 'Transaction', testId: 'reports.catalog.category.transaction' },
  { id: 'Compliance', testId: 'reports.catalog.category.compliance' },
  { id: 'Task', testId: 'reports.catalog.category.task' },
  { id: 'Administrative', testId: 'reports.catalog.category.administrative' },
];

export interface ReportCatalogDirectoryProps {
  selectedCategory: ReportDirectoryCategory;
  isSearching: boolean;
  onSelectCategory: (category: ReportDirectoryCategory) => void;
}

export const ReportCatalogDirectory: React.FC<ReportCatalogDirectoryProps> = ({
  selectedCategory,
  isSearching,
  onSelectCategory,
}) => {
  const isActive = (cat: ReportDirectoryCategory) => !isSearching && selectedCategory === cat;

  return (
    <aside
      data-testid="reports.catalog.directory"
      className="w-[240px] shrink-0 border-r border-[#e4e8ec] bg-[#f7f8f9]"
    >
      <button
        type="button"
        data-testid="reports.catalog.category.favorites"
        onClick={() => onSelectCategory('Favorites')}
        className={`flex w-full items-center gap-2.5 border-b border-[#e4e8ec] px-4 py-3.5 text-left text-[13px] transition-colors ${
          isActive('Favorites')
            ? 'border-l-[3px] border-l-[#66b376] bg-[#eceff1] font-semibold text-[#1f262c]'
            : 'border-l-[3px] border-l-transparent text-[#2d363e] hover:bg-[#eff2f4]'
        }`}
      >
        <Star className="h-4 w-4 fill-[#1f262c] text-[#1f262c]" />
        <span>Favorites</span>
      </button>

      <button
        type="button"
        data-testid="reports.catalog.category.custom-reports"
        onClick={() => onSelectCategory('Custom reports')}
        className={`flex w-full items-center gap-2.5 border-b border-[#e4e8ec] px-4 py-3.5 text-left text-[13px] transition-colors ${
          isActive('Custom reports')
            ? 'border-l-[3px] border-l-[#66b376] bg-[#eceff1] font-semibold text-[#1f262c]'
            : 'border-l-[3px] border-l-transparent text-[#2d363e] hover:bg-[#eff2f4]'
        }`}
      >
        <SlidersHorizontal className="h-4 w-4 text-[#1f262c]" />
        <span>Custom reports</span>
      </button>

      <div className="border-b border-[#e4e8ec] px-4 py-3.5 text-[13px] font-medium text-[#22292f]">
        Standard
      </div>

      <div>
        {STANDARD_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            data-testid={cat.testId}
            onClick={() => onSelectCategory(cat.id)}
            className={`flex w-full items-center border-b border-[#e4e8ec] py-3 pr-4 pl-8 text-left text-[13px] transition-colors ${
              isActive(cat.id)
                ? 'border-l-[3px] border-l-[#66b376] bg-[#eceff1] font-semibold text-[#1f262c]'
                : 'border-l-[3px] border-l-transparent text-[#2d363e] hover:bg-[#eff2f4]'
            }`}
          >
            {cat.id}
          </button>
        ))}
      </div>
    </aside>
  );
};
