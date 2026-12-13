import { assertValidShortCodes } from './validate-short-codes';

describe('assertValidShortCodes', () => {
  it('accepts unique four-letter A-Z codes', () => {
    expect(() =>
      assertValidShortCodes([
        { key: 'first', shortCode: 'ABCD' },
        { key: 'second', shortCode: 'WXYZ' },
      ]),
    ).not.toThrow();
  });

  it.each(['ABC', 'ABCDE', 'abcd', 'AB1D', 'AB-D', ''])(
    'rejects the malformed code "%s"',
    (shortCode) => {
      expect(() =>
        assertValidShortCodes([{ key: 'broken', shortCode }]),
      ).toThrow(`Experiment "broken" has invalid short code "${shortCode}"`);
    },
  );

  it('rejects duplicate codes and names both owners', () => {
    expect(() =>
      assertValidShortCodes([
        { key: 'first', shortCode: 'ABCD' },
        { key: 'second', shortCode: 'ABCD' },
      ]),
    ).toThrow('Duplicate experiment short code "ABCD" in "second" and "first"');
  });
});
