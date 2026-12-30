import prisma from '../../../../lib/prisma';
import { getSessionFromToken, requireLogin, requireMenu } from "../session";
import { USER_MENU_ID, USER_TEAM_MENU_ID } from "@/data/constants";

const GM_ROLE_IDS = [2, 3, 4, 5, 6, 7, 8, 1];
const RM_ROLE_IDS = [5, 6, 7, 8, 1];

export async function GET(request) {
  const denied = requireLogin();
  if (denied) return denied;
  try {
    const token = getSessionFromToken();
    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get('id'));
    const user_team_id = parseInt(searchParams.get('user_team_id'));
    var limit = parseInt(searchParams.get('limit')) || 10000;
    var orderBy = searchParams.get('orderBy') || 'user_team_id';
    if (id) {
      const dataItem = await prisma.user_team.findUnique({
        where: { user_team_id: id },
      });
      return Response.json(dataItem);
    }
    if (user_team_id) {
      const datauserItems = await prisma.user_team_member.findMany({
        where: { user_team_id: user_team_id },
        include: {
          user: {
            select: {
              name: true
            }
          }
        }
      });
      return Response.json(datauserItems);
    }
    // Build dynamic where clause
    let where = { flag: 0 };
    const dataItems = await prisma.user_team.findMany({
      where: where,
      take: limit,
      orderBy: {
        [orderBy]: 'asc'
      }
    });
    // Leader and member names, so the list needs no extra request per row
    const [leaders, members] = await Promise.all([
      prisma.user.findMany({
        where: { user_id: { in: dataItems.map((team) => team.team_leader_id).filter(Boolean) } },
        select: { user_id: true, name: true }
      }),
      prisma.user_team_member.findMany({
        where: { user_team_id: { in: dataItems.map((team) => team.user_team_id) } },
        select: { user_team_id: true, user: { select: { name: true } } }
      }),
    ]);
    const leaderNames = new Map(leaders.map((user) => [user.user_id, user.name]));
    return Response.json(dataItems.map((team) => ({
      ...team,
      team_leader_name: leaderNames.get(team.team_leader_id) || "",
      member_names: members
        .filter((member) => member.user_team_id === team.user_team_id)
        .map((member) => member.user?.name)
        .filter(Boolean)
    })));
  } catch (error) {
    console.error('Error fetching users:', error);
    return Response.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  const denied = requireMenu([USER_MENU_ID, USER_TEAM_MENU_ID], 'create');
  if (denied) return denied;
  const token = getSessionFromToken();
  try {
    const req = await request.json();
    const newUser = await prisma.user_team.create({
      data: {
        team_name: req.team_name,
        team_leader_id: parseInt(req.team_leader_id),
        created_at: new Date(),
        created_by: token ? token.userId : null
      },
    });

    if (newUser) {
      const member_id = req.members;
      if (member_id) {
        for (const id of member_id) {
          await prisma.user_team_member.create({
            data: {
              user_team_id: newUser.user_team_id,
              leader_id: parseInt(newUser.team_leader_id),
              member_id: parseInt(id),
              created_at: new Date(),
              created_by: token ? token.userId : null
            },
          });
        }
      }
    }

    return Response.json(newUser);
  } catch (error) {
    console.error('Error creating user:', error);
    return Response.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function PUT(request) {
  const denied = requireMenu([USER_MENU_ID, USER_TEAM_MENU_ID], 'edit');
  if (denied) return denied;
  const token = getSessionFromToken();
  try {
    const req = await request.json();
    const newUser = await prisma.user_team.update({
      where: { user_team_id: req.user_team_id },
      data: {
        team_name: req.team_name,
        team_leader_id: parseInt(req.team_leader_id),
        created_at: new Date(),
        created_by: token ? token.userId : null
      },
    });

    if (newUser) {
      const member_id = req.members;
      if (member_id) {
        await prisma.user_team_member.deleteMany({
          where: { user_team_id: newUser.user_team_id },
        });
        for (const id of member_id) {
          await prisma.user_team_member.create({
            data: {
              user_team_id: newUser.user_team_id,
              leader_id: parseInt(newUser.team_leader_id),
              member_id: parseInt(id),
              created_at: new Date(),
              created_by: token ? token.userId : null
            },
          });
        }
      }
    }

    return Response.json(newUser);
  } catch (error) {
    console.error('Error creating user:', error);
    return Response.json({ success: false, message: error.message }, { status: 500 });
  }
}
export async function DELETE(request) {
  const denied = requireMenu([USER_MENU_ID, USER_TEAM_MENU_ID], 'delete');
  if (denied) return denied;
  const token = getSessionFromToken();
  try {
    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get('id'));

    const deletedUser = await prisma.user_team.update({
      where: { user_team_id: id },
      data: { flag: 1, modified_at: new Date(), modified_by: token ? token.userId : null },
    });
    if(deletedUser) {
      await prisma.user_team_member.deleteMany({
        where: { user_team_id: id },
      });
    }

    return Response.json(deletedUser);
  } catch (error) {
    console.error('Error deleting user:', error);
    return Response.json({ success: false, message: error.message }, { status: 500 });
  }
}

export const dynamic = 'force-dynamic';
