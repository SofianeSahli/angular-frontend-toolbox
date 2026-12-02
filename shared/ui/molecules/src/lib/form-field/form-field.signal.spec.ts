import { Component, signal } from '@angular/core';
import { FormField, form, minLength, required } from '@angular/forms/signals';
import { UiInput } from '@shared/ui-atoms';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { UiCodeInput } from '../code-input/code-input';
import { UiFormField } from './form-field';

@Component({
  imports: [UiFormField, UiInput, FormField],
  template: '<ui-form-field label="Nom"><input uiInput [formField]="fields.name" /></ui-form-field>',
})
class NameHost {
  readonly fields = form(signal({ name: '' }), (path) => {
    required(path.name);
    minLength(path.name, 4);
  });
}

@Component({
  imports: [UiCodeInput, FormField],
  template: '<ui-code-input ariaLabel="Code" [formField]="fields.code" />',
})
class CodeHost {
  readonly fields = form(signal({ code: '' }), (path) => required(path.code));
}

describe('ui-form-field with a Signal Forms field', () => {
  async function renderField() {
    const view = await render(NameHost);
    return { view, fields: view.fixture.componentInstance.fields, control: screen.getByRole('textbox', { name: 'Nom' }) };
  }

  it('shows the error once the field is left', async () => {
    const { control, view } = await renderField();
    expect(control.getAttribute('aria-invalid')).toBeNull();
    await userEvent.click(control);
    await userEvent.tab();
    view.fixture.detectChanges();
    expect(control.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText('Ce champ est obligatoire.')).toBeTruthy();
  });

  it('shows the error when marked touched by code, with the required length', async () => {
    const { fields, view } = await renderField();
    fields.name().value.set('ab');
    fields.name().markAsTouched();
    view.fixture.detectChanges();
    expect(screen.getByText('4 caractères minimum.')).toBeTruthy();
  });
});

describe('ui-code-input with a Signal Forms field', () => {
  it('shows the invalid style once touched', async () => {
    const { container, fixture } = await render(CodeHost);
    const host = container.querySelector('ui-code-input') as HTMLElement;
    expect(host.classList).not.toContain('ui-code-input--invalid');
    fixture.componentInstance.fields.code().markAsTouched();
    fixture.detectChanges();
    expect(host.classList).toContain('ui-code-input--invalid');
  });
});
