import { Bell, Globe, Moon, Settings, Sun, UserCheck, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CURRENCY_CONFIG, CURRENCY_LIST } from '../data/safariData';
import { CurrencyCode, ThemeMode, TravelerProfile } from '../types/safari';

interface SettingsModalProps {
  isOpen: boolean;
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  currency: CurrencyCode;
  onChangeCurrency: (currency: CurrencyCode) => void;
  traveler: TravelerProfile | null;
  isOwner: boolean;
  onOpenAccount: () => void;
  onClose: () => void;
}

export function SettingsModal({
  isOpen,
  theme,
  onChangeTheme,
  currency,
  onChangeCurrency,
  traveler,
  isOwner,
  onOpenAccount,
  onClose,
}: SettingsModalProps) {
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? window.Notification.permission
      : 'unsupported'
  );

  useEffect(() => {
    if (!isOpen) return;
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotifPermission(window.Notification.permission);
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleEnableNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await window.Notification.requestPermission();
      setNotifPermission(result);
    } catch {
      setNotifPermission('denied');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="site-settings-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#141A13]/65 backdrop-blur-xs overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md max-h-[92vh] flex flex-col bg-white dark:bg-[#171D16] border border-[#DCE3D9] dark:border-[#2E382B] rounded-2xl shadow-2xl overflow-hidden my-auto">
        <div className="shrink-0 px-4 sm:px-6 py-4 border-b border-[#EDF1EB] dark:border-[#2A3327] bg-[#F8FAF7] dark:bg-[#1E261C] flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2E502B] dark:text-[#96BA8E]">
              <Settings className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isOwner ? 'Owner Preferences' : traveler ? 'Account Settings' : 'Site Settings'}</span>
            </span>
            <h2
              id="site-settings-title"
              className="mt-1 font-display text-lg sm:text-xl font-bold text-[#181D17] dark:text-[#EEF2EC]"
            >
              Appearance &amp; Account Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-2 rounded-xl text-[#5A6657] dark:text-[#A9B5A6] hover:text-[#181D17] dark:hover:text-white hover:bg-[#EDF1EB] dark:hover:bg-[#2A3327] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* Theme Switcher */}
          <div className="space-y-2.5">
            <label className="block text-xs font-semibold text-[#2B302A] dark:text-[#D9E2D6]">
              Display Theme
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onChangeTheme('light')}
                aria-pressed={theme === 'light'}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                  theme === 'light'
                    ? 'border-[#2E502B] bg-[#EDF6EB] text-[#14532D] shadow-2xs'
                    : 'border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] text-[#3B4539] dark:text-[#CBD5C8]'
                }`}
              >
                <span className="w-8 h-8 rounded-lg bg-white dark:bg-[#273125] border border-[#DCE3D9] dark:border-[#394536] flex items-center justify-center shrink-0">
                  <Sun className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold">Light Theme</p>
                  <p className="text-[11px] opacity-80">Bright savanna sage</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onChangeTheme('dark')}
                aria-pressed={theme === 'dark'}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                  theme === 'dark'
                    ? 'border-[#7A9874] bg-[#21301F] text-[#EEF2EC] shadow-2xs'
                    : 'border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] text-[#3B4539] dark:text-[#CBD5C8]'
                }`}
              >
                <span className="w-8 h-8 rounded-lg bg-[#181D17] border border-[#394536] flex items-center justify-center shrink-0">
                  <Moon className="w-4 h-4 text-[#B8D8B0]" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold">Dark Theme</p>
                  <p className="text-[11px] opacity-80">Deep forest night</p>
                </div>
              </button>
            </div>
          </div>

          {/* Currency Selection */}
          <div className="space-y-1.5">
            <label
              htmlFor="settings-currency-select"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#2B302A] dark:text-[#D9E2D6]"
            >
              <Globe className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#96BA8E]" aria-hidden="true" />
              <span>Preferred Currency</span>
            </label>
            <select
              id="settings-currency-select"
              value={currency}
              onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] text-sm font-medium text-[#181D17] dark:text-[#EEF2EC]"
            >
              {CURRENCY_LIST.map((code) => (
                <option key={code} value={code}>
                  {code} — {CURRENCY_CONFIG[code].name}
                </option>
              ))}
            </select>
          </div>

          {/* Browser Notification Preference */}
          <div className="rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <Bell className="w-4 h-4 text-[#2E502B] dark:text-[#96BA8E] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#181D17] dark:text-[#EEF2EC]">Browser Alerts</p>
                <p className="text-[11px] text-[#5A6657] dark:text-[#A9B5A6]">
                  {notifPermission === 'granted'
                    ? 'Booking and payment alerts enabled.'
                    : notifPermission === 'denied'
                    ? 'Blocked in browser settings.'
                    : notifPermission === 'unsupported'
                    ? 'Not supported on this device.'
                    : 'Get instant alerts for trip updates.'}
                </p>
              </div>
            </div>
            {notifPermission === 'default' && (
              <button
                type="button"
                onClick={handleEnableNotifications}
                className="shrink-0 min-h-[36px] px-3 rounded-lg bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer"
              >
                Enable
              </button>
            )}
          </div>

          {/* Account Shortcut */}
          <div className="rounded-xl border border-[#C7D8C2] dark:border-[#354632] bg-[#EDF6EB] dark:bg-[#1D2B1B] p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <UserCheck className="w-4 h-4 text-[#2E502B] dark:text-[#96BA8E] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#181D17] dark:text-[#EEF2EC] truncate">
                  {traveler ? traveler.name : 'Not Signed In'}
                </p>
                <p className="text-[11px] text-[#4C5849] dark:text-[#B4C1B1] truncate">
                  {traveler
                    ? isOwner
                      ? 'Manage owner tools, payments & profile'
                      : 'Manage profile, trip payments & password'
                    : 'Sign in to access your trips & payments'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAccount();
              }}
              className="min-h-[36px] px-3.5 rounded-lg bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold cursor-pointer shrink-0"
            >
              {traveler ? 'Open Account' : 'Sign In'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
