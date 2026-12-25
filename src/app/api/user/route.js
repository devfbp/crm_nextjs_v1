import prisma from '../../../../lib/prisma';
import bcrypt from 'bcrypt';
import { getSessionFromToken, requireLogin, requireMenu } from "../session";
import { USER_MENU_ID } from "@/data/constants";

const GM_ROLE_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const RM_ROLE_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

// The password hash must never leave the server.
const withoutPassword = (user) => {
  if (!user) return user;
  const { password, ...rest } = user;
  return rest;
};

export async function GET(request) {
  const denied = requireLogin();
  if (denied) return denied;
  const token = getSessionFromToken();
  try {
    const token = getSessionFromToken();
    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get('id'));
    const view = parseInt(searchParams.get('view'));
    const gmid = parseInt(searchParams.get('gmid'));
    const rmid = parseInt(searchParams.get('rmid'));
    const cid = parseInt(searchParams.get('cid'));
    const search = searchParams.get('search');
    const lead_rm = parseInt(searchParams.get('lead_rm'));
    var limit = parseInt(searchParams.get('limit')) || 10000;
    var orderBy = searchParams.get('orderBy') || 'name';
    if (id) {
      const dataItem = await prisma.user.findUnique({
        where: { user_id: id },
      });
      return Response.json(withoutPassword(dataItem));
    }
    if(view === 1) {
      const dataItem = await prisma.user_view.findMany({
        where: { flag: 0 }
      });
      return Response.json(dataItem);
    }

    // Build dynamic where clause
    let where = { flag: 0 };
    if (cid) {
      where.user_id = { not: 2 };
    }
    if (gmid === 1) {
      where.role_id = { in: GM_ROLE_IDS };
    } else if (rmid === 1) {
      where.role_id = { in: RM_ROLE_IDS };
    } else {
      where.user_id = { gt: 1 };
    }
    if (search) {
      where.name = {
        contains: search.toString(),
      };

    }
    if (lead_rm === 1 && token?.user_id && token?.role_id > 2) {
      where.user_id = token.user_id;
      const teamMembers = await prisma.user_team_member.findMany({
        where: {
          leader_id: token.user_id,
          flag: 0
        },
        select: {
          member_id: true
        }
      });
      if (teamMembers && teamMembers.length > 0) {
        const memberIds = teamMembers.map(member => member.member_id);
        where.user_id = { in: [token.user_id, ...memberIds] };
      }
    }

    const dataItems = await prisma.user.findMany({
      where: where,
      take: limit,
      orderBy: {
        [orderBy]: 'asc'
      }
    });
    return Response.json(dataItems.map(withoutPassword));
  } catch (error) {
    console.error('Error fetching users:', error);
    return Response.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  const denied = requireMenu(USER_MENU_ID, 'create');
  if (denied) return denied;
  const token = getSessionFromToken();
  try {
    const req = await request.json();
    const hashedPassword = await bcrypt.hash(req.password, 12);

    const newUser = await prisma.user.create({
      data: {
        name: req.name,
        role_id: parseInt(req.role_id),
        email: req.email,
        phone_no: req.phone_no,
        password: hashedPassword,
        created_at: new Date(),
        reporting_to_id: parseInt(req.reporting_to_id),
        general_manager_id: parseInt(req.general_manager_id),
        created_by: token ? token.userId : null,
        active: Number(req.active),
      },
    });

    return Response.json(withoutPassword(newUser));
  } catch (error) {
    console.error('Error creating user:', error);
    return Response.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function PUT(request) {
  const denied = requireMenu(USER_MENU_ID, 'edit');
  if (denied) return denied;
  const token = getSessionFromToken();
  try {
    const req = await request.json();
    const id = parseInt(req.slug); // Ensure ID is a number
    const hashedPassword = await bcrypt.hash(req.password, 12);

    const updatedUser = await prisma.user.update({
      where: { user_id: id },
      data: {
        name: req.name,
        role_id: parseInt(req.role_id),
        email: req.email,
        phone_no: req.phone_no,
        modified_at: new Date(),
        reporting_to_id: parseInt(req.reporting_to_id),
        general_manager_id: parseInt(req.general_manager_id),
        modified_by: token ? token.userId : null,
        active: Number(req.active),
      },
    });

    return Response.json(withoutPassword(updatedUser));
  } catch (error) {
    console.error('Error updating user:', error);
    return Response.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  const denied = requireMenu(USER_MENU_ID, 'delete');
  if (denied) return denied;
  const token = getSessionFromToken();
  try {
    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get('id'));

    const deletedUser = await prisma.user.update({
      where: { user_id: id },
      data: { flag: 1, modified_at: new Date(), modified_by: token ? token.userId : null },
    });

    return Response.json(withoutPassword(deletedUser));
  } catch (error) {
    console.error('Error deleting user:', error);
    return Response.json({ success: false, message: error.message }, { status: 500 });
  }
}

export const dynamic = 'force-dynamic';
