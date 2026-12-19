import type { Db, ObjectId } from "mongodb";

/**
 * Deleted FAQs are moved to their own collection, so anything that reads the
 * FAQ collection never sees them and they can be put back.
 */
export const DELETED_FAQS = "faqs_deleted";

/** Resolves false when there is no FAQ with that id. */
export async function moveFaqToDeleted(db: Db, id: ObjectId, deletedByName: string) {
  const faqs = db.collection("faqs");
  const faq = await faqs.findOne({ _id: id });
  if (!faq) return false;

  // Copy first, so a failure part-way never loses the FAQ.
  await db
    .collection(DELETED_FAQS)
    .replaceOne({ _id: id }, { ...faq, deletedAt: new Date(), deletedByName }, { upsert: true });
  await faqs.deleteOne({ _id: id });
  return true;
}

/** Puts a deleted FAQ back where it was. Resolves false when it isn't there. */
export async function restoreDeletedFaq(db: Db, id: ObjectId) {
  const trash = db.collection(DELETED_FAQS);
  const deleted = await trash.findOne({ _id: id });
  if (!deleted) return false;

  const faq = { ...deleted };
  delete faq.deletedAt;
  delete faq.deletedByName;

  const faqs = db.collection("faqs");
  if (!(await faqs.findOne({ _id: id }))) {
    // The list may have been renumbered since; make room at the old position.
    if (await faqs.findOne({ order: faq.order })) {
      await faqs.updateMany({ order: { $gte: faq.order } }, { $inc: { order: 1 } });
    }
    await faqs.replaceOne({ _id: id }, faq, { upsert: true });
  }
  await trash.deleteOne({ _id: id });
  return true;
}
