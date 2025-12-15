/**
 * Extended table information with combination capabilities
 */
export interface TableWithCombinations {
  id: string;
  capacity: number;
  minCapacity: number;
  /** Array of table IDs that can be combined with this table */
  combinableWith?: string[];
}

/**
 * Represents a valid table combination
 */
export interface TableCombination {
  /** Array of table IDs in this combination */
  tableIds: string[];
  /** Total combined capacity */
  totalCapacity: number;
  /** Minimum party size for this combination */
  minCapacity: number;
}
