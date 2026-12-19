import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ProgressResponse } from '../player/dto/progress.response.js';
import { DaySummaryResponse } from './dto/day-summary.response.js';
import { ProgressService } from './progress.service.js';

@ApiTags('progress')
@Controller()
export class ProgressController {
  constructor(private readonly progress: ProgressService) {}

  @Get('player/progress')
  getProgress(): Promise<ProgressResponse> {
    return this.progress.progress();
  }

  @Get('days/:day/summary')
  summary(@Param('day') day: string): Promise<DaySummaryResponse> {
    return this.progress.summary(day);
  }
}
