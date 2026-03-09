export type ShipType = "Buque" | "Crucero";

export interface Ship {
  id: string;
  name: string;
  agency?: string;
  type: ShipType;
  lengthMeters: number;
  tugCount: number;
  createdAt: string;
  createdBy: string;
}
