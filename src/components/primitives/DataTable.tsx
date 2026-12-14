import React, { useState } from 'react';
import { CloudDownload, Plus, Minus } from 'lucide-react';

export interface TableColumn<T> {
  key: string;
  header: React.ReactNode;
  align?: 'left' | 'right' | 'center';
  width?: string;
  sortable?: boolean;
  testId?: string;
  render: (row: T) => React.ReactNode;
}

export interface TableGroupedHeader {
  label: string;
  colSpan: number;
  shaded?: boolean;
}

interface DataTableProps<T> {
  columns: TableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  tableTestId?: string;
  rowTestId?: (row: T) => string;
  onRowClick?: (row: T) => void;
  sortKey?: string;
  sortDir?: 'asc' | 'desc';
  onSort?: (key: string) => void;
  groupedHeaders?: TableGroupedHeader[];
  expandable?: boolean;
  renderExpandedRow?: (row: T) => React.ReactNode;
  matchCount?: string;
  matchCountTestId?: string;
  onExport?: () => void;
  exportTestId?: string;
  emptyBanner?: React.ReactNode;
  footerRow?: React.ReactNode;
  noticeBanner?: React.ReactNode;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  tableTestId,
  rowTestId,
  onRowClick,
  sortKey,
  sortDir = 'asc',
  onSort,
  groupedHeaders,
  expandable = false,
  renderExpandedRow,
  matchCount,
  matchCountTestId,
  onExport,
  exportTestId,
  emptyBanner,
  footerRow,
  noticeBanner,
}: DataTableProps<T>) {
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});

  const toggleExpand = (key: string) => {
    setExpandedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const totalColSpan = columns.length + (expandable ? 1 : 0);

  return (
    <div className="w-full">
      {(matchCount !== undefined || onExport) && (
        <div className="flex items-center justify-between border-t border-[#e7ecf0] bg-white px-4 py-2.5 text-[12.5px] text-[#7a8793]">
          <span data-testid={matchCountTestId}>{matchCount ?? ''}</span>
          {onExport && (
            <button
              type="button"
              data-testid={exportTestId}
              onClick={onExport}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#5c6873] hover:text-[#22292f]"
            >
              <CloudDownload className="h-4 w-4 text-[#7a8793]" />
              <span>Export</span>
            </button>
          )}
        </div>
      )}

      <div className="overflow-x-auto">
        <table
          data-testid={tableTestId}
          className="w-full border-collapse text-left text-[13px]"
        >
          <thead>
            {groupedHeaders && groupedHeaders.length > 0 && (
              <tr className="border-t border-[#e2e7ec] text-[11px] font-semibold">
                {expandable && <th className="w-10 bg-white" />}
                {groupedHeaders.map((grp, idx) => (
                  <th
                    key={`${grp.label}-${idx}`}
                    colSpan={grp.colSpan}
                    className={`px-4 py-1.5 text-center ${
                      grp.shaded
                        ? 'bg-[#9ea7b0] text-white'
                        : 'bg-white text-transparent'
                    }`}
                  >
                    {grp.label}
                  </th>
                ))}
              </tr>
            )}

            <tr className="border-y border-[#e2e7ec] bg-[#f4f6f8] text-[11px] font-semibold tracking-wider text-[#46535f] uppercase">
              {expandable && (
                <th className="w-10 border-r border-[#e5eaef] px-3 py-2.5 text-center">
                  <Plus className="mx-auto h-3.5 w-3.5 text-[#7a8793]" />
                </th>
              )}
              {columns.map((col) => {
                const isSorted = col.sortable && sortKey === col.key;
                const alignClass =
                  col.align === 'right'
                    ? 'text-right'
                    : col.align === 'center'
                      ? 'text-center'
                      : 'text-left';

                return (
                  <th
                    key={col.key}
                    data-testid={!col.sortable ? col.testId : undefined}
                    style={col.width ? { width: col.width } : undefined}
                    className={`border-r border-[#e5eaef] px-4 py-2.5 last:border-r-0 ${alignClass}`}
                  >
                    {col.sortable && onSort ? (
                      <button
                        type="button"
                        data-testid={col.testId}
                        onClick={() => onSort(col.key)}
                        className={`inline-flex w-full items-center gap-1.5 uppercase ${
                          col.align === 'right' ? 'justify-end' : 'justify-between'
                        }`}
                      >
                        <span>{col.header}</span>
                        <span className="text-[9px] text-[#22292f]" aria-hidden="true">
                          {isSorted ? (sortDir === 'asc' ? '▲' : '▼') : '▲'}
                        </span>
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-[#e8edf1] bg-white">
            {noticeBanner && (
              <tr>
                <td colSpan={totalColSpan} className="px-4 py-2.5 text-[12.5px] text-[#4a5763]">
                  {noticeBanner}
                </td>
              </tr>
            )}

            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={totalColSpan}
                  className="px-4 py-8 text-center text-[13px] text-[#6d7a87]"
                >
                  {emptyBanner ?? 'No matching records found.'}
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const key = rowKey(row);
                const isExpanded = Boolean(expandedKeys[key]);
                return (
                  <React.Fragment key={key}>
                    <tr
                      data-testid={rowTestId?.(row)}
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                      className={`transition-colors hover:bg-[#f9fbfc] ${
                        onRowClick ? 'cursor-pointer' : ''
                      }`}
                    >
                      {expandable && (
                        <td className="border-r border-[#eff2f5] px-3 py-3.5 text-center">
                          <button
                            type="button"
                            aria-label={isExpanded ? 'Collapse row' : 'Expand row'}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleExpand(key);
                            }}
                            className="text-[#7a8793] hover:text-[#22292f]"
                          >
                            {isExpanded ? (
                              <Minus className="h-3.5 w-3.5" />
                            ) : (
                              <Plus className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </td>
                      )}
                      {columns.map((col) => {
                        const alignClass =
                          col.align === 'right'
                            ? 'text-right'
                            : col.align === 'center'
                              ? 'text-center'
                              : 'text-left';
                        return (
                          <td
                            key={col.key}
                            className={`border-r border-[#eff2f5] px-4 py-3.5 align-middle last:border-r-0 ${alignClass}`}
                          >
                            {col.render(row)}
                          </td>
                        );
                      })}
                    </tr>
                    {expandable && isExpanded && renderExpandedRow && (
                      <tr className="bg-[#f9fbfc]">
                        <td colSpan={totalColSpan} className="px-6 py-3">
                          {renderExpandedRow(row)}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}

            {footerRow}
          </tbody>
        </table>
      </div>
    </div>
  );
}
