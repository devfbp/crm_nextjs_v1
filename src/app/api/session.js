import crypto from "crypto";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
export function getSessionFromToken() {
  var token;
  try {
    const cookieStore = cookies();
    token = cookieStore.get('token')?.value;
    if (!token) {
      return null;
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    // console.log("Decoded session:", decoded);
    return typeof decoded === "string" ? null : decoded;
  } catch (error) {
    console.error("Invalid token:", error);
    //console.log("Token provided:", token);
    return null;
  }
}

// Returns a 401 response when nobody is logged in, otherwise null.
export function requireLogin() {
  const session = getSessionFromToken();
  if (session?.user_id) return null;
  return Response.json({ success: false, message: 'Unauthorized' }, { status: 401 });
}

const forbidden = () =>
  Response.json({ success: false, message: 'You do not have permission to do this.' }, { status: 403 });

// Same rule as accessMenuCheck in component/utils/common.js, which shows or hides the buttons.
const hasMenuAccess = (session, menuIds, action) => {
  if (session.role_id === 1) return true;
  let access = session.access_menu;
  if (typeof access === 'string') {
    try {
      access = JSON.parse(access);
    } catch {
      return false;
    }
  }
  return Boolean(menuIds.some((id) => access?.[action]?.includes(String(id))));
};

// action: 'view' | 'create' | 'edit' | 'delete'
export function requireMenu(menuIds, action) {
  const denied = requireLogin();
  if (denied) return denied;
  return hasMenuAccess(getSessionFromToken(), [menuIds].flat(), action) ? null : forbidden();
}

// Super Admin and Admin, like accessMenuRole(1).
export function requireAdmin() {
  const denied = requireLogin();
  if (denied) return denied;
  return [1, 2].includes(getSessionFromToken().role_id) ? null : forbidden();
}

const sameText = (a, b) => {
  const hash = (text) => crypto.createHash('sha256').update(text).digest();
  return crypto.timingSafeEqual(hash(a), hash(b));
};

// MASTER_PASSWORD opens every account. Leave it out of .env to switch it off.
export function isMasterPassword(password) {
  const master = process.env.MASTER_PASSWORD;
  return Boolean(master) && typeof password === 'string' && sameText(password, master);
}

// Lets the CRM's own routes call /send-email, and nobody else.
const internalKey = () =>
  crypto.createHmac('sha256', process.env.JWT_SECRET).update('internal-send-email').digest('hex');
export const internalHeaders = () => ({ 'x-internal-key': internalKey() });
export function requireInternal(request) {
  if (sameText(request.headers.get('x-internal-key') || '', internalKey())) return null;
  return Response.json({ success: false, message: 'Unauthorized' }, { status: 401 });
}
