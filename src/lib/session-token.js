// The only file that signs and checks login tokens, and the only one that needs JWT_SECRET for it.
// "server-only" makes the build fail if a browser component ever imports this file.
import "server-only";
import jwt from "jsonwebtoken";

const ALGORITHM = "HS256";

export function jwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET is missing or shorter than 32 characters. Set it in .env and restart the server.");
  }
  return secret;
}

export const signSession = (user) => jwt.sign(user, jwtSecret(), { algorithm: ALGORITHM, expiresIn: "24h" });

// Returns the logged-in user, or throws when the token is expired or was not signed by us.
export function verifySession(token) {
  const user = jwt.verify(token, jwtSecret(), { algorithms: [ALGORITHM] });
  return typeof user === "string" ? null : user;
}

// The logged-in user, or null when the login is not valid (any more). An expired login, or one from
// before JWT_SECRET was changed, is normal: that person signs in again, so nothing is logged.
// Anything else, such as a missing JWT_SECRET, is a real problem and is logged.
export function readSession(token) {
  if (!token) return null;
  try {
    return verifySession(token);
  } catch (error) {
    if (!(error instanceof jwt.JsonWebTokenError)) console.error("Could not check the login:", error);
    return null;
  }
}
