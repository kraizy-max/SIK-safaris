import { RotateCcw, Search, X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import {
  CURRENCY_CONFIG,
  CURRENCY_LIST,
  DEFAULT_OWNER_PRICING,
  SAFARI_PACKAGES,
  convertFromUsd,
  formatMoney,
} from '../data/safariData';
import {
  CampTier,
  CurrencyCode,
  OwnerPricingConfig,
  PackageMode,
  SafariPackage,
} from '../types/safari';

interface OwnerPricingModalProps {
  isOpen: boolean;
  packages: SafariPackage[];
  currency: CurrencyCode;
  pricingConfig: OwnerPricingConfig;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onClose: () => void;
  onSaveAllPricing: (
    updatedPackages: SafariPackage[],
    updatedConfig: OwnerPricingConfig
  ) => void;
}

const TIER_ORDER: CampTier[] = ['Bush Canvas', 'Signature Tented', 'Private Fly-Camp'];

export function OwnerPricingModal({
  isOpen,
  packages,
  currency,
  pricingConfig,
  onChangeCurrency,
  onClose,
  onSaveAllPricing,
}: OwnerPricingModalProps) {
  const [activeTab, setActiveTab] = useState<'packages' | 'tiers'>('packages');
  const [typeFilter, setTypeFilter] = useState<'all' | PackageMode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [draftDisplayText, setDraftDisplayText] = useState<Record<string, string>>({});
  const [draftTierText, setDraftTierText] = useState<Record<CampTier, string>>({
    'Bush Canvas': '0',
    'Signature Tented': '340',
    'Private Fly-Camp': '780',
  });
  const [draftConfig, setDraftConfig] = useState<OwnerPricingConfig>(pricingConfig);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const textMap: Record<string, string> = {};
    for (const p of packages) {
      textMap[p.id] = String(
        convertFromUsd(p.pricePerPersonUsd, currency, pricingConfig.currencyRates)
      );
    }
    setDraftDisplayText(textMap);
    setDraftTierText({
      'Bush Canvas': String(
        convertFromUsd(
          pricingConfig.tierExtraUsd['Bush Canvas'] ?? 0,
          currency,
          pricingConfig.currencyRates
        )
      ),
      'Signature Tented': String(
        convertFromUsd(
          pricingConfig.tierExtraUsd['Signature Tented'] ?? 340,
          currency,
          pricingConfig.currencyRates
        )
      ),
      'Private Fly-Camp': String(
        convertFromUsd(
          pricingConfig.tierExtraUsd['Private Fly-Camp'] ?? 780,
          currency,
          pricingConfig.currencyRates
        )
      ),
    });
    setDraftConfig({
      tierExtraUsd: { ...pricingConfig.tierExtraUsd },
      currencyRates: { ...pricingConfig.currencyRates },
    });
    setConfirmReset(false);
    setSearchQuery('');
  }, [isOpen, packages, pricingConfig, currency]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const q = searchQuery.trim().toLowerCase();
  const visiblePackages = packages.filter((p) => {
    const matchType =
      typeFilter === 'all' ||
      (typeFilter === 'adventures' && p.packageType === 'adventure') ||
      (typeFilter === 'trips' && p.packageType === 'trip');
    const matchQ =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.country.toLowerCase().includes(q) ||
      p.region.toLowerCase().includes(q);
    return matchType && matchQ;
  });

  const sanitizeMoneyInput = (raw: string): string => {
    const cleaned = raw.replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    if (parts.length <= 1) return cleaned;
    return `${parts[0]}.${parts.slice(1).join('')}`;
  };

  const parseTextToUsd = (rawText: string, fallbackUsd: number): number => {
    const num = Number(rawText);
    if (rawText.trim() === '' || !Number.isFinite(num) || num < 0) {
      return fallbackUsd;
    }
    const rate = draftConfig.currencyRates[currency] ?? CURRENCY_CONFIG[currency]?.rateFromUsd ?? 1;
    if (rate <= 0) return num;
    return num / rate;
  };

  const handlePriceInputChange = (pkgId: string, rawInput: string) => {
    const cleaned = sanitizeMoneyInput(rawInput);
    setDraftDisplayText((prev) => ({ ...prev, [pkgId]: cleaned }));
  };

  const handleBulkPercent = (pctDelta: number) => {
    setDraftDisplayText((prev) => {
      const next = { ...prev };
      for (const p of visiblePackages) {
        const currentNum = Number(next[p.id]);
        const baseDisplay = Number.isFinite(currentNum) && next[p.id] !== ''
          ? currentNum
          : convertFromUsd(p.pricePerPersonUsd, currency, draftConfig.currencyRates);
        const adjusted = Math.max(0, Math.round(baseDisplay * (1 + pctDelta / 100)));
        next[p.id] = String(adjusted);
      }
      return next;
    });
  };

  const handleTierInputChange = (tier: CampTier, rawInput: string) => {
    const cleaned = sanitizeMoneyInput(rawInput);
    setDraftTierText((prev) => ({ ...prev, [tier]: cleaned }));
  };

  const handleRateChange = (code: CurrencyCode, rawRate: number) => {
    if (code === 'USD') return;
    const safeRate = Math.max(0.01, Number.isFinite(rawRate) ? rawRate : 1);
    setDraftConfig((prev) => ({
      ...prev,
      currencyRates: {
        ...prev.currencyRates,
        [code]: safeRate,
      },
    }));
  };

  const handleResetDefaults = () => {
    const nextConfig: OwnerPricingConfig = {
      tierExtraUsd: { ...DEFAULT_OWNER_PRICING.tierExtraUsd },
      currencyRates: { ...DEFAULT_OWNER_PRICING.currencyRates },
    };
    const textMap: Record<string, string> = {};
    for (const pkg of packages) {
      const starter = SAFARI_PACKAGES.find((s) => s.id === pkg.id);
      const usd = starter ? starter.pricePerPersonUsd : pkg.pricePerPersonUsd;
      textMap[pkg.id] = String(convertFromUsd(usd, currency, nextConfig.currencyRates));
    }
    setDraftDisplayText(textMap);
    setDraftTierText({
      'Bush Canvas': String(
        convertFromUsd(nextConfig.tierExtraUsd['Bush Canvas'], currency, nextConfig.currencyRates)
      ),
      'Signature Tented': String(
        convertFromUsd(nextConfig.tierExtraUsd['Signature Tented'], currency, nextConfig.currencyRates)
      ),
      'Private Fly-Camp': String(
        convertFromUsd(nextConfig.tierExtraUsd['Private Fly-Camp'], currency, nextConfig.currencyRates)
      ),
    });
    setDraftConfig(nextConfig);
    setConfirmReset(false);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const updatedPackages = packages.map((pkg) => {
      const nextUsd = parseTextToUsd(
        draftDisplayText[pkg.id] ?? '',
        pkg.pricePerPersonUsd
      );
      const parsedDisplay = Number(draftDisplayText[pkg.id] ?? '');
      return {
        ...pkg,
        pricePerPersonUsd: nextUsd,
        priceCurrency: currency,
        ...(Number.isFinite(parsedDisplay) && parsedDisplay > 0
          ? { priceAmount: parsedDisplay }
          : {}),
      };
    });
    const updatedConfig: OwnerPricingConfig = {
      ...draftConfig,
      tierExtraUsd: {
        'Bush Canvas': parseTextToUsd(
          draftTierText['Bush Canvas'] ?? '',
          draftConfig.tierExtraUsd['Bush Canvas']
        ),
        'Signature Tented': parseTextToUsd(
          draftTierText['Signature Tented'] ?? '',
          draftConfig.tierExtraUsd['Signature Tented']
        ),
        'Private Fly-Camp': parseTextToUsd(
          draftTierText['Private Fly-Camp'] ?? '',
          draftConfig.tierExtraUsd['Private Fly-Camp']
        ),
      },
    };
    onSaveAllPricing(updatedPackages, updatedConfig);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-pricing-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
    >
      <div className="w-full max-w-3xl max-h-[92vh] flex flex-col bg-white border border-[#DCE3D9] rounded-t-3xl sm:rounded-2xl shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#EDF1EB]">
          <div>
            <h2 id="owner-pricing-title" className="font-display text-xl font-bold text-[#181D17]">
              Owner Pricing Manager
            </h2>
            <p className="text-xs text-[#5A6657] mt-0.5">
              Update prices for all East Africa adventures, Uganda beach trips, stay tiers, and exchange rates.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <select
              value={currency}
              onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
              aria-label="Edit prices in currency"
              className="min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-xs font-semibold text-[#181D17]"
            >
              {CURRENCY_LIST.map((code) => (
                <option key={code} value={code}>
                  Edit in {code} ({CURRENCY_CONFIG[code].symbol.trim()})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close owner pricing manager"
              className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-xl text-[#5A6657] hover:bg-[#EDF1EB] hover:text-[#181D17] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 sm:px-6 pt-3 pb-2 border-b border-[#EDF1EB] flex flex-wrap items-center justify-between gap-3 bg-[#F8FAF7]">
          <div role="tablist" className="inline-flex items-center gap-1 p-1 bg-[#EDF1EB] rounded-xl">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'packages'}
              onClick={() => setActiveTab('packages')}
              className={`px-3.5 py-2 min-h-[36px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'packages'
                  ? 'bg-white text-[#181D17] shadow-xs'
                  : 'text-[#525E4F] hover:text-[#181D17]'
              }`}
            >
              Trips &amp; Adventures ({packages.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'tiers'}
              onClick={() => setActiveTab('tiers')}
              className={`px-3.5 py-2 min-h-[36px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'tiers'
                  ? 'bg-white text-[#181D17] shadow-xs'
                  : 'text-[#525E4F] hover:text-[#181D17]'
              }`}
            >
              Stay Tiers &amp; Rates
            </button>
          </div>

          {confirmReset ? (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleResetDefaults}
                className="min-h-[36px] px-3 rounded-lg bg-[#2B302A] text-white text-xs font-semibold cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[36px] px-2.5 rounded-lg border border-[#DCE3D9] bg-white text-xs font-medium text-[#5A6657] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg border border-[#DCE3D9] bg-white hover:bg-[#EDF1EB] text-xs font-medium text-[#5A6657] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Default Prices</span>
            </button>
          )}
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-4">
            {activeTab === 'packages' ? (
              <>
                {/* Filter + Bulk Adjust Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-1">
                    <div className="relative flex-1 max-w-xs">
                      <Search
                        className="w-3.5 h-3.5 text-[#6B7768] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Filter trips or adventures..."
                        aria-label="Filter trips or adventures"
                        className="w-full min-h-[38px] pl-8 pr-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-xs text-[#181D17] focus:bg-white"
                      />
                    </div>

                    <select
                      value={typeFilter}
                      onChange={(e) => setTypeFilter(e.target.value as 'all' | PackageMode)}
                      aria-label="Filter by package type"
                      className="min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-xs font-semibold text-[#181D17]"
                    >
                      <option value="all">All Listings</option>
                      <option value="adventures">East Africa Adventures</option>
                      <option value="trips">Uganda Beaches</option>
                    </select>
                  </div>

                  {/* Quick Bulk Percent Controls */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-medium text-[#5A6657] mr-1">
                      Bulk adjust:
                    </span>
                    {[-10, -5, 5, 10].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => handleBulkPercent(pct)}
                        className="min-h-[34px] px-2.5 rounded-lg border border-[#DCE3D9] bg-[#F8FAF7] hover:bg-[#EDF1EB] text-xs font-mono font-semibold text-[#181D17] tabular-nums cursor-pointer"
                      >
                        {pct > 0 ? `+${pct}%` : `${pct}%`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Editable Price Table */}
                <div className="border border-[#DCE3D9] rounded-xl overflow-hidden">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F8FAF7] border-b border-[#EDF1EB] text-[11px] font-semibold text-[#5A6657]">
                        <th className="py-2.5 px-4">Trip / Adventure</th>
                        <th className="py-2.5 px-3 hidden sm:table-cell">Type</th>
                        <th className="py-2.5 px-4 text-right">
                          Price per Person ({currency})
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDF1EB] text-sm">
                      {visiblePackages.map((pkg) => {
                        const rawText = draftDisplayText[pkg.id] ?? '';
                        const previewUsd = parseTextToUsd(rawText, pkg.pricePerPersonUsd);
                        return (
                          <tr key={pkg.id} className="hover:bg-[#F8FAF7]/60">
                            <td className="py-3 px-4">
                              <p className="font-semibold text-[#181D17] text-sm leading-snug">
                                {pkg.title}
                              </p>
                              <p className="text-xs text-[#5A6657] mt-0.5 tabular-nums">
                                {pkg.country} · {pkg.region} · {pkg.durationDays}d
                              </p>
                            </td>
                            <td className="py-3 px-3 hidden sm:table-cell text-xs text-[#4C5849]">
                              {pkg.packageType === 'trip' ? 'Uganda Beach' : 'East Africa'}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex flex-col items-end">
                                <div className="relative w-36 sm:w-44">
                                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-[#5A6657] pointer-events-none">
                                    {CURRENCY_CONFIG[currency].symbol.trim()}
                                  </span>
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    value={rawText}
                                    onChange={(e) =>
                                      handlePriceInputChange(pkg.id, e.target.value)
                                    }
                                    placeholder="0"
                                    aria-label={`Price for ${pkg.title} in ${currency}`}
                                    className="w-full min-h-[40px] pl-12 pr-3 rounded-xl border border-[#DCE3D9] bg-white text-right text-sm font-mono font-semibold tabular-nums text-[#181D17]"
                                  />
                                </div>
                                {currency !== 'USD' && (
                                  <span className="mt-1 text-[11px] font-mono text-[#6B7768] tabular-nums">
                                    Base: ${Math.round(previewUsd).toLocaleString()} USD
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="space-y-6">
                {/* Stay Tiers Section */}
                <div>
                  <h3 className="font-display text-sm font-bold text-[#181D17] mb-1">
                    Camping &amp; Stay Tier Upgrades (per person)
                  </h3>
                  <p className="text-xs text-[#5A6657] mb-3">
                    Extra fee added on top of the base trip price when travelers upgrade their camp comfort.
                  </p>
                  <div className="divide-y divide-[#EDF1EB] border border-[#DCE3D9] rounded-xl overflow-hidden">
                    {TIER_ORDER.map((tier) => {
                      const rawTierText = draftTierText[tier] ?? '';
                      const previewUsdExtra = parseTextToUsd(
                        rawTierText,
                        draftConfig.tierExtraUsd[tier] ?? 0
                      );
                      return (
                        <div
                          key={tier}
                          className="p-3.5 sm:px-4 flex flex-wrap items-center justify-between gap-3 bg-white"
                        >
                          <div>
                            <p className="text-sm font-semibold text-[#181D17]">{tier}</p>
                            <p className="text-xs text-[#5A6657]">
                              {previewUsdExtra === 0
                                ? 'Included (no extra charge)'
                                : `Preview: +${formatMoney(previewUsdExtra, currency, draftConfig.currencyRates)}`}
                            </p>
                          </div>
                          <div className="relative w-40">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-[#5A6657] pointer-events-none">
                              {CURRENCY_CONFIG[currency].symbol.trim()}
                            </span>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={rawTierText}
                              onChange={(e) =>
                                handleTierInputChange(tier, e.target.value)
                              }
                              placeholder="0"
                              aria-label={`${tier} upgrade price in ${currency}`}
                              className="w-full min-h-[40px] pl-12 pr-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] focus:bg-white text-right text-sm font-mono font-semibold tabular-nums text-[#181D17]"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Exchange Rates Section */}
                <div>
                  <h3 className="font-display text-sm font-bold text-[#181D17] mb-1">
                    Currency Exchange Rates (per 1 USD)
                  </h3>
                  <p className="text-xs text-[#5A6657] mb-3">
                    Customize the rates used when guests switch currencies across the website.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {CURRENCY_LIST.filter((c) => c !== 'USD').map((code) => (
                      <div
                        key={code}
                        className="p-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] flex items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-xs font-bold text-[#181D17]">{code}</p>
                          <p className="text-[11px] text-[#5A6657]">
                            {CURRENCY_CONFIG[code].name}
                          </p>
                        </div>
                        <input
                          type="number"
                          min={0.01}
                          step="any"
                          value={draftConfig.currencyRates[code]}
                          onChange={(e) => handleRateChange(code, Number(e.target.value))}
                          aria-label={`Exchange rate for ${code} per 1 USD`}
                          className="w-32 min-h-[38px] px-3 rounded-lg border border-[#DCE3D9] bg-white text-right text-sm font-mono font-semibold tabular-nums text-[#181D17]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer Save Bar */}
          <div className="px-5 sm:px-6 py-4 border-t border-[#EDF1EB] bg-white flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl border border-[#DCE3D9] text-sm font-medium text-[#2B302A] hover:bg-[#EDF1EB] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-sm font-medium transition-colors cursor-pointer"
            >
              Save All Prices
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
