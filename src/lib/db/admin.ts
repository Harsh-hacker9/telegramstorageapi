import { getAdminAuth, getDb, purgeUserData } from "@/lib/firebase/admin";
import { runRpc } from "@/lib/db/analytics";
import { Query } from "@/lib/db/query";

/**
 * Service-level client for trusted server code only: API-key lookups, API logs,
 * rate limits and admin user management. Never import it from a client component.
 */
export function createAdminClient() {
  return {
    from(table: string) {
      return new Query(getDb(), table);
    },

    async rpc(name: string, args: Record<string, any> = {}) {
      return runRpc(name, args);
    },

    auth: {
      admin: {
        /**
         * Accepts the Supabase-shaped payload the app already sends so the
         * suspension toggle keeps working: `ban_duration` maps to `disabled`.
         */
        async updateUserById(
          uid: string,
          payload: { ban_duration?: string; password?: string; email?: string; [key: string]: any },
        ) {
          try {
            if (payload.ban_duration !== undefined) {
              const suspend = payload.ban_duration === "none" ? false : true;
              await getAdminAuth().updateUser(uid, { disabled: suspend });
              if (suspend) await getAdminAuth().revokeRefreshTokens(uid);
            }

            const update: Record<string, unknown> = {};
            if (payload.password) update.password = payload.password;
            if (payload.email) update.email = payload.email;
            if (payload.display_name) update.displayName = payload.display_name;
            if (Object.keys(update).length) await getAdminAuth().updateUser(uid, update as any);

            return { data: { user: { id: uid } }, error: null };
          } catch (error) {
            return {
              data: null,
              error: { message: error instanceof Error ? error.message : "Could not update user" },
            };
          }
        },

        async getUser(uid: string) {
          try {
            const user = await getAdminAuth().getUser(uid);
            return { data: { user }, error: null };
          } catch (error) {
            return {
              data: null,
              error: { message: error instanceof Error ? error.message : "User not found" },
            };
          }
        },

        /** Deletes the auth user and every Firestore document it owns. */
        async deleteUser(uid: string) {
          try {
            await purgeUserData(uid);
            await getAdminAuth().deleteUser(uid);
            return { data: { id: uid }, error: null };
          } catch (error) {
            return {
              data: null,
              error: { message: error instanceof Error ? error.message : "Could not delete user" },
            };
          }
        },
      },
    },
  };
}
