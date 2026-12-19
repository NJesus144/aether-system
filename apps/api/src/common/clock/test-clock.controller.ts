import { Body, Controller, Delete, HttpCode, HttpStatus, Put } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { IsISO8601 } from 'class-validator';
import { ClockService } from './clock.service.js';

export class SetClockBody {
  @IsISO8601()
  now: string;
}

/**
 * Relógio controlado dos testes de tela (Playwright): só é registrado com NODE_ENV=test.
 * O relógio fica parado no instante informado; o teste avança a API e a página (`page.clock`) juntas
 * para simular o fim do ciclo e a virada da meia-noite.
 */
@ApiExcludeController()
@Controller('test/clock')
export class TestClockController {
  constructor(private readonly clock: ClockService) {}

  @Put()
  @HttpCode(HttpStatus.NO_CONTENT)
  set(@Body() body: SetClockBody): void {
    this.clock.set(new Date(body.now));
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  reset(): void {
    this.clock.reset();
  }
}
