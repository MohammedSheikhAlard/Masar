export default function Placeholder({ title, onLogout }: { title: string; onLogout: () => void }) {
  return (
    <main className="mx-auto w-full max-w-[430px] p-4">
      <h1 className="mb-4 text-h2 font-bold">{title}</h1>
      <button
        type="button"
        onClick={onLogout}
        className="h-14 w-full rounded-xl border border-border-strong bg-surface text-body font-semibold"
      >
        خروج
      </button>
    </main>
  );
}
