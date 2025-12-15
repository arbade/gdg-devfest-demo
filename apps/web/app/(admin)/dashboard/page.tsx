'use client';

import { Building2, Users, Calendar, BarChart3 } from 'lucide-react';
import Link from 'next/link';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

/**
 * Admin Dashboard Page
 *
 * Main admin portal interface showing key metrics and navigation
 * to management sections (AC1, AC6, AC8)
 */
export default function AdminDashboard() {
  const stats = [
    {
      title: 'Total Restaurants',
      value: '42',
      description: 'Active restaurant partners',
      icon: Building2,
      trend: '+3 this month',
    },
    {
      title: 'Total Users',
      value: '1,247',
      description: 'Registered platform users',
      icon: Users,
      trend: '+12% from last month',
    },
    {
      title: 'Reservations Today',
      value: '156',
      description: 'Total bookings for today',
      icon: Calendar,
      trend: '+8% from yesterday',
    },
    {
      title: 'Revenue This Month',
      value: '$12,480',
      description: 'Total platform revenue',
      icon: BarChart3,
      trend: '+15% from last month',
    },
  ];

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold text-foreground mb-2">
          Admin Dashboard
        </h1>
        <p className="text-muted-foreground">
          Manage restaurants, staff, and monitor platform performance
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 mb-8">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.title}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  {stat.title}
                </CardTitle>
                <Icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stat.value}</div>
                <p className="text-xs text-muted-foreground">
                  {stat.description}
                </p>
                <p className="text-xs text-green-600 mt-1">
                  {stat.trend}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Restaurant Management</CardTitle>
            <CardDescription>
              Add, edit, and manage restaurant partners
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button className="w-full" asChild>
              <Link href="/admin/restaurants">
                Manage Restaurants
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Staff Administration</CardTitle>
            <CardDescription>
              Manage staff roles and permissions
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button className="w-full">
              Manage Staff
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>System Settings</CardTitle>
            <CardDescription>
              Configure platform settings and policies
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button className="w-full">
              System Settings
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
