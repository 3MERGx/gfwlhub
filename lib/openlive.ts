import { getGFWLDatabase } from "@/lib/mongodb";
import { safeLog } from "@/lib/security";
import {
  emptyOpenLiveFeatures,
  type OpenLiveEntry,
  type OpenLiveValue,
} from "@/lib/openlive-shared";

/* OpenLIVE status lives in its own collection, one document per game slug. */

interface OpenLiveDocument extends OpenLiveValue {
  slug: string;
  updatedAt: Date;
  updatedById: string;
}

async function collection() {
  const db = await getGFWLDatabase();
  return db.collection<OpenLiveDocument>("OpenLiveStatus");
}

// The editor's account ID stays server-side.
function toEntry(doc: OpenLiveDocument): OpenLiveEntry {
  return {
    slug: doc.slug,
    overall: doc.overall,
    features: { ...emptyOpenLiveFeatures(), ...doc.features },
    note: doc.note || "",
    updatedAt: new Date(doc.updatedAt).toISOString(),
  };
}

/** For the game page: a lookup failure hides the board rather than the page. */
export async function getOpenLiveEntry(
  slug: string
): Promise<OpenLiveEntry | null> {
  try {
    const doc = await (await collection()).findOne({ slug });
    return doc ? toEntry(doc) : null;
  } catch (error) {
    safeLog.error("Error reading OpenLIVE status:", error);
    return null;
  }
}

export async function getOpenLiveEntries(): Promise<OpenLiveEntry[]> {
  const docs = await (await collection()).find({}).toArray();
  return docs.map(toEntry);
}

/** A null value takes the game off the board. */
export async function saveOpenLiveEntry(
  slug: string,
  value: OpenLiveValue | null,
  userId: string
): Promise<OpenLiveEntry | null> {
  const entries = await collection();
  if (!value) {
    await entries.deleteOne({ slug });
    return null;
  }
  const doc: OpenLiveDocument = {
    ...value,
    slug,
    updatedAt: new Date(),
    updatedById: userId,
  };
  await entries.updateOne({ slug }, { $set: doc }, { upsert: true });
  return toEntry(doc);
}
