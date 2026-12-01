import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SessionStore } from '@shared/identity-data-access';
import { Observable, of, throwError } from 'rxjs';
import { BooksStore } from '../../households/data/books.store';
import { book } from '../../households/testing';
import { LedgerChanges } from '../../ledger/ledger-changes';
import { EntriesApi } from '../../operations/data/entries-api';
import { EntryCollection } from '../../operations/data/models';
import { entry } from '../../operations/testing';
import { RecurringApi } from '../../recurring/data/recurring-api';
import { rule } from '../../recurring/testing';
import { provideReminders } from './provide-reminders';
import { RemindersStore } from './reminders.store';

const settle = () => new Promise((resolve) => setTimeout(resolve));
const made = (id: string) => entry(id, { date: '2026-11-02', recurring_rule_id: 'r1' });

function setup() {
  const collect = vi
    .fn<(...args: unknown[]) => Observable<EntryCollection>>()
    .mockReturnValue(of({ items: [made('a'), made('b'), entry('manual', { date: '2026-11-02' })], complete: true }));
  const selected = signal('b1');
  TestBed.configureTestingModule({
    providers: [
      { provide: EntriesApi, useValue: { collect } },
      { provide: RecurringApi, useValue: { list: () => of([rule('r1')]) } },
      {
        provide: BooksStore,
        useValue: {
          books: signal([book('b1'), book('b2')]),
          selectedBook: () => book(selected()),
        },
      },
      { provide: SessionStore, useValue: { account: signal({ id: 'u1' }) } },
      provideReminders(),
    ],
  });
  const store = TestBed.inject(RemindersStore);
  TestBed.tick();
  return { store, collect, selected, ledger: TestBed.inject(LedgerChanges) };
}

describe('RemindersStore (spec 010 REQ-1.5, 2.4, 2.5, 2.8)', () => {
  beforeEach(() =>
    vi.useFakeTimers({
      now: new Date('2026-11-26T10:00:00Z'),
      toFake: ['Date'],
    })
  );
  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it('loads at start the month to date of the selected book and counts the rule-made entries', async () => {
    const { store, collect } = setup();
    await settle();
    expect(collect).toHaveBeenCalledWith('b1', expect.objectContaining({ from: '2026-11-01', to: '2026-11-26' }), expect.anything(), expect.anything());
    expect(store.count()).toBe(2);
  });

  it('confirms on this device, and postpones only until the list opens again', async () => {
    const { store } = setup();
    await settle();
    store.confirm('a');
    expect(store.count()).toBe(1);
    expect(localStorage.getItem('reminders:b1:2026-11')).toBe('["a"]');
    store.postpone('b');
    expect(store.visible()).toEqual([]);
    expect(store.count()).toBe(1);
    await store.openList();
    expect(store.visible().map((item) => item.id)).toEqual(['b']);
  });

  it('reloads after an entry or rule write, on return to the foreground and on book change', async () => {
    const { collect, ledger, selected } = setup();
    await settle();
    ledger.budgetChanged('b1', '2026-11');
    TestBed.tick();
    expect(collect).toHaveBeenCalledTimes(1);
    ledger.changed('b1', 'all');
    TestBed.tick();
    expect(collect).toHaveBeenCalledTimes(2);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(collect).toHaveBeenCalledTimes(3);
    selected.set('b2');
    TestBed.tick();
    expect(collect.mock.calls.at(-1)?.[0]).toBe('b2');
  });

  it('keeps the last count when a refresh fails, and has none when the first load fails', async () => {
    const { store, collect } = setup();
    await settle();
    collect.mockReturnValue(throwError(() => new Error('offline')));
    await store.refresh();
    expect(store.status()).toBe('error');
    expect(store.count()).toBe(2);
    store.reset();
    await store.open('b1');
    expect(store.count()).toBeNull();
  });
});
