export type MaterialClassification =
  | "consumible"
  | "epp_y_salvamento"
  | "herramientas"
  | "aseo_y_cafeteria"
  | "papeleria";

export type MaterialRequestStatus =
  | "PENDIENTE DE T"
  | "EAPROB"
  | "APROBADO"
  | "CANCELADO"
  | "ABORDO";

export type QuantityUnit = "UND" | "KG" | "PACA" | "CUNETE" | "LITRO" | "PAR" | "PAQ" | "MTS";

export interface MaterialCatalogItem {
  id: string;
  name: string;
  part: string;
  classification: MaterialClassification;
  nameNormalized: string;
}

export interface MaterialRequest {
  id: string;
  requesterUid: string;
  requesterName: string;
  tug: string;
  materialName: string;
  part: string;
  quantity: number;
  quantityUnit: QuantityUnit;
  classification: MaterialClassification;
  sentDate: string;
  status: MaterialRequestStatus;
  materialRequestNumber: string | null;
  updatedByUid: string | null;
  observations: string;
  createdAt: string;
  updatedAt: string;
}
