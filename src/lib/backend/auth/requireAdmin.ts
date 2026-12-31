import { getAuthStatus } from "@/lib/backend/actions/auth-actions";
import { isAdminUser } from "./adminAuth";

/**
 * Throws unless the verified player is the admin. For every server action that
 * serves admin data: an action is a public endpoint, whatever page calls it.
 */
export async function requireAdmin(): Promise<void> {
  const auth = await getAuthStatus();
  if (!auth.authenticated || !auth.username || !isAdminUser(auth.username)) {
    throw new Error("Unauthorized");
  }
}
