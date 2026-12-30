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
