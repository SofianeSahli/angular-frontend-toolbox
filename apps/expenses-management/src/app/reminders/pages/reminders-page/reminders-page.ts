import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { UiButton, UiIcon } from '@shared/ui-atoms';
import { UiPage } from '@shared/ui-templates';
import { ReminderList } from '../../parts/reminder-list/reminder-list';

@Component({
  selector: 'app-reminders-page',
  imports: [ReminderList, TranslatePipe, UiButton, UiIcon, UiPage],
  templateUrl: './reminders-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RemindersPage {
  private readonly location = inject(Location);
  private readonly router = inject(Router);
  private readonly openedInApp = (this.router.currentNavigation()?.id ?? 1) > 1;

  protected back(): void {
    if (this.openedInApp) this.location.back();
    else void this.router.navigateByUrl('/');
  }
}
