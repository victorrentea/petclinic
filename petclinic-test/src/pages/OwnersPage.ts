import {expect, Locator, Page} from '@playwright/test';
import {OwnerPage} from './OwnerPage';

/** /owners: the search form, the table of the owners it found, and the page buttons under it. */
export class OwnersPage {
  readonly heading: Locator;
  readonly lastNameSearch: Locator;
  readonly findOwnerButton: Locator;
  readonly addOwnerButton: Locator;
  /** One cell per owner listed, reading "First Last". */
  readonly ownerNames: Locator;
  readonly cities: Locator;
  readonly noOwnersFound: Locator;
  readonly paginator: Locator;
  readonly nextPageButton: Locator;
  readonly pageSizeSelect: Locator;
  /** ‹, the numbered page buttons with their "…" gaps, and › */
  readonly pageLinks: Locator;
  /** The button of the page shown, reading its 1-based number. */
  readonly currentPage: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', {name: 'Owners', exact: true});
    this.lastNameSearch = page.locator('#search-owner-form #lastName');
    this.findOwnerButton = page.getByRole('button', {name: 'Find Owner'});
    this.addOwnerButton = page.getByRole('button', {name: 'Add Owner'});
    this.ownerNames = page.locator('#ownersTable td.ownerFullName');
    this.cities = page.locator('#ownersTable td.ownerCity');
    this.noOwnersFound = page.getByText('No owners found');
    this.paginator = page.locator('mat-paginator');
    this.pageSizeSelect = this.paginator.locator('mat-select');
    this.pageLinks = page.getByRole('navigation', {name: 'Pages'});
    this.currentPage = this.pageLinks.locator('[aria-current="page"]');
    this.nextPageButton = this.pageLinks.getByRole('button', {name: 'Next page'});
  }

  static async open(page: Page, query = ''): Promise<OwnersPage> {
    await page.goto('/owners' + query);
    return OwnersPage.shown(page);
  }

  /** The page a flow lands on, e.g. after a new owner is saved. */
  static async shown(page: Page): Promise<OwnersPage> {
    await expect(page).toHaveURL(/\/owners(\?.*)?$/);
    const owners = new OwnersPage(page);
    await expect(owners.heading).toBeVisible({timeout: 10_000});
    return owners;
  }

  async searchByLastName(lastName: string): Promise<void> {
    await this.lastNameSearch.fill(lastName);
    await this.findOwnerButton.click();
  }

  async listedOwnerNames(): Promise<string[]> {
    return (await this.ownerNames.allTextContents()).map((t) => t.trim().replace(/\s+/g, ' ')).filter(Boolean);
  }

  async listedCities(): Promise<string[]> {
    return (await this.cities.allTextContents()).map((t) => t.trim());
  }

  /** Clicks a column header: Name, Address, City, Telephone or Pets. */
  async clickHeader(column: string): Promise<void> {
    await this.page.locator('#ownersTable th').filter({hasText: new RegExp(`^\\s*${column}\\s*$`)}).click();
  }

  async showRowsPerPage(size: number): Promise<void> {
    await this.pageSizeSelect.click();
    await this.page.getByRole('option', {name: String(size), exact: true}).click();
  }

  async goToPage(number: number): Promise<void> {
    await this.pageLinks.getByRole('button', {name: String(number), exact: true}).click();
  }

  /** "1 … 4 5 6 … 9", as the buttons read. */
  async pageLinksText(): Promise<string> {
    return (await this.pageLinks.locator('.owners-page-numbers').innerText()).trim().replace(/\s+/g, ' ');
  }

  async nextPage(): Promise<void> {
    await this.nextPageButton.click();
  }

  async openOwner(fullName: string): Promise<OwnerPage> {
    await this.ownerNames.getByRole('link', {name: fullName}).click();
    return OwnerPage.shown(this.page);
  }
}
