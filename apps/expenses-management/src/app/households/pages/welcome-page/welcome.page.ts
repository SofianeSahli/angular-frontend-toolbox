import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { UiButton, UiSkeleton } from '@shared/ui-atoms';
import { UiAlert, UiOptionCard, UiOptionCards } from '@shared/ui-molecules';
import { UiToast } from '@shared/ui-organisms';
import { UiFlowLayout } from '@shared/ui-templates';
import { BooksStore } from '../../data/books.store';
import { HouseholdStore } from '../../data/household.store';
import { InvitationsStore } from '../../data/invitations.store';
import { InvitationAnswer, ReceivedInvitationCard } from '../../parts/received-invitation-card/received-invitation-card';
import { householdsMessage } from '../../support/server-errors';

type Choice = 'household' | 'personal';
type WelcomeState = 'A' | 'B' | 'C';

@Component({
  selector: 'app-welcome-page',
  imports: [FormField, ReactiveFormsModule, RouterLink, TranslatePipe, UiButton, UiSkeleton, UiAlert, UiOptionCards, UiFlowLayout, ReceivedInvitationCard],
  templateUrl: './welcome.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WelcomePage implements OnInit {
  protected readonly books = inject(BooksStore);
  protected readonly household = inject(HouseholdStore);
  protected readonly invitations = inject(InvitationsStore);
  private readonly router = inject(Router);
  private readonly toast = inject(UiToast);
  private readonly translate = inject(TranslateService);

  private readonly model = signal<{ choice: Choice }>({ choice: 'household' });
  protected readonly formGroup = form(this.model);
  protected readonly ready = signal(false);
  protected readonly busyId = signal<string | null>(null);
  protected readonly busyAnswer = signal<InvitationAnswer | null>(null);
  protected readonly message = signal<string | null>(null);

  protected readonly loading = computed(() => !this.ready() || this.books.status() === 'loading' || this.invitations.loading());
  protected readonly state = computed<WelcomeState>(() => {
    if (this.household.isOwner()) return 'B';
    return this.household.isMember() ? 'C' : 'A';
  });
  protected readonly options = computed<readonly UiOptionCard<Choice>[]>(() => [
    {
      value: 'household',
      title: this.translate.instant('households.welcome.household.title'),
      description: this.translate.instant('households.welcome.household.description'),
    },
    {
      value: 'personal',
      title: this.translate.instant('households.welcome.personal.title'),
      description: this.translate.instant('households.welcome.personal.description'),
    },
  ]);

  async ngOnInit(): Promise<void> {
    await this.books.load();
    await this.invitations.load();
    this.ready.set(true);
  }

  protected next(): void {
    void this.router.navigateByUrl(this.model().choice === 'household' ? '/foyer/nouveau' : '/carnets/nouveau');
  }

  protected leave(): void {
    void this.router.navigateByUrl('/');
  }

  protected async answer(id: string, answer: InvitationAnswer): Promise<void> {
    if (this.busyId() !== null) return;
    this.busyId.set(id);
    this.busyAnswer.set(answer);
    this.message.set(null);
    const result = answer === 'accept' ? await this.invitations.accept(id) : await this.invitations.decline(id);
    this.busyId.set(null);
    this.busyAnswer.set(null);
    if (result.outcome === 'error') {
      this.message.set(householdsMessage(this.translate, result.error));
      return;
    }
    if (answer === 'decline') {
      this.toast.show({ message: this.translate.instant('households.invitation.declined') });
      return;
    }
    const householdBook = this.books.householdBook();
    if (householdBook !== null) {
      this.books.select(householdBook.id);
      await this.router.navigateByUrl('/');
    }
  }
}
