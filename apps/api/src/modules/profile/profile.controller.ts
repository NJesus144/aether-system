import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AttributeGainResponse, ProfileAttributesResponse } from './dto/attributes.response.js';
import { AchievementCollectionResponse } from './dto/collection.response.js';
import { ProfileResponse } from './dto/profile.response.js';
import { ProfileService } from './profile.service.js';

@ApiTags('profile')
@Controller('profile')
export class ProfileController {
  constructor(private readonly profile: ProfileService) {}

  @Get()
  get(): Promise<ProfileResponse> {
    return this.profile.get();
  }

  @Get('achievements')
  achievements(): Promise<AchievementCollectionResponse> {
    return this.profile.achievements();
  }

  @Get('attributes')
  attributes(): Promise<ProfileAttributesResponse> {
    return this.profile.attributes();
  }

  @Get('attributes/:key/quests')
  attributeQuests(@Param('key') key: string): Promise<AttributeGainResponse[]> {
    return this.profile.attributeQuests(key);
  }
}
