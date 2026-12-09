import {test, expect} from './support/trace-fixture';
import {VisitForm} from './pages/VisitForm';
import {ApiClient} from './support/api-client';

// Issue #40: a visit is dated between the pet's birth and one year from today,
// on the form (the date is refused, Add Visit stays disabled) and on the API (400).

const AXEL_BORN = '2024-05-10';
const TINSEL = 'ate the Christmas tinsel; kept under observation';
const api = new ApiClient();

function oneYearAndADayFromToday(): string {
  const date = new Date();
  date.setFullYear(date.getFullYear() + 1);
  date.setDate(date.getDate() + 1);
  return date.toISOString().slice(0, 10).replace(/-/g, '/');
}

test('the visit form refuses a date before the pet was born', async ({page}) => {
  const {petId} = await api.ownerWithDog('Axel', AXEL_BORN);

  const form = await VisitForm.open(page, petId);
  await form.fill('0009/07/20', TINSEL);

  await expect(form.error(`The visit can't be before the pet was born (${AXEL_BORN})`)).toBeVisible();
  await expect(form.addVisitButton).toBeDisabled();
});

test('the visit form refuses a date more than one year ahead', async ({page}) => {
  const {petId} = await api.ownerWithDog('Axel', AXEL_BORN);

  const form = await VisitForm.open(page, petId);
  await form.fill(oneYearAndADayFromToday(), TINSEL);

  await expect(form.error("The visit can't be more than one year ahead")).toBeVisible();
  await expect(form.addVisitButton).toBeDisabled();
});

test('the API refuses a visit before the pet was born', async () => {
  const {ownerId, petId} = await api.ownerWithDog('Axel', AXEL_BORN);

  expect(await api.bookVisit(ownerId, petId, '0009-07-20', TINSEL)).toBe(400);
});
