export function Header({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <>
      <header className="bg-forest px-5 pb-5 pt-[max(1.25rem,env(safe-area-inset-top))] text-white">
        {sub && <p className="text-kasavu-pale">{sub}</p>}
        <h1 className="text-2xl font-extrabold">{title}</h1>
        {children}
      </header>
      <div className="kasavu mb-3" />
    </>
  );
}
