import { OmitType, PartialType } from '@nestjs/swagger';
import { ManualSessionDto } from './manual-session.dto.js';

/** Corrigir registro: a sessão passa a ser um registro manual com os valores informados. */
export class UpdateSessionDto extends PartialType(OmitType(ManualSessionDto, ['replaceRun']), {
  skipNullProperties: false,
}) {}
