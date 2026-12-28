import {
  type PasskeyEvent,
  type PasskeyStatus,
  transitionPasskeyStatus,
} from './passkey-status-machine';

describe('passkey status machine', () => {
  it('starts verifying from prompt or error, but not while already verifying', () => {
    expect(transitionPasskeyStatus('prompt', 'SUBMIT')).toBe('verifying');
    expect(transitionPasskeyStatus('error', 'SUBMIT')).toBe('verifying');
    expect(transitionPasskeyStatus('verifying', 'SUBMIT')).toBe('verifying');
  });

  it('fails only while verifying', () => {
    expect(transitionPasskeyStatus('verifying', 'VERIFY_FAILED')).toBe('error');
    expect(transitionPasskeyStatus('prompt', 'VERIFY_FAILED')).toBe('prompt');
    expect(transitionPasskeyStatus('error', 'VERIFY_FAILED')).toBe('error');
  });

  it('resets to prompt on close from any status', () => {
    const statuses: PasskeyStatus[] = ['prompt', 'verifying', 'error'];
    for (const status of statuses) {
      expect(transitionPasskeyStatus(status, 'CLOSE')).toBe('prompt');
    }
  });

  it('accepts every event from every status', () => {
    const statuses: PasskeyStatus[] = ['prompt', 'verifying', 'error'];
    const events: PasskeyEvent[] = ['SUBMIT', 'VERIFY_FAILED', 'CLOSE'];

    for (const status of statuses) {
      for (const event of events) {
        expect(() => transitionPasskeyStatus(status, event)).not.toThrow();
      }
    }
  });
});
