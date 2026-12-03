# Proposal: page through the owners list

![The Owners screen after this change](owners-grid.svg)

## Why

The Owners screen shows every owner in the clinic on one long, unordered page. That works
for the few dozen owners we have today, but the product owner expects ~100,000 owners within
a year (today: 2026-12-02). At that size the screen would take many seconds to open, and
nobody could find anyone by scrolling. (Issue #25; the decisions behind this proposal are in
`Q&A.md`.)

## What Changes

1. **Sort by name or by city.** Click the Name or City header to sort; click again to
   reverse. Name sorts by first name, then last name. Accented names sort where a reader
   expects them: Łukasz between Lady and Tom, not after Wendy. Address, Telephone and Pets
   don't sort: addresses and phone numbers are typed in many formats ("221B Baker Street"
   next to "Boltzmanngasse 5", "+44…" next to "(0044)…"), so their order would mean nothing.
2. **One page at a time.** The screen shows 10 owners at first, and you can switch to 5 or
   20. Under the list it says where you are, like "1 – 10 of 100,000", with arrows to go to
   the next or previous page.
3. **Searching starts over.** A new search, a new sort or a new page size always goes back
   to the first page of the result.
4. **The address bar remembers.** Refreshing the browser, pressing Back or sending someone
   the link opens the very same page, sorted the same way.
5. **No dead ends.** When a search finds nobody, the screen says "No owners found", and
   "Add Owner" is still there.

What stays the same: searching by last name works exactly as today. It looks at the start
of the name, and capitals matter ("Pot" finds Potter, "pot" does not). A search that ignores
capitals would be a separate request.

## Capabilities

### New Capabilities
- `owner-directory`: finding owners among many: searching, sorting and paging through them.

### Modified Capabilities
<!-- none -->

## Impact

- **People using the clinic app**: a faster Owners screen that stays fast as the clinic
  grows; nothing to learn beyond the arrows and the column headers.
- **Other screens and the chatbot**: unaffected.
- **The engineering team**: one change to how the Owners screen gets its data; the details
  are in `design.md`.
