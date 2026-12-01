import { DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { UI_DIALOG_CONTEXT, UiDialog, UiDialogBody } from '@shared/ui-organisms';
import { ReminderList } from '../reminder-list/reminder-list';

@Component({
  selector: 'app-reminder-sheet',
  imports: [ReminderList, UiDialogBody],
  templateUrl: './reminder-sheet.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReminderSheet {
  protected readonly context = inject(UI_DIALOG_CONTEXT);
}

export function openReminderSheet(dialog: UiDialog): DialogRef<unknown, ReminderSheet> {
  return dialog.open<unknown, unknown, ReminderSheet>(ReminderSheet, {
    presentation: 'sheet',
    ariaModal: true,
    autoFocus: '[data-reminders-title]',
  });
}
