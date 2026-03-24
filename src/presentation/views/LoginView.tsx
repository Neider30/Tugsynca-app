"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogIn,
  Mail,
  Ship,
  UserPlus,
  UserRound,
} from "lucide-react";
import { FirebaseAuthRepository } from "@/src/infrastructure/repositories/FirebaseAuthRepository";
import { handleEnterToNextField } from "@/src/presentation/utils/handleEnterToNextField";
import { FriendlySelect } from "../components/forms/FriendlySelect";
import "@/src/shared/i18n";

const authRepository = new FirebaseAuthRepository();
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type AuthMode = "login" | "register";
type RegisterRole = "admin" | "capitan" | "operario" | "OfficeGPCTugs";

type FieldName =
  | "fullName"
  | "email"
  | "password"
  | "confirmPassword";

export function LoginView() {
  const [mode, setMode] = useState<AuthMode>("login");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<RegisterRole>("capitan");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [touched, setTouched] = useState<Record<FieldName, boolean>>({
    fullName: false,
    email: false,
    password: false,
    confirmPassword: false,
  });

  function validateLogin(): string | null {
    if (!emailRegex.test(email)) {
      return "Correo electrónico inválido";
    }

    if (!password) {
      return "Ingresa tu contraseña";
    }

    return null;
  }

  function validateRegister(): string | null {
    if (!fullName.trim()) {
      return "Por favor ingresa tu nombre completo";
    }

    if (!emailRegex.test(email)) {
      return "Correo electrónico inválido";
    }

    if (password.length < 6) {
      return "Mínimo 6 caracteres";
    }

    if (password !== confirmPassword) {
      return "Las contraseñas no coinciden";
    }

    return null;
  }

  function setFieldTouched(field: FieldName) {
    setTouched((prev) => ({ ...prev, [field]: true }));
  }

  function fieldError(field: FieldName): string | null {
    if (field === "fullName") {
      return !fullName.trim() ? "Ingresa tu nombre completo" : null;
    }

    if (field === "email") {
      if (!email.trim()) {
        return "Ingresa tu correo electrónico";
      }
      return emailRegex.test(email) ? null : "Formato de correo inválido";
    }

    if (field === "password") {
      if (!password) {
        return "Ingresa tu contraseña";
      }
      if (!isLogin && password.length < 6) {
        return "Mínimo 6 caracteres";
      }
      return null;
    }

    if (field === "confirmPassword") {
      if (isLogin) {
        return null;
      }
      if (!confirmPassword) {
        return "Confirma tu contraseña";
      }
      return password === confirmPassword ? null : "Las contraseñas no coinciden";
    }

    return null;
  }

  function showFieldError(field: FieldName): boolean {
    if (isLogin && (field === "fullName" || field === "confirmPassword")) {
      return false;
    }

    return (touched[field] || submitAttempted) && Boolean(fieldError(field));
  }

  function mapAuthError(code?: string): string {
    switch (code) {
      case "auth/invalid-credential":
      case "auth/wrong-password":
      case "auth/user-not-found":
        return "Email o contraseña incorrectos";
      case "auth/too-many-requests":
        return "Demasiados intentos. Espera un momento";
      case "auth/email-already-in-use":
        return "Este correo ya está registrado. Intenta iniciar sesión";
      case "auth/invalid-email":
        return "Email inválido";
      case "auth/weak-password":
        return "La contraseña es demasiado débil";
      default:
        return "No se pudo completar la operación";
    }
  }

  async function handleLogin(): Promise<void> {
    setSubmitAttempted(true);
    setError("");
    setMessage("");

    const validationError = validateLogin();
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    try {
      await authRepository.signIn(email, password);
      setMessage("Sesión iniciada correctamente");
    } catch (err) {
      const errorCode = (err as { code?: string }).code;
      setError(mapAuthError(errorCode));
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(): Promise<void> {
    setSubmitAttempted(true);
    setError("");
    setMessage("");

    const validationError = validateRegister();
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    try {
      await authRepository.signUp({
        fullName: fullName.trim(),
        email,
        password,
        role,
      });
      setMessage("Cuenta creada correctamente");
    } catch (err) {
      const errorCode = (err as { code?: string }).code;
      setError(mapAuthError(errorCode));
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(): Promise<void> {
    setError("");
    setMessage("");

    if (!email.trim()) {
      setError("Ingresa tu email para recuperar la contraseña");
      return;
    }

    if (!emailRegex.test(email)) {
      setError("Email inválido");
      return;
    }

    setLoading(true);
    try {
      await authRepository.sendPasswordReset(email);
      setMessage("Correo enviado. Revisa tu bandeja de entrada");
    } catch (err) {
      const errorCode = (err as { code?: string }).code;
      setError(mapAuthError(errorCode));
    } finally {
      setLoading(false);
    }
  }

  const isLogin = mode === "login";

  const baseInputClassName =
    "w-full rounded-lg border border-slate-300 bg-white py-3 pl-11 pr-4 text-base text-slate-800 outline-none transition focus:border-blue-600";

  function inputClassName(field: FieldName): string {
    if (showFieldError(field)) {
      return `${baseInputClassName} border-rose-400 focus:border-rose-500`;
    }
    return baseInputClassName;
  }

  const primaryButtonLabel = loading
    ? isLogin
      ? "Iniciando sesión..."
      : "Creando cuenta..."
    : isLogin
      ? "Iniciar Sesión"
      : "Crear Cuenta";

  return (
    <main
      onKeyDownCapture={handleEnterToNextField}
      className="flex min-h-screen items-center justify-center bg-[linear-gradient(180deg,#2e4dc4_0%,#2642A7_100%)] px-3 py-5 sm:px-4 sm:py-8"
    >
      <section className="w-full max-w-[500px] rounded-2xl bg-slate-100 p-5 shadow-2xl sm:p-7 lg:p-9">
        <header className="mb-7 text-center">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center text-blue-600">
            <Ship className="h-14 w-14" strokeWidth={1.75} />
          </div>
          <h1 className="text-4xl font-bold leading-none tracking-tight text-slate-900 sm:text-5xl lg:text-[56px]">TugSync</h1>
          <p className="mt-1 text-sm text-slate-600 sm:text-base lg:text-[18px]">Sistema de Gestión de Remolcadores</p>
          <h2 className="mt-4 text-2xl font-bold text-slate-900 sm:mt-6 sm:text-3xl lg:text-[38px]">
            {isLogin ? "Iniciar Sesión" : "Crear Cuenta Nueva"}
          </h2>
        </header>

        <div className="space-y-4">
          {!isLogin ? (
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold uppercase tracking-wide text-slate-700">
                Nombre Completo
              </span>
              <div className="relative">
                <UserRound className="pointer-events-none absolute left-3 top-3.5 h-5 w-5 text-slate-400" />
                <input
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    setFieldTouched("fullName");
                  }}
                  onBlur={() => setFieldTouched("fullName")}
                  type="text"
                  className={inputClassName("fullName")}
                  placeholder="Ej: Juan Perez"
                />
              </div>
              {showFieldError("fullName") ? (
                <p className="mt-1 text-sm font-medium text-rose-600">{fieldError("fullName")}</p>
              ) : null}
            </label>
          ) : null}

          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold uppercase tracking-wide text-slate-700">
                Correo Electrónico
            </span>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-3.5 h-5 w-5 text-slate-400" />
              <input
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setFieldTouched("email");
                }}
                onBlur={() => setFieldTouched("email")}
                type="email"
                className={inputClassName("email")}
                placeholder="ejemplo@email.com"
              />
            </div>
            {showFieldError("email") ? (
              <p className="mt-1 text-sm font-medium text-rose-600">{fieldError("email")}</p>
            ) : null}
          </label>

          {!isLogin ? (
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold uppercase tracking-wide text-slate-700">
                Rol
              </span>
              <FriendlySelect
                value={role}
                onChange={(value) => setRole(value as RegisterRole)}
                options={[
                  { value: "capitan", label: "Capitan" },
                  { value: "operario", label: "Operador" },
                  { value: "OfficeGPCTugs", label: "OfficeGPCTugs" },
                  { value: "admin", label: "Administrador" },
                ]}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base text-slate-800 outline-none focus:border-blue-600"
              />
            </label>
          ) : null}

          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold uppercase tracking-wide text-slate-700">
                Contraseña
            </span>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3 top-3.5 h-5 w-5 text-slate-400" />
              <input
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setFieldTouched("password");
                }}
                onBlur={() => setFieldTouched("password")}
                type="password"
                className={inputClassName("password")}
                placeholder="********"
              />
            </div>
            {showFieldError("password") ? (
              <p className="mt-1 text-sm font-medium text-rose-600">{fieldError("password")}</p>
            ) : null}
          </label>

          {!isLogin ? (
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold uppercase tracking-wide text-slate-700">
                Confirmar Contraseña
              </span>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-3.5 h-5 w-5 text-slate-400" />
                <input
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setFieldTouched("confirmPassword");
                  }}
                  onBlur={() => setFieldTouched("confirmPassword")}
                  type="password"
                  className={inputClassName("confirmPassword")}
                  placeholder="********"
                />
              </div>
              {showFieldError("confirmPassword") ? (
                <p className="mt-1 text-sm font-medium text-rose-600">{fieldError("confirmPassword")}</p>
              ) : null}
            </label>
          ) : null}

          {isLogin ? (
            <div className="text-right">
              <button
                onClick={() => void handleResetPassword()}
                type="button"
                className="text-sm font-semibold text-blue-600 hover:underline"
              >
                ¿Olvidaste tu contraseña?
              </button>
            </div>
          ) : null}

          {error ? (
            <p className="login-error-shake rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
              <span className="inline-flex items-center gap-1">
                <AlertTriangle className="h-4 w-4" />
                {error}
              </span>
            </p>
          ) : null}
          {message ? (
            <p className="login-fade-in rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-4 w-4" />
                {message}
              </span>
            </p>
          ) : null}

          <button
            data-enter-submit="true"
            onClick={() => void (isLogin ? handleLogin() : handleRegister())}
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 py-3 text-base font-semibold text-white transition duration-200 hover:scale-[1.01] hover:bg-blue-700 hover:shadow-lg disabled:cursor-not-allowed disabled:scale-100 disabled:bg-slate-400 disabled:shadow-none"
          >
            {loading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : isLogin ? (
              <LogIn className="h-5 w-5" />
            ) : (
              <UserPlus className="h-5 w-5" />
            )}
            {primaryButtonLabel}
          </button>

          {!isLogin ? (
            <p className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-700">
              Nota: Tu cuenta quedará activa inmediatamente. La contraseña debe tener al menos 6 caracteres.
            </p>
          ) : null}

          <div className="flex items-center gap-3 py-1">
            <span className="h-px flex-1 bg-slate-300" />
            <span className="text-sm text-slate-500">{isLogin ? "¿No tienes cuenta?" : "¿Ya tienes cuenta?"}</span>
            <span className="h-px flex-1 bg-slate-300" />
          </div>

          <button
            onClick={() => setMode(isLogin ? "register" : "login")}
            type="button"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-blue-600 bg-transparent py-3 text-base font-semibold text-blue-600 transition duration-200 hover:bg-blue-100 hover:text-blue-700"
          >
            {isLogin ? <UserPlus className="h-5 w-5" /> : <LogIn className="h-5 w-5" />}
            {isLogin ? "Crear Cuenta Nueva" : "Iniciar Sesión"}
          </button>
        </div>
      </section>
    </main>
  );
}
