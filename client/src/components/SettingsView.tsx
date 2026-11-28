import React, { useState } from 'react';
import { LogIn, LogOut, ShieldCheck, Trash2, UserCheck } from 'lucide-react';
import { SupportedLanguage } from '@mandimitra/shared';
import { I18nMessages } from '../i18n/index.js';
import { AuthUser } from '../utils/authClient.js';
import { UserSettings } from '../types/navigation.js';

interface SettingsViewProps {
  settings: UserSettings;
  messages: I18nMessages;
  authUser: AuthUser | null;
  onUpdateSettings: (next: UserSettings) => void;
  onDeleteAllData: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  messages,
  authUser,
  onUpdateSettings,
  onDeleteAllData,
  onOpenAuth,
  onLogout,
}) => {
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const update = (patch: Partial<UserSettings>) => {
    onUpdateSettings({ ...settings, ...patch });
    setStatusNote(messages.settingsPage.saveSuccess);
  };

  return (
    <section aria-labelledby="settings-page-heading" className="space-y-4">
      {/* Account Card */}
      <div className="card p-4 sm:p-6 flex flex-wrap items-center justify-between gap-3">
        {authUser ? (
          <>
            <div className="flex items-start gap-3 min-w-0">
              <div className="rounded-xl bg-brand-50 p-2.5 text-brand-700">
                <UserCheck aria-hidden="true" className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold uppercase tracking-wide text-brand-700">
                  {messages.auth.signedInAs}
                </div>
                <div className="text-base font-extrabold text-forest break-words">
                  {authUser.fullName}
                </div>
                <div className="text-xs text-ink-faint break-words">
                  {authUser.email} • {authUser.mobileNumber}
                </div>
              </div>
            </div>
            <button type="button" onClick={onLogout} className="btn btn-secondary btn-sm">
              <LogOut aria-hidden="true" className="h-4 w-4" />
              <span>{messages.auth.logoutButton}</span>
            </button>
          </>
        ) : (
          <>
            <div>
              <div className="text-base font-bold text-forest">{messages.guestBadge}</div>
              <p className="text-xs text-ink-soft mt-0.5">{messages.auth.welcomeSubtitle}</p>
            </div>
            <button type="button" onClick={onOpenAuth} className="btn btn-primary btn-sm">
              <LogIn aria-hidden="true" className="h-4 w-4" />
              <span>{messages.auth.signInHeaderButton}</span>
            </button>
          </>
        )}
      </div>

      <div className="card p-4 sm:p-6 space-y-4">
        <h2 id="settings-page-heading" className="text-xl font-bold text-forest">
          {messages.settingsPage.title}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="settings-lang" className="field-label">
              {messages.languageLabel}
            </label>
            <select
              id="settings-lang"
              value={settings.language}
              onChange={(e) => update({ language: e.target.value as SupportedLanguage })}
              className="field-input"
            >
              <option value="te">తెలుగు (Telugu)</option>
              <option value="hi">हिन्दी (Hindi)</option>
              <option value="en">English</option>
            </select>
          </div>

          <div>
            <label htmlFor="settings-speed" className="field-label">
              {messages.settingsPage.defaultSpeedLabel}
            </label>
            <select
              id="settings-speed"
              value={settings.defaultTtsRate}
              onChange={(e) => update({ defaultTtsRate: Number(e.target.value) })}
              className="field-input"
            >
              <option value={0.75}>0.75x</option>
              <option value={1}>1.0x</option>
              <option value={1.25}>1.25x</option>
            </select>
          </div>

          <div>
            <label htmlFor="settings-theme" className="field-label">
              {messages.settingsPage.themeLabel}
            </label>
            <select
              id="settings-theme"
              value={settings.theme}
              onChange={(e) => update({ theme: e.target.value as 'light' | 'dark' })}
              className="field-input"
            >
              <option value="light">{messages.settingsPage.themeLight}</option>
              <option value="dark">{messages.settingsPage.themeDark}</option>
            </select>
          </div>

          <div>
            <label htmlFor="settings-text-size" className="field-label">
              {messages.settingsPage.textSizeLabel}
            </label>
            <select
              id="settings-text-size"
              value={settings.textSize}
              onChange={(e) => update({ textSize: e.target.value as 'normal' | 'large' | 'xlarge' })}
              className="field-input"
            >
              <option value="normal">{messages.settingsPage.textSizeNormal}</option>
              <option value="large">{messages.settingsPage.textSizeLarge}</option>
              <option value="xlarge">{messages.settingsPage.textSizeXLarge}</option>
            </select>
          </div>

          <div>
            <label htmlFor="settings-state" className="field-label">
              {messages.settingsPage.defaultStateLabel}
            </label>
            <input
              id="settings-state"
              value={settings.defaultState}
              onChange={(e) => update({ defaultState: e.target.value })}
              placeholder="Andhra Pradesh, Telangana..."
              className="field-input"
            />
          </div>

          <div>
            <label htmlFor="settings-district" className="field-label">
              {messages.settingsPage.defaultDistrictLabel}
            </label>
            <input
              id="settings-district"
              value={settings.defaultDistrict}
              onChange={(e) => update({ defaultDistrict: e.target.value })}
              placeholder="Guntur, Warangal..."
              className="field-input"
            />
          </div>
        </div>

        {statusNote && (
          <p role="status" className="sr-status sr-status-success">
            {statusNote}
          </p>
        )}
      </div>

      {/* Privacy & Delete My Data */}
      <div className="glass-tint rounded-2xl p-4 sm:p-6 space-y-3">
        <h3 className="text-lg font-bold text-forest flex items-center gap-2">
          <ShieldCheck aria-hidden="true" className="h-5 w-5 text-brand-600" />
          <span>{messages.settingsPage.privacyTitle}</span>
        </h3>
        <p className="text-sm text-ink">{messages.settingsPage.privacyBody}</p>
        <button
          type="button"
          onClick={() => {
            onDeleteAllData();
            setStatusNote(messages.settingsPage.deletedSuccess);
          }}
          className="btn btn-danger btn-sm"
        >
          <Trash2 aria-hidden="true" className="h-4 w-4" />
          <span>{messages.settingsPage.deleteAllButton}</span>
        </button>
      </div>

      <p className="text-xs text-ink-faint px-1">
        {messages.disclaimer}
      </p>
    </section>
  );
};
