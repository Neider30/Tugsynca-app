import { AuthRepository } from "@/src/domain/repositories/AuthRepository";

export async function signInUseCase(
  authRepository: AuthRepository,
  email: string,
  password: string
): Promise<void> {
  await authRepository.signIn(email, password);
}
