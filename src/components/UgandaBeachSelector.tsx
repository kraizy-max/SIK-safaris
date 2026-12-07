import { CheckCircle2, MapPin, PencilLine, Search, X } from 'lucide-react';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { UGANDA_BEACH_DIRECTORY, UgandaBeachDirectoryItem } from '../data/safariData';

export function findDirectoryUgandaBeach(title: string): UgandaBeachDirectoryItem | undefined {
  const normalized = title.trim().toLowerCase();
  if (!normalized) return undefined;
  return UGANDA_BEACH_DIRECTORY.find((beach) => beach.name.toLowerCase() === normalized);
}

interface UgandaBeachSelectorProps {
  selectedTitle: string;
  selectedLocation: string;
  selectedRegionCategory?: string;
  customMode: boolean;
  onSetCustomMode: (custom: boolean) => void;
  onSelectBeach: (beach: UgandaBeachDirectoryItem) => void;
  onClearSelection: () => void;
  onPrefillCustomTitle?: (typedQuery: string) => void;
  renderCustomFields: () => ReactNode;
  compact?: boolean;
  darkSupport?: boolean;
  label?: string;
}

export function UgandaBeachSelector({
  selectedTitle,
  selectedLocation,
  selectedRegionCategory,
  customMode,
  onSetCustomMode,
  onSelectBeach,
  onClearSelection,
  onPrefillCustomTitle,
  renderCustomFields,
  compact = false,
  darkSupport = false,
  label = 'Available Beaches',
}: UgandaBeachSelectorProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const matchedBeach = findDirectoryUgandaBeach(selectedTitle);
  const hasSelectedAvailableBeach = !customMode && Boolean(selectedTitle.trim() && selectedLocation.trim());

  useEffect(() => {
    if (!dropdownOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [dropdownOpen]);

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const filteredBeaches = UGANDA_BEACH_DIRECTORY.filter((beach) => {
    if (!trimmedQuery) return true;
    return (
      beach.name.toLowerCase().includes(trimmedQuery) ||
      beach.location.toLowerCase().includes(trimmedQuery) ||
      beach.regionCategory.toLowerCase().includes(trimmedQuery)
    );
  });

  const switchToManualEntry = () => {
    const typed = searchQuery.trim();
    setDropdownOpen(false);
    onSetCustomMode(true);
    if (typed && onPrefillCustomTitle) {
      onPrefillCustomTitle(typed);
    }
  };

  if (customMode) {
    return (
      <div className="space-y-3">
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
            darkSupport
              ? 'border-[#C7D8C2] dark:border-[#2E382B] bg-[#EDF6EB]/70 dark:bg-[#192318]'
              : 'border-[#C7D8C2] bg-[#EDF6EB]/70'
          }`}
        >
          <span
            className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
              darkSupport ? 'text-[#1F3A1D] dark:text-[#B8D8B0]' : 'text-[#1F3A1D]'
            }`}
          >
            <PencilLine className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Beach not in available list — typing custom beach details</span>
          </span>
          <button
            type="button"
            onClick={() => {
              onSetCustomMode(false);
              setSearchQuery('');
              setDropdownOpen(true);
            }}
            className={`inline-flex items-center gap-1 text-[11px] font-bold underline cursor-pointer ${
              darkSupport
                ? 'text-[#2E502B] dark:text-[#96BA8E] hover:opacity-80'
                : 'text-[#2E502B] hover:text-[#181D17]'
            }`}
          >
            <Search className="w-3 h-3" aria-hidden="true" />
            <span>Search available beaches</span>
          </button>
        </div>

        {renderCustomFields()}
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          className={`block font-semibold ${
            compact ? 'text-[11px]' : 'text-xs'
          } ${darkSupport ? 'text-[#2B302A] dark:text-[#D5DFD3]' : 'text-[#2B302A]'}`}
        >
          {label}
        </label>
        <span
          className={`text-[11px] ${
            darkSupport ? 'text-[#5A6657] dark:text-[#9AA897]' : 'text-[#5A6657]'
          }`}
        >
          {UGANDA_BEACH_DIRECTORY.length} beaches available
        </span>
      </div>

      {hasSelectedAvailableBeach ? (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border ${
            compact ? 'px-2.5 py-2' : 'px-3.5 py-2.5'
          } ${
            darkSupport
              ? 'border-[#8EB287] dark:border-[#4A6B47] bg-[#EDF6EB] dark:bg-[#1C2A1A]'
              : 'border-[#8EB287] bg-[#EDF6EB]'
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <CheckCircle2
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                darkSupport ? 'text-[#2E502B] dark:text-[#96BA8E]' : 'text-[#2E502B]'
              }`}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p
                className={`font-bold truncate ${compact ? 'text-xs' : 'text-sm'} ${
                  darkSupport ? 'text-[#181D17] dark:text-[#EEF2EC]' : 'text-[#181D17]'
                }`}
              >
                {selectedTitle}
              </p>
              <p
                className={`text-[11px] truncate ${
                  darkSupport ? 'text-[#4C5849] dark:text-[#B8C4B5]' : 'text-[#4C5849]'
                }`}
              >
                {selectedLocation}
                {selectedRegionCategory || matchedBeach?.regionCategory
                  ? ` · ${selectedRegionCategory || matchedBeach?.regionCategory}`
                  : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onClearSelection();
              setSearchQuery('');
              setDropdownOpen(true);
            }}
            className={`inline-flex items-center gap-1 shrink-0 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
              darkSupport
                ? 'border-[#C7D8C2] dark:border-[#394A36] bg-white dark:bg-[#151B14] text-[#181D17] dark:text-[#EEF2EC] hover:bg-[#F8FAF7]'
                : 'border-[#C7D8C2] bg-white text-[#181D17] hover:bg-[#F8FAF7]'
            }`}
          >
            <X className="w-3 h-3" aria-hidden="true" />
            <span>Change</span>
          </button>
        </div>
      ) : (
        <>
          <div className="relative">
            <Search
              className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${
                darkSupport ? 'text-[#5A6657] dark:text-[#9AA897]' : 'text-[#5A6657]'
              }`}
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onFocus={() => setDropdownOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setDropdownOpen(true);
              }}
              placeholder="Search available beaches by name or location..."
              aria-expanded={dropdownOpen}
              aria-autocomplete="list"
              className={`w-full pl-9 pr-3 rounded-xl border transition-colors ${
                compact ? 'min-h-[36px] text-xs' : 'min-h-[42px] text-sm'
              } ${
                darkSupport
                  ? 'border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-[#181D17] dark:text-[#EEF2EC]'
                  : 'border-[#DCE3D9] bg-white text-[#181D17] focus:border-[#2E502B]'
              }`}
            />
          </div>

          <p
            className={`text-[11px] ${
              darkSupport ? 'text-[#5A6657] dark:text-[#9AA897]' : 'text-[#5A6657]'
            }`}
          >
            Search and pick a beach from available beaches. If your beach isn&apos;t listed, you&apos;ll see an option to type it in.
          </p>

          {dropdownOpen && (
            <div
              role="listbox"
              aria-label="Available Uganda beaches"
              className={`absolute left-0 right-0 z-40 rounded-xl border shadow-xl overflow-hidden ${
                compact ? 'top-[62px]' : 'top-[68px]'
              } ${
                darkSupport
                  ? 'border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14]'
                  : 'border-[#DCE3D9] bg-white'
              }`}
            >
              <div
                className={`max-h-52 overflow-y-auto divide-y ${
                  darkSupport ? 'divide-[#EDF1EB] dark:divide-[#242D22]' : 'divide-[#EDF1EB]'
                }`}
              >
                {filteredBeaches.length === 0 ? (
                  <div className="p-3.5 space-y-2.5 text-center">
                    <p
                      className={`text-xs ${
                        darkSupport ? 'text-[#5A6657] dark:text-[#B8C4B5]' : 'text-[#5A6657]'
                      }`}
                    >
                      No beach named &ldquo;{searchQuery.trim()}&rdquo; in available beaches.
                    </p>
                    <button
                      type="button"
                      onClick={switchToManualEntry}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3.5 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold cursor-pointer"
                    >
                      <PencilLine className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {searchQuery.trim()
                          ? `Type "${searchQuery.trim()}" in beach field`
                          : 'Type beach details manually'}
                      </span>
                    </button>
                  </div>
                ) : (
                  filteredBeaches.map((beach) => (
                    <button
                      key={`${beach.name}-${beach.location}`}
                      type="button"
                      role="option"
                      aria-selected={false}
                      onClick={() => {
                        onSelectBeach(beach);
                        setSearchQuery(beach.name);
                        setDropdownOpen(false);
                      }}
                      className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        darkSupport
                          ? 'hover:bg-[#F8FAF7] dark:hover:bg-[#1E261C]'
                          : 'hover:bg-[#F8FAF7]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <MapPin
                          className={`w-3.5 h-3.5 shrink-0 ${
                            darkSupport ? 'text-[#2E502B] dark:text-[#96BA8E]' : 'text-[#2E502B]'
                          }`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p
                            className={`text-xs font-bold truncate ${
                              darkSupport ? 'text-[#181D17] dark:text-[#EEF2EC]' : 'text-[#181D17]'
                            }`}
                          >
                            {beach.name}
                          </p>
                          <p
                            className={`text-[11px] truncate ${
                              darkSupport ? 'text-[#5A6657] dark:text-[#A9B5A6]' : 'text-[#5A6657]'
                            }`}
                          >
                            {beach.location} · {beach.regionCategory}
                          </p>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-[#EDF3EB] text-[#1F3A1D] text-[10px] font-semibold shrink-0">
                        Select
                      </span>
                    </button>
                  ))
                )}
              </div>

              {filteredBeaches.length > 0 && trimmedQuery.length > 0 && (
                <div
                  className={`px-3.5 py-2 border-t flex items-center justify-between gap-2 ${
                    darkSupport
                      ? 'border-[#EDF1EB] dark:border-[#242D22] bg-[#F8FAF7] dark:bg-[#1B2219]'
                      : 'border-[#EDF1EB] bg-[#F8FAF7]'
                  }`}
                >
                  <span
                    className={`text-[11px] ${
                      darkSupport ? 'text-[#5A6657] dark:text-[#A9B5A6]' : 'text-[#5A6657]'
                    }`}
                  >
                    Beach not listed here?
                  </span>
                  <button
                    type="button"
                    onClick={switchToManualEntry}
                    className={`inline-flex items-center gap-1 text-[11px] font-bold underline cursor-pointer ${
                      darkSupport
                        ? 'text-[#2E502B] dark:text-[#96BA8E]'
                        : 'text-[#2E502B] hover:text-[#181D17]'
                    }`}
                  >
                    <PencilLine className="w-3 h-3" aria-hidden="true" />
                    <span>Type beach manually</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
