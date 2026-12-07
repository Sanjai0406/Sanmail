export function Logo({ size = 32, withText = false, tone = 'dark' }: { size?: number; withText?: boolean; tone?: 'dark' | 'light' }) {
  return (
    <div className="flex items-center gap-2.5">
      <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="sanmail-g" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
            <stop stopColor="#3B82F6" />
            <stop offset="1" stopColor="#1D4ED8" />
          </linearGradient>
        </defs>
        <rect width="40" height="40" rx="12" fill="url(#sanmail-g)" />
        <path d="M11 15.5 20 21l9-5.5" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" opacity=".55" />
        <rect x="10" y="13" width="20" height="14" rx="3.5" stroke="white" strokeWidth="1.8" />
        <path d="M15.5 27.5 19 30.8l7-7.6" stroke="#BFDBFE" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {withText && (
        <span className={tone === 'light' ? 'text-[17px] font-semibold tracking-tight text-white' : 'text-[17px] font-semibold tracking-tight text-navy-900 dark:text-white'}>
          SAN<span className={tone === 'light' ? 'text-brand-300' : 'text-brand-600 dark:text-brand-400'}>MAIL</span>
        </span>
      )}
    </div>
  )
}
