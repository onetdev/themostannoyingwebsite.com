import {
  clampInt,
  clampUnit,
  isRecord,
  readCoordinate,
  readFinite,
  readNonNegative,
} from './sanitize';

describe('sanitize.isRecord', () => {
  it('accepts plain objects only', () => {
    expect(isRecord({})).toBe(true);
    expect(isRecord({ a: 1 })).toBe(true);
    expect(isRecord(null)).toBe(false);
    expect(isRecord([])).toBe(false);
    expect(isRecord('x')).toBe(false);
    expect(isRecord(1)).toBe(false);
    expect(isRecord(undefined)).toBe(false);
  });
});

describe('sanitize.clampInt', () => {
  it('rounds and clamps finite numbers', () => {
    expect(clampInt(2.6, 1, 5)).toBe(3);
    expect(clampInt(0, 1, 5)).toBe(1);
    expect(clampInt(10, 1, 5)).toBe(5);
  });

  it('falls back to min for invalid values', () => {
    expect(clampInt('x', 1, 5)).toBe(1);
    expect(clampInt(Number.NaN, 1, 5)).toBe(1);
    expect(clampInt(Number.POSITIVE_INFINITY, 1, 5)).toBe(1);
    expect(clampInt(null, 0, 10)).toBe(0);
  });
});

describe('sanitize.clampUnit', () => {
  it('clamps into 0..1 and defaults invalid values to 0', () => {
    expect(clampUnit(0.5)).toBe(0.5);
    expect(clampUnit(2)).toBe(1);
    expect(clampUnit(-1)).toBe(0);
    expect(clampUnit('x')).toBe(0);
    expect(clampUnit(Number.NaN)).toBe(0);
  });
});

describe('sanitize.readCoordinate', () => {
  it('keeps finite numbers (including negatives) and defaults others to 0', () => {
    expect(readCoordinate(-3.5)).toBe(-3.5);
    expect(readCoordinate('3')).toBe(0);
    expect(readCoordinate(Number.NaN)).toBe(0);
  });
});

describe('sanitize.readNonNegative', () => {
  it('clamps negatives to 0 and defaults invalid values to 0', () => {
    expect(readNonNegative(4)).toBe(4);
    expect(readNonNegative(-1)).toBe(0);
    expect(readNonNegative('x')).toBe(0);
    expect(readNonNegative(Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe('sanitize.readFinite', () => {
  it('keeps finite numbers and defaults invalid values to 0', () => {
    expect(readFinite(-2)).toBe(-2);
    expect(readFinite(1.5)).toBe(1.5);
    expect(readFinite('x')).toBe(0);
    expect(readFinite(Number.NaN)).toBe(0);
  });
});
