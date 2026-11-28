import React from 'react';
import { AlertTriangle, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import {
  CROP_DICTIONARY,
  DeductionType,
  PriceUnit,
  QuantityUnit,
} from '@mandimitra/shared';
import { I18nMessages } from '../i18n/index.js';

export interface EditableDeduction {
  id: string;
  label: string;
  type: DeductionType;
  rate: string;
  isSample: boolean;
}

export interface ConfirmationFormState {
  crop: string;
  quantity: string;
  quantityUnit: QuantityUnit | '';
  kgPerLocalUnit: string;
  offerPrice: string;
  priceUnit: PriceUnit | '';
  state: string;
  district: string;
  deductions: EditableDeduction[];
}

interface ConfirmationCardProps {
  form: ConfirmationFormState;
  messages: I18nMessages;
  isDirtySinceCalc: boolean;
  validationError: string | null;
  onChange: (next: ConfirmationFormState) => void;
  onConfirm: () => void;
}

export const ConfirmationCard: React.FC<ConfirmationCardProps> = ({
  form,
  messages,
  isDirtySinceCalc,
  validationError,
  onChange,
  onConfirm,
}) => {
  const needsLocalUnitWeight =
    form.quantityUnit === 'bag' ||
    form.quantityUnit === 'khandi' ||
    form.priceUnit === 'per_bag' ||
    form.priceUnit === 'per_khandi' ||
    form.deductions.some((d) => d.type === 'per_bag');

  const updateField = <K extends keyof ConfirmationFormState>(
    key: K,
    value: ConfirmationFormState[K]
  ) => {
    onChange({ ...form, [key]: value });
  };

  const addCustomDeduction = () => {
    const next: EditableDeduction = {
      id: `ded-${Date.now()}-${form.deductions.length}`,
      label: '',
      type: 'flat',
      rate: '0',
      isSample: false,
    };
    updateField('deductions', [...form.deductions, next]);
  };

  const loadSampleDeductions = () => {
    const samples: EditableDeduction[] = [
      {
        id: `sample-comm-${Date.now()}`,
        label: 'Commission (Sample)',
        type: 'percentage',
        rate: '2',
        isSample: true,
      },
      {
        id: `sample-hamali-${Date.now() + 1}`,
        label: 'Hamali (Sample)',
        type: 'flat',
        rate: '100',
        isSample: true,
      },
    ];
    updateField('deductions', [...form.deductions, ...samples]);
  };

  const updateDeduction = (
    idx: number,
    patch: Partial<EditableDeduction>,
    clearSampleFlag = false
  ) => {
    const next = form.deductions.map((item, i) =>
      i === idx
        ? { ...item, ...patch, isSample: clearSampleFlag ? false : item.isSample }
        : item
    );
    updateField('deductions', next);
  };

  const removeDeduction = (idx: number) => {
    updateField(
      'deductions',
      form.deductions.filter((_, i) => i !== idx)
    );
  };

  return (
    <section
      aria-labelledby="confirm-card-heading"
      className="glass-solid rounded-2xl border-brand-300 p-4 sm:p-6"
    >
      <div className="mb-4">
        <h2
          id="confirm-card-heading"
          className="text-xl font-bold text-forest flex items-center gap-2"
        >
          <CheckCircle2 aria-hidden="true" className="h-6 w-6 text-brand-600 shrink-0" />
          <span>{messages.confirmCardTitle}</span>
        </h2>
        <p className="text-sm text-ink-soft mt-1">{messages.confirmCardSubtitle}</p>
      </div>

      {isDirtySinceCalc && (
        <div role="status" className="sr-status sr-status-warning mb-4">
          {messages.editedNotice}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Crop */}
        <div>
          <label htmlFor="field-crop" className="field-label">
            {messages.cropLabel}
          </label>
          <input
            id="field-crop"
            list="crop-options"
            value={form.crop}
            onChange={(e) => updateField('crop', e.target.value)}
            placeholder="Paddy, Cotton, Chilli..."
            className="field-input"
          />
          <datalist id="crop-options">
            {CROP_DICTIONARY.map((c) => (
              <option key={c.canonical} value={c.canonical} />
            ))}
          </datalist>
        </div>

        {/* Quantity + Unit */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label
              htmlFor="field-quantity"
              className="field-label"
            >
              {messages.quantityLabel}
            </label>
            <input
              id="field-quantity"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={form.quantity}
              onChange={(e) => updateField('quantity', e.target.value)}
              className="field-input"
            />
          </div>
          <div>
            <label
              htmlFor="field-quantity-unit"
              className="field-label"
            >
              {messages.quantityUnitLabel}
            </label>
            <select
              id="field-quantity-unit"
              value={form.quantityUnit}
              onChange={(e) => updateField('quantityUnit', e.target.value as QuantityUnit | '')}
              className={`field-input ${
                !form.quantityUnit ? 'border-warning bg-warning-bg' : ''
              }`}
            >
              <option value="">--</option>
              <option value="quintal">{messages.units.quintal}</option>
              <option value="kg">{messages.units.kg}</option>
              <option value="tonne">{messages.units.tonne}</option>
              <option value="bag">{messages.units.bag}</option>
              <option value="khandi">{messages.units.khandi}</option>
            </select>
          </div>
        </div>

        {/* Conditional kgPerLocalUnit */}
        {needsLocalUnitWeight && (
          <div className="sm:col-span-2 rounded-xl border border-warning bg-warning-bg p-3">
            <label htmlFor="field-kg-per-unit" className="field-label text-warning-ink">
              {messages.kgPerLocalUnitLabel}
            </label>
            <input
              id="field-kg-per-unit"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={form.kgPerLocalUnit}
              onChange={(e) => updateField('kgPerLocalUnit', e.target.value)}
              placeholder="e.g. 50"
              className="field-input w-full sm:w-56"
            />
          </div>
        )}

        {/* Offer Price + Price Unit */}
        <div>
          <label
            htmlFor="field-offer-price"
            className="field-label"
          >
            {messages.offerPriceLabel}
          </label>
          <input
            id="field-offer-price"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={form.offerPrice}
            onChange={(e) => updateField('offerPrice', e.target.value)}
            className="field-input"
          />
        </div>

        <div>
          <label
            htmlFor="field-price-unit"
            className="field-label"
          >
            {messages.priceUnitLabel}
          </label>
          <select
            id="field-price-unit"
            value={form.priceUnit}
            onChange={(e) => updateField('priceUnit', e.target.value as PriceUnit | '')}
            className={`field-input ${!form.priceUnit ? 'border-warning bg-warning-bg' : ''}`}
          >
            <option value="">--</option>
            <option value="per_quintal">{messages.priceUnits.per_quintal}</option>
            <option value="per_kg">{messages.priceUnits.per_kg}</option>
            <option value="per_tonne">{messages.priceUnits.per_tonne}</option>
            <option value="per_bag">{messages.priceUnits.per_bag}</option>
            <option value="per_khandi">{messages.priceUnits.per_khandi}</option>
          </select>
        </div>

        {/* Location */}
        <div>
          <label htmlFor="field-state" className="field-label">
            {messages.stateLabel}
          </label>
          <input
            id="field-state"
            value={form.state}
            onChange={(e) => updateField('state', e.target.value)}
            placeholder="Andhra Pradesh, Telangana..."
            className="field-input"
          />
        </div>

        <div>
          <label
            htmlFor="field-district"
            className="field-label"
          >
            {messages.districtLabel}
          </label>
          <input
            id="field-district"
            value={form.district}
            onChange={(e) => updateField('district', e.target.value)}
            placeholder="Guntur, Warangal..."
            className="field-input"
          />
        </div>
      </div>

      {/* Deductions */}
      <div className="mt-6 border-t border-glass-edge pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-base font-bold text-forest">{messages.deductionsTitle}</h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={addCustomDeduction}
              className="btn btn-secondary btn-sm"
            >
              <Plus aria-hidden="true" className="h-4 w-4" />
              <span>{messages.addDeductionButton}</span>
            </button>
            <button
              type="button"
              onClick={loadSampleDeductions}
              className="btn btn-ghost btn-sm"
            >
              <span>{messages.addSampleDeductionsButton}</span>
            </button>
          </div>
        </div>

        {form.deductions.length > 0 && (
          <div className="space-y-3">
            {form.deductions.map((ded, idx) => (
              <div key={ded.id} className="rounded-xl border border-glass-edge bg-sage/60 p-3 space-y-2">
                {ded.isSample && (
                  <span className="badge badge-stale">{messages.sampleDeductionBadge}</span>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <input
                    aria-label="Deduction name"
                    value={ded.label}
                    onChange={(e) => updateDeduction(idx, { label: e.target.value }, true)}
                    placeholder={messages.deductionLabelPlaceholder}
                    className="field-input sm:col-span-5"
                  />
                  <select
                    aria-label="Deduction type"
                    value={ded.type}
                    onChange={(e) =>
                      updateDeduction(idx, { type: e.target.value as DeductionType }, true)
                    }
                    className="field-input sm:col-span-3"
                  >
                    <option value="percentage">{messages.deductionTypes.percentage}</option>
                    <option value="flat">{messages.deductionTypes.flat}</option>
                    <option value="per_quintal">{messages.deductionTypes.per_quintal}</option>
                    <option value="per_kg">{messages.deductionTypes.per_kg}</option>
                    <option value="per_bag">{messages.deductionTypes.per_bag}</option>
                  </select>
                  <input
                    aria-label="Deduction amount or rate"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    value={ded.rate}
                    onChange={(e) => updateDeduction(idx, { rate: e.target.value }, true)}
                    className="field-input sm:col-span-3"
                  />
                  <button
                    type="button"
                    aria-label={messages.removeLabel}
                    onClick={() => removeDeduction(idx)}
                    className="btn btn-danger btn-sm sm:col-span-1 px-2"
                  >
                    <Trash2 aria-hidden="true" className="h-5 w-5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {validationError && (
        <div role="alert" className="sr-status sr-status-error mt-4">
          <AlertTriangle aria-hidden="true" className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{validationError}</span>
        </div>
      )}

      <div className="mt-5">
        <button
          type="button"
          onClick={onConfirm}
          className="btn btn-primary btn-lg w-full"
        >
          {messages.confirmAndCalculate}
        </button>
      </div>
    </section>
  );
};
