import { Module } from '@nestjs/common';
import { TestClockController } from './test-clock.controller.js';

/** Só entra no AppModule com NODE_ENV=test (ver app.module.ts). */
@Module({ controllers: [TestClockController] })
export class TestClockModule {}
