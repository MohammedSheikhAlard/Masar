import Logo from '@/components/Logo';

type Props = { onLogout: () => void } & (
  | { variant: 'passenger'; name: string }
  | { variant: 'admin'; running: boolean | undefined }
);

export default function AppHeader(props: Props) {
  const logout = (
    <button
      type="button"
      onClick={props.onLogout}
      className={`min-h-11 px-1 text-body-sm font-semibold ${props.variant === 'admin' ? 'text-surface' : 'text-primary hover:text-primary-hover'}`}
    >
      خروج
    </button>
  );

  if (props.variant === 'passenger') {
    return (
      <header className="flex shrink-0 items-center justify-between border-b border-border bg-surface px-4 py-2">
        <div className="flex items-center gap-2">
          <Logo className="size-9" />
          <span className="text-[16px] font-bold">مسار</span>
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate rounded-full bg-chip-bg px-2.5 py-1 text-body-sm text-text-2">
            راكب · {props.name}
          </span>
          {logout}
        </div>
      </header>
    );
  }

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 bg-elevated px-6 py-3.5 text-surface">
      <div className="flex items-center gap-2.5">
        <Logo className="size-9" />
        <div className="flex flex-col">
          <span className="text-[17px] font-bold">مسار — لوحة الإدارة</span>
          <span className="text-[12px] text-text-on-dark">مديرية النقل · دمشق · نسخة محاكاة</span>
        </div>
      </div>
      <div className="flex items-center gap-3">
        {props.running !== undefined && (
          <span
            className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-body-sm ${props.running ? 'bg-seat-free' : 'bg-text-muted'}`}
          >
            <span className="size-2 rounded-full bg-surface" />
            {props.running ? 'المحاكاة تعمل' : 'المحاكاة متوقفة'}
          </span>
        )}
        {logout}
      </div>
    </header>
  );
}
