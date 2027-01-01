import fs from 'fs/promises';
import path from 'path';
import prisma from '../../../lib/prisma';
import { SITE_VISIT_DONE, SITE_PHOTO_MAX_MB } from '@/component/utils/lead-status-flow';
import { getSessionFromToken } from './session';

// Outside /public on purpose: these photos must not be open to anyone with the link.
const UPLOAD_DIR = 'src/uploads/lead-docs';

const badRequest = (message) => Response.json({ success: false, message }, { status: 400 });

// The lead form and the mobile app send plain JSON, or, with a photo, form data holding the same
// JSON in "data" and the image in "site_photo".
export async function readLeadRequest(request) {
  if (!request.headers.get('content-type')?.includes('multipart/form-data')) {
    return { req: await request.json(), photo: null };
  }
  const formData = await request.formData();
  const photo = formData.get('site_photo');
  return {
    req: JSON.parse(formData.get('data')),
    photo: photo && typeof photo !== 'string' && photo.size > 0 ? photo : null,
  };
}

// Returns a 400 response when a non-admin moves any of these leads to Site Visit
// Done without a photo, otherwise null. Leads already in that status are not
// asked again, so their remarks and schedule date can still be updated.
export async function denyMissingSitePhoto(leadIds, toStatusId, photo) {
  if (photo || parseInt(toStatusId) !== SITE_VISIT_DONE) return null;
  if ([1, 2].includes(getSessionFromToken()?.role_id)) return null;
  const moving = await prisma.lead.count({
    where: {
      lead_id: { in: leadIds.map((id) => parseInt(id)) },
      lead_status_id: { not: SITE_VISIT_DONE },
    },
  });
  return moving ? badRequest('Please upload a site photo to set the status to Site Visit Done.') : null;
}

// Reads the type from the file's first bytes: the name and type sent by the
// browser can say anything.
function imageExtension(buffer) {
  if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpg';
  if (buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'png';
  if (buffer.toString('latin1', 0, 4) === 'RIFF' && buffer.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}

// The installed app has no photo field yet, so asking for one would block its
// users. Set SITE_PHOTO_REQUIRED_IN_APP=yes in .env once the new app is out.
export async function denyMissingSitePhotoInApp(leadIds, toStatusId, photo) {
  if (process.env.SITE_PHOTO_REQUIRED_IN_APP !== 'yes') return null;
  return denyMissingSitePhoto(leadIds, toStatusId, photo);
}

// Writes the photo to disk. Returns { denied } when it is not acceptable,
// otherwise { doc, remove }: the lead_docs row to save, and a cleanup for when
// saving that row fails.
export async function storeSitePhoto(photo, leadId, userId) {
  if (photo.size > SITE_PHOTO_MAX_MB * 1024 * 1024) {
    return { denied: badRequest(`The site photo must be smaller than ${SITE_PHOTO_MAX_MB} MB.`) };
  }
  const buffer = Buffer.from(await photo.arrayBuffer());
  const extension = imageExtension(buffer);
  if (!extension) return { denied: badRequest('The site photo must be a JPG, PNG or WEBP image.') };

  const fileName = `site-visit_${parseInt(leadId)}_${Date.now()}.${extension}`;
  const fullPath = path.join(process.cwd(), UPLOAD_DIR, fileName);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, buffer);
  return {
    doc: {
      lead_doc_name: fileName,
      lead_id: parseInt(leadId),
      file_path: `${UPLOAD_DIR}/${fileName}`,
      created_at: new Date(),
      created_by: userId ?? null,
    },
    remove: () => fs.unlink(fullPath).catch(() => {}),
  };
}

// Saves the status and its photo together or not at all. leadUpdate is a
// prisma.lead.update() that has not been awaited.
export async function saveLeadWithPhoto(leadUpdate, sitePhoto) {
  try {
    const [lead] = await prisma.$transaction(
      sitePhoto ? [leadUpdate, prisma.lead_docs.create({ data: sitePhoto.doc })] : [leadUpdate]
    );
    return lead;
  } catch (error) {
    await sitePhoto?.remove();
    throw error;
  }
}

const IMAGE_TYPES = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

// Returns null when the file is missing or is not a site photo.
export async function readSitePhoto(doc) {
  const fileName = path.basename(doc.file_path ?? '');
  const type = IMAGE_TYPES[path.extname(fileName)];
  if (!type) return null;
  try {
    return { type, buffer: await fs.readFile(path.join(process.cwd(), UPLOAD_DIR, fileName)) };
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}
