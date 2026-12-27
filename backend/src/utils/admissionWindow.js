/**
 * Compute server-side seasonal admission window status in the school's configured timezone.
 * Returns one of: 'Upcoming' | 'Open' | 'Closing Soon' | 'Closed' | 'Under Review' | 'Completed'
 */

function dateKeyInTz(date, timeZone = 'Asia/Kolkata') {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(date));
  } catch {
    return new Date(date).toISOString().slice(0, 10);
  }
}

function diffDays(fromKey, toKey) {
  const a = new Date(`${fromKey}T00:00:00Z`).getTime();
  const b = new Date(`${toKey}T00:00:00Z`).getTime();
  return Math.round((b - a) / 86400000);
}

export function computeAdmissionWindow(sessionDoc, fallbackOpenFlag = true) {
  if (!sessionDoc) {
    return {
      configured: false,
      status: fallbackOpenFlag ? 'Open' : 'Closed',
      canSubmitNew: Boolean(fallbackOpenFlag),
      sessionName: '',
      openingDate: null,
      closingDate: null,
      effectiveClosingDate: null,
      extensionUntil: null,
      extensionReason: '',
      manualOverride: 'auto',
      timezone: 'Asia/Kolkata',
      daysUntilOpen: null,
      daysUntilClose: null,
      eligibleClasses: [],
      requiredDocuments: [],
      eligibilityCriteria: '',
      eligibilityCriteriaHi: '',
      guidelines: '',
      guidelinesHi: '',
      announcementTitle: '',
      announcementTitleHi: '',
      announcementBody: '',
      announcementBodyHi: '',
      instructions: '',
      instructionsHi: '',
      contactInfo: '',
      contactInfoHi: '',
    };
  }

  const tz = sessionDoc.timezone || 'Asia/Kolkata';
  const todayKey = dateKeyInTz(new Date(), tz);
  const openKey = dateKeyInTz(sessionDoc.openingDate, tz);
  const baseCloseKey = dateKeyInTz(sessionDoc.closingDate, tz);
  const extKey = sessionDoc.extensionUntil ? dateKeyInTz(sessionDoc.extensionUntil, tz) : null;
  const effectiveCloseDate =
    extKey && extKey > baseCloseKey ? sessionDoc.extensionUntil : sessionDoc.closingDate;
  const effectiveCloseKey = dateKeyInTz(effectiveCloseDate, tz);

  const daysUntilOpen = diffDays(todayKey, openKey);
  const daysUntilClose = diffDays(todayKey, effectiveCloseKey);
  const soonWindow = Number(sessionDoc.closingSoonDays) || 14;
  const override = sessionDoc.manualOverride || 'auto';

  let status = 'Closed';
  let canSubmitNew = false;

  if (override === 'completed') {
    status = 'Completed';
    canSubmitNew = false;
  } else if (override === 'under_review') {
    status = 'Under Review';
    canSubmitNew = false;
  } else if (override === 'closed') {
    status = 'Closed';
    canSubmitNew = false;
  } else if (override === 'open') {
    status = daysUntilClose >= 0 && daysUntilClose <= soonWindow ? 'Closing Soon' : 'Open';
    canSubmitNew = true;
  } else {
    // Automatic date-based calculation
    if (todayKey < openKey) {
      status = 'Upcoming';
      canSubmitNew = false;
    } else if (todayKey > effectiveCloseKey) {
      status = 'Closed';
      canSubmitNew = false;
    } else if (daysUntilClose <= soonWindow) {
      status = 'Closing Soon';
      canSubmitNew = true;
    } else {
      status = 'Open';
      canSubmitNew = true;
    }
  }

  return {
    configured: true,
    _id: sessionDoc._id,
    sessionName: sessionDoc.sessionName,
    academicSessionId: sessionDoc.academicSessionId || null,
    status,
    canSubmitNew,
    manualOverride: override,
    timezone: tz,
    openingDate: sessionDoc.openingDate,
    closingDate: sessionDoc.closingDate,
    effectiveClosingDate: effectiveCloseDate,
    extensionUntil: sessionDoc.extensionUntil || null,
    extensionReason: sessionDoc.extensionReason || '',
    closingSoonDays: soonWindow,
    daysUntilOpen,
    daysUntilClose,
    eligibleClasses: (sessionDoc.eligibleClasses || []).map((c) => ({
      classId: c.classId || null,
      className: c.className,
      numericLevel: c.numericLevel,
      enabled: c.enabled !== false,
      seats: c.seats || 0,
      streams: c.streams || [],
    })),
    requiredDocuments: sessionDoc.requiredDocuments || [],
    eligibilityCriteria: sessionDoc.eligibilityCriteria || '',
    eligibilityCriteriaHi: sessionDoc.eligibilityCriteriaHi || '',
    guidelines: sessionDoc.guidelines || '',
    guidelinesHi: sessionDoc.guidelinesHi || '',
    announcementTitle: sessionDoc.announcementTitle || '',
    announcementTitleHi: sessionDoc.announcementTitleHi || '',
    announcementBody: sessionDoc.announcementBody || '',
    announcementBodyHi: sessionDoc.announcementBodyHi || '',
    instructions: sessionDoc.instructions || '',
    instructionsHi: sessionDoc.instructionsHi || '',
    contactInfo: sessionDoc.contactInfo || '',
    contactInfoHi: sessionDoc.contactInfoHi || '',
  };
}
