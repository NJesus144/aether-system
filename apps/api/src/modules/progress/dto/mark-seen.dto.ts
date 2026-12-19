import { ArrayMaxSize, IsArray, IsInt, Min } from 'class-validator';

export class MarkSeenDto {
  /** Ids dos eventos já mostrados. */
  @IsArray()
  @ArrayMaxSize(500)
  @IsInt({ each: true })
  @Min(1, { each: true })
  ids: number[];
}
