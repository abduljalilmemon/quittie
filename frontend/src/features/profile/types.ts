/** The logged-in user (GET /me). Holds personal data: keep it in memory only. */
export type Me = {
  id: string;
  name: string;
  email: string | null;
  paypalMe: string | null;
};

/** null removes the PayPal.me name. */
export type MeUpdate = Pick<Me, "name" | "paypalMe">;
