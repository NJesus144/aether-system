import type { Mocked } from 'vitest';
import type { CatalogRepository } from './catalog.repository.js';
import { DictionariesService } from './dictionaries.service.js';

const item = { id: 1, name: 'Cansaço', archived: false, position: 0 };

describe('DictionariesService', () => {
  let service: DictionariesService;
  let repo: Mocked<CatalogRepository>;

  beforeEach(() => {
    repo = {
      findReason: vi.fn().mockResolvedValue(item),
      reasonNameTaken: vi.fn().mockResolvedValue(false),
      createReason: vi.fn().mockResolvedValue(item),
      updateReason: vi.fn().mockResolvedValue(item),
      findType: vi.fn().mockResolvedValue(item),
      typeNameTaken: vi.fn().mockResolvedValue(false),
      createType: vi.fn().mockResolvedValue(item),
      updateType: vi.fn().mockResolvedValue(item),
    } as unknown as Mocked<CatalogRepository>;
    service = new DictionariesService(repo);
  });

  it('regra 2: adds a reason and a type with trimmed names', async () => {
    await service.createReason(' Sono ');
    expect(repo.createReason).toHaveBeenCalledWith('Sono');
    await service.createType(' Estudo ');
    expect(repo.createType).toHaveBeenCalledWith('Estudo');
  });

  it('regra 2: renames a reason', async () => {
    await service.renameReason(1, 'Exaustão');
    expect(repo.updateReason).toHaveBeenCalledWith(1, { name: 'Exaustão' });
  });

  it('regra 2: rejects a blank name and a name already in use', async () => {
    await expect(service.createReason('  ')).rejects.toMatchObject({
      code: 'REASON_NAME_REQUIRED',
    });
    repo.typeNameTaken.mockResolvedValue(true);
    await expect(service.renameType(1, 'Prática')).rejects.toMatchObject({
      code: 'TYPE_NAME_TAKEN',
    });
    expect(repo.updateType).not.toHaveBeenCalled();
  });

  it('regra 2: archives instead of deleting, and an unknown item answers 404', async () => {
    await service.archiveReason(1);
    expect(repo.updateReason).toHaveBeenCalledWith(1, { archived: true });
    repo.findType.mockResolvedValue(null);
    await expect(service.archiveType(7)).rejects.toMatchObject({ code: 'TYPE_NOT_FOUND' });
  });

  it('regra 2: unarchiving needs a free name', async () => {
    repo.findReason.mockResolvedValue({ ...item, archived: true });
    repo.reasonNameTaken.mockResolvedValue(true);
    await expect(service.unarchiveReason(1)).rejects.toMatchObject({
      code: 'REASON_NAME_TAKEN',
    });
  });
});
