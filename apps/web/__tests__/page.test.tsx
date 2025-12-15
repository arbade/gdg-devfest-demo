import { render, screen } from '@testing-library/react';
import { AuthProvider } from '@/lib/auth/auth-context';
import type { ReactNode } from 'react';

import Home from '../app/page';

// Wrapper for AuthProvider
const wrapper = ({ children }: { children: ReactNode }) => (
  <AuthProvider>{children}</AuthProvider>
);

describe('Home Page', () => {
  it('renders the main heading', () => {
    render(<Home />, { wrapper });

    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading).toBeInTheDocument();
    expect(heading).toHaveTextContent('Restaurant Reservation');
  });

  it('renders the tagline', () => {
    render(<Home />, { wrapper });

    expect(screen.getByText('Book your perfect dining experience')).toBeInTheDocument();
  });

  it('renders all three theme cards', () => {
    render(<Home />, { wrapper });

    expect(screen.getByText('Consumer')).toBeInTheDocument();
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Admin')).toBeInTheDocument();
  });

  it('renders card descriptions', () => {
    render(<Home />, { wrapper });

    expect(screen.getByText('For diners booking tables')).toBeInTheDocument();
    expect(screen.getByText('For restaurant hosts')).toBeInTheDocument();
    expect(screen.getByText('For system administrators')).toBeInTheDocument();
  });

  it('renders action buttons', () => {
    render(<Home />, { wrapper });

    expect(screen.getByRole('button', { name: 'Book a Table' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View Dashboard' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Admin Portal' })).toBeInTheDocument();
  });

  it('renders status colors section', () => {
    render(<Home />, { wrapper });

    expect(screen.getByText('Status Colors')).toBeInTheDocument();
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
    expect(screen.getByText('Pending')).toBeInTheDocument();
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    expect(screen.getByText('Info')).toBeInTheDocument();
  });
});
