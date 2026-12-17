import type { ThemePreference } from "~/hooks/useTheme";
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
  return (
    <header>
      <img className="mark" src="/icons/logo.png" alt="" />
      <div>
        <h1>NovelForge</h1>
        <p>Chọn chương, tùy chỉnh thông tin và xuất EPUB hoặc ZIP</p>
      </div>
      <label className="theme-control">
        <span>Giao diện</span>
        <select
          aria-label="Giao diện"
          value={themePreference}
          disabled={!themeReady}
          onChange={(event) => {
            const value = event.currentTarget.value;
            if (value === "system" || value === "light" || value === "dark") {
              onThemeChange(value);
            }
          }}
        >
          <option value="system">Hệ thống</option>
          <option value="light">Sáng</option>
          <option value="dark">Tối</option>
        </select>
      </label>
    </header>
  );
}
