import { getVerses, softenOpeningCaps, verseLabel } from '@/lib/bible';

describe('chapter openings', () => {
  it('turns the printed all-caps opening into sentence case', () => {
    expect(softenOpeningCaps('ENTONCES Jesús fué llevado')).toBe('Entonces Jesús fué llevado');
    expect(softenOpeningCaps('Y VIENDO las gentes, subió')).toBe('Y viendo las gentes, subió');
    expect(softenOpeningCaps('LIBRO de la generación')).toBe('Libro de la generación');
  });
  it('leaves ordinary sentences alone', () => {
    expect(softenOpeningCaps('Então Jesus foi levado')).toBe('Então Jesus foi levado');
    expect(softenOpeningCaps('I am the way')).toBe('I am the way');
    expect(softenOpeningCaps('A soft answer')).toBe('A soft answer');
  });
  it('applies to the real Reina-Valera text, only on the first verse', () => {
    const v = getVerses('es', 'mat', 4);
    expect(v[0].text.startsWith('Entonces Jesús')).toBe(true);
    expect(v[0].n).toBe(1);
  });
});

describe('verse numbers', () => {
  it('are bound to the first word with a narrow no-break space', () => {
    expect(verseLabel(4)).toBe('4\u202F');
  });
});
