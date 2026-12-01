import { DIALOG_DATA } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { UiButton } from '@shared/ui-atoms';
import { UI_DIALOG_CONTEXT, UiDialog, UiDialogBody, UiDialogFooter, UiDialogHeader } from '@shared/ui-organisms';
import { Observable } from 'rxjs';

export type CopyMode = 'replace' | 'merge';

export interface CopyChoiceData {
  readonly month: string;
  readonly dirty: boolean;
}

@Component({
  selector: 'app-copy-choice',
  imports: [TranslatePipe, UiButton, UiDialogBody, UiDialogFooter, UiDialogHeader],
  templateUrl: './copy-choice.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CopyChoice {
  protected readonly data = inject<CopyChoiceData>(DIALOG_DATA);
  protected readonly context = inject(UI_DIALOG_CONTEXT);
}

export function openCopyChoice(dialog: UiDialog, data: CopyChoiceData): Observable<CopyMode | undefined> {
  return dialog.open<CopyMode, CopyChoiceData, CopyChoice>(CopyChoice, {
    data,
    size: 'sm',
  }).closed;
}
