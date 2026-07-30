import { Module } from '@nestjs/common';
import { SyncController } from './sync.controller';
import { SyncService } from './sync.service';
import { GoogleSheetsService } from './google-sheets.service';
import { SyncCronService } from './sync-cron.service';

@Module({
  controllers: [SyncController],
  providers: [SyncService, GoogleSheetsService, SyncCronService],
  exports: [SyncService],
})
export class SyncModule {}
