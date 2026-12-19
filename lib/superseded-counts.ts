import type { Db } from "mongodb";

/** Superseded submissions of both kinds, per submitter ID. */
export async function countSuperseded(db: Db, submittedBy?: string) {
  const counts = new Map<string, number>();
  const match = { status: "superseded", ...(submittedBy ? { submittedBy } : {}) };

  for (const name of ["corrections", "gameSubmissions"]) {
    const rows = await db
      .collection(name)
      .aggregate([
        { $match: match },
        { $group: { _id: "$submittedBy", count: { $sum: 1 } } },
      ])
      .toArray();
    for (const row of rows) {
      const id = String(row._id);
      counts.set(id, (counts.get(id) ?? 0) + row.count);
    }
  }

  return counts;
}
