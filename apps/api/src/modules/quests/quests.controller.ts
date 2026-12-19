import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CreateQuestDto } from './dto/create-quest.dto.js';
import { ListQuestsQuery } from './dto/list-quests.query.js';
import { MoveQuestDto } from './dto/move-quest.dto.js';
import { QuestDetailResponse, QuestResponse } from './dto/quest.response.js';
import { ReorderQuestDto } from './dto/reorder-quest.dto.js';
import { UpdateQuestDto } from './dto/update-quest.dto.js';
import { QuestsService } from './quests.service.js';

@ApiTags('quests')
@Controller('quests')
export class QuestsController {
  constructor(private readonly quests: QuestsService) {}

  @Get()
  list(@Query() query: ListQuestsQuery): Promise<QuestResponse[]> {
    return this.quests.list(query);
  }

  @Post()
  create(@Body() dto: CreateQuestDto): Promise<QuestResponse> {
    return this.quests.create(dto);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number): Promise<QuestDetailResponse> {
    return this.quests.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateQuestDto,
  ): Promise<QuestResponse> {
    return this.quests.update(id, dto);
  }

  @Post(':id/complete')
  @HttpCode(HttpStatus.OK)
  complete(@Param('id', ParseIntPipe) id: number): Promise<QuestResponse> {
    return this.quests.complete(id);
  }

  @Post(':id/undo')
  @HttpCode(HttpStatus.OK)
  undo(@Param('id', ParseIntPipe) id: number): Promise<QuestResponse> {
    return this.quests.undo(id);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  cancel(@Param('id', ParseIntPipe) id: number): Promise<QuestResponse> {
    return this.quests.cancel(id);
  }

  @Post(':id/reopen')
  @HttpCode(HttpStatus.OK)
  reopen(@Param('id', ParseIntPipe) id: number): Promise<QuestResponse> {
    return this.quests.reopen(id);
  }

  @Post(':id/move')
  @HttpCode(HttpStatus.OK)
  move(@Param('id', ParseIntPipe) id: number, @Body() dto: MoveQuestDto): Promise<QuestResponse> {
    return this.quests.move(id, dto);
  }

  @Post(':id/duplicate')
  duplicate(@Param('id', ParseIntPipe) id: number): Promise<QuestResponse> {
    return this.quests.duplicate(id);
  }

  @Post(':id/reorder')
  @HttpCode(HttpStatus.OK)
  reorder(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReorderQuestDto,
  ): Promise<QuestResponse> {
    return this.quests.reorder(id, dto);
  }

  @Post(':id/skip')
  @HttpCode(HttpStatus.NO_CONTENT)
  skip(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.quests.skip(id);
  }

  @Post(':id/end-series')
  @HttpCode(HttpStatus.NO_CONTENT)
  endSeries(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.quests.endSeries(id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.quests.remove(id);
  }
}
