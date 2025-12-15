export default function ConsumerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      {/* Consumer theme is default, no class needed */}
      <header className="border-b bg-card">
        <div className="container mx-auto flex h-16 items-center px-4">
          <span className="font-display text-xl font-bold text-brand-primary">
            Restaurant Reservation
          </span>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
