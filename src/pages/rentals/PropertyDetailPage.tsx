import React, { useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { FileText, Info, MoreHorizontal, Plus, Upload, X } from 'lucide-react';
import {
  PropertyDetailChrome,
  type PropertyTabKey,
} from '../../components/domain/rentals/PropertyDetailChrome';
import { Button } from '../../components/primitives/Button';
import { DataTable, type TableColumn } from '../../components/primitives/DataTable';
import { PopoverMenu } from '../../components/primitives/Dropdowns';
import { StatusBadge } from '../../components/primitives/StatusBadge';
import {
  FILE_CATEGORY_OPTIONS,
  UploadFileModal,
} from '../../components/domain/files/UploadFileModal';
import { FileDetailsViewer } from '../../components/domain/files/FileDetailsViewer';
import { PlaceholderPage } from '../PlaceholderPage';
import { useAppStore } from '../../store/useAppStore';
import type { PropertyFile, Unit } from '../../types/domain';
import { formatCurrency, formatMatchCount } from '../../utils/formatters';
import { computeRentalOwnerStatement } from '../../utils/trainingAccounting';
import {
  deleteArtifactBytes,
  loadAndVerifyArtifactBytes,
} from '../../utils/documentBlobStore';
import {
  captureAsyncAccessContext,
  isAsyncAccessContextValid,
} from '../../utils/roleIsolation';
import { downloadBinaryFile } from '../../utils/pdfZipGenerator';

export const PropertyDetailPage: React.FC = () => {
  const { propertyId = '' } = useParams<{ propertyId: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const leases = useAppStore((s) => s.leases);
  const rentalOwners = useAppStore((s) => s.rentalOwners);
  const bankAccounts = useAppStore((s) => s.bankAccounts);
  const bankTransactions = useAppStore((s) => s.bankTransactions);
  const vendorBills = useAppStore((s) => s.vendorBills);
  const tasks = useAppStore((s) => s.tasks);
  const workOrders = useAppStore((s) => s.workOrders);
  const propertyNotes = useAppStore((s) => s.propertyNotes);
  const propertyFiles = useAppStore((s) => s.propertyFiles);

  const updateProperty = useAppStore((s) => s.updateProperty);
  const togglePropertyActive = useAppStore((s) => s.togglePropertyActive);
  const addPropertyNote = useAppStore((s) => s.addPropertyNote);
  const addPropertyFile = useAppStore((s) => s.addPropertyFile);
  const deletePropertyFile = useAppStore((s) => s.deletePropertyFile);

  const property = useMemo(
    () => properties.find((p) => p.id === propertyId),
    [properties, propertyId]
  );

  const initialTab: PropertyTabKey = location.pathname.endsWith('/units') ? 'units' : 'summary';
  const [activeTab, setActiveTab] = useState<PropertyTabKey>(initialTab);

  // Modals
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [listingModalOpen, setListingModalOpen] = useState(false);
  const [bankingModalOpen, setBankingModalOpen] = useState(false);

  // Property Details form state
  const [editName, setEditName] = useState('');
  const [editStreet, setEditStreet] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editState, setEditState] = useState('');
  const [editZip, setEditZip] = useState('');
  const [editManager, setEditManager] = useState('');
  const [editReserve, setEditReserve] = useState('');

  // Property Listing Information modal state (Year built required in Lesson 14)
  const [editYearBuilt, setEditYearBuilt] = useState('');
  const [editListingDesc, setEditListingDesc] = useState('');
  const [listingError, setListingError] = useState<string | null>(null);

  // Banking Details modal state
  const [editOperatingId, setEditOperatingId] = useState('');
  const [editTrustId, setEditTrustId] = useState('');

  // Notes & Files state
  const [noteInput, setNoteInput] = useState('');
  const [fileCategoryFilter, setFileCategoryFilter] = useState('all');
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileNotice, setFileNotice] = useState<string | null>(null);
  const [viewingFile, setViewingFile] = useState<{
    file: PropertyFile;
    textPreview: string | null;
    sha256: string;
    sizeBytes: number;
  } | null>(null);

  const propertyUnits = useMemo(
    () => units.filter((u) => u.propertyId === propertyId),
    [units, propertyId]
  );

  const owner = useMemo(
    () =>
      rentalOwners.find(
        (o) => o.id === property?.ownerId || o.propertyIds.includes(propertyId)
      ),
    [rentalOwners, property, propertyId]
  );

  const operatingAcct = useMemo(
    () =>
      bankAccounts.find(
        (b) => b.id === (property?.operatingBankAccountId ?? property?.defaultBankAccountId)
      ),
    [bankAccounts, property]
  );
  const trustAcct = useMemo(
    () =>
      bankAccounts.find(
        (b) => b.id === (property?.depositTrustBankAccountId ?? property?.defaultBankAccountId)
      ),
    [bankAccounts, property]
  );

  const vendors = useAppStore((s) => s.vendors);

  const financialSnapshot = useMemo(() => {
    if (!property) return null;
    const stmt = computeRentalOwnerStatement(
      properties,
      units,
      leases,
      vendorBills,
      vendors,
      bankTransactions,
      {
        propertyId: property.id,
        fromDate: '11/1/2026',
        toDate: '11/30/2026',
        basis: 'Cash',
      }
    );
    const reserve =
      property.propertyReserve !== undefined ? property.propertyReserve : stmt.propertyReserve;
    const cashBalance = stmt.endingCash;
    const depositsHeld = stmt.securityDepositsHeld;
    const available = Math.max(0, cashBalance - depositsHeld - reserve);
    return { cashBalance, depositsHeld, reserve, available };
  }, [property, properties, units, leases, vendorBills, vendors, bankTransactions]);

  const notesForProperty = useMemo(
    () => propertyNotes.filter((n) => n.propertyId === propertyId && !n.unitId),
    [propertyNotes, propertyId]
  );

  const filesForProperty = useMemo(
    () =>
      propertyFiles.filter(
        (f) =>
          f.propertyId === propertyId &&
          !f.unitId &&
          (fileCategoryFilter === 'all' || f.category === fileCategoryFilter)
      ),
    [propertyFiles, propertyId, fileCategoryFilter]
  );

  if (!property) {
    return <PlaceholderPage title="Property not found" />;
  }

  const openDetailsModal = () => {
    setEditName(property.name);
    setEditStreet(property.streetAddress ?? property.address?.split(',')[0] ?? '');
    setEditCity(property.city ?? 'Louisville');
    setEditState(property.state ?? 'KY');
    setEditZip(property.postalCode ?? '40202');
    setEditManager(property.managerName ?? 'Training Staff Manager');
    setEditReserve(String(property.propertyReserve ?? 0));
    setDetailsModalOpen(true);
  };

  const handleSaveDetails = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    const fullAddress = `${editStreet.trim()}, ${editCity.trim()}, ${editState.trim()} ${editZip.trim()}`;
    updateProperty(property.id, {
      name: editName.trim(),
      streetAddress: editStreet.trim(),
      city: editCity.trim(),
      state: editState.trim(),
      postalCode: editZip.trim(),
      address: fullAddress,
      managerName: editManager.trim() || 'Training Staff Manager',
      propertyReserve: Number.parseFloat(editReserve) || 0,
    });
    setDetailsModalOpen(false);
  };

  const openListingModal = () => {
    setEditYearBuilt(property.yearBuilt ?? '');
    setEditListingDesc(property.listingDescription ?? '');
    setListingError(null);
    setListingModalOpen(true);
  };

  const handleSaveListing = (e: React.FormEvent) => {
    e.preventDefault();
    const yb = editYearBuilt.trim();
    if (!yb || !/^\d{4}$/.test(yb)) {
      setListingError('Year built is required (4-digit year, e.g. 1998).');
      return;
    }
    updateProperty(property.id, {
      yearBuilt: yb,
      listingDescription: editListingDesc.trim(),
    });
    setListingModalOpen(false);
  };

  const openBankingModal = () => {
    setEditOperatingId(property.operatingBankAccountId ?? property.defaultBankAccountId ?? '');
    setEditTrustId(property.depositTrustBankAccountId ?? property.defaultBankAccountId ?? '');
    setBankingModalOpen(true);
  };

  const handleSaveBanking = (e: React.FormEvent) => {
    e.preventDefault();
    updateProperty(property.id, {
      defaultBankAccountId: editOperatingId || undefined,
      operatingBankAccountId: editOperatingId || undefined,
      depositTrustBankAccountId: editTrustId || undefined,
    });
    setBankingModalOpen(false);
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    addPropertyNote({
      id: `note-${Date.now()}`,
      propertyId: property.id,
      body: noteInput.trim(),
      author: 'Training Staff',
      createdAt: '12/13/2026 10:15 AM',
    });
    setNoteInput('');
  };

  const handleDownloadPropertyFile = async (file: PropertyFile) => {
    setFileError(null);
    setFileNotice(null);
    if (file.isMetadataOnlySnapshot || !file.artifactId) {
      setFileError(
        `Document unavailable: "${file.title ?? file.fileName}" is a metadata-only record with no persisted binary bytes in browser storage.`
      );
      return;
    }
    const capturedContext = captureAsyncAccessContext(useAppStore.getState());
    const verified = await loadAndVerifyArtifactBytes(
      file.artifactId,
      file.sha256,
      file.title ?? file.fileName,
      capturedContext.environmentId
    );
    const latest = useAppStore.getState();
    if (
      !isAsyncAccessContextValid(capturedContext, latest) ||
      !latest.propertyFiles.some((f) => f.id === file.id)
    ) {
      return;
    }
    if (!verified.ok) {
      setFileError(verified.error);
      return;
    }
    downloadBinaryFile(
      verified.bytes,
      file.fileName,
      file.mimeType || 'application/octet-stream'
    );
  };

  const handleViewPropertyFile = async (file: PropertyFile) => {
    setFileError(null);
    setFileNotice(null);
    if (file.isMetadataOnlySnapshot || !file.artifactId) {
      setFileError(
        `Document unavailable: "${file.title ?? file.fileName}" is a metadata-only record with no persisted binary bytes in browser storage.`
      );
      return;
    }
    const capturedContext = captureAsyncAccessContext(useAppStore.getState());
    const verified = await loadAndVerifyArtifactBytes(
      file.artifactId,
      file.sha256,
      file.title ?? file.fileName,
      capturedContext.environmentId
    );
    const latest = useAppStore.getState();
    if (
      !isAsyncAccessContextValid(capturedContext, latest) ||
      !latest.propertyFiles.some((f) => f.id === file.id)
    ) {
      return;
    }
    if (!verified.ok) {
      setFileError(verified.error);
      return;
    }
    const isText =
      (file.mimeType ?? '').startsWith('text/') ||
      /\.(txt|csv|md|json|log)$/i.test(file.fileName);
    const textPreview = isText ? new TextDecoder('utf-8').decode(verified.bytes) : null;
    setViewingFile({
      file,
      textPreview,
      sha256: verified.sha256,
      sizeBytes: verified.bytes.byteLength,
    });
  };

  const handleDeletePropertyFile = async (file: PropertyFile) => {
    setFileError(null);
    const capturedEnvId = useAppStore.getState().activeEnvironmentId;
    deletePropertyFile(file.id);
    if (file.artifactId) {
      await deleteArtifactBytes(file.artifactId, capturedEnvId);
    }
    setFileNotice(`Deleted "${file.title ?? file.fileName}" from local storage.`);
  };

  const unitColumns: TableColumn<Unit>[] = [
    {
      key: 'unit',
      header: 'UNIT NUMBER',
      width: '22%',
      render: (unit) => (
        <button
          type="button"
          data-testid={`rentals.property.units.row.${unit.id}.link`}
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/rentals/properties/${property.id}/units/${unit.id}`);
          }}
          className="font-medium text-[#2974a6] hover:underline"
        >
          {unit.label}
        </button>
      ),
    },
    {
      key: 'address',
      header: 'ADDRESS',
      width: '30%',
      render: (unit) => <span className="text-[#22292f]">{unit.address || '—'}</span>,
    },
    {
      key: 'bedBath',
      header: 'BEDS / BATHS',
      width: '16%',
      render: (unit) => <span className="text-[#5c6873]">{unit.bedBath || '- / -'}</span>,
    },
    {
      key: 'occupancy',
      header: 'STATUS',
      width: '16%',
      render: (unit) => (
        <StatusBadge
          variant={(unit.occupancyStatus ?? 'Vacant') === 'Occupied' ? 'success' : 'neutral'}
        >
          {unit.occupancyStatus ?? 'Vacant'}
        </StatusBadge>
      ),
    },
    {
      key: 'marketRent',
      header: 'MARKET RENT',
      align: 'right',
      width: '16%',
      render: (unit) => (
        <span className="font-medium text-[#22292f]">
          {unit.marketRent !== null && unit.marketRent !== undefined
            ? formatCurrency(unit.marketRent)
            : '—'}
        </span>
      ),
    },
  ];

  return (
    <PropertyDetailChrome
      property={property}
      unitCount={propertyUnits.length}
      activeTab={activeTab}
      onSelectTab={(tab) => {
        setActiveTab(tab);
        if (tab === 'units' && !location.pathname.endsWith('/units')) {
          navigate(`/rentals/properties/${property.id}/units`, { replace: true });
        } else if (tab !== 'units' && location.pathname.endsWith('/units')) {
          navigate(`/rentals/properties/${property.id}`, { replace: true });
        }
      }}
      onEditHeader={openDetailsModal}
      onToggleActive={() => togglePropertyActive(property.id)}
    >
      {activeTab === 'summary' && (
        <div
          data-testid="rentals.property.summary.panel"
          className="grid grid-cols-1 gap-5 lg:grid-cols-12"
        >
          {/* Left column matching 09-property-saved.png */}
          <div className="space-y-5 lg:col-span-7">
            <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)]">
              <div className="flex items-center justify-between border-b border-[#e5eaee] pb-2.5">
                <h2 className="text-[16px] font-medium text-[#22292f]">Property details</h2>
                <button
                  type="button"
                  data-testid="rentals.property.details.edit"
                  onClick={openDetailsModal}
                  className="text-[13px] font-medium text-[#2974a6] hover:underline"
                >
                  Edit
                </button>
              </div>
              <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 text-[13px] sm:grid-cols-2">
                <div>
                  <dt className="text-[11px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                    Address
                  </dt>
                  <dd className="mt-1 text-[#22292f]" data-testid="rentals.property.details.address">
                    {property.address || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                    Rental owner
                  </dt>
                  <dd className="mt-1">
                    {owner ? (
                      <button
                        type="button"
                        onClick={() => navigate(`/rentals/rental-owners/${owner.id}`)}
                        className="font-medium text-[#2974a6] hover:underline"
                      >
                        {owner.name}
                      </button>
                    ) : (
                      <span className="text-[#22292f]">{property.ownerName || '—'}</span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                    Property manager
                  </dt>
                  <dd className="mt-1 text-[#22292f]">
                    {property.managerName || 'Training Staff Manager'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                    Units
                  </dt>
                  <dd className="mt-1">
                    <button
                      type="button"
                      onClick={() => setActiveTab('units')}
                      className="font-medium text-[#2974a6] hover:underline"
                    >
                      {propertyUnits.length} {propertyUnits.length === 1 ? 'unit' : 'units'}
                    </button>
                  </dd>
                </div>
              </dl>
            </section>

            {/* Property-level Listing information (independent from Unit listing description!) */}
            <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)]">
              <div className="flex items-center justify-between border-b border-[#e5eaee] pb-2.5">
                <h2 className="text-[16px] font-medium text-[#22292f]">Listing information</h2>
                <button
                  type="button"
                  data-testid="rentals.property.listing.edit"
                  onClick={openListingModal}
                  className="text-[13px] font-medium text-[#2974a6] hover:underline"
                >
                  Edit
                </button>
              </div>
              <dl className="mt-4 space-y-3 text-[13px]">
                <div>
                  <dt className="text-[11px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                    Year built
                  </dt>
                  <dd
                    className="mt-1 text-[#22292f]"
                    data-testid="rentals.property.listing.year-built"
                  >
                    {property.yearBuilt || 'Not entered'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                    Property listing description
                  </dt>
                  <dd
                    className="mt-1 text-[#22292f]"
                    data-testid="rentals.property.listing.description"
                  >
                    {property.listingDescription || 'No property-level listing description entered.'}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)]">
              <div className="border-b border-[#e5eaee] pb-2.5">
                <h2 className="text-[16px] font-medium text-[#22292f]">Custom fields</h2>
              </div>
              <p className="mt-3 text-[13px] text-[#6d7a87]">
                No custom fields configured for properties in this training workspace.
              </p>
            </section>
          </div>

          {/* Right column matching 09-property-saved.png pale-blue live financial card + Banking details */}
          <div className="space-y-5 lg:col-span-5">
            {financialSnapshot && (
              <section
                data-testid="rentals.property.financial-card"
                className="rounded-[4px] border border-[#cde0ee] bg-[#eef6fb] p-5"
              >
                <h2 className="border-b border-[#d4e4f0] pb-2.5 text-[15px] font-medium text-[#1e3547]">
                  Financial summary
                </h2>
                <dl className="mt-3.5 space-y-2.5 text-[13px]">
                  <div className="flex items-center justify-between">
                    <dt className="text-[#3f5363]">Cash balance</dt>
                    <dd className="font-medium text-[#1e3547]">
                      {formatCurrency(financialSnapshot.cashBalance)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-[#3f5363]">- Security deposits and early payments</dt>
                    <dd className="text-[#3f5363]">
                      {formatCurrency(financialSnapshot.depositsHeld)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-[#3f5363]">- Property reserve</dt>
                    <dd className="text-[#3f5363]">
                      {formatCurrency(financialSnapshot.reserve)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between border-t border-[#cde0ee] pt-2.5 text-[14px] font-semibold text-[#1e3547]">
                    <dt>Available</dt>
                    <dd>{formatCurrency(financialSnapshot.available)}</dd>
                  </div>
                </dl>
                <div className="mt-4 pt-2">
                  <button
                    type="button"
                    data-testid="rentals.property.action.view-income-statement"
                    onClick={() => navigate('/reports/income-statement-detailed')}
                    className="text-[13px] font-medium text-[#2974a6] hover:underline"
                  >
                    View income statement
                  </button>
                </div>
              </section>
            )}

            <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)]">
              <div className="flex items-center justify-between border-b border-[#e5eaee] pb-2.5">
                <h2 className="text-[16px] font-medium text-[#22292f]">Banking details</h2>
                <button
                  type="button"
                  data-testid="rentals.property.banking.edit"
                  onClick={openBankingModal}
                  className="text-[13px] font-medium text-[#2974a6] hover:underline"
                >
                  Edit
                </button>
              </div>
              <dl className="mt-4 space-y-3 text-[13px]">
                <div>
                  <dt className="text-[11px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                    Operating account
                  </dt>
                  <dd className="mt-1 text-[#22292f]" data-testid="rentals.property.banking.operating">
                    {operatingAcct?.name ?? '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                    Deposit trust account
                  </dt>
                  <dd className="mt-1 text-[#22292f]" data-testid="rentals.property.banking.trust">
                    {trustAcct?.name ?? '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                    Property reserve
                  </dt>
                  <dd className="mt-1 text-[#22292f]">
                    {formatCurrency(property.propertyReserve ?? 0)}
                  </dd>
                </div>
              </dl>
            </section>
          </div>
        </div>
      )}

      {activeTab === 'units' && (
        <section
          data-testid="rentals.property.units.panel"
          className="rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_3px_rgba(16,38,56,0.06)]"
        >
          <div className="flex items-center justify-between border-b border-[#e5eaee] px-4 py-3.5">
            <h2 className="text-[15px] font-medium text-[#22292f]">
              Units ({propertyUnits.length})
            </h2>
            <Button
              variant="primary"
              data-testid="rentals.property.units.action.add-unit"
              onClick={() => navigate(`/rentals/properties/${property.id}/units/new`)}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add unit</span>
            </Button>
          </div>

          <DataTable
            tableTestId="rentals.property.units.table"
            columns={unitColumns}
            rows={propertyUnits}
            rowKey={(u) => u.id}
            rowTestId={(u) => `rentals.property.units.row.${u.id}`}
            onRowClick={(u) => navigate(`/rentals/properties/${property.id}/units/${u.id}`)}
            matchCount={formatMatchCount(propertyUnits.length)}
            emptyBanner="No units have been added to this property yet."
          />
        </section>
      )}

      {activeTab === 'financials' && (
        <section
          data-testid="rentals.property.financials.panel"
          className="rounded-[4px] border border-[#dce1e6] bg-white p-6 shadow-[0_1px_2px_rgba(16,38,56,0.04)]"
        >
          <h2 className="text-[16px] font-medium text-[#22292f]">Property financials</h2>
          <p className="mt-1.5 text-[13px] text-[#5c6873]">
            Live balances tie directly to the Phase 3 accounting ledger and bank registers.
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <Button
              variant="secondary"
              onClick={() => navigate('/reports/income-statement-detailed')}
            >
              Income statement detailed
            </Button>
            <Button
              variant="secondary"
              onClick={() => navigate('/reports/rental-owner-statement')}
            >
              Rental owner statement
            </Button>
            {operatingAcct && (
              <Button
                variant="secondary"
                onClick={() =>
                  navigate(`/accounting/banking/${operatingAcct.id}/transactions`)
                }
              >
                Open {operatingAcct.name} register
              </Button>
            )}
          </div>
        </section>
      )}

      {activeTab === 'notes' && (
        <section
          data-testid="rentals.property.notes.panel"
          className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)]"
        >
          <h2 className="border-b border-[#e5eaee] pb-2.5 text-[16px] font-medium text-[#22292f]">
            Notes ({notesForProperty.length})
          </h2>

          <form onSubmit={handleAddNote} className="mt-4 space-y-2.5">
            <label
              htmlFor="property-note-input"
              className="block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase"
            >
              Add a note
            </label>
            <textarea
              id="property-note-input"
              rows={3}
              data-testid="rentals.property.notes.input"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Enter an internal property note..."
              className="w-full rounded-[3px] border border-[#cfd7de] px-3 py-2 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
            />
            <Button
              variant="primary"
              type="submit"
              data-testid="rentals.property.notes.action.save"
            >
              Save note
            </Button>
          </form>

          <div className="mt-5 divide-y divide-[#ebeff2]" data-testid="rentals.property.notes.list">
            {notesForProperty.length === 0 ? (
              <p className="py-4 text-[13px] text-[#6d7a87]">
                No notes recorded for {property.name} yet.
              </p>
            ) : (
              notesForProperty.map((note) => (
                <div key={note.id} className="py-3 text-[13px]">
                  <div className="text-[#22292f]">{note.body}</div>
                  <div className="mt-1 text-[11.5px] text-[#6d7a87]">
                    {note.author} · {note.createdAt}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {activeTab === 'files' && (
        <section
          data-testid="rentals.property.files.panel"
          className="space-y-4"
        >
          {/* Header buttons matching 20-property-file-saved.png */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[18px] font-normal text-[#22292f]">
              Files ({filesForProperty.length})
            </h2>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                data-testid="rentals.property.files.action.upload"
                onClick={() => setUploadModalOpen(true)}
                className="inline-flex h-[34px] items-center gap-1.5 rounded-[4px] bg-[#66b376] px-4 text-[13px] font-medium text-white hover:bg-[#55a265]"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload file</span>
              </button>
              <button
                type="button"
                data-testid="rentals.property.files.action.manage-categories"
                onClick={() =>
                  setFileNotice(
                    'Manage categories is a read-only training boundary in this simulator pass.'
                  )
                }
                className="h-[34px] rounded-[4px] border border-[#cfd7de] bg-white px-3.5 text-[13px] font-medium text-[#22292f] hover:bg-[#f4f6f8]"
              >
                Manage categories
              </button>
            </div>
          </div>

          {fileError && (
            <div
              role="alert"
              data-testid="rentals.property.files.error"
              className="flex items-center justify-between rounded-[4px] border border-[#f0c2be] bg-[#fdf2f1] px-4 py-3 text-[13px] text-[#a32c22]"
            >
              <span>{fileError}</span>
              <button
                type="button"
                onClick={() => setFileError(null)}
                className="ml-3 text-[12px] font-medium underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {fileNotice && (
            <div
              role="status"
              data-testid="rentals.property.files.notice"
              className="flex items-center justify-between rounded-[4px] border border-[#c8ddef] bg-[#f2f7fc] px-4 py-2.5 text-[13px] text-[#284b68]"
            >
              <span className="flex items-center gap-2">
                <Info className="h-4 w-4 shrink-0 text-[#2d72b8]" />
                <span>{fileNotice}</span>
              </span>
              <button
                type="button"
                onClick={() => setFileNotice(null)}
                className="ml-3 text-[12px] font-medium underline"
              >
                Dismiss
              </button>
            </div>
          )}

          <div className="rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_2px_rgba(16,38,56,0.04)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5eaef] bg-[#f8fafb] px-4 py-3">
              <select
                value={fileCategoryFilter}
                onChange={(e) => setFileCategoryFilter(e.target.value)}
                aria-label="Filter property files by category"
                data-testid="rentals.property.files.filter.category"
                className="h-[34px] rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px]"
              >
                <option value="all">All categories</option>
                {FILE_CATEGORY_OPTIONS.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <span
                data-testid="rentals.property.files.match-count"
                className="text-[12px] text-[#5c6873]"
              >
                {formatMatchCount(filesForProperty.length)}
              </span>
            </div>

            <div className="overflow-x-auto" data-testid="rentals.property.files.list">
              {filesForProperty.length === 0 ? (
                <p className="px-4 py-8 text-center text-[13px] text-[#6d7a87]">
                  No files uploaded for {property.name} yet.
                </p>
              ) : (
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#e2e7ec] bg-[#f4f6f8] text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                      <th className="w-[36px] px-4 py-2.5">
                        <input type="checkbox" aria-label="Select all property files" disabled />
                      </th>
                      <th className="px-3 py-2.5">TITLE</th>
                      <th className="px-3 py-2.5">SHARING</th>
                      <th className="px-3 py-2.5">CATEGORY</th>
                      <th className="px-3 py-2.5">UPLOADED</th>
                      <th className="w-[56px] px-4 py-2.5 text-right" />
                    </tr>
                  </thead>
                  <tbody>
                    {filesForProperty.map((file) => {
                      const displayTitle = file.title || file.fileName;
                      return (
                        <tr
                          key={file.id}
                          data-testid={`rentals.property.files.row.${file.id}`}
                          className="border-b border-[#ebeff2] last:border-b-0 hover:bg-[#fafbfc]"
                        >
                          <td className="px-4 py-3 align-top">
                            <input type="checkbox" aria-label={`Select ${displayTitle}`} />
                          </td>
                          <td className="px-3 py-3 align-top">
                            <div className="flex items-start gap-2">
                              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#5c6873]" />
                              <div>
                                <button
                                  type="button"
                                  data-testid={`rentals.property.files.row.${file.id}.title`}
                                  onClick={() => void handleViewPropertyFile(file)}
                                  className="text-left font-medium text-[#2974a6] hover:underline"
                                >
                                  {displayTitle}
                                </button>
                                {file.description && (
                                  <div className="mt-0.5 text-[12px] italic text-[#5c6873]">
                                    {file.description}
                                  </div>
                                )}
                                {file.isMetadataOnlySnapshot && (
                                  <div className="mt-0.5 text-[11px] text-[#8a5d10]">
                                    Metadata-only snapshot observation (file bytes not in archive)
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td
                            data-testid={`rentals.property.files.row.${file.id}.sharing`}
                            className="px-3 py-3 align-top text-[#5c6873]"
                          >
                            {file.sharing || ''}
                          </td>
                          <td
                            data-testid={`rentals.property.files.row.${file.id}.category`}
                            className="px-3 py-3 align-top text-[#22292f]"
                          >
                            {file.category}
                          </td>
                          <td className="px-3 py-3 align-top text-[12.5px] text-[#5c6873]">
                            <div>{file.uploadedAt}</div>
                            <div className="text-[11.5px]">
                              by {file.uploadedBy} · {file.sizeLabel}
                            </div>
                          </td>
                          <td className="px-4 py-3 align-top text-right">
                            <PopoverMenu
                              align="right"
                              trigger={({ toggle }) => (
                                <button
                                  type="button"
                                  aria-label={`Actions for ${displayTitle}`}
                                  data-testid={`rentals.property.files.row.${file.id}.menu`}
                                  onClick={toggle}
                                  className="inline-flex h-[28px] w-[28px] items-center justify-center rounded-full border border-[#cfd7de] bg-white text-[#5c6873] hover:bg-[#f1f4f7]"
                                >
                                  <MoreHorizontal className="h-3.5 w-3.5" />
                                </button>
                              )}
                              items={[
                                {
                                  label: 'Download',
                                  testId: `rentals.property.files.row.${file.id}.download`,
                                  onClick: () => void handleDownloadPropertyFile(file),
                                },
                                {
                                  label: 'View',
                                  testId: `rentals.property.files.row.${file.id}.view`,
                                  onClick: () => void handleViewPropertyFile(file),
                                },
                                {
                                  label: 'Delete',
                                  testId: `rentals.property.files.row.${file.id}.delete`,
                                  onClick: () => void handleDeletePropertyFile(file),
                                },
                              ]}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </section>
      )}

      {uploadModalOpen && (
        <UploadFileModal
          propertyId={property.id}
          propertyName={property.name}
          locationType="Rental"
          onClose={() => setUploadModalOpen(false)}
          onSaved={(savedFiles) => {
            for (const f of savedFiles) {
              addPropertyFile(f);
            }
            setUploadModalOpen(false);
          }}
        />
      )}

      {viewingFile && (
        <FileDetailsViewer
          fileId={viewingFile.file.id}
          textPreview={viewingFile.textPreview}
          sha256={viewingFile.sha256}
          sizeBytes={viewingFile.sizeBytes}
          testIdPrefix="rentals.property.files.view-modal"
          onClose={() => setViewingFile(null)}
          onDownload={(f) => void handleDownloadPropertyFile(f)}
          onDelete={(f) => void handleDeletePropertyFile(f)}
        />
      )}

      {activeTab === 'tasks' && (
        <section
          data-testid="rentals.property.tasks-tab"
          className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5eaef] pb-3">
            <h2 className="text-[16px] font-medium text-[#22292f]">
              Tasks ({tasks.filter((t) => t.propertyId === property.id).length})
            </h2>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                data-testid="rentals.property.tasks.addWorkOrder"
                onClick={() => navigate(`/maintenance/work-orders/add?propertyId=${property.id}`)}
              >
                Add work order
              </Button>
              <Button
                variant="primary"
                data-testid="rentals.property.tasks.addTask"
                onClick={() => navigate(`/tasks/add/to-do?propertyId=${property.id}`)}
              >
                Add task
              </Button>
            </div>
          </div>
          {(() => {
            const propTasks = tasks.filter((t) => t.propertyId === property.id);
            if (propTasks.length === 0) {
              return (
                <p className="py-6 text-[13px] text-[#6d7a87]">
                  No tasks recorded for {property.name} yet.
                </p>
              );
            }
            return (
              <table className="mt-3 w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#e2e7ec] bg-[#f4f6f8] text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                    <th className="px-3 py-2">TASK</th>
                    <th className="px-3 py-2">TYPE</th>
                    <th className="px-3 py-2">STATUS</th>
                    <th className="px-3 py-2">DUE DATE</th>
                    <th className="px-3 py-2">WORK ORDERS</th>
                  </tr>
                </thead>
                <tbody>
                  {propTasks.map((t) => {
                    const woCount = workOrders.filter((w) => w.taskId === t.id).length;
                    return (
                      <tr
                        key={t.id}
                        className="border-b border-[#ebeff2] last:border-b-0 hover:bg-[#fafbfc]"
                      >
                        <td className="px-3 py-2.5">
                          <button
                            type="button"
                            onClick={() => navigate(`/tasks/${t.id}`)}
                            className="font-medium text-[#2974a6] hover:underline"
                          >
                            {t.subject}
                          </button>
                        </td>
                        <td className="px-3 py-2.5 text-[#5c6873]">{t.taskType}</td>
                        <td className="px-3 py-2.5">
                          <StatusBadge
                            variant={
                              t.status === 'Completed' || t.status === 'Closed'
                                ? 'success'
                                : t.status === 'New'
                                  ? 'warning'
                                  : 'neutral'
                            }
                          >
                            {t.status}
                          </StatusBadge>
                        </td>
                        <td className="px-3 py-2.5 text-[#5c6873]">{t.dueDate || '—'}</td>
                        <td className="px-3 py-2.5 text-[#5c6873]">{woCount}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            );
          })()}
        </section>
      )}

      {activeTab === 'vendors' && (
        <section
          data-testid="rentals.property.vendors-tab"
          className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5eaef] pb-3">
            <h2 className="text-[16px] font-medium text-[#22292f]">Vendors</h2>
            <Button
              variant="primary"
              data-testid="rentals.property.vendors.addVendor"
              onClick={() => navigate('/maintenance/vendors/new')}
            >
              Add vendor
            </Button>
          </div>
          {(() => {
            const linkedVendorIds = new Set<string>();
            for (const wo of workOrders) {
              if (wo.propertyId === property.id && wo.vendorId) linkedVendorIds.add(wo.vendorId);
            }
            for (const bill of vendorBills) {
              if (bill.lineItems.some((li) => li.propertyId === property.id) && bill.vendorId) {
                linkedVendorIds.add(bill.vendorId);
              }
            }
            for (const v of vendors) {
              if (v.preferredPropertyIds?.includes(property.id)) linkedVendorIds.add(v.id);
            }
            const propVendors = vendors.filter((v) => linkedVendorIds.has(v.id));
            if (propVendors.length === 0) {
              return (
                <p className="py-6 text-[13px] text-[#6d7a87]">
                  No vendors are linked to {property.name} via work orders, bills, or preferred
                  assignments yet.
                </p>
              );
            }
            return (
              <table className="mt-3 w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#e2e7ec] bg-[#f4f6f8] text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                    <th className="px-3 py-2">VENDOR</th>
                    <th className="px-3 py-2">CATEGORY</th>
                    <th className="px-3 py-2">WORK ORDERS</th>
                    <th className="px-3 py-2">PREFERRED</th>
                  </tr>
                </thead>
                <tbody>
                  {propVendors.map((v) => {
                    const woCount = workOrders.filter(
                      (w) => w.propertyId === property.id && w.vendorId === v.id
                    ).length;
                    const isPref = v.preferredPropertyIds?.includes(property.id) ?? false;
                    return (
                      <tr
                        key={v.id}
                        className="border-b border-[#ebeff2] last:border-b-0 hover:bg-[#fafbfc]"
                      >
                        <td className="px-3 py-2.5">
                          <button
                            type="button"
                            onClick={() => navigate(`/maintenance/vendors/${v.id}`)}
                            className="font-medium text-[#2974a6] hover:underline"
                          >
                            {v.name}
                          </button>
                        </td>
                        <td className="px-3 py-2.5 text-[#5c6873]">{v.category || 'Uncategorized'}</td>
                        <td className="px-3 py-2.5 text-[#5c6873]">{woCount}</td>
                        <td className="px-3 py-2.5 text-[#5c6873]">{isPref ? 'Yes' : 'No'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            );
          })()}
        </section>
      )}

      {(activeTab === 'event-history' || activeTab === 'inventory-and-assets') && (
        <section className="rounded-[4px] border border-[#dce1e6] bg-white p-6 text-[13px] text-[#5c6873]">
          <h2 className="text-[15px] font-medium text-[#22292f] capitalize">
            {activeTab.replace(/-/g, ' ')}
          </h2>
          <p className="mt-2">
            {activeTab === 'inventory-and-assets'
              ? `Inventory and assets tracking for ${property.name} is an explicit read-only training preview boundary (no unverified Buildium workflow).`
              : `No event history records logged for ${property.name} yet.`}
          </p>
        </section>
      )}

      {/* Property Details Edit Modal */}
      {detailsModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit property details"
          data-testid="rentals.property.details-modal"
          className="fixed inset-0 z-[75] flex items-center justify-center bg-[#102638]/55 p-4"
        >
          <form
            onSubmit={handleSaveDetails}
            className="w-full max-w-[520px] overflow-hidden rounded-[4px] bg-white shadow-[0_12px_32px_rgba(16,38,56,0.25)]"
          >
            <div className="flex items-center justify-between border-b border-[#dce1e6] bg-[#f7f9fa] px-5 py-3.5">
              <h2 className="text-[16px] font-semibold text-[#22292f]">Edit property details</h2>
              <button
                type="button"
                aria-label="Close edit property details"
                onClick={() => setDetailsModalOpen(false)}
                className="rounded p-1 text-[#7a8793] hover:bg-[#e7ecf0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3.5 p-5 text-[13px]">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                  Property name *
                </label>
                <input
                  type="text"
                  data-testid="rentals.property.details-modal.input.name"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-3"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                  Street address
                </label>
                <input
                  type="text"
                  value={editStreet}
                  onChange={(e) => setEditStreet(e.target.value)}
                  className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-3"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <input
                  type="text"
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  placeholder="City"
                  className="h-[35px] rounded-[3px] border border-[#cfd7de] px-3"
                />
                <input
                  type="text"
                  value={editState}
                  onChange={(e) => setEditState(e.target.value)}
                  placeholder="State"
                  className="h-[35px] rounded-[3px] border border-[#cfd7de] px-3"
                />
                <input
                  type="text"
                  value={editZip}
                  onChange={(e) => setEditZip(e.target.value)}
                  placeholder="ZIP"
                  className="h-[35px] rounded-[3px] border border-[#cfd7de] px-3"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                    Property manager
                  </label>
                  <input
                    type="text"
                    value={editManager}
                    onChange={(e) => setEditManager(e.target.value)}
                    className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                    Property reserve ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={editReserve}
                    onChange={(e) => setEditReserve(e.target.value)}
                    className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-3"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2.5 border-t border-[#e2e7ec] bg-[#f7f9fa] px-5 py-3">
              <Button variant="secondary" type="button" onClick={() => setDetailsModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                type="submit"
                data-testid="rentals.property.details-modal.action.save"
              >
                Save
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Property Listing Information Modal (Year built required per Lesson 14) */}
      {listingModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit property listing information"
          data-testid="rentals.property.listing-modal"
          className="fixed inset-0 z-[75] flex items-center justify-center bg-[#102638]/55 p-4"
        >
          <form
            onSubmit={handleSaveListing}
            className="w-full max-w-[520px] overflow-hidden rounded-[4px] bg-white shadow-[0_12px_32px_rgba(16,38,56,0.25)]"
          >
            <div className="flex items-center justify-between border-b border-[#dce1e6] bg-[#f7f9fa] px-5 py-3.5">
              <h2 className="text-[16px] font-semibold text-[#22292f]">
                Edit listing information
              </h2>
              <button
                type="button"
                aria-label="Close listing information modal"
                onClick={() => setListingModalOpen(false)}
                className="rounded p-1 text-[#7a8793] hover:bg-[#e7ecf0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4 p-5 text-[13px]">
              {listingError && (
                <div
                  role="alert"
                  data-testid="rentals.property.listing-modal.error"
                  className="rounded-[3px] border border-[#f0c2be] bg-[#fdf2f1] px-3 py-2 text-[12.5px] text-[#a32c22]"
                >
                  {listingError}
                </div>
              )}
              <div>
                <label
                  htmlFor="prop-year-built"
                  className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase"
                >
                  Year built *
                </label>
                <input
                  id="prop-year-built"
                  type="text"
                  data-testid="rentals.property.listing-modal.input.year-built"
                  value={editYearBuilt}
                  onChange={(e) => {
                    setEditYearBuilt(e.target.value);
                    setListingError(null);
                  }}
                  placeholder="e.g., 1998"
                  className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-3"
                />
              </div>
              <div>
                <label
                  htmlFor="prop-listing-desc"
                  className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase"
                >
                  Property listing description
                </label>
                <textarea
                  id="prop-listing-desc"
                  rows={4}
                  data-testid="rentals.property.listing-modal.input.description"
                  value={editListingDesc}
                  onChange={(e) => setEditListingDesc(e.target.value)}
                  placeholder="Describe building-level features (independent of individual unit descriptions)..."
                  className="w-full rounded-[3px] border border-[#cfd7de] px-3 py-2"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2.5 border-t border-[#e2e7ec] bg-[#f7f9fa] px-5 py-3">
              <Button variant="secondary" type="button" onClick={() => setListingModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                type="submit"
                data-testid="rentals.property.listing-modal.action.save"
              >
                Save
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Banking Details Modal */}
      {bankingModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit banking details"
          data-testid="rentals.property.banking-modal"
          className="fixed inset-0 z-[75] flex items-center justify-center bg-[#102638]/55 p-4"
        >
          <form
            onSubmit={handleSaveBanking}
            className="w-full max-w-[460px] overflow-hidden rounded-[4px] bg-white shadow-[0_12px_32px_rgba(16,38,56,0.25)]"
          >
            <div className="flex items-center justify-between border-b border-[#dce1e6] bg-[#f7f9fa] px-5 py-3.5">
              <h2 className="text-[16px] font-semibold text-[#22292f]">Edit banking details</h2>
              <button
                type="button"
                aria-label="Close banking details modal"
                onClick={() => setBankingModalOpen(false)}
                className="rounded p-1 text-[#7a8793] hover:bg-[#e7ecf0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3.5 p-5 text-[13px]">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                  Operating account
                </label>
                <select
                  value={editOperatingId}
                  onChange={(e) => setEditOperatingId(e.target.value)}
                  className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-3"
                >
                  {bankAccounts.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase">
                  Deposit trust account
                </label>
                <select
                  value={editTrustId}
                  onChange={(e) => setEditTrustId(e.target.value)}
                  className="h-[35px] w-full rounded-[3px] border border-[#cfd7de] px-3"
                >
                  {bankAccounts.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2.5 border-t border-[#e2e7ec] bg-[#f7f9fa] px-5 py-3">
              <Button variant="secondary" type="button" onClick={() => setBankingModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit">
                Save
              </Button>
            </div>
          </form>
        </div>
      )}
    </PropertyDetailChrome>
  );
};
