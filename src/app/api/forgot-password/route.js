import jwt from 'jsonwebtoken';
import prisma from '../../../../lib/prisma';
import { internalHeaders } from '../session';
import { resetSecret } from './reset-secret';

const WAIT_MS = 60 * 1000;
const lastSent = new Map();

// Emails a link to choose a new password. The old password keeps working until
// the link is used, so nobody can lock out another user.
async function sendResetLink(email) {
  const user = await prisma.user.findFirst({ where: { email, flag: 0 } });
  if (!user) return;

  const now = Date.now();
  for (const [id, time] of lastSent) if (now - time > WAIT_MS) lastSent.delete(id);
  if (lastSent.has(user.user_id)) return;
  lastSent.set(user.user_id, now);

  const token = jwt.sign({ reset_user_id: user.user_id }, resetSecret(user), { expiresIn: '30m' });
  // After "#" the token is never sent to a server or written to its logs.
  const link = `${process.env.NEXT_PUBLIC_BASE_URL}/update-password#${token}`;
  const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}send-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...internalHeaders() },
    body: JSON.stringify({
      email: user.email,
      subject: 'Password Reset',
      message: `<h1>Reset Password</h1>
        <p>Click the link below to choose a new password. It works once, for 30 minutes.</p>
        <p><a href="${link}">Choose a new password</a></p>
        <p>If you did not ask for this, ignore this email. Your password has not changed.</p>`,
    }),
  });
  if (!response.ok) {
    lastSent.delete(user.user_id);
    throw new Error(`send-email answered ${response.status}`);
  }
}

export async function POST(request) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === 'string' ? body.email.trim() : '';
  if (!email) {
    return Response.json({ success: false, message: 'Please enter your email address.' }, { status: 400 });
  }
  // Not awaited: the answer must not reveal whether this email has an account.
  sendResetLink(email).catch((error) => console.error('Password reset email failed:', error));
  return Response.json({
    success: true,
    message: 'If this email has an account, a reset link has been sent to it.',
  });
}

export const dynamic = 'force-dynamic';
