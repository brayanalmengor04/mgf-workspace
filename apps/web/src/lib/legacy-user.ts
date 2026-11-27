import { getUser } from './auth';
import { getLegacyUserId } from './session';

/** user_id en tablas legacy (public.users). */
export async function resolveLegacyUserId(): Promise<number | null> {
  const u = await getUser();
  return getLegacyUserId(u);
}