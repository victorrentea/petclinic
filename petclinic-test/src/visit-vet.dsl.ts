import {expect, Page} from '@playwright/test';
import {OwnerPage} from './pages/OwnerPage';
import {NO_VET, VisitForm} from './pages/VisitForm';
import {VisitsPage} from './pages/VisitsPage';
import {
  click_add_visit_for_first_pet,
  expect_back_on_owner_detail_page,
  fill_visit_date_and_unique_description,
  open_owner_detail_page,
  submit_visit_form,
} from './add-visit.dsl';

// The sentences of visit-vet.spec.ts. Booking a visit is the flow add-visit.spec.ts already
// walks, so its sentences are reused as they are; the ones below are about the vet.
export {
  an_owner_with_at_least_one_pet_exists,
  click_add_visit_for_first_pet,
  expect_back_on_owner_detail_page,
  fill_visit_date_and_unique_description,
  open_owner_detail_page,
  submit_visit_form,
} from './add-visit.dsl';

/** How a visit without a vet reads, wherever it is listed. */
const NONE = 'none';

export async function choose_vet(page: Page, vet: string): Promise<void> {
  await new VisitForm(page).chooseVet(vet);
}

export async function choose_no_vet(page: Page): Promise<void> {
  await new VisitForm(page).chooseVet(NO_VET);
}

export async function expect_vet_chosen_in_form(page: Page, vet: string): Promise<void> {
  await expect(new VisitForm(page).chosenVet).toHaveText(vet);
}

export async function expect_no_vet_chosen_in_form(page: Page): Promise<void> {
  await expect(new VisitForm(page).chosenVet).toHaveText(NO_VET);
}

/** The setup of the edit scenarios, through the same form a user books with. Returns the description. */
export async function a_visit_booked_with_vet(page: Page, ownerId: number, date: string, vet: string): Promise<string> {
  await open_owner_detail_page(page, ownerId);
  await click_add_visit_for_first_pet(page);
  const description = await fill_visit_date_and_unique_description(page, date);
  await choose_vet(page, vet);
  await submit_visit_form(page);
  await expect_back_on_owner_detail_page(page, ownerId);
  return description;
}

export async function click_edit_visit(page: Page, date: string, description: string): Promise<void> {
  const form = await new OwnerPage(page).pet(0).editVisit(date, description);
  // The form renders empty and is filled when the visit arrives: a vet picked before that
  // is overwritten by the load.
  await expect(form.description).toHaveValue(description, {timeout: 10_000});
}

export async function submit_visit_update(page: Page): Promise<void> {
  await new VisitForm(page).update();
}

export async function reload_page(page: Page): Promise<void> {
  await page.reload();
  await OwnerPage.shown(page);
}

export async function open_all_visits_screen(page: Page): Promise<void> {
  await new VisitsPage(page).openFromMenu();
}

export async function expect_owner_page_shows_vet_of_visit(
  page: Page, date: string, description: string, vet: string,
): Promise<void> {
  const pet = new OwnerPage(page).pet(0);
  await expect(pet.visitsColumn('Vet')).toBeVisible({timeout: 10_000});
  await expect(pet.vetOfVisit(date, description)).toHaveText(vet);
}

export async function expect_owner_page_shows_no_vet_for_visit(
  page: Page, date: string, description: string,
): Promise<void> {
  await expect_owner_page_shows_vet_of_visit(page, date, description, NONE);
}

export async function expect_all_visits_screen_shows_vet_of_visit(
  page: Page, description: string, vet: string,
): Promise<void> {
  const visits = new VisitsPage(page);
  await expect(visits.column('Vet')).toBeVisible({timeout: 10_000});
  await expect(visits.vetOfVisit(description)).toHaveText(vet);
}

export async function expect_all_visits_screen_shows_no_vet_for_visit(page: Page, description: string): Promise<void> {
  await expect_all_visits_screen_shows_vet_of_visit(page, description, NONE);
}
