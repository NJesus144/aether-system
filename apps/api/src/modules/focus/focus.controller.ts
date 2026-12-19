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
import { FinishRunDto } from './dto/finish-run.dto.js';
import { FocusSessionResponse } from './dto/focus-session.response.js';
import { FocusStateResponse } from './dto/focus-state.response.js';
import { ListSessionsQuery } from './dto/list-sessions.query.js';
import { ManualSessionDto } from './dto/manual-session.dto.js';
import { PauseRunDto } from './dto/pause-run.dto.js';
import { StartRunDto } from './dto/start-run.dto.js';
import { SwitchRunDto } from './dto/switch-run.dto.js';
import { UpdateSessionDto } from './dto/update-session.dto.js';
import { FocusSessionsService } from './focus-sessions.service.js';
import { FocusService } from './focus.service.js';

@ApiTags('focus')
@Controller('focus')
export class FocusController {
  constructor(
    private readonly focus: FocusService,
    private readonly sessions: FocusSessionsService,
  ) {}

  @Get('run')
  state(): Promise<FocusStateResponse> {
    return this.focus.state();
  }

  @Post('run')
  start(@Body() dto: StartRunDto): Promise<FocusStateResponse> {
    return this.focus.start(dto);
  }

  @Post('run/pause')
  @HttpCode(HttpStatus.OK)
  pause(@Body() dto: PauseRunDto): Promise<FocusStateResponse> {
    return this.focus.pause(dto);
  }

  @Post('run/resume')
  @HttpCode(HttpStatus.OK)
  resume(): Promise<FocusStateResponse> {
    return this.focus.resume();
  }

  @Post('run/extend')
  @HttpCode(HttpStatus.OK)
  extend(): Promise<FocusStateResponse> {
    return this.focus.extend();
  }

  @Post('run/switch')
  @HttpCode(HttpStatus.OK)
  switchQuest(@Body() dto: SwitchRunDto): Promise<FocusStateResponse> {
    return this.focus.switchQuest(dto.questId);
  }

  @Post('run/finish')
  @HttpCode(HttpStatus.OK)
  finish(@Body() dto: FinishRunDto): Promise<FocusStateResponse> {
    return this.focus.finish(dto.auto ?? false);
  }

  /** Descartar a sessão em curso, sem registrar tempo. */
  @Delete('run')
  @HttpCode(HttpStatus.NO_CONTENT)
  discard(): Promise<void> {
    return this.focus.discard();
  }

  /** Checkpoint do cronômetro. Aceita `navigator.sendBeacon` (corpo vazio). */
  @Post('run/checkpoint')
  @HttpCode(HttpStatus.OK)
  checkpoint(): Promise<FocusStateResponse> {
    return this.focus.checkpoint();
  }

  @Get('sessions')
  listSessions(@Query() query: ListSessionsQuery): Promise<FocusSessionResponse[]> {
    return this.sessions.list(query);
  }

  /** Tempo manual. */
  @Post('sessions')
  createSession(@Body() dto: ManualSessionDto): Promise<FocusSessionResponse> {
    return this.sessions.create(dto);
  }

  /** Corrigir registro. */
  @Patch('sessions/:id')
  updateSession(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSessionDto,
  ): Promise<FocusSessionResponse> {
    return this.sessions.update(id, dto);
  }

  @Delete('sessions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeSession(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.sessions.remove(id);
  }
}
