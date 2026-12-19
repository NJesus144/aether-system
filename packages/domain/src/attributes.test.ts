import { effectiveAttribute, recommendAttribute } from './attributes.js';

const auto = (title: string, categoryName: string | null = null, typeIndex = 5) =>
  recommendAttribute({ title, categoryName, typeIndex });

describe('attributes', () => {
  it('recommends by title with normalized terms', () => {
    expect(
      [
        'Corrida de 5 km',
        'Academia',
        'Cardio',
        'Jiu-jítsu',
        'Treino de inglês',
        'Estudar AWS',
        'Leitura bíblica',
        'Devocional de hoje',
        'Revisar RAG',
      ].map((t) => auto(t)),
    ).toEqual(['STR', 'STR', 'STR', 'STR', 'INT', 'INT', 'FE', 'FE', 'INT']);
    expect(auto('Lavar a louça')).toBeNull();
  });

  it('falls back to the category, then to health and the activity type', () => {
    expect(auto('Tarefa', 'Fé')).toBe('FE');
    expect(auto('Tarefa', 'Saúde')).toBe('STR');
    expect(auto('Tarefa', 'Pessoal', 0)).toBe('INT');
    expect(auto('Tarefa', 'Pessoal', 3)).toBe('INT');
    expect(auto('Tarefa', 'Pessoal', 1)).toBeNull();
  });

  it('respects the manual choice and "Sem atributo"', () => {
    const base = { title: 'Treino', categoryName: null, typeIndex: 5, done: false };
    expect(effectiveAttribute({ ...base, attribute: 'none' })).toBeNull();
    expect(effectiveAttribute({ ...base, attribute: 'INT' })).toBe('INT');
    expect(effectiveAttribute({ ...base, attribute: 'auto' })).toBe('STR');
    expect(effectiveAttribute({ ...base, attribute: null })).toBe('STR');
  });

  it('keeps the attribute frozen at completion in automatic mode', () => {
    const base = { title: 'Devocional', categoryName: null, typeIndex: 5, attribute: null };
    expect(effectiveAttribute({ ...base, done: true, earned: 'STR' })).toBe('STR');
    expect(effectiveAttribute({ ...base, done: true, earned: 'none' })).toBeNull();
    expect(effectiveAttribute({ ...base, done: true, earned: null })).toBe('FE');
    expect(effectiveAttribute({ ...base, done: false, earned: 'STR' })).toBe('FE');
  });
});
