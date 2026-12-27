import { AuditLog } from '../models/index.js';

export async function logAudit({ req, schoolId, actor, action, entityType, entityId = '', details = {} }) {
  try {
    const resolvedSchoolId = schoolId || actor?.schoolId || req?.user?.schoolId;
    if (!resolvedSchoolId) return;
    const resolvedActor = actor || req?.user;
    await AuditLog.create({
      schoolId: resolvedSchoolId,
      actorId: resolvedActor?._id || null,
      actorName: resolvedActor?.name || 'System',
      actorRole: resolvedActor?.role || 'system',
      action,
      entityType,
      entityId: String(entityId || ''),
      details,
      ipAddress: req?.ip || req?.connection?.remoteAddress || '',
    });
  } catch (err) {
    console.error('Audit log error:', err.message);
  }
}
