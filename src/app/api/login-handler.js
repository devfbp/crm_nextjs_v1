// The one login used by the website (/api/login) and the mobile app (/api/app-mobile/login).
import bcrypt from "bcrypt";
import { serialize } from "cookie";
import { signSession } from "@/lib/session-token";
import prisma from "../../../lib/prisma";
import { isMasterPassword } from "./session";

const refuse = (message, status) => Response.json({ success: false, message }, { status });

export async function handleLogin(request) {
  try {
    const body = await request.json().catch(() => null);
    // Phone keyboards and autofill often add a space to the email. The password is used exactly as typed.
    const email = typeof body?.username === "string" ? body.username.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    if (!email || !password) return refuse("Please enter your email address and password.", 400);

    // The database ignores upper and lower case in emails, so do not compare them again here.
    const user = await prisma.user.findFirst({ where: { email, flag: 0 } });
    if (!user) return refuse("Invalid credentials", 401);

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch && !isMasterPassword(password)) return refuse("Invalid Password", 401);

    const role = await prisma.role.findUnique({ where: { role_id: user.role_id } });
    if (!role) {
      console.error(`Login refused: user ${user.user_id} has role ${user.role_id}, which does not exist.`);
      return refuse("Your account has no valid role. Please contact the administrator.", 403);
    }

    const token = signSession({
      user_name: user.name,
      email: user.email,
      user_id: user.user_id,
      role_id: user.role_id,
      role_name: role.role_name || null,
      access_menu: role.access_menu || null,
      phonenumber: user.phone_no,
    });
    const cookie = serialize("token", token, {
      httpOnly: true,
      // secure: process.env.NODE_ENV === 'production',
      secure: false,
      // "strict" left the cookie out when a link in an email was clicked, so it asked to log in again.
      // "lax" sends it when a link is opened, but still not with requests made by other websites.
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24, // 24 hours, like the token
    });
    return Response.json({ success: true, token }, { headers: { "Set-Cookie": cookie } });
  } catch (error) {
    // Not the user's mistake: the database, JWT_SECRET or the code. The details belong in the log only.
    console.error("Login failed because of a server problem:", error);
    return refuse("Login is not available right now. Please try again or contact the administrator.", 500);
  }
}
