import { Body, Controller, Get, Header, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import { BackupService } from './backup.service.js';
import {
  BackupFileResponse,
  BackupStatusResponse,
  BackupSummaryResponse,
} from './dto/backup.response.js';

/**
 * Backup e exportação. O corpo de `preview` e `restore` chega sem passar pelo ValidationPipe
 * (tipo `unknown`): o arquivo inteiro é validado no service, com mensagens que dizem o que está
 * errado e em qual registro.
 */
@ApiTags('backup')
@Controller('backup')
export class BackupController {
  constructor(private readonly backup: BackupService) {}

  @Get()
  status(): Promise<BackupStatusResponse> {
    return this.backup.status();
  }

  @Get('export')
  @Header('Cache-Control', 'no-store')
  exportJson(): Promise<BackupFileResponse> {
    return this.backup.exportJson();
  }

  @Get('export.csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Cache-Control', 'no-store')
  @ApiProduces('text/csv')
  @ApiOkResponse({ schema: { type: 'string' } })
  exportCsv(): Promise<string> {
    return this.backup.exportCsv();
  }

  @Get('export.md')
  @Header('Content-Type', 'text/markdown; charset=utf-8')
  @Header('Cache-Control', 'no-store')
  @ApiProduces('text/markdown')
  @ApiOkResponse({ schema: { type: 'string' } })
  exportMarkdown(): Promise<string> {
    return this.backup.exportMarkdown();
  }

  @Post('preview')
  @HttpCode(HttpStatus.OK)
  @ApiBody({ type: BackupFileResponse })
  preview(@Body() body: unknown): BackupSummaryResponse {
    return this.backup.preview(body);
  }

  @Post('restore')
  @HttpCode(HttpStatus.OK)
  @ApiBody({ type: BackupFileResponse })
  restore(@Body() body: unknown): Promise<BackupSummaryResponse> {
    return this.backup.restore(body);
  }
}
