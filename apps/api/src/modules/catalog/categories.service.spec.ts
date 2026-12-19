import type { Mocked } from 'vitest';
import type { CatalogRepository } from './catalog.repository.js';
import { CategoriesService } from './categories.service.js';

const category = {
  id: 1,
  name: 'Música',
  color: '#112233',
  icon: 'star',
  archived: false,
  position: 0,
};
const dto = { name: 'Música', color: '#112233', icon: 'star' };

describe('CategoriesService', () => {
  let service: CategoriesService;
  let repo: Mocked<CatalogRepository>;

  beforeEach(() => {
    repo = {
      findCategory: vi.fn().mockResolvedValue(category),
      categoryNameTaken: vi.fn().mockResolvedValue(false),
      createCategory: vi.fn().mockResolvedValue(category),
      updateCategory: vi.fn().mockResolvedValue(category),
    } as unknown as Mocked<CatalogRepository>;
    service = new CategoriesService(repo);
  });

  it('regra 1: creates a category with the trimmed name', async () => {
    await service.create({ ...dto, name: '  Música ' });
    expect(repo.createCategory).toHaveBeenCalledWith(dto);
  });

  it('regra 1: rejects a name already used by an active category', async () => {
    repo.categoryNameTaken.mockResolvedValue(true);
    await expect(service.create(dto)).rejects.toMatchObject({ code: 'CATEGORY_NAME_TAKEN' });
    expect(repo.createCategory).not.toHaveBeenCalled();
  });

  it('regra 1: rejects a blank name', async () => {
    await expect(service.create({ ...dto, name: '   ' })).rejects.toMatchObject({
      code: 'CATEGORY_NAME_REQUIRED',
    });
  });

  it('regra 1: renaming ignores the category itself', async () => {
    await service.update(1, { ...dto, color: '#ffffff' });
    expect(repo.categoryNameTaken).toHaveBeenCalledWith('Música', 1);
    expect(repo.updateCategory).toHaveBeenCalledWith(1, { ...dto, color: '#ffffff' });
  });

  it('regra 1: an unknown category answers 404', async () => {
    repo.findCategory.mockResolvedValue(null);
    await expect(service.update(9, dto)).rejects.toMatchObject({ code: 'CATEGORY_NOT_FOUND' });
    await expect(service.archive(9)).rejects.toMatchObject({ code: 'CATEGORY_NOT_FOUND' });
  });

  it('regra 1: archives without deleting anything', async () => {
    await service.archive(1);
    expect(repo.updateCategory).toHaveBeenCalledWith(1, { archived: true });
  });

  it('regra 1: unarchiving needs a free name among the active ones', async () => {
    repo.findCategory.mockResolvedValue({ ...category, archived: true });
    repo.categoryNameTaken.mockResolvedValue(true);
    await expect(service.unarchive(1)).rejects.toMatchObject({ code: 'CATEGORY_NAME_TAKEN' });
    repo.categoryNameTaken.mockResolvedValue(false);
    await service.unarchive(1);
    expect(repo.updateCategory).toHaveBeenCalledWith(1, { archived: false });
  });

  it('regra 1: an archived category can be edited without checking the name', async () => {
    repo.findCategory.mockResolvedValue({ ...category, archived: true });
    repo.categoryNameTaken.mockResolvedValue(true);
    await service.update(1, dto);
    expect(repo.updateCategory).toHaveBeenCalled();
  });
});
