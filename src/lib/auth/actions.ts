"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { AuthState } from "./types";

async function getOrigin(): Promise<string> {
  const headersList = await headers();
  return (
    headersList.get("origin") ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    "http://localhost:3000"
  );
}

export async function login(
  _prevState: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Escribe tu correo y tu contraseña." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    console.error("Error de inicio de sesión:", error.code ?? error.message);
    if (error.code === "email_not_confirmed") {
      return {
        error:
          "Tu correo aún no está confirmado. Confírmalo en Supabase (Authentication → Users) o vuelve a crear el usuario con Auto Confirm User.",
      };
    }
    if (error.code === "over_request_rate_limit") {
      return {
        error: "Demasiados intentos seguidos. Espera unos minutos e inténtalo de nuevo.",
      };
    }
    return { error: "Correo o contraseña incorrectos." };
  }

  redirect("/");
}

export async function logout(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function requestPasswordReset(
  _prevState: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim();

  if (!email) {
    return { error: "Escribe tu correo." };
  }

  const origin = await getOrigin();
  const supabase = await createClient();
  const redirectTo = `${origin}/auth/confirm?next=/reset-password`;

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo,
  });

  if (error) {
    console.error("Error al solicitar recuperación de contraseña:", error.message);
  }

  // Respuesta genérica para no revelar si el correo está registrado.
  return {
    message:
      "Si ese correo está registrado, recibirás un enlace para restablecer tu contraseña en unos minutos.",
  };
}

export async function updatePassword(
  _prevState: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (password.length < 8) {
    return { error: "La contraseña debe tener al menos 8 caracteres." };
  }

  if (password !== confirmPassword) {
    return { error: "Las contraseñas no coinciden." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    return {
      error:
        "No se pudo actualizar la contraseña. El enlace pudo expirar; solicita uno nuevo.",
    };
  }

  await supabase.auth.signOut({ scope: "others" }).catch(() => undefined);
  redirect("/");
}
