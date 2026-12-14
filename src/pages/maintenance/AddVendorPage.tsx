import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';
import { AlertBanner } from '../../components/primitives/AlertBanner';
import { useAppStore } from '../../store/useAppStore';
import { FORM_ERROR_ABOVE_MESSAGE, VENDOR_CATEGORIES } from '../../utils/tasksMaintenance';

export const AddVendorPage: React.FC = () => {
  const navigate = useNavigate();
  const addVendor = useAppStore((s) => s.addVendor);

  const [isCompany, setIsCompany] = useState(true);
  const [companyName, setCompanyName] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [category, setCategory] = useState('Uncategorized');
  const [primaryEmail, setPrimaryEmail] = useState('');
  const [primaryPhone, setPrimaryPhone] = useState('');
  const [insuranceProvider, setInsuranceProvider] = useState('');
  const [insurancePolicyNumber, setInsurancePolicyNumber] = useState('');
  const [insuranceExpirationDate, setInsuranceExpirationDate] = useState('');
  const [notes, setNotes] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;

    const errors: Record<string, string> = {};
    if (isCompany) {
      if (!companyName.trim()) errors.companyName = 'Required';
    } else {
      if (!firstName.trim()) errors.firstName = 'Required';
      if (!lastName.trim()) errors.lastName = 'Required';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setErrorBanner(FORM_ERROR_ABOVE_MESSAGE);
      return;
    }

    submittingRef.current = true;
    const displayName = isCompany
      ? companyName.trim()
      : `${firstName.trim()} ${lastName.trim()}`.trim();
    const hasInsurance = Boolean(
      insuranceProvider.trim() || insurancePolicyNumber.trim()
    );

    const vendorId = `vnd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const result = addVendor({
      id: vendorId,
      name: displayName,
      isActive: true,
      isCompany,
      companyName: isCompany ? companyName.trim() : undefined,
      firstName: !isCompany ? firstName.trim() : undefined,
      lastName: !isCompany ? lastName.trim() : undefined,
      category: category || undefined,
      primaryEmail: primaryEmail.trim() || undefined,
      primaryPhone: primaryPhone.trim() || undefined,
      insuranceStatus: hasInsurance ? 'Active' : 'Missing',
      insuranceProvider: insuranceProvider.trim() || undefined,
      insurancePolicyNumber: insurancePolicyNumber.trim() || undefined,
      insuranceExpirationDate: insuranceExpirationDate.trim() || undefined,
      notes: notes.trim() || undefined,
    });

    if (!result.ok || !result.vendor) {
      submittingRef.current = false;
      setErrorBanner(result.error ?? FORM_ERROR_ABOVE_MESSAGE);
      return;
    }

    navigate(`/maintenance/vendors/${result.vendor.id}`);
  };

  return (
    <div className="p-6" data-testid="maintenance.vendors.add.page">
      <PageHeader
        title="Add vendor"
        breadcrumb={[
          { label: 'Vendors', to: '/maintenance/vendors' },
          { label: 'Add vendor' },
        ]}
      />

      <form
        onSubmit={handleSubmit}
        noValidate
        className="max-w-[760px] rounded-[3px] border border-[#dce1e5] bg-white p-6"
      >
        <div className="mb-4">
          <label className="inline-flex cursor-pointer items-center gap-2 text-[12.5px] font-semibold text-[#22292f]">
            <input
              type="checkbox"
              checked={isCompany}
              onChange={(e) => {
                setIsCompany(e.target.checked);
                setFieldErrors({});
              }}
              data-testid="maintenance.vendors.add.isCompany"
              className="h-4 w-4 rounded border-[#bfc7cf] text-[#21a653]"
            />
            Company
          </label>
        </div>

        {isCompany ? (
          <div>
            <label
              htmlFor="vendor-company-name"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Company name <span className="text-[#c0392b]">*</span>
            </label>
            <input
              id="vendor-company-name"
              type="text"
              data-testid="maintenance.vendors.add.companyName"
              value={companyName}
              onChange={(e) => {
                setCompanyName(e.target.value);
                setFieldErrors((prev) => ({ ...prev, companyName: '' }));
              }}
              placeholder="e.g., Juniper Test Repairs [TRAINING]"
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px] focus:border-[#2974a6] focus:outline-none"
            />
            {fieldErrors.companyName && (
              <p className="mt-1 text-[12px] font-medium text-[#c0392b]">
                {fieldErrors.companyName}
              </p>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="vendor-first-name"
                className="mb-1 block text-[12px] font-semibold text-[#333d47]"
              >
                First name <span className="text-[#c0392b]">*</span>
              </label>
              <input
                id="vendor-first-name"
                type="text"
                data-testid="maintenance.vendors.add.firstName"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
              />
              {fieldErrors.firstName && (
                <p className="mt-1 text-[12px] font-medium text-[#c0392b]">
                  {fieldErrors.firstName}
                </p>
              )}
            </div>
            <div>
              <label
                htmlFor="vendor-last-name"
                className="mb-1 block text-[12px] font-semibold text-[#333d47]"
              >
                Last name <span className="text-[#c0392b]">*</span>
              </label>
              <input
                id="vendor-last-name"
                type="text"
                data-testid="maintenance.vendors.add.lastName"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
              />
              {fieldErrors.lastName && (
                <p className="mt-1 text-[12px] font-medium text-[#c0392b]">
                  {fieldErrors.lastName}
                </p>
              )}
            </div>
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="vendor-category"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Category
            </label>
            <select
              id="vendor-category"
              data-testid="maintenance.vendors.add.category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
            >
              {VENDOR_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="vendor-email"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Primary email (optional)
            </label>
            <input
              id="vendor-email"
              type="email"
              data-testid="maintenance.vendors.add.email"
              value={primaryEmail}
              onChange={(e) => setPrimaryEmail(e.target.value)}
              placeholder="Leave blank for training"
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
            />
          </div>
          <div>
            <label
              htmlFor="vendor-phone"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Primary phone (optional)
            </label>
            <input
              id="vendor-phone"
              type="text"
              data-testid="maintenance.vendors.add.phone"
              value={primaryPhone}
              onChange={(e) => setPrimaryPhone(e.target.value)}
              placeholder="Leave blank for training"
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
            />
          </div>
        </div>

        {/* Insurance section — optional; left blank marks vendor insurance Missing */}
        <div className="mt-5 rounded-[3px] border border-[#e3e7eb] bg-[#fafbfc] p-4">
          <div className="mb-2 text-[12px] font-bold uppercase tracking-wide text-[#5c6873]">
            Insurance information (optional)
          </div>
          <p className="mb-3 text-[11.5px] text-[#6d7a87]">
            Leave blank if insurance details have not been collected. Work orders assigned to a
            vendor without insurance will display Buildium’s missing-insurance warning.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
                Provider
              </label>
              <input
                type="text"
                data-testid="maintenance.vendors.add.insuranceProvider"
                value={insuranceProvider}
                onChange={(e) => setInsuranceProvider(e.target.value)}
                className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
                Policy number
              </label>
              <input
                type="text"
                data-testid="maintenance.vendors.add.insurancePolicy"
                value={insurancePolicyNumber}
                onChange={(e) => setInsurancePolicyNumber(e.target.value)}
                className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
                Expiration date
              </label>
              <input
                type="text"
                placeholder="MM/DD/YYYY"
                value={insuranceExpirationDate}
                onChange={(e) => setInsuranceExpirationDate(e.target.value)}
                className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
              />
            </div>
          </div>
        </div>

        <div className="mt-4">
          <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">Notes</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-[3px] border border-[#cfd5da] bg-white p-2.5 text-[12.5px]"
          />
        </div>

        {errorBanner && (
          <div className="mt-4">
            <AlertBanner variant="error" message={errorBanner} />
          </div>
        )}

        <div className="mt-6 flex items-center gap-3 border-t border-[#e5e9ec] pt-4">
          <Button type="submit" variant="primary" data-testid="maintenance.vendors.add.submit">
            Create vendor
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => navigate('/maintenance/vendors')}
          >
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
};
