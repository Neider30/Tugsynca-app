export interface MaterialRequest {
  id: string;
  requesterUid: string;
  requesterName: string;
  tug: string;
  title: string;
  details: string;
  urgency: "baja" | "media" | "alta";
  createdAt: string;
}
