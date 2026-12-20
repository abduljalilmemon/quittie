import { render, screen } from '@testing-library/react-native';

import Home from '../src/app/index';

const fetchMock = jest.fn();

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = 'http://api.test';
  globalThis.fetch = fetchMock;
  fetchMock.mockReset();
});

test('placeholder screen shows the backend health status', async () => {
  fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ status: 'ok' }) });
  await render(<Home />);
  expect(screen.getByText('Quittie: Split the bill. Stay quitt.')).toBeTruthy();
  expect(await screen.findByText('Backend: ok')).toBeTruthy();
  expect(fetchMock).toHaveBeenCalledWith('http://api.test/health', expect.anything());
});

test('shows error when the backend is unreachable', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
  await render(<Home />);
  expect(await screen.findByText('Backend: error')).toBeTruthy();
});
