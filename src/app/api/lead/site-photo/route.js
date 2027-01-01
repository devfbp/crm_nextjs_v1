import prisma from '../../../../../lib/prisma';
import { requireLogin } from "../../session";
import { denyLeads } from "../../lead-access";
import { readSitePhoto } from "../../site-photo";

// ?lead_id=  the lead's site photos, newest first
// ?id=       one photo (lead_doc_id), as an image
export async function GET(request) {
  const denied = requireLogin();
  if (denied) return denied;
  try {
    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get('id'));
    const lead_id = parseInt(searchParams.get('lead_id'));
    const notFound = () => Response.json({ success: false, message: 'Photo not found' }, { status: 404 });

    if (id) {
      const doc = await prisma.lead_docs.findFirst({ where: { lead_doc_id: id, flag: 0 } });
      if (!doc) return notFound();
      const hidden = await denyLeads([doc.lead_id]);
      if (hidden) return hidden;
      const image = await readSitePhoto(doc);
      if (!image) return notFound();
      return new Response(image.buffer, {
        headers: {
          'Content-Type': image.type,
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'private, max-age=3600',
        },
      });
    }

    if (!lead_id) return Response.json({ success: false, message: 'lead_id is required' }, { status: 400 });
    const hidden = await denyLeads([lead_id]);
    if (hidden) return hidden;
    const docs = await prisma.lead_docs.findMany({
      where: { lead_id, flag: 0 },
      select: { lead_doc_id: true, lead_doc_name: true, created_at: true },
      orderBy: { lead_doc_id: 'desc' },
    });
    return Response.json(docs);
  } catch (error) {
    console.error('Error fetching site photos:', error);
    return Response.json({ success: false, message: error.message }, { status: 500 });
  }
}

export const dynamic = "force-dynamic";
