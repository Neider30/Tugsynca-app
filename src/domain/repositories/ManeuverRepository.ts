import { Maneuver, ManeuverStatus } from "../entities/Maneuver";

export interface ManeuverRepository {
  subscribeAll(callback: (items: Maneuver[]) => void): () => void;
  subscribeByCaptain(captainUid: string, callback: (items: Maneuver[]) => void): () => void;
  create(item: Omit<Maneuver, "id">): Promise<string>;
  update(id: string, patch: Partial<Maneuver>): Promise<void>;
  remove(id: string): Promise<void>;
  updateStatus(id: string, status: ManeuverStatus, timestampIso: string): Promise<void>;
}
