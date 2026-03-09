import { addDoc, collection } from "firebase/firestore";
import { db } from "@/src/infrastructure/firebase";

export async function notifyCaptain(captainUid: string, message: string): Promise<void> {
  await addDoc(collection(db, "notifications"), {
    targetUid: captainUid,
    message,
    read: false,
    createdAt: new Date().toISOString(),
    kind: "captain",
  });
}

export async function notifyAdmin(message: string): Promise<void> {
  await addDoc(collection(db, "notifications"), {
    targetRole: "admin",
    message,
    read: false,
    createdAt: new Date().toISOString(),
    kind: "admin",
  });
}
