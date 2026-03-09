"use client";

import i18n from "i18next";
import { initReactI18next } from "react-i18next";

const resources = {
  es: {
    translation: {
      appTitle: "TugSync",
      login: "Iniciar sesion",
      email: "Correo",
      password: "Contrasena",
      logout: "Cerrar sesion",
    },
  },
  en: {
    translation: {
      appTitle: "TugSync",
      login: "Sign in",
      email: "Email",
      password: "Password",
      logout: "Sign out",
    },
  },
};

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    resources,
    lng: "es",
    fallbackLng: "es",
    interpolation: { escapeValue: false },
  });
}

export default i18n;
