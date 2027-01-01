export class SheetRowDto {
  code: string;
  name: string;
  category: string;
  price_s?: number;
  price_m?: number;
  price_l?: number;
  toppings?: string;
  status: string;
}

export class SyncSheetRequestDto {
  rows: SheetRowDto[];
}

export class RowError {
  row: number;
  reason: string;
}

export class SyncSheetResponseDto {
  success: boolean;
  total: number;
  created: number;
  updated: number;
  deleted: number;
  conflicts: number;
  errors: RowError[];
}
