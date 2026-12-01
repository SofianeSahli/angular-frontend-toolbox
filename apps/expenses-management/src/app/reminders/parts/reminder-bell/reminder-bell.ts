import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { UiButton, UiIcon } from '@shared/ui-atoms';
import { UiDialog, UiRailItem } from '@shared/ui-organisms';
import { filter, map } from 'rxjs';
import { injectTranslationRevision } from '../../../i18n/translation-revision';
import { RemindersStore } from '../../data/reminders.store';
import { openReminderSheet } from '../reminder-sheet/reminder-sheet';

const SHEET_PATH = '/budget';
const BADGE_MAX = 9;

@Component({
  selector: 'app-reminder-bell',
  imports: [RouterLink, RouterLinkActive, TranslatePipe, UiButton, UiIcon, UiRailItem],
  templateUrl: './reminder-bell.html',
  styleUrl: './reminder-bell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReminderBell {
  readonly variant = input<'bar' | 'rail'>('bar');

  private readonly store = inject(RemindersStore);
  private readonly router = inject(Router);
  private readonly dialog = inject(UiDialog);
  private readonly translate = inject(TranslateService);
  private readonly revision = injectTranslationRevision();

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.router.url)
    ),
    { initialValue: this.router.url }
  );
  protected readonly opensSheet = computed(() => this.url().split(/[?#]/)[0] === SHEET_PATH);
  protected readonly badge = computed(() => {
    const count = this.store.count() ?? 0;
    return count === 0 ? null : count > BADGE_MAX ? `${BADGE_MAX}+` : String(count);
  });
  protected readonly name = computed(() => {
    this.revision();
    const count = this.store.count();
    const key = count === null ? 'reminders.title' : count === 0 ? 'reminders.bellNone' : 'reminders.bell';
    return this.translate.instant(key, { count });
  });

  protected openSheet(): void {
    openReminderSheet(this.dialog);
  }
}
