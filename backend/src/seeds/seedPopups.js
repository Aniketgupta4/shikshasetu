import { connectDB, disconnectDB } from '../config/db.js';
import { School, FooterSettings, OnlineTest, Exam, SchoolEvent, PopupNotification, ContactSettings } from '../models/index.js';

async function sync() {
  await connectDB();
  const school = await School.findOne({ isActive: true });
  if (!school) throw new Error('No school found.');
  const sid = school._id;

  // Ensure WhatsApp link is populated on FooterSettings from ContactSettings
  const contact = await ContactSettings.findOne({ schoolId: sid }).lean();
  const waNum = (contact?.whatsapp || '+919829000199').replace(/[^0-9]/g, '');
  await FooterSettings.findOneAndUpdate(
    { schoolId: sid },
    {
      $set: {
        'socialLinks.whatsapp': `https://wa.me/${waNum}`,
        'socialEnabled.whatsapp': true,
        'socialEnabled.instagram': true,
        'socialEnabled.facebook': true,
        'socialEnabled.youtube': true,
        'socialEnabled.linkedin': true,
      },
    }
  );

  // Sync live popups from real DB records (deduplicated via sourceKey!)
  const tests = await OnlineTest.find({ schoolId: sid, status: { $in: ['published', 'scheduled'] } }).populate('classId subjectId').lean();
  const now = Date.now();
  for (const t of tests) {
    const isLive = new Date(t.startTime).getTime() <= now && new Date(t.endTime).getTime() >= now;
    await PopupNotification.findOneAndUpdate(
      { schoolId: sid, sourceKey: `online_test:${t._id}` },
      {
        $set: {
          schoolId: sid,
          category: isLive ? 'Online Test Available' : 'Examination Scheduled',
          title: t.title,
          titleHi: t.titleHi || '',
          description: t.instructions || t.description || 'Log in securely to view instructions and attempt this examination.',
          priority: isLive ? 'Important' : 'Normal',
          metaInfo: `${t.classId?.name || ''} • ${t.subjectId?.name || ''} • ${t.durationMinutes} mins`,
          eventDate: t.startTime,
          actionLabel: isLive ? 'Attempt Online Test' : 'View Examination Details',
          actionLink: '/login',
          publishAt: new Date(),
          expiresAt: t.endTime,
          status: 'published',
          showAsPopup: true,
          showInCenter: true,
          displayMode: 'until_dismissed',
        },
      },
      { upsert: true, new: true }
    );
  }

  const pubExam = await Exam.findOne({ schoolId: sid, status: 'Published' }).lean();
  if (pubExam) {
    await PopupNotification.findOneAndUpdate(
      { schoolId: sid, sourceKey: `exam_result:${pubExam._id}` },
      {
        $set: {
          schoolId: sid,
          category: 'Examination Result Declared',
          title: `Results Declared: ${pubExam.name}`,
          titleHi: `परिणाम घोषित: ${pubExam.name}`,
          description: `Official results for ${pubExam.name} have been declared. Log in securely as a student or parent to check your marks and download the PDF report card.`,
          priority: 'Important',
          metaInfo: `${pubExam.examType} • Declared ${new Date(pubExam.publishedAt || Date.now()).toLocaleDateString('en-IN')}`,
          eventDate: pubExam.publishedAt || new Date(),
          actionLabel: 'Check Your Result',
          actionLink: '/login',
          publishAt: new Date(Date.now() - 60000),
          expiresAt: new Date(Date.now() + 21 * 86400000),
          status: 'published',
          showAsPopup: true,
          showInCenter: true,
          displayMode: 'until_dismissed',
        },
      },
      { upsert: true, new: true }
    );
  }

  const holiday = await SchoolEvent.findOne({ schoolId: sid, isHoliday: true, endDate: { $gte: new Date(Date.now() - 86400000) } }).sort({ startDate: 1 }).lean();
  if (holiday) {
    await PopupNotification.findOneAndUpdate(
      { schoolId: sid, sourceKey: `event:${holiday._id}` },
      {
        $set: {
          schoolId: sid,
          category: 'School Holiday',
          title: holiday.title,
          titleHi: holiday.titleHi || '',
          description: holiday.description || 'School will remain closed on the scheduled holiday date.',
          priority: 'Important',
          metaInfo: `Holiday • ${new Date(holiday.startDate).toLocaleDateString('en-IN')}`,
          eventDate: holiday.startDate,
          actionLabel: 'View Calendar',
          actionLink: '/calendar',
          publishAt: new Date(Date.now() - 120000),
          expiresAt: new Date(new Date(holiday.endDate).getTime() + 2 * 86400000),
          status: 'published',
          showAsPopup: true,
          showInCenter: true,
          displayMode: 'until_dismissed',
        },
      },
      { upsert: true, new: true }
    );
  }

  console.log('✅ Synced real popup notifications & WhatsApp social link!');
  await disconnectDB();
}

sync().catch((e) => { console.error(e); process.exit(1); });
