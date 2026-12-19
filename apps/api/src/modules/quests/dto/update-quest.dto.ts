import { PartialType } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { CreateQuestDto } from './create-quest.dto.js';
import { EDIT_SCOPES, type EditScope } from './quest-fields.js';

export class UpdateQuestDto extends PartialType(CreateQuestDto, { skipNullProperties: false }) {
  /** Ocorrência de série: `single` (padrão) altera só esta; `future` encerra a série e cria outra daqui. */
  @IsOptional()
  @IsIn(EDIT_SCOPES)
  scope?: EditScope;
}
