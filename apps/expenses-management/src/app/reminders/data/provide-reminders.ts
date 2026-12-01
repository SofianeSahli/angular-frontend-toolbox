import { DOCUMENT } from '@angular/common';
import { DestroyRef, EnvironmentProviders, computed, effect, inject, provideEnvironmentInitializer, untracked } from '@angular/core';
import { SessionStore } from '@shared/identity-data-access';
import { BooksStore } from '../../households/data/books.store';
import { LedgerChanges } from '../../ledger/ledger-changes';
import { RemindersStore } from './reminders.store';

export function provideReminders(): EnvironmentProviders {
  return provideEnvironmentInitializer(() => {
    const session = inject(SessionStore);
    const books = inject(BooksStore);
    const ledger = inject(LedgerChanges);
    const reminders = inject(RemindersStore);
    const document = inject(DOCUMENT);
    const accountId = computed(() => session.account()?.id ?? null);
    const bookId = computed(() => books.selectedBook()?.id ?? null);

    effect(() => {
      const account = accountId();
      const book = bookId();
      untracked(() => {
        if (account === null || book === null) reminders.reset();
        else void reminders.open(book);
      });
    });

    effect(() => {
      const change = ledger.last();
      untracked(() => {
        if (change?.kind === 'ledger' && change.bookId === reminders.bookId()) void reminders.refresh();
      });
    });

    const onVisible = () => {
      if (document.visibilityState === 'visible') void reminders.refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    inject(DestroyRef).onDestroy(() => document.removeEventListener('visibilitychange', onVisible));
  });
}
