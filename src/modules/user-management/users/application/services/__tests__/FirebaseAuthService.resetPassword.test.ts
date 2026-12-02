// Unit Tests - FirebaseAuthService.resetPassword

import { FirebaseAuthService } from '../FirebaseAuthService';

jest.mock('@/config/firebase', () => ({
  auth: {},
  db: {},
  functions: {}
}));

const mockSendPasswordResetEmail = jest.fn();
jest.mock('firebase/auth', () => ({
  sendPasswordResetEmail: (...args: any[]) => mockSendPasswordResetEmail(...args),
  GoogleAuthProvider: function () {},
  EmailAuthProvider: { credential: () => ({}) }
}));

jest.mock('firebase/firestore', () => ({
  doc: () => 'doc',
  Timestamp: { fromDate: (d: Date) => d }
}));

jest.mock('firebase/functions', () => ({
  httpsCallable: () => () => Promise.resolve()
}));

describe('FirebaseAuthService.resetPassword', () => {
  beforeEach(() => {
    mockSendPasswordResetEmail.mockResolvedValue(undefined);
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('resolve normalmente quando o envio funciona', async () => {
    await expect(new FirebaseAuthService().resetPassword(' a@b.com ')).resolves.toBeUndefined();
    expect(mockSendPasswordResetEmail).toHaveBeenCalledWith({}, 'a@b.com');
  });

  it('engole auth/user-not-found (não revela se a conta existe)', async () => {
    mockSendPasswordResetEmail.mockRejectedValue({ code: 'auth/user-not-found' });
    await expect(new FirebaseAuthService().resetPassword('x@y.com')).resolves.toBeUndefined();
  });

  it('traduz auth/invalid-email para PT', async () => {
    mockSendPasswordResetEmail.mockRejectedValue({ code: 'auth/invalid-email' });
    await expect(new FirebaseAuthService().resetPassword('x')).rejects.toThrow('E-mail inválido');
  });
});
