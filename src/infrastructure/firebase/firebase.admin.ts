import "server-only";

// Placeholder for future server-side Firebase Admin integration.
// Install firebase-admin and initialize it here when you add server APIs.
export function getAdminApp(): never {
  throw new Error(
    "Firebase Admin SDK no configurado. Implementa src/infrastructure/firebase/firebase.admin.ts con firebase-admin."
  );
}
