import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SaveReviewDto } from '../reviews/dto/save-review.dto.js';
import { DayReviewResponse } from './dto/day-review.response.js';
import { ProgressService } from './progress.service.js';

@ApiTags('reviews')
@Controller('days/:day/review')
export class DayReviewController {
  constructor(private readonly progress: ProgressService) {}

  @Get()
  get(@Param('day') day: string): Promise<DayReviewResponse> {
    return this.progress.dayReview(day);
  }

  @Put()
  save(@Param('day') day: string, @Body() dto: SaveReviewDto): Promise<DayReviewResponse> {
    return this.progress.saveReview(day, dto);
  }
}
