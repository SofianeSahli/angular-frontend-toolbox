import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { todayIn } from '@shared/util-format';
import { catchError, firstValueFrom, of } from 'rxjs';
import { BooksStore } from '../../households/data/books.store';
import { quietReads } from '../../ledger/quiet-reads';
import { EntriesApi } from '../../operations/data/entries-api';
import { Entry } from '../../operations/data/models';
import { RecurringRule } from '../../recurring/data/models';
import { RecurringApi } from '../../recurring/data/recurring-api';
import { readConfirmed, writeConfirmed } from '../support/confirmed-storage';
import { toConfirm } from '../support/to-confirm';

export type RemindersStatus = 'idle' | 'loading' | 'ready' | 'error';

interface RemindersState {
  bookId: string | null;
  today: string;
  entries: readonly Entry[];
  rules: readonly RecurringRule[];
  confirmed: readonly string[];
  postponed: readonly string[];
  status: RemindersStatus;
  loaded: boolean;
}

const initialState: RemindersState = {
  bookId: null,
  today: '',
  entries: [],
  rules: [],
  confirmed: [],
  postponed: [],
  status: 'idle',
  loaded: false,
};

const DEFAULT_TIMEZONE = 'Africa/Tunis';
const MAX_PAGES = 40;

export const RemindersStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed((store) => ({
    pending: computed(() => toConfirm(store.entries(), store.today(), new Set(store.confirmed()))),
  })),
  withComputed((store) => ({
    visible: computed(() => store.pending().filter((entry) => !store.postponed().includes(entry.id))),
    count: computed(() => (store.loaded() ? store.pending().length : null)),
  })),
  withMethods((store, entriesApi = inject(EntriesApi), rulesApi = inject(RecurringApi), books = inject(BooksStore)) => {
    let generation = 0;

    const todayOf = (bookId: string): string => todayIn(books.books().find((book) => book.id === bookId)?.timezone ?? DEFAULT_TIMEZONE);

    async function load(quiet: boolean): Promise<void> {
      const bookId = store.bookId();
      if (bookId === null) return;
      const started = ++generation;
      const today = todayOf(bookId);
      const month = today.slice(0, 7);
      if (!quiet) patchState(store, { status: 'loading', today });
      try {
        const [collection, rules] = await Promise.all([
          firstValueFrom(
            entriesApi.collect(
              bookId,
              {
                from: `${month}-01`,
                to: today,
                type: null,
                category: null,
                author: null,
              },
              { maxPages: MAX_PAGES },
              quietReads()
            )
          ),
          firstValueFrom(rulesApi.list(bookId, quietReads()).pipe(catchError(() => of<RecurringRule[]>([])))),
        ]);
        if (started !== generation) return;
        patchState(store, {
          today,
          entries: collection.items.filter((entry) => entry.recurringRuleId !== null),
          rules,
          confirmed: readConfirmed(bookId, month),
          status: 'ready',
          loaded: true,
        });
      } catch {
        if (started === generation) patchState(store, { status: 'error' });
      }
    }

    function refresh(): Promise<void> {
      return load(store.loaded());
    }

    return {
      open(bookId: string): Promise<void> {
        if (store.bookId() !== bookId)
          patchState(store, {
            ...initialState,
            bookId,
            today: todayOf(bookId),
          });
        return refresh();
      },

      refresh,

      retry(): Promise<void> {
        return load(false);
      },

      openList(): Promise<void> {
        patchState(store, { postponed: [] });
        return refresh();
      },

      confirm(id: string): void {
        const bookId = store.bookId();
        if (bookId === null) return;
        const confirmed = [...new Set([...store.confirmed(), id])];
        patchState(store, { confirmed });
        writeConfirmed(bookId, store.today().slice(0, 7), confirmed);
      },

      postpone(id: string): void {
        patchState(store, { postponed: [...store.postponed(), id] });
      },

      reset(): void {
        generation += 1;
        patchState(store, initialState);
      },
    };
  })
);
