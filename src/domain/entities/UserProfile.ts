export type UserRole = "admin" | "capitan" | "oficina" | "operario" | "OfficeGPCTugs";

export interface UserProfile {
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  tug?: TugName;
}

export type TugName = "GPC BARU" | "GPC ROSARIO" | "GPC TESORO" | "DON ANIBAL";
