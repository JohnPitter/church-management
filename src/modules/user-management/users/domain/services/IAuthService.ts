// Auth Service Interface
import { User } from '../entities/User';

export interface AuthCredentials {
  email: string;
  password: string;
}

export interface IAuthService {
  signIn(credentials: AuthCredentials): Promise<User>;
  signInWithGoogle(): Promise<User>;
  signOut(): Promise<void>;
  getCurrentUser(): Promise<User | null>;
  register(email: string, password: string, displayName: string): Promise<User>;
  resetPassword(email: string): Promise<void>;
  /** Valida o código (oobCode) do e-mail de redefinição e devolve o e-mail da conta. */
  verifyPasswordResetCode(oobCode: string): Promise<string>;
  /** Define a nova senha usando o código (oobCode) do e-mail de redefinição. */
  confirmPasswordReset(oobCode: string, newPassword: string): Promise<void>;
  updatePassword(currentPassword: string, newPassword: string): Promise<void>;
  /** Permanently deletes the signed-in user's own account (server-side) and signs out. */
  deleteAccount(): Promise<void>;
}
