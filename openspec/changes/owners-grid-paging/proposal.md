# Proposal: browse owners page by page

## Why

The Owners screen shows every owner at once. That works with today's 26 owners. By the end of 2027
we expect about 100,000, and then the screen would take a long time to open, and nobody can scroll
through 100,000 rows anyway. Issue #25 asks for the list to come in pages and to be sortable.

## What changes for the person using the screen

- The list shows one page at a time: 5, 10 or 20 owners, as the user chooses. The default is 10.
- Under the list, the user sees how many owners there are in total, and buttons to go to the next
  or the previous page.
- Clicking the **Name** or **City** header sorts by that column. A second click reverses the order.
  A third click goes back to the usual order: by name, A to Z.
- Name still reads "Kevin McCallister", but it sorts by last name, then by first name.
- **Address**, **Telephone** and **Pets** can't be sorted. Addresses and phone numbers are typed in
  many different ways, and a list of pets has no natural order, so a sort by any of them would look
  random.
- Capitals and accents don't break the order: "Édam" sits next to "Edam", not after "Z".
- Owners with the same name (we have seven Kevin McCallisters) always come in the same order, so
  moving between pages never shows the same owner twice or skips one.
- Searching for a last name, changing the sort or changing the number of rows per page takes the
  user back to page 1.
- The screen remembers where the user was. Open an owner, press Back, and you're on the same page
  with the same sort. Send the link to a colleague and they see the same list.
- If the page the user is on no longer exists, say because owners were deleted in the meantime,
  they land on the last page instead.

## What stays the same

- The search box still finds owners whose last name starts with the typed text, and capitals still
  matter: "potter" doesn't find "Potter".
- The table keeps its columns and its look.
- The chatbot looks owners up one at a time and isn't affected.

## Not part of this change

- Cleaning up how phone numbers and addresses are written.
- Pages for the other lists (vets, visits). They'll reuse this grid once it has proven itself.

## Still open, to try at the demo

- How to show and sort names: by first name, "McCallister, Kevin", or two separate columns. The
  options are listed in [the issue](https://github.com/victorrentea/petclinic/issues/25#issuecomment-7511696241).
- Whether a third click on a header should really go back to sorting by name.

## Capabilities

### New Capabilities
- `owner-listing`: browsing owners page by page, sorted and filtered.

### Modified Capabilities
None.

## Impact

The screen, the server and the database (it gets new indexes) change together and ship together.
The tech leads review the change because it alters how the screen and the server talk to each
other and adds a database migration. Engineering details are in `design.md`.
