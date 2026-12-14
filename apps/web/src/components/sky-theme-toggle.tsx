type Theme = 'light' | 'dark';

/** Renders sky theme toggle for the application. */
export function SkyThemeToggle({
  theme,
  onToggle,
}: Readonly<{ theme: Theme; onToggle: () => void }>) {
  const isDark = theme === 'dark';
  const label = isDark ? 'Gunakan mode terang' : 'Gunakan mode gelap';

  return (
    <button
      className={`sky-theme-toggle${isDark ? ' is-night' : ''}`}
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={label}
      title={label}
      onClick={onToggle}
    >
      <span
        className="sky-theme-stars"
        aria-hidden="true"
      >
        <i />
        <i />
        <i />
      </span>
      <span
        className="sky-theme-clouds"
        aria-hidden="true"
      >
        <i />
        <i />
        <i />
      </span>
      <span
        className="sky-theme-orb"
        aria-hidden="true"
      >
        <i />
      </span>
    </button>
  );
}
