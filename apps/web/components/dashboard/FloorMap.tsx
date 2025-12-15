'use client';

import { useDroppable } from '@dnd-kit/core';
import { Reservation } from '@repo/shared-types';
import { ZoomIn, ZoomOut, RotateCcw, Users, MapPin, CheckCircle, XCircle } from 'lucide-react';
import { useState, useRef, useEffect, useCallback } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FloorMapTable } from '@/lib/api/dashboard';

import { DroppableTable } from './DroppableTable';
import { TableContextMenu } from './TableContextMenu';


interface FloorMapProps {
  tables: FloorMapTable[];
  onTableClick?: (table: FloorMapTable) => void;
  onTableStatusChange?: (tableId: string, newStatus: string) => void;
  draggedReservation?: Reservation | null;
  onReservationDrop?: (reservation: Reservation, tableId: string) => void;
  isSeatingInProgress?: boolean;
  className?: string;
}

const TABLE_SIZE = 60;
const TABLE_SPACING = 20;

const statusColors = {
  available: 'bg-green-100 border-green-500 text-green-800 hover:bg-green-200',
  occupied: 'bg-red-100 border-red-500 text-red-800 hover:bg-red-200',
  reserved: 'bg-yellow-100 border-yellow-500 text-yellow-800 hover:bg-yellow-200',
  out_of_service: 'bg-gray-100 border-gray-500 text-gray-800 hover:bg-gray-200',
};

const statusLabels = {
  available: 'Available',
  occupied: 'Occupied',
  reserved: 'Reserved',
  out_of_service: 'Out of Service',
};

export function FloorMap({
  tables,
  onTableClick,
  onTableStatusChange,
  draggedReservation,
  onReservationDrop,
  isSeatingInProgress = false,
  className = ''
}: FloorMapProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [hoveredTable, setHoveredTable] = useState<FloorMapTable | null>(null);
  const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 });
  const [selectedTable, setSelectedTable] = useState<FloorMapTable | null>(null);

  // Validate if a table is a valid drop target for the dragged reservation
  const getDropValidation = useCallback((table: FloorMapTable, reservation: Reservation | null) => {
    if (!reservation) return { isValid: false, reason: 'No reservation' };

    // Check if table is available
    if (table.status !== 'available') {
      return { isValid: false, reason: 'Table not available' };
    }

    // Check party size vs capacity
    if (reservation.partySize > table.capacity) {
      return { isValid: false, reason: `Party too large (${reservation.partySize} > ${table.capacity})` };
    }

    // Check minimum capacity
    if (reservation.partySize < (table.minCapacity || 1)) {
      return { isValid: false, reason: `Party too small (${reservation.partySize} < ${table.minCapacity || 1})` };
    }

    return { isValid: true, reason: 'Valid drop target' };
  }, []);

  // Calculate SVG bounds with proper initialization
  const validTables = tables.filter(table => table.positionX !== null && table.positionY !== null);

  const bounds = validTables.length > 0 ? validTables.reduce(
    (acc, table) => ({
      minX: Math.min(acc.minX, table.positionX!),
      maxX: Math.max(acc.maxX, table.positionX!),
      minY: Math.min(acc.minY, table.positionY!),
      maxY: Math.max(acc.maxY, table.positionY!),
    }),
    { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity }
  ) : { minX: 0, maxX: 800, minY: 0, maxY: 600 };

  const svgWidth = Math.max(bounds.maxX - bounds.minX + 200, 800);
  const svgHeight = Math.max(bounds.maxY - bounds.minY + 200, 600);

  const handleZoomIn = useCallback(() => {
    setZoom(prev => Math.min(prev * 1.2, 3));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom(prev => Math.max(prev / 1.2, 0.3));
  }, []);

  const handleReset = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({
      x: e.clientX - pan.x,
      y: e.clientY - pan.y,
    });
  }, [pan]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (isDragging) {
      // Throttle pan updates for performance
      const newPan = {
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      };
      setPan(prevPan => {
        // Only update if there's a significant change to avoid excessive re-renders
        const deltaX = Math.abs(newPan.x - prevPan.x);
        const deltaY = Math.abs(newPan.y - prevPan.y);
        if (deltaX > 1 || deltaY > 1) {
          return newPan;
        }
        return prevPan;
      });
    }

    // Update tooltip position with boundary checking
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const tooltipX = e.clientX - rect.left + 10;
    const tooltipY = e.clientY - rect.top + 10;

    setTooltipPosition({
      x: Math.max(10, Math.min(tooltipX, rect.width - 250)), // Keep within bounds
      y: Math.max(10, Math.min(tooltipY, rect.height - 150)),
    });
  }, [isDragging, dragStart]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleTableHover = useCallback((table: FloorMapTable | null) => {
    setHoveredTable(table);
  }, []);

  const handleTableClick = useCallback((table: FloorMapTable) => {
    onTableClick?.(table);
  }, [onTableClick]);

  const handleTableRightClick = useCallback((e: React.MouseEvent, table: FloorMapTable) => {
    e.preventDefault();
    setSelectedTable(table);
  }, []);

  const handleStatusChange = useCallback((newStatus: string) => {
    if (selectedTable) {
      onTableStatusChange?.(selectedTable.id, newStatus);
    }
    setSelectedTable(null);
  }, [selectedTable, onTableStatusChange]);

  // Filter tables with positions
  const positionedTables = tables.filter(table => table.positionX !== null && table.positionY !== null);

  return (
    <Card className={className}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            Floor Map
          </CardTitle>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleZoomOut}>
              <ZoomOut className="h-4 w-4" />
            </Button>
            <span className="text-sm font-medium">{Math.round(zoom * 100)}%</span>
            <Button variant="outline" size="sm" onClick={handleZoomIn}>
              <ZoomIn className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={handleReset}>
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="relative border rounded-lg overflow-hidden bg-gray-50">
          <svg
            ref={svgRef}
            width="100%"
            height="100%"
            style={{ minHeight: '600px', maxHeight: '800px' }}
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="cursor-move"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            role="img"
            aria-label="Interactive restaurant floor map"
            tabIndex={0}
            style={{
              cursor: isDragging ? 'grabbing' : 'grab',
            }}
          >
            <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
              {/* Background grid */}
              <defs>
                <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#e5e7eb" strokeWidth="0.5"/>
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#grid)" />

              {/* Tables */}
              {positionedTables.map((table) => (
                <DroppableTable
                  key={table.id}
                  table={table}
                  draggedReservation={draggedReservation}
                  isLoading={isSeatingInProgress}
                  onTableClick={handleTableClick}
                  onTableRightClick={handleTableRightClick}
                  onTableHover={handleTableHover}
                />
              ))}
            </g>
          </svg>

          {/* Tooltip */}
          {hoveredTable && (
            <div
              className="absolute z-10 bg-white border rounded-lg shadow-lg p-3 pointer-events-none max-w-xs"
              style={{
                left: tooltipPosition.x,
                top: tooltipPosition.y,
              }}
            >
              <div className="font-medium">{hoveredTable.name}</div>
              <div className="text-sm text-gray-600">
                Capacity: {hoveredTable.capacity}
              </div>
              <div className="flex items-center gap-2 mt-1">
                <Badge variant="outline" className={statusColors[hoveredTable.status]}>
                  {statusLabels[hoveredTable.status]}
                </Badge>
              </div>
              {hoveredTable.location && (
                <div className="text-sm text-gray-600 mt-1">
                  Location: {hoveredTable.location}
                </div>
              )}
              {hoveredTable.currentReservation && (
                <div className="border-t mt-2 pt-2">
                  <div className="text-sm font-medium">Current Guest:</div>
                  <div className="text-sm">{hoveredTable.currentReservation.guestName}</div>
                  <div className="text-sm text-gray-600">
                    Party of {hoveredTable.currentReservation.partySize}
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    {hoveredTable.currentReservation.confirmationCode}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Legend */}
          <div className="absolute bottom-4 left-4 bg-white border rounded-lg p-3 shadow-lg">
            <div className="text-sm font-medium mb-2">Legend</div>
            <div className="space-y-1">
              {Object.entries(statusLabels).map(([status, label]) => (
                <div key={status} className="flex items-center gap-2">
                  <div
                    className={`w-3 h-3 rounded-full ${
                      status === 'available' ? 'bg-green-500' :
                      status === 'occupied' ? 'bg-red-500' :
                      status === 'reserved' ? 'bg-yellow-500' :
                      'bg-gray-500'
                    }`}
                  />
                  <span className="text-xs">{label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Table count */}
          <div className="absolute top-4 right-4 bg-white border rounded-lg px-3 py-2 shadow-lg">
            <div className="text-sm">
              <span className="font-medium">{positionedTables.length}</span> tables
            </div>
            <div className="text-xs text-gray-600">
              {positionedTables.filter(t => t.status === 'available').length} available
            </div>
          </div>

          {/* Context Menu */}
          {selectedTable && (
            <div className="absolute z-50" style={{ left: 100, top: 100 }}>
              <TableContextMenu
                tableId={selectedTable.id}
                currentStatus={selectedTable.status}
                onStatusChange={handleStatusChange}
              />
            </div>
          )}
        </div>

        {/* Empty state */}
        {positionedTables.length === 0 && (
          <div className="flex items-center justify-center h-64 text-gray-500">
            <div className="text-center">
              <MapPin className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <div className="font-medium">No floor plan configured</div>
              <div className="text-sm">Table positions need to be set up</div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
