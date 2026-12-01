import axios from 'axios';
import {test, expect} from './support/trace-fixture';
import {GENERATE_SEQUENCE_TAG} from './genseq/sequence-tag';
import {backendServerSpan, backendSpans, httpStatusOf, newTrace, sqlOf, Span} from './support/backend-trace';
import {OwnerPage} from './pages/OwnerPage';
import {VisitForm} from './pages/VisitForm';

// Issue #40, reproduced the way it was filed: Kevin McCallister's dog Axel, born 2024-05-10,
// booked in for year 9. The rule: a visit is dated between the pet's birth and one year from today.
//
// Two proofs, one per layer that must enforce it:
//  - the browser: the form flags the date and will not submit it;
//  - the backend, called directly (as anything but our own form could): it answers 400, and its
//    OpenTelemetry trace shows the refusal happened BEFORE any row was written — no INSERT INTO
//    visits among its spans. A control booking with a valid date must show that INSERT, so the
//    absence above cannot be an empty or missing trace passing for good behaviour.

const API = process.env.API_BASE_URL || 'http://localhost:8080/api';
const AXEL_BORN = '2024-05-10';
const YEAR_9 = '0009/07/20';                     // typed exactly as in the issue
const TINSEL = 'ate the Christmas tinsel; kept under observation';

interface Axel {
  ownerId: number;
  petId: number;
}

async function kevinWithHisDogAxel(): Promise<Axel> {
  const {data: types} = await axios.get(`${API}/pettypes`);
  const dog = types.find((t: any) => t.name === 'dog');
  const owner = await axios.post(`${API}/owners`, {firstName: 'Kevin', lastName: 'McCallister',
    address: '671 Lincoln Ave', city: 'Winnetka', telephone: '0712345678'});
  const ownerId = Number(String(owner.headers.location).split('/').pop());
  const pet = await axios.post(`${API}/owners/${ownerId}/pets`,
    {name: `Axel ${Date.now()}`, birthDate: AXEL_BORN, type: dog});
  return {ownerId, petId: Number(String(pet.headers.location).split('/').pop())};
}

function isoDaysFromToday(years: number, days: number): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() + years);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

const insertsIntoVisits = (spans: Span[]) => spans.filter(s => /insert\s+into\s+visits/i.test(sqlOf(s)));

test.describe('#40 a visit is dated between the pet\'s birth and one year from today', () => {

  test('the New Visit form flags a date outside that range and will not submit it',
    {tag: [GENERATE_SEQUENCE_TAG]},
    async ({page}) => {
      const axel = await kevinWithHisDogAxel();
      const form = await VisitForm.open(page, axel.petId);

      await form.fill(YEAR_9, TINSEL);
      await expect(form.error(`Date cannot be before the pet's birth date (${AXEL_BORN})`)).toBeVisible();
      await expect(form.addVisitButton).toBeDisabled();

      await form.fill(isoDaysFromToday(1, 1), TINSEL);
      await expect(form.error('Date cannot be more than a year ahead')).toBeVisible();
      await expect(form.addVisitButton).toBeDisabled();

      await form.fill(AXEL_BORN, TINSEL);
      await expect(form.addVisitButton).toBeEnabled();
      await form.submit();
      await OwnerPage.shown(page, axel.ownerId);
      await expect(page.getByText(TINSEL)).toBeVisible();
    });

  test('the backend refuses year 9 with a 400, and its trace shows no INSERT ran', async () => {
    const axel = await kevinWithHisDogAxel();
    const bookingUrl = `${API}/owners/${axel.ownerId}/pets/${axel.petId}/visits`;

    const refused = newTrace();
    const res = await axios.post(bookingUrl, {date: '0009-07-20', description: TINSEL},
      {headers: refused.headers, validateStatus: () => true});
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.data)).toContain(`before the pet's birth date (${AXEL_BORN})`);

    const refusedSpans = await backendSpans(refused.traceId);
    expect(httpStatusOf(backendServerSpan(refusedSpans))).toBe(400);
    expect(insertsIntoVisits(refusedSpans)).toEqual([]);

    // Control: the same call with a valid date — the trace DOES show the INSERT.
    const accepted = newTrace();
    const ok = await axios.post(bookingUrl, {date: AXEL_BORN, description: 'first check-up'},
      {headers: accepted.headers});
    expect(ok.status).toBe(201);
    const acceptedSpans = await backendSpans(accepted.traceId);
    expect(httpStatusOf(backendServerSpan(acceptedSpans))).toBe(201);
    expect(insertsIntoVisits(acceptedSpans)).toHaveLength(1);

    const {data: visits} = await axios.get(`${API}/visits`);
    const axelsVisits = visits.filter((v: any) => v.petId === axel.petId).map((v: any) => v.date);
    expect(axelsVisits).toEqual([AXEL_BORN]);
  });
});
