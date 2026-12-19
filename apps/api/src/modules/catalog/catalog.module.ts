import { Module } from '@nestjs/common';
import { CatalogController } from './catalog.controller.js';
import { CatalogRepository } from './catalog.repository.js';
import { CatalogService } from './catalog.service.js';
import { CategoriesController } from './categories.controller.js';
import { CategoriesService } from './categories.service.js';
import { ActivityTypesController, ImpedimentReasonsController } from './dictionaries.controller.js';
import { DictionariesService } from './dictionaries.service.js';

@Module({
  controllers: [
    CatalogController,
    CategoriesController,
    ActivityTypesController,
    ImpedimentReasonsController,
  ],
  providers: [CatalogService, CatalogRepository, CategoriesService, DictionariesService],
  exports: [CatalogService],
})
export class CatalogModule {}
