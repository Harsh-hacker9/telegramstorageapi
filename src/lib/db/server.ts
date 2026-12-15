import { getAdminAuth, getDb, getSessionUser, clearSessionCookie } from "@/lib/firebase/admin";
import { runRpc } from "@/lib/db/analytics";
import { Query } from "@/lib/db/query";

async function currentProfile() {
  const user = await getSessionUser();
  if (!user) return null;
  const snapshot = await getDb().collection("profiles").doc(user.id).get();
  return { user, profile: snapshot.data() as Record<string, any> | undefined };
}

/**
 * Request-scoped data client. Every call resolves the Firebase session cookie,
 * so ownership rules live in the route/server-component code as before.
 */
export function createClient() {
  return {
    from(table: string) {
      return new Query(getDb(), table);
    },

    async rpc(name: string, args: Record<string, any> = {}) {
      const context = await currentProfile();
      if (!context) return { data: null, error: { message: "Not signed in." } };
      return runRpc(name, args, {
        userId: context.user.id,
        isAdmin: context.profile?.role === "admin",
      });
    },

    auth: {
      async getUser() {
        const user = await getSessionUser();
        return { data: { user }, error: user ? null : { message: "Not signed in" } };
      },

      async updateUser(payload: {
        password?: string;
        data?: Record<string, unknown>;
        email?: string;
      }) {
        const user = await getSessionUser();
        if (!user) return { data: null, error: { message: "Not signed in" } };

        const update: Record<string, unknown> = {};
        if (payload.password) update.password = payload.password;
        if (payload.email) update.email = payload.email;
        if (typeof payload.data?.full_name === "string") update.displayName = payload.data.full_name;

        try {
          await getAdminAuth().updateUser(user.id, update as any);
          return { data: { user }, error: null };
        } catch (error) {
          return {
            data: null,
            error: { message: error instanceof Error ? error.message : "Could not update account" },
          };
        }
      },

      async signOut() {
        await clearSessionCookie();
        return { error: null };
      },
    },
  };
}
