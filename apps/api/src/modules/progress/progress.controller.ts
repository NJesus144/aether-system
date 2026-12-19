import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PaginationQuery } from '../../common/pagination/index.js';
import { PlayerResponse } from '../player/dto/player.response.js';
import { ProgressResponse } from '../player/dto/progress.response.js';
import { CosmeticsDto } from './dto/cosmetics.dto.js';
import { DaySummaryResponse } from './dto/day-summary.response.js';
import { EquipTitleDto } from './dto/equip-title.dto.js';
import { MarkSeenDto } from './dto/mark-seen.dto.js';
import { ProgressEventPageResponse, SyncResponse } from './dto/progress-event.response.js';
import { ProgressService } from './progress.service.js';

@ApiTags('progress')
@Controller()
export class ProgressController {
  constructor(private readonly progress: ProgressService) {}

  @Get('player/progress')
  getProgress(): Promise<ProgressResponse> {
    return this.progress.progress();
  }

  @Post('progress/sync')
  @HttpCode(HttpStatus.OK)
  sync(): Promise<SyncResponse> {
    return this.progress.sync();
  }

  @Post('progress/events/seen')
  @HttpCode(HttpStatus.NO_CONTENT)
  markSeen(@Body() dto: MarkSeenDto): Promise<void> {
    return this.progress.markSeen(dto.ids);
  }

  @Get('progress/events')
  events(@Query() query: PaginationQuery): Promise<ProgressEventPageResponse> {
    return this.progress.events(query);
  }

  @Put('player/title')
  equipTitle(@Body() dto: EquipTitleDto): Promise<PlayerResponse> {
    return this.progress.equipTitle(dto.index);
  }

  @Put('player/cosmetics')
  setCosmetics(@Body() dto: CosmeticsDto): Promise<PlayerResponse> {
    return this.progress.setCosmetics(dto);
  }

  @Get('days/:day/summary')
  summary(@Param('day') day: string): Promise<DaySummaryResponse> {
    return this.progress.summary(day);
  }
}
