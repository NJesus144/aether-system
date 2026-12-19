import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { DashboardService } from './dashboard.service.js';
import { DashboardQuery, DayDetailQuery } from './dto/dashboard.query.js';
import {
  CategoryDetailResponse,
  DayDetailResponse,
  DiagnosisResponse,
  EvidenceResponse,
  ExecutionResponse,
  OverviewResponse,
  TypeDetailResponse,
} from './dto/dashboard.response.js';

@ApiTags('dashboard')
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('overview')
  overview(@Query() query: DashboardQuery): Promise<OverviewResponse> {
    return this.dashboard.overview(query);
  }

  @Get('execution')
  execution(@Query() query: DashboardQuery): Promise<ExecutionResponse> {
    return this.dashboard.execution(query);
  }

  @Get('diagnosis')
  diagnosis(@Query() query: DashboardQuery): Promise<DiagnosisResponse> {
    return this.dashboard.diagnosis(query);
  }

  @Get('day/:day')
  day(@Param('day') day: string, @Query() query: DayDetailQuery): Promise<DayDetailResponse> {
    return this.dashboard.day(day, query);
  }

  @Get('category/:id')
  category(
    @Param('id') id: string,
    @Query() query: DashboardQuery,
  ): Promise<CategoryDetailResponse> {
    return this.dashboard.category(id, query);
  }

  @Get('type/:id')
  type(@Param('id') id: string, @Query() query: DashboardQuery): Promise<TypeDetailResponse> {
    return this.dashboard.type(id, query);
  }

  @Get('insights/:key/evidence')
  evidence(@Param('key') key: string, @Query() query: DashboardQuery): Promise<EvidenceResponse> {
    return this.dashboard.evidence(key, query);
  }
}
