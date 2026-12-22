import { Timestamp } from 'firebase-admin/firestore';
import { https } from 'firebase-functions/v1';

export function validateProjectCapacity(data: Record<string, unknown>, active: number, registered: number) {
  if (data.status !== 'active' && data.status !== 'planning') {
    throw new https.HttpsError('failed-precondition', 'O projeto não está disponível para inscrição');
  }
  if (data.endDate instanceof Timestamp && data.endDate.toMillis() < Date.now()) {
    throw new https.HttpsError('failed-precondition', 'O período do projeto terminou');
  }
  if (typeof data.maxParticipants === 'number' && data.maxParticipants > 0 && active + registered >= data.maxParticipants) {
    throw new https.HttpsError('resource-exhausted', 'O projeto atingiu o limite de participantes');
  }
}
