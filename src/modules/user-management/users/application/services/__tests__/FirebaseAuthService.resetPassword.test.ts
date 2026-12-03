// Unit Tests - FirebaseAuthService.resetPassword

import { FirebaseAuthService } from '../FirebaseAuthService';

jest.mock('@/config/firebase', () => ({
  auth: {},
  db: {},
  functions: {}
}));

const mockSendPasswordResetEmail = jest.fn();
const mockVerifyCode = jest.fn();
const mockConfirmReset = jest.fn();
jest.mock('firebase/auth', () => ({
  sendPasswordResetEmail: (...args: any[]) => mockSendPasswordResetEmail(...args),
  verifyPasswordResetCode: (...args: any[]) => mockVerifyCode(...args),
  confirmPasswordReset: (...args: any[]) => mockConfirmReset(...args),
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

  it('verifyPasswordResetCode devolve o e-mail da conta', async () => {
    mockVerifyCode.mockResolvedValue('a@b.com');
    await expect(new FirebaseAuthService().verifyPasswordResetCode('code')).resolves.toBe('a@b.com');
    expect(mockVerifyCode).toHaveBeenCalledWith({}, 'code');
  });

  it('verifyPasswordResetCode traduz link expirado', async () => {
    mockVerifyCode.mockRejectedValue({ code: 'auth/expired-action-code' });
    await expect(new FirebaseAuthService().verifyPasswordResetCode('c')).rejects.toThrow('expirou');
  });

  it('confirmPasswordReset traduz senha fraca e link inválido', async () => {
    mockConfirmReset.mockRejectedValueOnce({ code: 'auth/weak-password' });
    await expect(new FirebaseAuthService().confirmPasswordReset('c', '1')).rejects.toThrow('muito fraca');
    mockConfirmReset.mockRejectedValueOnce({ code: 'auth/invalid-action-code' });
    await expect(new FirebaseAuthService().confirmPasswordReset('c', '123456')).rejects.toThrow('inválido');
    mockConfirmReset.mockResolvedValueOnce(undefined);
    await expect(new FirebaseAuthService().confirmPasswordReset('c', '123456')).resolves.toBeUndefined();
  });
});
