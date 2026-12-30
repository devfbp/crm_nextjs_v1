import { jwtSecret } from "@/lib/session-token";

// Includes the current password hash, so a link stops working once the password changes.
export const resetSecret = (user) => `${jwtSecret()}:reset:${user.password}`;
