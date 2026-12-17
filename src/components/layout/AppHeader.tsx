import type { ThemePreference } from "~/hooks/useTheme";
import { isLocalePreference } from "~/i18n";
import { useI18n } from "~/i18n/context";
import "~/components/layout/AppHeader.css";

interface AppHeaderProps {
  themePreference: ThemePreference;
  themeReady: boolean;
  onThemeChange: (preference: ThemePreference) => void;
}

export function AppHeader({
  themePreference,
  themeReady,
  onThemeChange,
}: AppHeaderProps) {
  const {
    preference: localePreference,
    ready: localeReady,
    setPreference: setLocalePreference,
    t,
  } = useI18n();

  return (
    <header>
      <img className="mark" src="/icons/logo.png" alt="" />
      <div>
        <h1>NovelForge</h1>
        <p>{t.header.subtitle}</p>
      </div>
      <div className="header-controls">
        <label className="header-control">
          <span>{t.header.languageLabel}</span>
          <select
            aria-label={t.header.languageLabel}
            value={localePreference}
            disabled={!localeReady}
            onChange={(event) => {
              const value = event.currentTarget.value;
              if (isLocalePreference(value)) {
                setLocalePreference(value);
              }
            }}
          >
            <option value="auto">{t.header.languageAuto}</option>
            <option value="en">English</option>
            <option value="vi">Tiếng Việt</option>
            <option value="zh">简体中文</option>
          </select>
        </label>
        <label className="header-control">
          <span>{t.header.themeLabel}</span>
          <select
            aria-label={t.header.themeLabel}
            value={themePreference}
            disabled={!themeReady}
            onChange={(event) => {
              const value = event.currentTarget.value;
              if (value === "system" || value === "light" || value === "dark") {
                onThemeChange(value);
              }
            }}
          >
            <option value="system">{t.header.themeSystem}</option>
            <option value="light">{t.header.themeLight}</option>
            <option value="dark">{t.header.themeDark}</option>
          </select>
        </label>
      </div>
    </header>
  );
}
