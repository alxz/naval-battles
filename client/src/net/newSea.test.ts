import { afterEach, describe, expect, it, vi } from 'vitest';
import { askNewSea } from './newSea';

afterEach(() => vi.unstubAllGlobals());

describe('NET-3: NEW SEA', () => {
  it('tells a captain who is not the owner that the host refused', async () => {
    const refused = vi.fn();
    const answer = vi.fn().mockResolvedValue({ status: 403 });
    vi.stubGlobal('fetch', answer);
    await askNewSea('http://host:4200', refused);
    expect(answer).toHaveBeenCalledWith('http://host:4200/new', { method: 'POST' });
    expect(refused).toHaveBeenCalledTimes(1);
  });
  it('says nothing when the host obeys or is gone', async () => {
    const refused = vi.fn();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({ status: 200 }).mockRejectedValueOnce(new Error('gone')));
    await askNewSea('', refused);
    await askNewSea('', refused);
    expect(refused).not.toHaveBeenCalled();
  });
});
