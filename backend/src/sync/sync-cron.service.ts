import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { GoogleSheetsService } from './google-sheets.service';
import { SyncService } from './sync.service';
import { SheetRowDto } from './dto/sync-sheet.dto';

@Injectable()
export class SyncCronService {
  private readonly logger = new Logger(SyncCronService.name);

  constructor(
    private googleSheetsService: GoogleSheetsService,
    private syncService: SyncService,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async handleSyncFromSheet() {
    try {
      this.logger.log('Starting scheduled sync from Google Sheet...');

      const values = await this.googleSheetsService.readSheetRange();

      if (!values || values.length < 2) {
        this.logger.warn('Sheet has no data rows (need header + at least 1 data row)');
        return;
      }

      const rows: SheetRowDto[] = [];
      for (let i = 1; i < values.length; i++) {
        const col = values[i];
        rows.push({
          code: String(col[0] || '').trim(),
          name: String(col[1] || '').trim(),
          category: String(col[2] || '').trim(),
          price_s: col[3] ? Number(col[3]) : undefined,
          price_m: col[4] ? Number(col[4]) : undefined,
          price_l: col[5] ? Number(col[5]) : undefined,
          toppings: String(col[6] || '').trim() || undefined,
          status: String(col[7] || 'Active').trim(),
        });
      }

      const result = await this.syncService.syncFromSheet(rows);

      this.logger.log(
        `Sync completed: ${result.total} rows, ` +
        `${result.created} created, ${result.updated} updated, ${result.deleted} deleted, ` +
        `${result.errors.length} errors`,
      );

      if (result.errors.length > 0) {
        this.logger.warn('Sync errors:', result.errors);
      }
    } catch (err: any) {
      this.logger.error('Scheduled sync failed:', err.message);
    }
  }
}
