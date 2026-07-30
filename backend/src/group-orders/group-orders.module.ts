import { Module } from '@nestjs/common';
import { GroupOrdersService } from './group-orders.service';
import { GroupOrdersController } from './group-orders.controller';

@Module({
  controllers: [GroupOrdersController],
  providers: [GroupOrdersService],
  exports: [GroupOrdersService],
})
export class GroupOrdersModule {}