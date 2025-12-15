'use client';

import { WaitlistEntryDto } from '@repo/shared-types';
import { format } from 'date-fns';
import { Clock, Phone, Mail, MoreVertical, Bell, Trash2, CheckCircle } from 'lucide-react';

import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';



interface WaitlistEntryProps {
  entry: WaitlistEntryDto;
  isSelected?: boolean;
  readonly?: boolean;
  onSelect?: () => void;
  onNotify?: () => void;
  onRemove?: () => void;
  onSeat?: (entryId: string) => void;
}

export function WaitlistEntry({
  entry,
  isSelected = false,
  readonly = false,
  onSelect,
  onNotify,
  onRemove,
  onSeat,
}: WaitlistEntryProps) {
  const addedTime = format(new Date(entry.addedAt), 'HH:mm');
  const isCompleted = entry.status === 'seated' || entry.status === 'left';

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'waiting': return 'bg-yellow-100 text-yellow-800';
      case 'notified': return 'bg-blue-100 text-blue-800';
      case 'seated': return 'bg-green-100 text-green-800';
      case 'left': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'waiting': return <Clock className="h-3 w-3" />;
      case 'notified': return <Bell className="h-3 w-3" />;
      case 'seated': return <CheckCircle className="h-3 w-3" />;
      case 'left': return <Trash2 className="h-3 w-3" />;
      default: return null;
    }
  };

  return (
    <Card
      className={cn(
        "transition-all duration-200 cursor-pointer hover:shadow-md",
        isSelected && "ring-2 ring-primary",
        isCompleted && "opacity-75",
        readonly && "cursor-default"
      )}
      onClick={onSelect}
    >
      <CardContent className="p-3">
        <div className="flex items-start justify-between mb-2">
          <div className="flex items-center gap-2">
            <Avatar className="h-6 w-6">
              <AvatarFallback className="text-xs">
                {entry.guestName.split(' ').map(n => n[0]).join('').toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div>
              <div className="font-medium text-sm leading-tight">
                {entry.guestName}
              </div>
              <div className="text-xs text-muted-foreground">
                #{entry.id.slice(-6)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <Badge
              variant="secondary"
              className={cn("text-xs flex items-center gap-1", getStatusColor(entry.status))}
            >
              {getStatusIcon(entry.status)}
              {entry.status}
            </Badge>

            {!readonly && !isCompleted && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                    <MoreVertical className="h-3 w-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {entry.status === 'waiting' && (
                    <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onNotify?.(); }}>
                      <Bell className="h-4 w-4 mr-2" />
                      Notify Guest
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    onClick={(e) => { e.stopPropagation(); onSeat?.(entry.id); }}
                    className="text-green-600"
                  >
                    <CheckCircle className="h-4 w-4 mr-2" />
                    Seat Guest
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={(e) => { e.stopPropagation(); onRemove?.(); }}
                    className="text-red-600"
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Remove
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs text-muted-foreground mb-2">
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 bg-current rounded-full" />
            <span>Party of {entry.partySize}</span>
          </div>
          <div className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            <span>{addedTime}</span>
          </div>
          <div className="text-xs">
            #{entry.position}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div className="text-xs text-muted-foreground">
            Wait: {entry.estimatedWaitMinutes} min
          </div>

          <div className="flex items-center gap-1">
            {entry.phoneNumber && <Phone className="h-3 w-3 text-green-600" />}
            {entry.email && <Mail className="h-3 w-3 text-blue-600" />}
          </div>
        </div>

        {entry.notes && (
          <div className="text-xs text-muted-foreground bg-muted/50 rounded px-2 py-1 mt-2">
            📝 {entry.notes}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
