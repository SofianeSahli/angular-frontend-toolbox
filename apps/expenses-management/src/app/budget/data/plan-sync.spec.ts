import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { UiToast } from '@shared/ui-organisms';
import { Observable, of, throwError } from 'rxjs';
import { BooksStore } from '../../households/data/books.store';
import { book } from '../../households/testing';
import { LedgerChanges } from '../../ledger/ledger-changes';
import { rule } from '../../recurring/testing';
import { NO_PLAN, budget, lineDto } from '../testing';
import { BudgetApi } from './budget-api';
import { Budget, BudgetInput } from './models';
import { PlanSync } from './plan-sync';

const monthly = rule('r1', {
  amount: 100000,
  category: 'home.housing.rent',
  starts_on: '2026-11-28',
});
const WITH_PLAN = budget({
  lines: [lineDto('home.housing', { planned: 500000 })],
});

function setup(withPlan: (month: string) => boolean) {
  const api = {
    get: vi.fn<(book: string, month: string) => Observable<Budget>>().mockImplementation((...[, month]) => of(withPlan(month) ? WITH_PLAN : NO_PLAN)),
    save: vi.fn<(book: string, month: string, input: BudgetInput) => Observable<Budget>>().mockReturnValue(of(WITH_PLAN)),
  };
  TestBed.configureTestingModule({
    providers: [
      provideTranslateService({ lang: 'fr' }),
      { provide: BudgetApi, useValue: api },
      { provide: BooksStore, useValue: { books: signal([book('b1')]) } },
    ],
  });
  return {
    api,
    sync: TestBed.inject(PlanSync),
    ledger: TestBed.inject(LedgerChanges),
    toasts: () => TestBed.inject(UiToast).toasts(),
  };
}

describe('PlanSync (spec 010 REQ-3.3–3.6)', () => {
  beforeEach(() =>
    vi.useFakeTimers({
      now: new Date('2026-11-26T10:00:00Z'),
      toFake: ['Date'],
    })
  );
  afterEach(() => vi.useRealTimers());

  it('subtracts a stopped rule from months with a plan', async () => {
    const { api, sync, ledger } = setup((month) => month === '2026-12');
    await sync.ruleChanged('b1', monthly, null);
    expect(api.save.mock.calls).toHaveLength(1);
    expect(api.save.mock.calls[0][2].lines).toEqual([{ category: 'home.housing', planned: 400000 }]);
    expect(ledger.last()?.months).toEqual(['2026-12']);
  });

  it('does not read anything when the contribution is unchanged', async () => {
    const { api, sync } = setup(() => true);
    await sync.ruleChanged('b1', monthly, { ...monthly, comment: 'x' });
    expect(api.get).not.toHaveBeenCalled();
  });

  it('names the months that were not updated and does not retry', async () => {
    const { api, sync, toasts } = setup(() => true);
    api.save.mockImplementation((...[, month]) => (month === '2026-12' ? throwError(() => new Error('nope')) : of(WITH_PLAN)));
    await sync.ruleChanged('b1', monthly, null);
    expect(api.save.mock.calls.filter(([, month]) => month === '2026-12')).toHaveLength(1);
    expect(toasts()).toHaveLength(1);
    expect(toasts()[0].tone).toBe('danger');
  });
});
