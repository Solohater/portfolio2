export default function YALogo({ className = 'w-7 h-7', showWordmark = true }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 100 100"
        fill="none"
        className={className}
        aria-label="Yo Develops Logo"
      >
        <path
          d="M10 14C10 11.7909 11.7909 10 14 10H27C29.1 10 31.02 11.18 31.96 13.06L42 33L52.04 13.06C52.98 11.18 54.9 10 57 10H64C67.1 10 69.1 13.28 67.68 16.03L50 50V84C50 87.3137 47.3137 90 44 90H36C32.6863 90 30 87.3137 30 84V50L10.8 16.95C10.27 16.04 10 15.02 10 14Z"
          fill="currentColor"
        />
        <path
          d="M66 42C66 37.5817 69.5817 34 74 34H82C86.4183 34 90 37.5817 90 42V84C90 87.3137 87.3137 90 84 90H72C68.6863 90 66 87.3137 66 84V42Z"
          fill="#10B981"
        />
        <circle cx="78" cy="19" r="9" fill="#10B981" />
      </svg>
      {showWordmark && (
        <span className="font-bold text-sm tracking-tight" style={{ color: 'var(--text)' }}>
          Yo <span className="text-emerald-700 dark:text-emerald-400">Develops</span>
        </span>
      )}
    </div>
  );
}
