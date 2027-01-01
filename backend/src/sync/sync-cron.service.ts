import { Injectable, Logger, OnModuleInit } from '@nestjs/common';

@Injectable()
export class SyncCronService implements OnModuleInit {
  private readonly logger = new Logger(SyncCronService.name);

  onModuleInit(): void {
    this.logger.warn(
      'Scheduled sheet sync is disabled until tenant-specific spreadsheet credentials and warehouse configuration are available.',
    );
  }
}
