import type { ReactNode } from 'react';

function Icon({
  size,
  stroke = 2,
  className,
  children,
}: {
  size: number;
  stroke?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {children}
    </svg>
  );
}

type Props = { size: number; stroke?: number; className?: string };

export const BusIcon = (p: Props) => (
  <Icon {...p}>
    <rect x="3" y="5" width="18" height="11" rx="2.5" />
    <circle cx="7.5" cy="18.5" r="1.5" />
    <circle cx="16.5" cy="18.5" r="1.5" />
  </Icon>
);

export const LogoIcon = (p: Props) => (
  <Icon {...p}>
    <rect x="3" y="5" width="18" height="11" rx="2.5" />
    <path d="M3 11h18" />
    <path d="M8 5v6" />
    <path d="M16 5v6" />
    <circle cx="7.5" cy="18.5" r="1.5" />
    <circle cx="16.5" cy="18.5" r="1.5" />
  </Icon>
);

export const PassengerIcon = (p: Props) => (
  <Icon {...p}>
    <circle cx="12" cy="6" r="3" />
    <path d="M6 21v-5a6 6 0 0 1 12 0v5" />
  </Icon>
);

export const DriverIcon = (p: Props) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="2.5" />
    <path d="M12 3v6.5" />
    <path d="M4.5 16.5l5.4-3" />
    <path d="M19.5 16.5l-5.4-3" />
  </Icon>
);

export const AdminIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M4 20V10" />
    <path d="M10 20V4" />
    <path d="M16 20v-7" />
    <path d="M22 20H2" />
  </Icon>
);

export const ChevronIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M15 6l-6 6 6 6" />
  </Icon>
);

export const InfoIcon = (p: Props) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5" />
    <path d="M12 8h.01" />
  </Icon>
);
