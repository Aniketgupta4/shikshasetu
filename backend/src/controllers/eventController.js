import { SchoolEvent } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';
import { upsertAutoPopup } from './popupController.js';

export const listEvents = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId };
  if (req.query.eventType) filter.eventType = req.query.eventType;
  if (req.query.month) {
    const [year, month] = req.query.month.split('-').map(Number);
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 0, 23, 59, 59));
    filter.$or = [
      { startDate: { $lte: end }, endDate: { $gte: start } },
    ];
  }
  const events = await SchoolEvent.find(filter).sort({ startDate: 1 }).lean();
  return sendSuccess(res, events);
});

export const createEvent = asyncHandler(async (req, res) => {
  const event = await SchoolEvent.create({
    ...req.body,
    schoolId: req.schoolId,
    isHoliday: req.body.eventType === 'Holiday' ? true : Boolean(req.body.isHoliday),
    createdBy: req.user._id,
  });
  await logAudit({ req, action: 'EVENT_CREATED', entityType: 'SchoolEvent', entityId: event._id, details: { title: event.title, eventType: event.eventType } });
  const catMap = { Holiday: 'School Holiday', Exam: 'Examination Scheduled', PTM: 'Parent-Teacher Meeting', Admission: 'Admission Open', Deadline: 'Admission Deadline', Event: 'School Event' };
  await upsertAutoPopup({
    schoolId: req.schoolId,
    sourceKey: `event:${event._id}`,
    data: {
      category: catMap[event.eventType] || 'School Event',
      title: event.title,
      titleHi: event.titleHi || '',
      description: event.description || `${event.eventType} scheduled at ${event.location || 'School Campus'}.`,
      priority: event.eventType === 'Holiday' ? 'Important' : 'Normal',
      metaInfo: `${event.eventType} • ${event.location || 'School Campus'}`,
      eventDate: event.startDate,
      actionLabel: 'View Calendar',
      actionLink: '/calendar',
      expiresAt: new Date(new Date(event.endDate).getTime() + 86400000),
      createdBy: req.user._id,
    },
  });
  return sendSuccess(res, event, 'Event added to calendar.', 201);
});

export const updateEvent = asyncHandler(async (req, res) => {
  const event = await SchoolEvent.findOneAndUpdate(
    { _id: req.params.id, schoolId: req.schoolId },
    req.body,
    { new: true }
  );
  if (!event) throw new ApiError(404, 'Event not found.');
  return sendSuccess(res, event, 'Event updated.');
});

export const deleteEvent = asyncHandler(async (req, res) => {
  const event = await SchoolEvent.findOneAndDelete({ _id: req.params.id, schoolId: req.schoolId });
  if (!event) throw new ApiError(404, 'Event not found.');
  return sendSuccess(res, null, 'Event deleted.');
});
