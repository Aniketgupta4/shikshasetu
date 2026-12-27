import { connectDB, disconnectDB } from '../config/db.js';
import {
  School,
  PrincipalProfile,
  HeroBanner,
  HomepageContent,
  Facility,
  GalleryItem,
  NavigationItem,
  FooterSettings,
  ContactSettings,
} from '../models/index.js';

async function run() {
  await connectDB();
  const school = await School.findOne({ isActive: true });
  if (!school) throw new Error('No active school found.');
  const sid = school._id;

  // School
  await School.findByIdAndUpdate(sid, {
    $set: {
      nameHi: 'शिक्षासेतु मॉडल वरिष्ठ माध्यमिक विद्यालय',
      taglineHi: 'गुणवत्तापूर्ण शिक्षा एवं डिजिटल प्रशासन',
    },
  });

  // Principal
  await PrincipalProfile.findOneAndUpdate(
    { schoolId: sid },
    {
      $set: {
        fullNameHi: 'प्रधानाचार्य / प्रधान शिक्षक',
        designationHi: 'प्रधानाचार्य',
        eyebrowHi: 'विद्यालय नेतृत्व',
        shortBioHi: 'कक्षा 9 से 12 के विद्यार्थियों के लिए सरल, अनुशासित और डिजिटल शिक्षा हेतु समर्पित।',
        welcomeMessageHi:
          'हमारे विद्यालय पोर्टल पर आपका स्वागत है। प्रधानाचार्य वेबसाइट प्रबंधन से अपनी जानकारी, फ़ोटो, योग्यता और संदेश कभी भी बदल सकते हैं।',
      },
    }
  );

  // Hero Banners (match by order)
  await HeroBanner.findOneAndUpdate(
    { schoolId: sid, order: 1 },
    {
      $set: {
        eyebrowHi: 'शिक्षा • अनुशासन • उत्कृष्टता • संस्कार',
        titleLine1Hi: 'उज्ज्वल,',
        titleHighlightHi: 'सशक्त और',
        titleLine2Hi: 'शिक्षित भारत का निर्माण',
        subtitleHi:
          'विज्ञान, वाणिज्य और कला संकाय में कक्षा 9 से 12 तक सरल, पारदर्शी और डिजिटल रूप से सशक्त शिक्षा।',
        primaryCtaTextHi: 'प्रवेश के लिए आवेदन करें',
        secondaryCtaTextHi: 'विद्यालय के बारे में',
      },
    }
  );
  await HeroBanner.findOneAndUpdate(
    { schoolId: sid, order: 2 },
    {
      $set: {
        eyebrowHi: 'आधुनिक शिक्षा • कक्षा 9 – 12',
        titleLine1Hi: 'आधुनिक प्रयोगशालाएँ,',
        titleHighlightHi: 'स्मार्ट कक्षाएँ और',
        titleLine2Hi: 'सर्वांगीण विकास',
        subtitleHi:
          'ऑनलाइन प्रवेश, सुरक्षित दस्तावेज़ जाँच, उपस्थिति रिकॉर्ड और परीक्षा परिणाम — सब कुछ एक ही विद्यालय पोर्टल पर।',
        primaryCtaTextHi: 'आवेदन की स्थिति देखें',
        secondaryCtaTextHi: 'प्रवेश संबंधी जानकारी',
      },
    }
  );

  // Homepage Content
  await HomepageContent.findOneAndUpdate(
    { schoolId: sid },
    {
      $set: {
        topBarTaglineHi: 'वरिष्ठ माध्यमिक शिक्षा • कक्षा 9 – 12',
        topBarSubTaglineHi: 'डिजिटल विद्यालय प्रशासन पोर्टल',
        whoWeAreHeadingHi: 'हमारे बारे में',
        whoWeAreTextHi:
          'एक वरिष्ठ माध्यमिक विद्यालय पोर्टल जो विज्ञान, वाणिज्य और कला संकाय में कक्षा 9, 10, 11 और 12 के विद्यार्थियों को आधुनिक प्रयोगशालाओं, डिजिटल उपस्थिति और पारदर्शी व्यवस्था के साथ बेहतर शिक्षा प्रदान करता है।',
        whoWeAreCtaTextHi: 'और जानें',
        missionBadgeHi: 'नींव से उत्कृष्टता तक',
        missionHeadingHi: 'हम क्यों',
        missionHeadingOrangeHi: 'शिक्षित करते हैं',
        missionTextHi:
          'अच्छी शिक्षा परिवारों और समाज को आगे बढ़ाती है। अनुशासित शिक्षण, प्रयोगात्मक ज्ञान और संस्कारों के माध्यम से हम हर विद्यार्थी को उज्ज्वल भविष्य के लिए तैयार करते हैं।',
        missionCtaTextHi: 'सभी सुविधाएँ देखें',
        campusBannerTitleHi: 'परिसर एवं',
        campusBannerHighlightHi: 'सुविधाएँ',
        campusBannerCtaTextHi: 'सभी सुविधाएँ देखें',
        achievementsHeadingHi: 'उपलब्धियाँ एवं',
        achievementsHighlightHi: 'गौरव',
        achievementsSubtextHi:
          'प्रधानाचार्य डैशबोर्ड → वेबसाइट प्रबंधन → उपलब्धियाँ से विद्यालय की वास्तविक उपलब्धियाँ और पुरस्कार जोड़ें।',
        aboutHistoryHi: 'विद्यालय का इतिहास वेबसाइट प्रबंधन से अद्यतन करें।',
        aboutMissionHi: 'सभी विद्यार्थियों को समान, सुलभ और गुणवत्तापूर्ण शिक्षा प्रदान करना।',
        aboutVisionHi: 'प्रत्येक विद्यार्थी को आत्मनिर्भर, शिक्षित और जिम्मेदार नागरिक बनाना।',
      },
    }
  );

  // Facilities
  const facTranslations = [
    ['Smart Classrooms', 'स्मार्ट कक्षाएँ', 'विज्ञान, गणित और मानविकी विषयों के लिए प्रोजेक्टर युक्त सरल और आधुनिक कक्षाएँ।', 'शैक्षणिक'],
    ['Science Laboratories', 'विज्ञान प्रयोगशालाएँ', 'कक्षा 9 से 12 के प्रयोगात्मक अध्ययन हेतु भौतिकी, रसायन और जीव विज्ञान की आधुनिक प्रयोगशालाएँ।', 'प्रयोगशाला'],
    ['Computer Laboratory', 'कंप्यूटर प्रयोगशाला', 'कंप्यूटर शिक्षा, बेसिक कोडिंग और ऑनलाइन परीक्षाओं के लिए आधुनिक कंप्यूटर लैब।', 'तकनीक'],
    ['Central Library', 'पुस्तकालय', 'पाठ्यपुस्तकें, संदर्भ पुस्तकें, हिन्दी-अंग्रेज़ी पत्रिकाएँ और शांत अध्ययन कक्ष।', 'पुस्तकालय'],
    ['Sports & Playground', 'खेल का मैदान', 'दौड़, टीम खेल और वार्षिक विद्यालय खेल प्रतियोगिताओं हेतु खुला मैदान।', 'खेल'],
    ['Safe & Accessible Campus', 'सुरक्षित और स्वच्छ परिसर', 'स्वच्छ पेयजल, सुरक्षित प्रवेश द्वार और सभी विद्यार्थियों के लिए सुगम व्यवस्था।', 'परिसर'],
  ];
  for (const [enTitle, hiTitle, hiDesc, hiCat] of facTranslations) {
    await Facility.updateMany(
      { schoolId: sid, title: enTitle },
      { $set: { titleHi: hiTitle, descriptionHi: hiDesc, categoryHi: hiCat } }
    );
  }

  // Gallery
  const galTranslations = [
    ['School Campus View', 'विद्यालय परिसर का दृश्य', 'मुख्य शैक्षणिक भवन और हरा-भरा प्रांगण।', 'परिसर'],
    ['Science Laboratory', 'विज्ञान प्रयोगशाला', 'प्रयोगात्मक अध्ययन के लिए सुसज्जित कक्ष।', 'शिक्षण'],
    ['School Leadership Desk', 'प्रधानाचार्य कक्ष', 'प्रधानाचार्य कार्यालय एवं अध्ययन क्षेत्र।', 'परिसर'],
  ];
  for (const [enTitle, hiTitle, hiDesc, hiCat] of galTranslations) {
    await GalleryItem.updateMany(
      { schoolId: sid, title: enTitle },
      { $set: { titleHi: hiTitle, descriptionHi: hiDesc, categoryHi: hiCat } }
    );
  }

  // Footer
  const footer = await FooterSettings.findOne({ schoolId: sid });
  if (footer) {
    footer.descriptionHi = 'कक्षा 9 से 12 तक सुलभ माध्यमिक शिक्षा और पारदर्शी डिजिटल विद्यालय प्रशासन के लिए समर्पित।';
    footer.copyrightTextHi = '© 2026 शिक्षासेतु मॉडल वरिष्ठ माध्यमिक विद्यालय। सर्वाधिकार सुरक्षित।';
    if (Array.isArray(footer.columns)) {
      const colMap = {
        'ABOUT & ACADEMICS': 'परिचय एवं शिक्षा',
        'ADMISSIONS & PORTALS': 'प्रवेश एवं पोर्टल',
        'Quick Links': 'महत्वपूर्ण लिंक',
      };
      const linkMap = {
        'About School': 'विद्यालय के बारे में',
        "Principal's Message": 'प्रधानाचार्य का संदेश',
        'Faculty Directory': 'शिक्षक सूची',
        'Classes & Facilities': 'कक्षाएँ और सुविधाएँ',
        'Photo Gallery': 'फ़ोटो गैलरी',
        'Online Admission': 'ऑनलाइन प्रवेश',
        'Admission Guidelines': 'प्रवेश संबंधी जानकारी',
        'Track Application': 'आवेदन की स्थिति',
        'Notice Board': 'सूचना पट्ट',
        'Portal Login': 'लॉगिन पोर्टल',
      };
      footer.columns = footer.columns.map((c) => ({
        ...c.toObject?.() || c,
        headingHi: colMap[c.heading] || c.headingHi || '',
        links: (c.links || []).map((l) => ({
          ...l.toObject?.() || l,
          labelHi: linkMap[l.label] || l.labelHi || '',
        })),
      }));
    }
    await footer.save();
  }

  // Contact
  await ContactSettings.findOneAndUpdate(
    { schoolId: sid },
    {
      $set: {
        addressHi: 'वेबसाइट प्रबंधन → संपर्क सेटिंग्स में पता जोड़ें',
        openingHoursHi: 'सोमवार – शनिवार, सुबह 8:00 बजे – दोपहर 2:30 बजे',
        helplineTextHi: 'संपर्क / हेल्पलाइन',
      },
    }
  );

  // Navigation items
  const navMap = {
    Home: 'मुख्य पृष्ठ',
    About: 'विद्यालय के बारे में',
    'About School': 'विद्यालय के बारे में',
    Principal: 'प्रधानाचार्य',
    Faculty: 'शिक्षक',
    Facilities: 'सुविधाएँ',
    Gallery: 'गैलरी',
    Notices: 'सूचनाएँ',
    Calendar: 'कैलेंडर',
    Contact: 'संपर्क',
  };
  const navItems = await NavigationItem.find({ schoolId: sid });
  for (const n of navItems) {
    if (navMap[n.label]) {
      n.labelHi = navMap[n.label];
      await n.save();
    }
  }

  console.log('✅ Hindi CMS fields populated successfully in MongoDB Atlas!');
  await disconnectDB();
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
