import type { queries } from "../../database/pool.js";

interface ProfileRow {
  userId: string;
  displayName: string;
}

export function profileRepository(db: ReturnType<typeof queries>) {
  return async (userId: string, displayName: string) => {
    const { rows } = await db.query<ProfileRow>(
      `INSERT INTO profiles (user_id, display_name)
       VALUES ($1, $2)
       ON CONFLICT (user_id) DO UPDATE
         SET display_name = EXCLUDED.display_name
       RETURNING user_id AS "userId", display_name AS "displayName"`,
      [userId, displayName],
    );
    if (!rows[0]) throw new Error("Profile write failed");
    return rows[0];
  };
}
