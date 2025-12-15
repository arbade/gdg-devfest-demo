'use client';

import { Check, MoreHorizontal } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { updateTableStatus } from '@/lib/api/dashboard';


interface TableContextMenuProps {
  tableId: string;
  currentStatus: 'available' | 'occupied' | 'reserved' | 'out_of_service';
  onStatusChange?: (newStatus: string) => void;
  disabled?: boolean;
}

const statusOptions = [
  { value: 'available', label: 'Available', color: 'text-green-600' },
  { value: 'occupied', label: 'Occupied', color: 'text-red-600' },
  { value: 'reserved', label: 'Reserved', color: 'text-yellow-600' },
  { value: 'out_of_service', label: 'Out of Service', color: 'text-gray-600' },
] as const;

export function TableContextMenu({
  tableId,
  currentStatus,
  onStatusChange,
  disabled = false
}: TableContextMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [updating, setUpdating] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handleStatusUpdate = async (newStatus: string) => {
    if (newStatus === currentStatus || updating) return;

    setUpdating(newStatus);
    try {
      const reason = newStatus === 'out_of_service'
        ? prompt('Reason for taking table out of service:')
        : newStatus === 'reserved'
        ? prompt('Reason for reserving table:')
        : undefined;

      await updateTableStatus(tableId, {
        status: newStatus as any,
        reason: reason || undefined,
      });

      toast.success(`Table status updated to ${statusOptions.find(s => s.value === newStatus)?.label}`);
      onStatusChange?.(newStatus);
      setIsOpen(false);
    } catch (error: any) {
      toast.error(`Failed to update table status: ${error.message}`);
    } finally {
      setUpdating(null);
    }
  };

  return (
    <div className="relative" ref={menuRef}>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setIsOpen(!isOpen)}
        disabled={disabled}
        className="h-8 w-8 p-0"
      >
        <MoreHorizontal className="h-4 w-4" />
      </Button>

      {isOpen && (
        <div className="absolute right-0 mt-1 w-48 bg-white border border-gray-200 rounded-md shadow-lg z-50">
          <div className="py-1">
            {statusOptions.map((option) => (
              <button
                key={option.value}
                onClick={() => handleStatusUpdate(option.value)}
                disabled={updating !== null}
                className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-50 flex items-center justify-between ${
                  currentStatus === option.value ? 'bg-blue-50' : ''
                }`}
              >
                <span className={option.color}>
                  {option.label}
                </span>
                {currentStatus === option.value && (
                  <Check className="h-4 w-4 text-blue-600" />
                )}
                {updating === option.value && (
                  <div className="h-4 w-4 border border-gray-300 border-t-gray-600 rounded-full animate-spin" />
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
