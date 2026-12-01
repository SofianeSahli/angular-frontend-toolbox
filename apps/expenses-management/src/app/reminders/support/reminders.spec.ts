import { todayIn } from '@shared/util-format';
import { entry } from '../../operations/testing';
import { readConfirmed, writeConfirmed } from './confirmed-storage';
import { toConfirm } from './to-confirm';

const made = (id: string, date: string, ruleId: string | null = 'r1') => entry(id, { date, recurring_rule_id: ruleId });

describe('operations to confirm (spec 010 REQ-2.1, 2.7)', () => {
  afterEach(() => localStorage.clear());

  it('keeps rule-made entries from the first of the month to today that are not confirmed', () => {
    const entries = [
      made('previous', '2026-10-31'),
      made('first', '2026-11-01'),
      made('today', '2026-11-26'),
      made('future', '2026-11-27'),
      made('manual', '2026-11-02', null),
      made('done', '2026-11-03'),
    ];
    expect(toConfirm(entries, '2026-11-26', new Set(['done'])).map((item) => item.id)).toEqual(['first', 'today']);
  });

  it('follows the book timezone at a month boundary', () => {
    const now = new Date('2026-10-31T23:30:00Z');
    const entries = [made('october', '2026-10-31'), made('november', '2026-11-01')];
    expect(toConfirm(entries, todayIn('Africa/Tunis', now), new Set()).map((item) => item.id)).toEqual(['november']);
    expect(toConfirm(entries, todayIn('America/New_York', now), new Set()).map((item) => item.id)).toEqual(['october']);
  });

  it('stores confirmations per book and month and treats unreadable content as empty', () => {
    writeConfirmed('b1', '2026-11', ['a']);
    expect(localStorage.getItem('reminders:b1:2026-11')).toBe('["a"]');
    expect(readConfirmed('b1', '2026-11')).toEqual(['a']);
    expect(readConfirmed('b1', '2026-12')).toEqual([]);
    for (const broken of ['{', '{"a":1}', '[1]']) {
      localStorage.setItem('reminders:b1:2026-11', broken);
      expect(readConfirmed('b1', '2026-11')).toEqual([]);
    }
  });

  it('stays silent when storage refuses', () => {
    const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    expect(readConfirmed('b1', '2026-11')).toEqual([]);
    expect(() => writeConfirmed('b1', '2026-11', ['a'])).not.toThrow();
    read.mockRestore();
    write.mockRestore();
  });
});
