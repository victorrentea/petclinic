import {expect, Locator, Page} from '@playwright/test';

export type VisitFormTitle = 'New Visit' | 'Edit Visit';

/** What the vet picker reads when no vet is chosen. */
export const NO_VET = '-- none --';

/**
 * The visit form, for one pet: the pet it is for, a date, a description, and the vet (or none).
 * "New Visit" behind a pet's Add Visit button, "Edit Visit" behind a visit's own.
 */
export class VisitForm {
  readonly heading: Locator;
  readonly date: Locator;
  readonly description: Locator;
  /** The vet picker: the design-system combo on New Visit, a plain select on Edit Visit. */
  readonly vet: Locator;
  /** The option the vet picker shows as chosen. */
  readonly chosenVet: Locator;
  readonly addVisitButton: Locator;
  readonly updateVisitButton: Locator;

  constructor(private readonly page: Page, title: VisitFormTitle = 'New Visit') {
    this.heading = page.getByRole('heading', {name: title});
    this.date = page.locator('input[name="date"]');
    this.description = page.locator('input#description');
    this.vet = page.locator('form#visit select#vet');
    this.chosenVet = this.vet.locator('option:checked');
    this.addVisitButton = page.locator('form#visit').getByRole('button', {name: 'Add Visit'});
    this.updateVisitButton = page.locator('form#visit').getByRole('button', {name: 'Update Visit'});
  }

  static async open(page: Page, petId: number): Promise<VisitForm> {
    await page.goto(`/pets/${petId}/visits/add`);
    return VisitForm.shown(page);
  }

  static async shown(page: Page, title: VisitFormTitle = 'New Visit'): Promise<VisitForm> {
    const form = new VisitForm(page, title);
    await expect(form.heading).toBeVisible({timeout: 10_000});
    return form;
  }

  /** The cell naming the pet the visit is booked for. */
  pet(name: string): Locator {
    return this.page.getByRole('cell', {name});
  }

  /** Leaves the description field, so the form validates what was typed. */
  async fill(date: string, description: string): Promise<void> {
    await this.date.fill(date);
    await this.description.fill(description);
    await this.description.press('Tab');
  }

  /** Picks a vet by full name, or `NO_VET` for none. */
  async chooseVet(name: string): Promise<void> {
    await this.vet.selectOption({label: name});
  }

  /** A validation message under a field. */
  error(message: string): Locator {
    return this.page.locator('.help-block', {hasText: message});
  }

  async submit(): Promise<void> {
    await this.addVisitButton.click();
  }

  /** Saves the Edit Visit form. */
  async update(): Promise<void> {
    await this.updateVisitButton.click();
  }
}
