interface UniTelLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}

export function UniTelLogo({ size = 'md', showText = true }: UniTelLogoProps) {
  const boxClass =
    size === 'sm'
      ? 'h-8 w-8 rounded-[10px]'
      : size === 'lg'
        ? 'h-11 w-11 rounded-[13px]'
        : 'h-9 w-9 rounded-[11px]';

  const svgSize = size === 'sm' ? 18 : size === 'lg' ? 24 : 20;
  const textClass =
    size === 'sm'
      ? 'text-[17px]'
      : size === 'lg'
        ? 'text-[26px]'
        : 'text-[20px]';

  return (
    <div className="inline-flex items-center gap-2.5 select-none shrink-0">
      <span
        className={`${boxClass} bg-[#3730A3] dark:bg-indigo-600 dark:ring-1 dark:ring-indigo-400/30 inline-flex items-center justify-center shrink-0 shadow-xs`}
        aria-hidden="true"
      >
        <svg
          width={svgSize}
          height={svgSize}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M5.5 6.5V12.5C5.5 16.09 8.41 19 12 19C15.59 19 18.5 16.09 18.5 12.5V6.5"
            stroke="white"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M9.2 6.5V12.3C9.2 13.85 10.45 15.1 12 15.1C13.55 15.1 14.8 13.85 14.8 12.3V6.5"
            stroke="white"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      </span>
      {showText && (
        <span
          className={`${textClass} font-bold tracking-[-0.02em] text-[#0F172A] dark:text-slate-100 leading-none whitespace-nowrap`}
        >
          UniTel
        </span>
      )}
    </div>
  );
}
