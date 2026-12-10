import type { Prayer, Status } from "@/lib/challenge";

type P = { className?: string };
const S = ({ className = "size-6", children }: P & { children: React.ReactNode }) => (
  <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

export const Home = (p: P) => <S {...p}><path d="M4 21V11l8-7 8 7v10zM9 21v-5a3 3 0 0 1 6 0v5" /></S>;
export const Beads = (p: P) => <S {...p}><circle cx="12" cy="4" r="2" /><circle cx="18" cy="8" r="2" /><circle cx="18" cy="15" r="2" /><circle cx="12" cy="19" r="2" /><circle cx="6" cy="15" r="2" /><circle cx="6" cy="8" r="2" /></S>;
export const Trophy = (p: P) => <S {...p}><path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4c0 4 2 5 4 5M16 6h4c0 4-2 5-4 5M12 14v4M8 21h8M9 18h6" /></S>;
export const More = (p: P) => <S {...p}><path d="M4 7h16M4 12h16M4 17h16" /></S>;
export const Bell = (p: P) => <S {...p}><path d="M6 10a6 6 0 0 1 12 0c0 5 2 6 2 7H4c0-1 2-2 2-7M10 21h4" /></S>;
export const Phone = (p: P) => <S {...p}><rect x="6" y="2" width="12" height="20" rx="2" /><path d="M12 7v7m-3-3 3 3 3-3" /></S>;
export const Users = (p: P) => <S {...p}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 5a3.500 3.500 0 0 1 0 6.500M18 14.500c2.300.7 3.500 2.600 3.500 5.500" /></S>;
export const Gear = (p: P) => <S {...p}><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></S>;
export const Send = (p: P) => <S {...p}><path d="M21 3 10 14M21 3l-7 18-4-7-7-4z" /></S>;
export const Chevron = (p: P) => <S {...p}><path d="m9 5 7 7-7 7" /></S>;
export const Lock = (p: P) => <S {...p}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></S>;
export const Share = (p: P) => <S {...p}><path d="M12 15V3m-4 4 4-4 4 4M5 12v9h14v-9" /></S>;

// The sun's place in the sky at each prayer
const SKY: Record<Prayer, React.ReactNode> = {
  fajr: <><path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 4v4m-2-2 2-2 2 2M4.500 11.500l1.500 1M19.500 11.500l-1.500 1" /></>,
  dhuhr: <><circle cx="12" cy="12" r="4.500" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600 19 19M5 19l1.400-1.400M17.600 6.400 19 5" /></>,
  asr: <><circle cx="15" cy="10" r="4" /><path d="M15 2.500v1.500M22.500 10H21M20.300 4.700l-1 1M3 20h18M9.500 15.500 5 20" /></>,
  maghrib: <><path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 4v5m-2-2 2 2 2-2M4.500 11.500l1.500 1M19.500 11.500l-1.500 1M8 21.500h8" /></>,
  isha: <><path d="M19 14.500A8 8 0 1 1 10.500 4a6.500 6.500 0 0 0 8.500 10.500z" /><path d="M18 4v4M16 6h4" /></>,
};
export const PrayerIcon = ({ prayer, className }: P & { prayer: Prayer }) => <S className={className}>{SKY[prayer]}</S>;

const MARK: Record<Status, React.ReactNode> = {
  ontime: <path d="m5 12.500 5 5L19.500 7" />,
  qada: <><circle cx="12" cy="12" r="8.500" /><path d="M12 7v5l3.500 2" /></>,
  missed: <path d="M6 6l12 12M18 6 6 18" />,
  excused: <path d="M5 12h14" />,
};
export const StatusIcon = ({ status, className }: P & { status: Status }) => <S className={className}>{MARK[status]}</S>;

export const STATUS_BG: Record<Status, string> = {
  ontime: "bg-ontime text-white", qada: "bg-qada text-ink", missed: "bg-missed text-white", excused: "bg-excused text-white",
};
export const StatusDot = ({ status, className = "size-7" }: P & { status?: Status }) =>
  status ? (
    <span className={`inline-grid place-items-center rounded-full ${STATUS_BG[status]} ${className}`}><StatusIcon status={status} className="size-[62%]" /></span>
  ) : (
    <span className={`inline-block rounded-full border-2 border-dashed border-line ${className}`} />
  );
