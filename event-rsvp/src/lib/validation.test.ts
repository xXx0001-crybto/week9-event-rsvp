import { describe, expect, it } from 'vitest';
import { LIMITS, validateEmail, validateEventForm, validateName } from './validation';

const valid = {
  title: 'Spring meetup',
  description: '',
  starts_at: '2027-03-01T18:00',
  location: 'Library',
  capacity: '20',
};

describe('validateEmail', () => {
  it('accepts a normal address', () => expect(validateEmail('jane@example.com')).toBeNull());
  it('rejects blank, malformed and over-long addresses', () => {
    expect(validateEmail('   ')).not.toBeNull();
    expect(validateEmail('not-an-email')).not.toBeNull();
    expect(validateEmail(`${'a'.repeat(LIMITS.email)}@x.com`)).not.toBeNull();
  });
});

describe('validateName', () => {
  it('rejects blank and over-long names', () => {
    expect(validateName('  ')).not.toBeNull();
    expect(validateName('x'.repeat(LIMITS.name + 1))).not.toBeNull();
    expect(validateName('Jane')).toBeNull();
  });
});

describe('validateEventForm', () => {
  it('accepts a valid event', () => expect(validateEventForm(valid)).toEqual({}));
  it('requires the main fields', () => {
    const errors = validateEventForm({ ...valid, title: ' ', location: '', starts_at: '', capacity: '' });
    expect(Object.keys(errors).sort()).toEqual(['capacity', 'location', 'starts_at', 'title']);
  });
  it('rejects capacity 0, decimals and values above the limit', () => {
    for (const capacity of ['0', '2.5', '-3', String(LIMITS.capacity + 1)]) {
      expect(validateEventForm({ ...valid, capacity }).capacity).toBeDefined();
    }
  });
  it('rejects a 121-character title and a 2001-character description', () => {
    expect(validateEventForm({ ...valid, title: 'x'.repeat(LIMITS.title + 1) }).title).toBeDefined();
    expect(validateEventForm({ ...valid, description: 'x'.repeat(LIMITS.description + 1) }).description).toBeDefined();
  });
});
