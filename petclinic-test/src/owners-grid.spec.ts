import {test, expect} from './support/trace-fixture';
import {OwnersPage} from './pages/OwnersPage';

// The grid keeps its state in the URL, so a trip to an owner and back lands on the same
// page, size and sort — the one behaviour no Karma test can show, since it needs the
// browser's history.
test.use({dbFixture: 'default'});

test('Back from an owner returns to the same sorted page', async ({page}) => {
  const owners = await OwnersPage.open(page);
  await owners.sortBy('City');
  await owners.sortBy('City');
  await owners.showRowsPerPage(5);
  await owners.nextPage();
  await expect(page).toHaveURL(/sort=city/);
  await expect(page).toHaveURL(/direction=desc/);
  await expect(page).toHaveURL(/size=5/);
  await expect(page).toHaveURL(/page=2/);
  await expect(owners.ownerNames).toHaveCount(5);
  const gridUrl = page.url();
  const listed = await owners.listedOwnerNames();

  await owners.openOwner(listed[0]);
  await page.goBack();

  await expect(page).toHaveURL(gridUrl);
  await expect.poll(() => owners.listedOwnerNames()).toEqual(listed);
});
