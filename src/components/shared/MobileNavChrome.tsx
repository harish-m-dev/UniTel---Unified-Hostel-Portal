import { LogOut, UserCircle, type LucideIcon } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { UniTelLogo } from './UniTelLogo';

export interface NavItemConfig<T extends string = string> {
  id: T;
  label: string;
  mobileLabel?: string;
  icon: LucideIcon;
}

interface MobileTopHeaderProps {
  onOpenProfile: () => void;
  onSignOut: () => void;
}

export function MobileTopHeader({
  onOpenProfile,
  onSignOut,
}: MobileTopHeaderProps) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 px-4 backdrop-blur-sm lg:hidden">
      <UniTelLogo size="sm" showText />

      <div className="flex shrink-0 items-center gap-2">
        <ThemeToggle variant="compact" />
        <button
          type="button"
          onClick={onOpenProfile}
          aria-label="Profile and details"
          title="Profile"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer"
        >
          <UserCircle className="h-[18px] w-[18px]" strokeWidth={1.9} />
        </button>
        <button
          type="button"
          onClick={onSignOut}
          aria-label="Sign out"
          title="Sign out"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer"
        >
          <LogOut className="h-[17px] w-[17px]" strokeWidth={1.9} />
        </button>
      </div>
    </header>
  );
}

interface MobileBottomNavProps<T extends string> {
  items: readonly NavItemConfig<T>[];
  activeId: T;
  onSelect: (id: T) => void;
  ariaLabel: string;
}

export function MobileBottomNav<T extends string>({
  items,
  activeId,
  onSelect,
  ariaLabel,
}: MobileBottomNavProps<T>) {
  const colsClass = items.length === 5 ? 'grid-cols-5' : 'grid-cols-4';

  return (
    <nav
      aria-label={ariaLabel}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 px-1.5 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] backdrop-blur-sm lg:hidden"
    >
      <div className={`mx-auto grid max-w-lg ${colsClass} items-center gap-0.5`}>
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 cursor-pointer group"
            >
              <span
                className={`flex h-7 w-11 items-center justify-center rounded-xl transition-colors ${
                  active
                    ? 'bg-[#EEF2FF] dark:bg-indigo-500/20 text-[#3730A3] dark:text-indigo-300'
                    : 'text-slate-500 dark:text-slate-400 group-hover:bg-slate-50 dark:group-hover:bg-slate-800/70 group-hover:text-slate-700 dark:group-hover:text-slate-200'
                }`}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.2 : 1.9} />
              </span>
              <span
                className={`max-w-full truncate text-[10.5px] leading-none whitespace-nowrap ${
                  active
                    ? 'font-semibold text-[#3730A3] dark:text-indigo-300'
                    : 'font-medium text-slate-500 dark:text-slate-400'
                }`}
              >
                {item.mobileLabel ?? item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
