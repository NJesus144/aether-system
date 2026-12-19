import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { UpdatePlayerDto } from './dto/update-player.dto.js';
import { PlayerResponse } from './dto/player.response.js';
import { PlayerService } from './player.service.js';

@ApiTags('player')
@Controller('player')
export class PlayerController {
  constructor(private readonly player: PlayerService) {}

  @Get()
  get(): Promise<PlayerResponse> {
    return this.player.get();
  }

  @Patch()
  update(@Body() dto: UpdatePlayerDto): Promise<PlayerResponse> {
    return this.player.update(dto);
  }
}
