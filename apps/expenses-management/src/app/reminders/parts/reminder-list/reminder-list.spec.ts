import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { of, throwError } from 'rxjs';
import fr from '../../../../../public/i18n/fr.json';
import { CategoriesStore } from '../../../categories/data/categories.store';
import { CategoryLabels } from '../../../categories/data/category-labels';
import { BooksStore } from '../../../households/data/books.store';
import { book } from '../../../households/testing';
import { EntriesApi } from '../../../operations/data/entries-api';
import { Entry } from '../../../operations/data/models';
import { entry } from '../../../operations/testing';
import { RecurringApi } from '../../../recurring/data/recurring-api';
import { rule } from '../../../recurring/testing';
import { FAKE_LABELS, visibleText } from '../../../testing/render-part';
import { RemindersStore } from '../../data/reminders.store';
import { ReminderList } from './reminder-list';

const rent = entry('a', {
  date: '2026-11-01',
  recurring_rule_id: 'r1',
  other_name: 'Loyer',
});
const salary = entry('b', {
  date: '2026-11-01',
  recurring_rule_id: 'gone',
  other_name: 'Salaire',
  type: 'income',
  category: 'salary.pay.monthly',
  amount: 2800000,
});

async function renderList(items: Entry[] = [rent, salary], context: 'sheet' | 'page' = 'page') {
  const collect = vi.fn(() => of({ items, complete: true }));
  const closed = vi.fn();
  const view = await render(ReminderList, {
    inputs: { context },
    on: { closed },
    providers: [
      provideRouter([]),
      provideTranslateService({ lang: 'fr' }),
      { provide: CategoryLabels, useValue: FAKE_LABELS },
      { provide: CategoriesStore, useValue: { load: vi.fn() } },
      { provide: EntriesApi, useValue: { collect } },
      { provide: RecurringApi, useValue: { list: () => of([rule('r1')]) } },
      {
        provide: BooksStore,
        useValue: {
          books: signal([book('b1')]),
          selectedBook: () => book('b1'),
        },
      },
    ],
  });
  TestBed.inject(TranslateService).setTranslation('fr', fr);
  const store = TestBed.inject(RemindersStore);
  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    view.detectChanges();
  };
  await store.open('b1');
  await settle();
  return { ...view, store, collect, closed, settle };
}

describe('ReminderList (spec 010 REQ-2.2–2.6, 2.8, 2.9)', () => {
  beforeEach(() =>
    vi.useFakeTimers({
      now: new Date('2026-11-01T10:00:00Z'),
      toFake: ['Date'],
    })
  );
  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it('shows the header, a card per operation and the note', async () => {
    await renderList();
    expect(screen.getByRole('heading', { name: 'Nous sommes le 1er du mois' })).toBeTruthy();
    expect(visibleText()).toContain('1er novembre · opérations récurrentes');
    expect(visibleText()).toContain('2 opérations récurrentes');
    expect(visibleText()).toContain(`Nom food.groceries.supermarket · ${fr.recurring.frequency.monthly}`);
    expect(visibleText()).toContain(fr.reminders.questionExpense);
    expect(screen.getByRole('article', { name: 'Salaire' }).textContent).not.toContain(fr.recurring.frequency.monthly);
    expect(screen.getByRole('button', { name: 'Oui, reçu : Salaire' })).toBeTruthy();
    expect(visibleText()).toContain(fr.reminders.note);
  });

  it('confirms with « Oui », postpones with « Pas encore » and then says it is up to date', async () => {
    const view = await renderList();
    await userEvent.click(screen.getByRole('button', { name: 'Oui, payé : Loyer' }));
    expect(screen.queryByRole('article', { name: 'Loyer' })).toBeNull();
    expect(view.store.count()).toBe(1);
    await userEvent.click(screen.getByRole('button', { name: 'Pas encore : Salaire' }));
    view.detectChanges();
    expect(view.store.count()).toBe(1);
    expect(visibleText()).toContain(fr.reminders.done);
    expect(visibleText()).toContain('1 opération reportée');
    expect(screen.getByRole('link', { name: fr.reminders.seeBudget })).toBeTruthy();
  });

  it('shows the empty state with « Fermer » in the sheet', async () => {
    const view = await renderList([], 'sheet');
    expect(visibleText()).toContain(fr.reminders.done);
    const [, button] = screen.getAllByRole('button', {
      name: fr.reminders.close,
    });
    await userEvent.click(button);
    expect(view.closed).toHaveBeenCalled();
  });

  it('shows a load error with a retry', async () => {
    const view = await renderList();
    view.collect.mockReturnValueOnce(throwError(() => new Error('offline')));
    await view.store.refresh();
    await view.settle();
    expect(visibleText()).toContain(fr.reminders.loadError);
    await userEvent.click(screen.getByRole('button', { name: fr.reminders.retry }));
    await view.settle();
    expect(screen.getByRole('article', { name: 'Loyer' })).toBeTruthy();
  });
});
