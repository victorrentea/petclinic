import {test} from './support/trace-fixture';
import {GENERATE_SEQUENCE_TAG} from './genseq/sequence-tag';
import {narrate} from './genseq/steps';
import * as sentences from './visit-vet.dsl';

const {
  a_visit_booked_with_vet,
  an_owner_with_at_least_one_pet_exists,
  choose_no_vet,
  choose_vet,
  click_add_visit_for_first_pet,
  click_edit_visit,
  expect_all_visits_screen_shows_no_vet_for_visit,
  expect_all_visits_screen_shows_vet_of_visit,
  expect_back_on_owner_detail_page,
  expect_no_vet_chosen_in_form,
  expect_owner_page_shows_no_vet_for_visit,
  expect_owner_page_shows_vet_of_visit,
  expect_vet_chosen_in_form,
  fill_visit_date_and_unique_description,
  open_all_visits_screen,
  open_owner_detail_page,
  reload_page,
  submit_visit_form,
  submit_visit_update,
} = narrate(sentences);

// A visit and its vet (#37), walked through the browser: booking with a vet and with none,
// then changing the vet and clearing it on Edit Visit. Each outcome is read where a visit
// is listed with its details: the owner's page and the all-visits screen.
//
// The Default dataset has the owner, the pet and the vets, and no visit with a vet: every
// scenario books its own.
test.use({dbFixture: 'default'});

const VISIT_DATE = '2026-05-12';
const JAMES = 'James Carter';
const HELEN = 'Helen Leary';

test('Book a visit with a vet: the vet is named on the owner page and on the all-visits screen',
  {tag: [GENERATE_SEQUENCE_TAG]},
  async ({page}) => {
    const {ownerId} = await an_owner_with_at_least_one_pet_exists();

    await open_owner_detail_page(page, ownerId);
    await click_add_visit_for_first_pet(page);
    const description = await fill_visit_date_and_unique_description(page, VISIT_DATE);
    await choose_vet(page, JAMES);
    await submit_visit_form(page);

    await expect_back_on_owner_detail_page(page, ownerId);
    await expect_owner_page_shows_vet_of_visit(page, VISIT_DATE, description, JAMES);
    await open_all_visits_screen(page);
    await expect_all_visits_screen_shows_vet_of_visit(page, description, JAMES);
  });

test('Book a visit without a vet: it reads "none" on the owner page and on the all-visits screen',
  async ({page}) => {
    const {ownerId} = await an_owner_with_at_least_one_pet_exists();

    await open_owner_detail_page(page, ownerId);
    await click_add_visit_for_first_pet(page);
    const description = await fill_visit_date_and_unique_description(page, VISIT_DATE);
    await expect_no_vet_chosen_in_form(page);
    await submit_visit_form(page);

    await expect_back_on_owner_detail_page(page, ownerId);
    await expect_owner_page_shows_no_vet_for_visit(page, VISIT_DATE, description);
    await open_all_visits_screen(page);
    await expect_all_visits_screen_shows_no_vet_for_visit(page, description);
  });

test('Edit a visit to change its vet: the new vet is named on the owner page and on the all-visits screen',
  async ({page}) => {
    const {ownerId} = await an_owner_with_at_least_one_pet_exists();
    const description = await a_visit_booked_with_vet(page, ownerId, VISIT_DATE, JAMES);

    await click_edit_visit(page, VISIT_DATE, description);
    await expect_vet_chosen_in_form(page, JAMES);
    await choose_vet(page, HELEN);
    await submit_visit_update(page);

    await expect_back_on_owner_detail_page(page, ownerId);
    await expect_owner_page_shows_vet_of_visit(page, VISIT_DATE, description, HELEN);
    await open_all_visits_screen(page);
    await expect_all_visits_screen_shows_vet_of_visit(page, description, HELEN);
  });

test('Edit a visit to clear its vet: it reads "none", and still does after a reload',
  async ({page}) => {
    const {ownerId} = await an_owner_with_at_least_one_pet_exists();
    const description = await a_visit_booked_with_vet(page, ownerId, VISIT_DATE, JAMES);

    await click_edit_visit(page, VISIT_DATE, description);
    await expect_vet_chosen_in_form(page, JAMES);
    await choose_no_vet(page);
    await submit_visit_update(page);

    await expect_back_on_owner_detail_page(page, ownerId);
    await expect_owner_page_shows_no_vet_for_visit(page, VISIT_DATE, description);
    await reload_page(page);
    await expect_owner_page_shows_no_vet_for_visit(page, VISIT_DATE, description);
    await open_all_visits_screen(page);
    await expect_all_visits_screen_shows_no_vet_for_visit(page, description);
    // And the form a second edit starts from agrees: no vet to preselect.
    await open_owner_detail_page(page, ownerId);
    await click_edit_visit(page, VISIT_DATE, description);
    await expect_no_vet_chosen_in_form(page);
  });
