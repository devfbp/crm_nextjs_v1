import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import prisma from '../../../../../lib/prisma';
import { resetSecret } from '../reset-secret';

const invalidLink = () =>
  Response.json(
    { success: false, message: 'This link has expired or was already used. Please ask for a new one.' },
    { status: 400 }
  );

export async function POST(request) {
  try {
    const { token, new_password } = await request.json();
    if (typeof new_password !== 'string' || new_password.length < 6) {
      return Response.json(
        { success: false, message: 'New password must be at least 6 characters' },
        { status: 400 }
      );
    }
    const userId = typeof token === 'string' ? jwt.decode(token)?.reset_user_id : null;
    if (!Number.isInteger(userId)) return invalidLink();
    const user = await prisma.user.findFirst({ where: { user_id: userId, flag: 0 } });
    if (!user) return invalidLink();
    try {
      jwt.verify(token, resetSecret(user), { algorithms: ['HS256'] });
    } catch {
      return invalidLink();
    }
    await prisma.user.update({
      where: { user_id: userId },
      data: {
        password: await bcrypt.hash(new_password, 12),
        modified_at: new Date(),
        modified_by: userId,
      },
    });
    return Response.json({ success: true, message: 'Password changed. You can log in now.' });
  } catch (error) {
    console.error('Error resetting password:', error);
    return Response.json({ success: false, message: 'Could not change the password.' }, { status: 500 });
  }
}

export const dynamic = 'force-dynamic';
