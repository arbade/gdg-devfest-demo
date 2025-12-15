import { AdminAuthGuard } from '@/lib/auth/admin-auth';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminAuthGuard>
      <div className="theme-admin min-h-screen bg-background">
        <header className="border-b bg-card">
          <div className="container mx-auto flex h-16 items-center px-4">
            <span className="font-display text-xl font-bold text-primary">Admin Portal</span>
          </div>
        </header>
        <main>{children}</main>
      </div>
    </AdminAuthGuard>
  );
}
