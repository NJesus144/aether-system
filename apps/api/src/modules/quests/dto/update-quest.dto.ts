import { PartialType } from '@nestjs/swagger';
import { CreateQuestDto } from './create-quest.dto.js';

export class UpdateQuestDto extends PartialType(CreateQuestDto, { skipNullProperties: false }) {}
