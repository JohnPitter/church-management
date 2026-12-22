import { firestore } from 'firebase-admin';
import { Timestamp } from 'firebase-admin/firestore';
import { https, logger } from 'firebase-functions/v1';
import { memberIdCounts, validFamilyMemberId } from './projectEnrollmentHelpers';

export async function repairFamilyIdentifiers(db: firestore.Firestore, familyId: string, uid: string) {
  const ref = db.collection('assistidos').doc(familyId);
  const updated = await db.runTransaction(async transaction => {
    const [family, enrollments] = await Promise.all([
      transaction.get(ref), transaction.get(db.collection('projectEnrollments').where('familyId', '==', familyId))
    ]);
    if (!family.exists) throw new https.HttpsError('not-found', 'Ficha de assistido não encontrada');
    const data = family.data() || {};
    const counts = memberIdCounts(data);
    const referenced = new Set(enrollments.docs.map(doc => doc.get('personId')));
    for (const [id, count] of counts) {
      if (count > 1 && referenced.has(id)) {
        throw new https.HttpsError('failed-precondition', 'Há identificadores duplicados com matrículas; revise a ficha manualmente');
      }
    }
    if (!Array.isArray(data.familiares)) return 0;
    const seen = new Set<string>();
    let changed = 0;
    const members = data.familiares.map((member: unknown) => {
      if (!member || typeof member !== 'object' || Array.isArray(member)) return member;
      const item = member as Record<string, unknown>;
      if (validFamilyMemberId(item.id) && !seen.has(item.id)) {
        seen.add(item.id);
        return item;
      }
      changed++;
      let id: string;
      do { id = db.collection('_familyIdentifiers').doc().id; } while (counts.has(id) || seen.has(id));
      seen.add(id);
      return { ...item, id };
    });
    if (changed) transaction.update(ref, { familiares: members, updatedAt: Timestamp.now() });
    return changed;
  });
  if (updated) logger.info('Family identifiers repaired', { familyId, uid, count: updated });
  return { updated };
}
