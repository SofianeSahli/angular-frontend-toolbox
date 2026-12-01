import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { UiDialog } from '@shared/ui-organisms';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import fr from '../../../../../public/i18n/fr.json';
import { RemindersStore } from '../../data/reminders.store';
import { ReminderSheet } from '../reminder-sheet/reminder-sheet';
import { ReminderBell } from './reminder-bell';

@Component({ template: '' })
class Blank {}

async function renderBell(count: number | null, url = '/') {
  const store = { count: signal(count) };
  const dialog = { open: vi.fn() };
  const view = await render(ReminderBell, {
    providers: [
      provideRouter([{ path: '**', component: Blank }]),
      provideTranslateService({ lang: 'fr' }),
      { provide: RemindersStore, useValue: store },
      { provide: UiDialog, useValue: dialog },
    ],
  });
  TestBed.inject(TranslateService).setTranslation('fr', fr);
  await TestBed.inject(Router).navigateByUrl(url);
  view.detectChanges();
  return { ...view, store, dialog };
}

const badge = () => document.querySelector('.bell__badge')?.textContent;

describe('ReminderBell (spec 010 REQ-1.1–1.4)', () => {
  it('shows the number to confirm, « 9+ » above nine and nothing at zero', async () => {
    const view = await renderBell(3);
    expect(screen.getByRole('link', { name: 'Rappels : 3 à confirmer' }).getAttribute('href')).toBe('/rappels');
    expect(badge()).toBe('3');
    view.store.count.set(12);
    view.detectChanges();
    expect(badge()).toBe('9+');
    view.store.count.set(0);
    view.detectChanges();
    expect(screen.getByRole('link', { name: 'Rappels : rien à confirmer' })).toBeTruthy();
    expect(badge()).toBeUndefined();
  });

  it('opens a modal bottom sheet on the budget page', async () => {
    const { dialog } = await renderBell(1, '/budget?mois=2026-11');
    await userEvent.click(screen.getByRole('button', { name: 'Rappels : 1 à confirmer' }));
    expect(dialog.open).toHaveBeenCalledWith(
      ReminderSheet,
      expect.objectContaining({
        presentation: 'sheet',
        ariaModal: true,
        autoFocus: '[data-reminders-title]',
      })
    );
  });
});
