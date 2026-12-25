export default function Logo({ className }: { className: string }) {
  return <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" className={`shrink-0 ${className}`} />;
}
