import { AuditLog } from '../models/index.js';
import { sendSuccess, getPagination, buildPaginationMeta } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listAuditLogs = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 30);
  const filter = { schoolId: req.schoolId };
  if (req.query.action) filter.action = { $regex: req.query.action, $options: 'i' };
  if (req.query.actorRole) filter.actorRole = req.query.actorRole;
  if (req.query.entityType) filter.entityType = req.query.entityType;

  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    AuditLog.countDocuments(filter),
  ]);
  return sendSuccess(res, items, 'Success', 200, buildPaginationMeta(total, page, limit));
});
