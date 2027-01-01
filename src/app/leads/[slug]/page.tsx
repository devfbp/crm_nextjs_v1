import Link from "next/link";
import { redirect } from "next/navigation";
import prisma from "../../../../lib/prisma";
import { getSessionFromToken } from "@/app/api/session";
import { getAllowedUserIds } from "@/app/api/lead-access";
import { isLeadNumber } from "@/app/api/lead-number";

// Short link to a lead: /leads/2027_JAN_007 opens /leads/<lead_id>/edit
export default async function Page({ params }: { params: { slug: string } }) {
    if (!getSessionFromToken()?.user_id) redirect("/login");

    if (isLeadNumber(params.slug)) {
        // Only leads this user may open, like everywhere else
        const allowedUserIds = await getAllowedUserIds();
        const lead = await prisma.lead.findFirst({
            where: {
                lead_number: params.slug,
                flag: 0,
                ...(allowedUserIds ? { rm_user_id: { in: allowedUserIds } } : {}),
            },
            select: { lead_id: true },
        });
        if (lead) redirect(`/leads/${lead.lead_id}/edit`);
    }

    return (
        <main className="main-content">
            <div className="card">
                <div className="card-body p-3">
                    <p>This lead was not found, or it is not assigned to you or your team.</p>
                    <Link href="/leads" className="btn btn-sm btn-primary">Manage Leads</Link>
                </div>
            </div>
        </main>
    );
}
