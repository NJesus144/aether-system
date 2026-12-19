import 'reflect-metadata';
import { Body, Controller, Get, Module, Post, Put, Header } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { PlayerStore } from './store.js';
import { backup, change, restore, parse, inspect } from './schema.js';

@Controller('api')
class PlayerController {
  constructor(private readonly store: PlayerStore) {}
  @Get('health') health() {
    return { ok: true };
  }
  @Get('state') @Header('Cache-Control', 'no-store') current() {
    return this.store.read();
  }
  @Put('state') write(@Body() body: unknown) {
    const x = parse(change, body);
    return this.store.save(x.revision, x.state);
  }
  @Post('backup/preview') preview(@Body() body: unknown) {
    return inspect(parse(backup, body).state);
  }
  @Post('backup/restore') replace(@Body() body: unknown) {
    const x = parse(restore, body);
    return this.store.save(x.revision, x.backup.state, true);
  }
}

@Module({ controllers: [PlayerController], providers: [PlayerStore] })
class AppModule {}
const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
app.useBodyParser('json', { limit: '16mb' });
app.enableShutdownHooks();
await app.listen(Number(process.env.API_PORT || 3001), '127.0.0.1');
