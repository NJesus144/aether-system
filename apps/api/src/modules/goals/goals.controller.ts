import {
  Body,
  Controller,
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
import { CreateGoalDto, ListGoalsQuery, UpdateGoalDto } from './dto/goal.dto.js';
import { GoalHistoryResponse, GoalResponse } from './dto/goal.response.js';
import { GoalsService } from './goals.service.js';

@ApiTags('goals')
@Controller('goals')
export class GoalsController {
  constructor(private readonly goals: GoalsService) {}

  @Get()
  list(@Query() query: ListGoalsQuery): Promise<GoalResponse[]> {
    return this.goals.list(query.week);
  }

  @Post()
  create(@Body() dto: CreateGoalDto): Promise<GoalResponse> {
    return this.goals.create(dto);
  }

  @Get(':id/history')
  history(@Param('id', ParseIntPipe) id: number): Promise<GoalHistoryResponse> {
    return this.goals.history(id);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateGoalDto): Promise<GoalResponse> {
    return this.goals.update(id, dto);
  }

  @Post(':id/deactivate')
  @HttpCode(HttpStatus.OK)
  deactivate(@Param('id', ParseIntPipe) id: number): Promise<GoalResponse> {
    return this.goals.deactivate(id);
  }
}
