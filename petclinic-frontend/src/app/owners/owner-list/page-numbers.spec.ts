import { pageNumbers } from './page-numbers';

describe('pageNumbers', () => {
  it('shows every page when there are few', () => {
    expect(pageNumbers(1, 1)).toEqual([1]);
    expect(pageNumbers(2, 4)).toEqual([1, 2, 3, 4]);
  });

  it('on the first page: neighbour, halfway to the end, last', () => {
    expect(pageNumbers(1, 100)).toEqual([1, 2, null, 50, null, 100]);
  });

  it('in the middle: first, halfway back, neighbours, halfway forward, last', () => {
    expect(pageNumbers(50, 100)).toEqual([1, null, 25, null, 49, 50, 51, null, 75, null, 100]);
  });

  it('on the last page', () => {
    expect(pageNumbers(100, 100)).toEqual([1, null, 50, null, 99, 100]);
  });

  it('marks even a single hidden page with a gap', () => {
    expect(pageNumbers(6, 7)).toEqual([1, null, 3, null, 5, 6, 7]);
  });
});
