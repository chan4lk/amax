import { reviewNotes } from "./review-findings";
import { typeNotes } from "./type-line";

type Noted = { dir: string; typeUnknown?: string | null; reviewUnreadable?: string | null };
export const syncNotes = (records: readonly Noted[]) => [...typeNotes(records), ...reviewNotes(records)];
