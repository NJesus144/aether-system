import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ActivityTypeResponse, ImpedimentReasonResponse } from './dto/catalog.response.js';
import { DictionaryItemDto } from './dto/dictionary.dto.js';
import { DictionariesService } from './dictionaries.service.js';

@ApiTags('catalog')
@Controller('activity-types')
export class ActivityTypesController {
  constructor(private readonly dictionaries: DictionariesService) {}

  @Post()
  create(@Body() dto: DictionaryItemDto): Promise<ActivityTypeResponse> {
    return this.dictionaries.createType(dto.name);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DictionaryItemDto,
  ): Promise<ActivityTypeResponse> {
    return this.dictionaries.renameType(id, dto.name);
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  archive(@Param('id', ParseIntPipe) id: number): Promise<ActivityTypeResponse> {
    return this.dictionaries.archiveType(id);
  }

  @Post(':id/unarchive')
  @HttpCode(HttpStatus.OK)
  unarchive(@Param('id', ParseIntPipe) id: number): Promise<ActivityTypeResponse> {
    return this.dictionaries.unarchiveType(id);
  }
}

@ApiTags('catalog')
@Controller('impediment-reasons')
export class ImpedimentReasonsController {
  constructor(private readonly dictionaries: DictionariesService) {}

  @Post()
  create(@Body() dto: DictionaryItemDto): Promise<ImpedimentReasonResponse> {
    return this.dictionaries.createReason(dto.name);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DictionaryItemDto,
  ): Promise<ImpedimentReasonResponse> {
    return this.dictionaries.renameReason(id, dto.name);
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  archive(@Param('id', ParseIntPipe) id: number): Promise<ImpedimentReasonResponse> {
    return this.dictionaries.archiveReason(id);
  }

  @Post(':id/unarchive')
  @HttpCode(HttpStatus.OK)
  unarchive(@Param('id', ParseIntPipe) id: number): Promise<ImpedimentReasonResponse> {
    return this.dictionaries.unarchiveReason(id);
  }
}
