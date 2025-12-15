export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="theme-dashboard min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto flex h-16 items-center px-4">
          <span className="font-display text-xl font-bold text-primary">Host Dashboard</span>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
