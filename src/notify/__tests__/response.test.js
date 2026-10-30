jest.mock('../engine', () => ({
  ...jest.requireActual('../engine'),
  handleAction: jest.fn(async () => {}),
  recordDeliveries: jest.fn(async () => {}),
}));
import { handleAction } from '../engine';
import { handleResponse } from '../index';

const response = (actionIdentifier, key) => ({ actionIdentifier, notification: { request: { content: { data: { key } } } } });

test('Done tapped (app killed → background task) completes the reminder', async () => {
  await handleResponse(response('done', 'rid:2026-10-30T08:00:00.000Z:2'));
  expect(handleAction).toHaveBeenCalledWith('done', 'rid:2026-10-30T08:00:00.000Z:2', expect.objectContaining({ zone: expect.any(String) }));
});

test('tapping plan-tomorrow opens quick add, not an action', async () => {
  handleAction.mockClear();
  const onOpenAdd = jest.fn();
  await handleResponse(response('expo.modules.notifications.actions.DEFAULT', 'plan:2026-10-30'), { onOpenAdd });
  expect(onOpenAdd).toHaveBeenCalled();
  expect(handleAction).not.toHaveBeenCalled();
});
