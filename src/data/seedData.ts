import {
  CreativeWork,
  DepartedFriend,
  MemberProfile,
  NoticeItem,
  PhotoAlbum,
  SiteConfig,
  VideoItem,
} from '../types';

export const HERITAGE_IMAGES = {
  heroCampus: '/src/assets/images/hero_campus_1798036723046.jpg',
  reunionBanner: '/src/assets/images/reunion_banner_1798036723995.jpg',
  gallerySports: '/src/assets/images/gallery_sports_1798036723252.jpg',
  galleryVeranda: '/src/assets/images/gallery_veranda_1798036723198.jpg',
  memorialCandle: '/src/assets/images/memorial_candle_1798036725384.jpg',
};

export const INITIAL_SITE_CONFIG: SiteConfig = {
  logoUrl: '',
  historyTitleEn: 'The Story of COC 86',
  historyTitleBn: 'সিওসি ৮৬ সৃষ্টির ইতিহাস',
  historyBodyEn: `Founded on the lasting brotherhood forged along the sunlit arched verandas of Chattogram Collegiate School (established 1836), the SSC 1986 batch remained connected across decades, cities, and continents.

What began as informal winter addas near Ice Factory Road and memorable Eid gatherings in Chattogram evolved in 2011 into Club of Chittagong Collegiates 86 (COC 86) — guided by the spirit of "Rhythm of Friendship".

Over four decades since our SSC examination in 1986, batchmates have built distinguished lives as physicians, engineers, educators, entrepreneurs, public servants, and authors across Bangladesh, North America, Europe, Australia, and the Middle East. Whenever a friend faces a medical emergency, a family milestone, or a moment of sorrow, COC 86 responds as one united family.

This digital archive preserves our shared photographs, video memories, departed friends' tributes, and creative achievements so that the Rhythm of Friendship lives on gracefully for our families and future generations.`,
  historyBodyBn: `১৮৩৬ সালে প্রতিষ্ঠিত ঐতিহ্যবাহী চট্টগ্রাম কলেজিয়েট স্কুলের লাল ইটের খিলানযুক্ত বারান্দায় যে অটুট বন্ধুত্বের জন্ম হয়েছিল, এসএসসি ১৯৮৬ ব্যাচের সেই প্রাণের সম্পর্ক চার দশক পেরিয়ে আজও সমান উজ্জ্বল।

আইস ফ্যাক্টরি রোডের শীতের আড্ডা আর চট্টগ্রামের ঈদ পুনর্মিলনী থেকে ২০১১ সালে আনুষ্ঠানিক রূপ নেয় "Club of Chittagong Collegiates 86 (COC 86)"—যার মূলমন্ত্র "Rhythm of Friendship" বা বন্ধুত্বের ছন্দ।

১৯৮৬ সালের এসএসসি পরীক্ষার পর দেশ ও বিদেশের নানা প্রান্তে ছড়িয়ে পড়েও আমাদের বন্ধুরা চিকিৎসক, প্রকৌশলী, শিক্ষক, উদ্যোক্তা, সরকারি কর্মকর্তা ও লেখক হিসেবে সুনামের সাথে কাজ করছেন। কোনো বন্ধুর অসুস্থতা, পারিবারিক আনন্দ কিংবা শোকের মুহূর্তে COC 86 আজও এক পরিবারের মতো পাশে দাঁড়ায়।

আমাদের স্মৃতিময় আলোকচিত্র, ভিডিও আর্কাইভ, প্রয়াত বন্ধুদের শ্রদ্ধাঞ্জলি এবং বন্ধুদের সৃজনশীল কাজগুলো এক ছাদের নিচে সংরক্ষণ করতেই এই ডিজিটাল প্ল্যাটফর্ম—যেন ৮৬ ব্যাচের বন্ধুত্বের ছন্দ আমাদের পরিবার ও আগামী প্রজন্মের কাছে চিরভাস্বর থাকে।`,
  timelineItems: [
    {
      id: 't1',
      year: '1986',
      titleEn: 'SSC Examination & Farewell from Campus',
      titleBn: 'এসএসসি পরীক্ষা ও স্কুল প্রাঙ্গণ থেকে বিদায়',
      descriptionEn:
        'Our batch completed SSC from Chattogram Collegiate School, carrying forward cherished memories of morning assemblies, football tournaments, and beloved teachers.',
      descriptionBn:
        'সকালের অ্যাসেম্বলি, খেলার মাঠের উন্মাদনা আর প্রিয় শিক্ষকদের স্নেহ বুকে নিয়ে চট্টগ্রাম কলেজিয়েট স্কুল থেকে এসএসসি সম্পন্ন করি।',
    },
    {
      id: 't2',
      year: '2006',
      titleEn: '20-Year Silver Reunion in Chattogram',
      titleBn: 'চট্টগ্রামে ২০ বছর পূর্তি পুনর্মিলনী',
      descriptionEn:
        'More than 110 friends reunited at the old campus courtyard after two decades, sparking the vision for an organized batch fellowship.',
      descriptionBn:
        'দুই দশক পর প্রিয় স্কুল প্রাঙ্গণে ১১০ জনেরও বেশি বন্ধু মিলিত হই; সেখান থেকেই প্রাতিষ্ঠানিক সংগঠনের স্বপ্ন জন্ম নেয়।',
    },
    {
      id: 't3',
      year: '2011',
      titleEn: 'Formal Founding of COC 86 (ESTD 2011)',
      titleBn: 'সিওসি ৮৬-এর আনুষ্ঠানিক প্রতিষ্ঠা (স্থাপিত ২০১১)',
      descriptionEn:
        'Club of Chittagong Collegiates 86 (COC 86) was formally established with the timeless motto "Rhythm of Friendship", uniting batchmates home and abroad.',
      descriptionBn:
        '"Rhythm of Friendship" মূলমন্ত্র নিয়ে দেশ-বিদেশের বন্ধুদের একত্রিত করতে ২০১১ সালে আনুষ্ঠানিকভাবে "Club of Chittagong Collegiates 86 (COC 86)" প্রতিষ্ঠিত হয়।',
    },
    {
      id: 't4',
      year: '2026',
      titleEn: '40th Year Ruby Jubilee & Digital Archive',
      titleBn: '৪০ বছর পূর্তি ও ডিজিটাল আর্কাইভ',
      descriptionEn:
        'Celebrating forty unforgettable years of friendship with this bilingual Alumni Portal (PWA) preserving our collective heritage securely.',
      descriptionBn:
        'বন্ধুত্বের গৌরবময় ৪০ বছর পূর্তি উপলক্ষে স্মৃতি, ছবি, ভিডিও ও ডিরেক্টরি সুরক্ষিতভাবে সংরক্ষণের জন্য এই দ্বিভাষিক ডিজিটাল পোর্টাল চালু করা হলো।',
    },
  ],
  logoTitleEn: 'Symbolism of the COC 86 Emblem',
  logoTitleBn: 'সিওসি ৮৬ লোগোর প্রতীকী ব্যাখ্যা',
  logoBodyEn: `The official circular white-background emblem of Club of Chittagong Collegiates 86 (COC 86) honors our shared roots, our slogan "Rhythm of Friendship", and our founding year ESTD. 2011.

1. Pure White Circular Field: Stands for clarity, honesty, openness, and the warm welcome extended to every classmate and their family.
2. Deep Forest Green (#116530): Symbolizes lush Chattogram hills, enduring vitality, harmony, and the lifelong trust uniting our SSC 1986 batchmates.
3. Warm Orange-Gold (#D95D24): Represents golden memories, warmth of brotherhood, optimism, and the radiant light of knowledge we carry forward.
4. Heritage Maroon (#7A1C24): Echoes the timeless red-brick heritage of our beloved school verandas, dignity, devotion, and heartfelt camaraderie.
5. Concentric Rings & "COC 86": Anchors our proud identity as the SSC 1986 Collegians — unbroken friendship since ESTD. 2011.

Note: Administrators can upload the exact official PNG/JPG logo file directly from the Admin Panel or Logo page anytime.`,
  logoBodyBn: `"Club of Chittagong Collegiates 86 (COC 86)"-এর সাদা পটভূমির অফিশিয়াল বৃত্তাকার লোগোটি আমাদের ঐতিহ্য, "Rhythm of Friendship" মূলমন্ত্র এবং প্রতিষ্ঠাবর্ষ ২০১১-কে ধারণ করে।

১. শুভ্র সাদা বৃত্তাকার পটভূমি: স্বচ্ছতা, সততা, উদারতা এবং প্রতিটি বন্ধু ও তাঁদের পরিবারের প্রতি আন্তরিক স্বাগতের প্রতীক।
২. গাঢ় বন-সবুজ (#116530): চট্টগ্রামের সবুজ পাহাড়, প্রাণশক্তি, সম্প্রীতি এবং ৮৬ ব্যাচের বন্ধুদের অটুট আস্থার প্রতীক।
৩. উষ্ণ কমলা-সোনালি (#D95D24): আশির দশকের সোনালি স্কুলস্মৃতি, আন্তরিকতা, আশাবাদ এবং জ্ঞানের উজ্জ্বল আলোর প্রকাশ।
৪. মেরুন (#7A1C24): প্রিয় স্কুলের লাল ইটের বারান্দার ঐতিহ্য, মর্যাদা, শ্রদ্ধা ও গভীর বন্ধুত্বের বন্ধন।
৫. সমকেন্দ্রিক বৃত্ত ও "COC 86": ২০১১ সালে প্রতিষ্ঠিত আমাদের অটুট বন্ধুত্ব এবং এসএসসি ১৯৮৬ ব্যাচের ঐক্যবদ্ধ পরিচয়ের ধারক।

বিঃদ্রঃ অ্যাডমিনরা যেকোনো সময় অ্যাডমিন প্যানেল বা লোগো পাতা থেকে অফিশিয়াল লোগোর ছবি আপলোড বা লিংক পরিবর্তন করতে পারবেন।`,
  facebookGroupUrl: 'https://www.facebook.com/groups/coc86official',
  whatsappGroupUrl: 'https://chat.whatsapp.com/COC86CollegiateFriends',
};

export const INITIAL_NOTICES: NoticeItem[] = [
  {
    id: 'notice-1',
    titleEn: '40th Year Ruby Jubilee Registration Open',
    titleBn: '৪০ বছর পূর্তি (রুবি জুবিলি) রেজিস্ট্রেশন শুরু হয়েছে',
    bodyEn:
      'All SSC 1986 batchmates are warmly invited to confirm their participation and update family details in the Member Directory ahead of our winter reunion in Chattogram.',
    bodyBn:
      'চট্টগ্রামে আসন্ন শীতকালীন পুনর্মিলনী উপলক্ষে সকল এসএসসি ১৯৮৬ ব্যাচমেটকে অংশগ্রহণ নিশ্চিত করতে এবং ডিরেক্টরিতে পারিবারিক তথ্য হালনাগাদ করতে আন্তরিক অনুরোধ জানানো হচ্ছে।',
    category: 'reunion',
    dateLabel: '18 Dec 2026',
    pinned: true,
    authorUid: 'seed-admin',
  },
  {
    id: 'notice-2',
    titleEn: 'Batch Blood Donor Network Updated',
    titleBn: 'ব্যাচের জরুরি রক্তদাতা তালিকা হালনাগাদ',
    bodyEn:
      'Approved members can now filter the Friends Directory directly by Blood Group (A+, B+, O+, AB+, and Rh-negative groups) for urgent family medical support.',
    bodyBn:
      'জরুরি প্রয়োজনে অনুমোদিত বন্ধুরা এখন বন্ধুদের ডিরেক্টরি থেকে সরাসরি রক্তের গ্রুপ অনুযায়ী (A+, B+, O+, AB+ ও নেগেটিভ) অনুসন্ধান করতে পারবেন।',
    category: 'welfare',
    dateLabel: '05 Dec 2026',
    pinned: false,
    authorUid: 'seed-admin',
  },
  {
    id: 'notice-3',
    titleEn: 'Share Rare 1984–1986 School Photos to Drive',
    titleBn: '১৯৮৪–১৯৮৬ সালের দুর্লভ স্কুল ছবি গুগল ড্রাইভে শেয়ার করুন',
    bodyEn:
      'If you have old printed class photos, picnic albums, or sports day snapshots from our Collegiate days, please reach out to our Admin team to preserve them in the shared Google Drive archive.',
    bodyBn:
      'আপনার সংগ্রহে যদি স্কুলজীবনের পুরোনো ক্লাস ছবি, পিকনিক অ্যালবাম বা ক্রীড়া প্রতিযোগিতার ছবি থাকে, তবে তা গুগল ড্রাইভ আর্কাইভে সংরক্ষণের জন্য অ্যাডমিন টিমের সাথে যোগাযোগ করুন।',
    category: 'general',
    dateLabel: '22 Nov 2026',
    pinned: false,
    authorUid: 'seed-admin',
  },
  {
    id: 'notice-4',
    titleEn: 'Annual Prayer & Remembrance Gathering',
    titleBn: 'প্রয়াত বন্ধুদের স্মরণে বার্ষিক দোয়া ও স্মরণসভা',
    bodyEn:
      'We humbly invite all friends and families to join our solemn remembrance session honoring our beloved departed classmates of SSC 1986.',
    bodyBn:
      'আমাদের প্রয়াত প্রিয় বন্ধুদের আত্মার মাগফিরাত কামনায় আয়োজিত বার্ষিক দোয়া ও স্মরণসভায় সকল বন্ধু ও পরিবারকে উপস্থিত থাকার অনুরোধ জানানো হচ্ছে।',
    category: 'memorial',
    dateLabel: '10 Nov 2026',
    pinned: false,
    authorUid: 'seed-admin',
  },
];

export const INITIAL_MEMBERS: MemberProfile[] = [
  {
    id: 'mem-1',
    ownerUid: 'sample-uid-1',
    fullNameEn: 'Dr. Tanvir Ahmed Chowdhury',
    fullNameBn: 'ডা. তানভীর আহমেদ চৌধুরী',
    nickname: 'Tanvir',
    whatsapp: '+8801711223344',
    email: 'tanvir.chowdhury86@example.com',
    bloodGroup: 'O+',
    currentDistrict: 'Chattogram',
    currentCountry: 'Bangladesh',
    permanentDistrict: 'Chattogram',
    permanentCountry: 'Bangladesh',
    profession: 'Doctor',
    designation: 'Professor of Cardiology, CMC',
    spouseName: 'Farhana Rahman',
    sonName: 'Arafat Chowdhury',
    daughterName: 'Nusrat Chowdhury',
    approvalStatus: 'approved',
    role: 'super_admin',
    isSample: true,
  },
  {
    id: 'mem-2',
    ownerUid: 'sample-uid-2',
    fullNameEn: 'Engr. Kamrul Hasan Mazumder',
    fullNameBn: 'প্রকৌ. কামরুল হাসান মজুমদার',
    nickname: 'Kamrul',
    whatsapp: '+8801819334455',
    email: 'kamrul.mazumder@example.com',
    bloodGroup: 'B+',
    currentDistrict: 'Dhaka',
    currentCountry: 'Bangladesh',
    permanentDistrict: 'Chattogram',
    permanentCountry: 'Bangladesh',
    profession: 'Engineer',
    designation: 'Managing Director, Karnaphuli Structures Ltd.',
    spouseName: 'Shirin Akhter',
    sonName: 'Rafiq Hasan',
    daughterName: 'Maliha Hasan',
    approvalStatus: 'approved',
    role: 'assistant_admin',
    isSample: true,
  },
  {
    id: 'mem-3',
    ownerUid: 'sample-uid-3',
    fullNameEn: 'Mahmudur Rahman Siddiqui',
    fullNameBn: 'মাহমুদুর রহমান সিদ্দিকী',
    nickname: 'Rony',
    whatsapp: '+8801715445566',
    email: 'rony.siddiqui@example.com',
    bloodGroup: 'A+',
    currentDistrict: 'Chattogram',
    currentCountry: 'Bangladesh',
    permanentDistrict: 'Chattogram',
    permanentCountry: 'Bangladesh',
    profession: 'Businessman',
    designation: 'Director, Bay Maritime Trading',
    spouseName: 'Tahmina Sultana',
    sonName: 'Zarif Siddiqui',
    daughterName: 'Sumaiya Siddiqui',
    approvalStatus: 'approved',
    role: 'member',
    isSample: true,
  },
  {
    id: 'mem-4',
    ownerUid: 'sample-uid-4',
    fullNameEn: 'Prof. Anisul Haque Bhuiyan',
    fullNameBn: 'অধ্যাপক আনিসুল হক ভূঁইয়া',
    nickname: 'Anis',
    whatsapp: '+14165550192',
    email: 'anisul.bhuiyan@example.com',
    bloodGroup: 'AB+',
    currentDistrict: 'Toronto',
    currentCountry: 'Canada',
    permanentDistrict: 'Chattogram',
    permanentCountry: 'Bangladesh',
    profession: 'Teacher',
    designation: 'Senior Faculty, Economics Department',
    spouseName: 'Nasrin Haque',
    sonName: 'Imran Bhuiyan',
    daughterName: '',
    approvalStatus: 'approved',
    role: 'member',
    isSample: true,
  },
  {
    id: 'mem-5',
    ownerUid: 'sample-uid-5',
    fullNameEn: 'Syed Ashraful Islam',
    fullNameBn: 'সৈয়দ আশরাফুল ইসলাম',
    nickname: 'Ashraf',
    whatsapp: '+447700900421',
    email: 'ashraf.islam@example.com',
    bloodGroup: 'O-',
    currentDistrict: 'London',
    currentCountry: 'United Kingdom',
    permanentDistrict: 'Chattogram',
    permanentCountry: 'Bangladesh',
    profession: 'Service Holder',
    designation: 'Principal Financial Advisor',
    spouseName: 'Rubina Islam',
    sonName: 'Sami Islam',
    daughterName: 'Zara Islam',
    approvalStatus: 'approved',
    role: 'member',
    isSample: true,
  },
  {
    id: 'mem-6',
    ownerUid: 'sample-uid-6',
    fullNameEn: 'Faruk Hossain Talukder',
    fullNameBn: 'ফারুক হোসেন তালুকদার',
    nickname: 'Babu',
    whatsapp: '+8801911778899',
    email: 'faruk.talukder@example.com',
    bloodGroup: 'B-',
    currentDistrict: 'Chattogram',
    currentCountry: 'Bangladesh',
    permanentDistrict: 'Chattogram',
    permanentCountry: 'Bangladesh',
    profession: 'Entrepreneur',
    designation: 'Founder, Hillview Tea & Agro',
    spouseName: 'Salma Hossain',
    sonName: 'Fardin Talukder',
    daughterName: 'Lamia Talukder',
    approvalStatus: 'approved',
    role: 'member',
    isSample: true,
  },
  {
    id: 'mem-7',
    ownerUid: 'sample-uid-7',
    fullNameEn: 'Engr. Rezaul Karim',
    fullNameBn: 'প্রকৌ. রেজাউল করিম',
    nickname: 'Reza',
    whatsapp: '+16475550134',
    email: 'rezaul.karim86@example.com',
    bloodGroup: 'A-',
    currentDistrict: 'Houston',
    currentCountry: 'United States',
    permanentDistrict: 'Chattogram',
    permanentCountry: 'Bangladesh',
    profession: 'Engineer',
    designation: 'Principal Systems Architect',
    spouseName: 'Marium Karim',
    sonName: 'Nabil Karim',
    daughterName: 'Aisha Karim',
    approvalStatus: 'approved',
    role: 'member',
    isSample: true,
  },
  {
    id: 'mem-8',
    ownerUid: 'sample-uid-8',
    fullNameEn: 'Shamsul Alam Khan',
    fullNameBn: 'শামসুল আলম খান',
    nickname: 'Milon',
    whatsapp: '+8801712667700',
    email: 'milon.khan@example.com',
    bloodGroup: 'AB-',
    currentDistrict: 'Sylhet',
    currentCountry: 'Bangladesh',
    permanentDistrict: 'Chattogram',
    permanentCountry: 'Bangladesh',
    profession: 'Others',
    designation: 'Author & Senior Journalist',
    spouseName: 'Roksana Begum',
    sonName: '',
    daughterName: 'Tasnim Khan',
    approvalStatus: 'approved',
    role: 'member',
    isSample: true,
  },
  {
    id: 'mem-9',
    ownerUid: 'sample-uid-9',
    fullNameEn: 'Jahirul Islam Chowdhury',
    fullNameBn: 'জহিরুল ইসলাম চৌধুরী',
    nickname: 'Jahir',
    whatsapp: '+8801811990011',
    email: 'jahirul.chy@example.com',
    bloodGroup: 'O+',
    currentDistrict: 'Chattogram',
    currentCountry: 'Bangladesh',
    permanentDistrict: 'Chattogram',
    permanentCountry: 'Bangladesh',
    profession: 'Businessman',
    designation: 'Proprietor, Agrabad Logistics',
    spouseName: 'Sadia Islam',
    sonName: '',
    daughterName: '',
    approvalStatus: 'pending',
    role: 'member',
    isSample: true,
  },
  {
    id: 'mem-10',
    ownerUid: 'sample-uid-10',
    fullNameEn: 'Mizanur Rahman',
    fullNameBn: 'মিজানুর রহমান',
    nickname: 'Mizan',
    whatsapp: '+61412345678',
    email: 'mizan.sydney@example.com',
    bloodGroup: 'B+',
    currentDistrict: 'Sydney',
    currentCountry: 'Australia',
    permanentDistrict: 'Chattogram',
    permanentCountry: 'Bangladesh',
    profession: 'Doctor',
    designation: 'Senior General Practitioner',
    spouseName: 'Fauzia Rahman',
    sonName: 'Tahsin Rahman',
    daughterName: '',
    approvalStatus: 'pending',
    role: 'member',
    isSample: true,
  },
];

export const INITIAL_DEPARTED: DepartedFriend[] = [
  {
    id: 'dep-1',
    fullNameEn: 'Late Tareq Mahmud',
    fullNameBn: 'মরহুম তারেক মাহমুদ',
    nickname: 'Tareq',
    passedYear: '2018',
    section: 'Section A',
    lastLocation: 'Chattogram, Bangladesh',
    tributeEn:
      'Beloved captain of our school cricket team and a gentle soul whose laughter filled the veranda every morning. Forever remembered in our prayers.',
    tributeBn:
      'আমাদের স্কুল ক্রিকেট দলের প্রিয় অধিনায়ক এবং প্রাণবন্ত হাসির এক নিপাট ভদ্র মানুষ। প্রতিদিন সকালের বারান্দা তাঁর হাসিতে ভরে থাকত। দোয়ায় চিরস্মরণীয়।',
    authorUid: 'seed-admin',
  },
  {
    id: 'dep-2',
    fullNameEn: 'Late Prof. Nizam Uddin Ahmed',
    fullNameBn: 'মরহুম অধ্যাপক নিজাম উদ্দিন আহমেদ',
    nickname: 'Nizam',
    passedYear: '2021',
    section: 'Section B',
    lastLocation: 'Dhaka, Bangladesh',
    tributeEn:
      'An extraordinary mathematics scholar who generously coached friends before board exams and later mentored thousands of university students.',
    tributeBn:
      'অসাধারণ মেধাবী গণিতবিদ, যিনি বোর্ড পরীক্ষার আগে বন্ধুদের নিঃস্বার্থভাবে পড়াতেন এবং পরবর্তীতে হাজারো বিশ্ববিদ্যালয় শিক্ষার্থীর পথপ্রদর্শক ছিলেন।',
    authorUid: 'seed-admin',
  },
  {
    id: 'dep-3',
    fullNameEn: 'Late Ariful Haque Chowdhury',
    fullNameBn: 'মরহুম আরিফুল হক চৌধুরী',
    nickname: 'Arif',
    passedYear: '2020',
    section: 'Section C',
    lastLocation: 'New York, USA',
    tributeEn:
      'One of the earliest champions of bringing our overseas classmates together. His warmth and generosity will never fade from our hearts.',
    tributeBn:
      'প্রবাসে থাকা বন্ধুদের একত্রিত করার অন্যতম প্রথম উদ্যোক্তা। তাঁর উদারতা, স্নেহ আর বন্ধুত্ব আমাদের হৃদয়ে চিরদিন অম্লান থাকবে।',
    authorUid: 'seed-admin',
  },
  {
    id: 'dep-4',
    fullNameEn: 'Late Subrata Dey',
    fullNameBn: 'প্রয়াত সুব্রত দে',
    nickname: 'Bappa',
    passedYear: '2023',
    section: 'Section A',
    lastLocation: 'Chattogram, Bangladesh',
    tributeEn:
      'A gifted vocalist and loyal friend who turned every school picnic and reunion evening into an unforgettable musical memory.',
    tributeBn:
      'গুণী কণ্ঠশিল্পী ও নিবেদিতপ্রাণ বন্ধু, যাঁর গানে স্কুলের প্রতিটি পিকনিক ও পুনর্মিলনী সন্ধ্যা অবিস্মরণীয় হয়ে উঠত। তাঁর আত্মার শান্তি কামনা করি।',
    authorUid: 'seed-admin',
  },
];

export const INITIAL_PHOTO_ALBUMS: PhotoAlbum[] = [
  {
    id: 'alb-1',
    titleEn: 'Winter Reunion at Collegiate Campus',
    titleBn: 'কলেজিয়েট ক্যাম্পাসে শীতকালীন পুনর্মিলনী',
    descriptionEn:
      'Full-resolution candid portraits, veranda adda, and group photos archived on Google Drive.',
    descriptionBn:
      'ক্যাম্পাসের বারান্দায় আড্ডা, স্মৃতিচারণ ও দলীয় ছবিগুলো গুগল ড্রাইভে পূর্ণ রেজ্যুলুশনে সংরক্ষিত রয়েছে।',
    year: '2025',
    driveUrl: 'https://drive.google.com/drive/folders/1COC86Reunion2025Sample',
    coverImage: HERITAGE_IMAGES.reunionBanner,
    photoCount: 148,
    authorUid: 'seed-admin',
  },
  {
    id: 'alb-2',
    titleEn: 'Heritage Campus Architecture & Courtyard',
    titleBn: 'ঐতিহ্যবাহী স্কুল ভবন ও সবুজ চত্বর',
    descriptionEn:
      'Golden-hour photographic walk through our beloved red-brick corridors, assembly lawn, and rain trees.',
    descriptionBn:
      'লাল ইটের ঐতিহাসিক বারান্দা, অ্যাসেম্বলি মাঠ ও শতবর্ষী রেইন ট্রি-র নিচে তোলা সোনালি বিকেলের স্থিরচিত্র।',
    year: '2024',
    driveUrl: 'https://drive.google.com/drive/folders/1COC86CampusHeritageSample',
    coverImage: HERITAGE_IMAGES.heroCampus,
    photoCount: 64,
    authorUid: 'seed-admin',
  },
  {
    id: 'alb-3',
    titleEn: 'Annual Friendly Cricket & Football Ground',
    titleBn: 'বার্ষিক প্রীতি ক্রিকেট ও খেলার মাঠের স্মৃতি',
    descriptionEn:
      'Batchmates and sons gathering on the historic Collegiate field for an afternoon of laughter and sport.',
    descriptionBn:
      'ঐতিহাসিক কলেজিয়েট মাঠে বন্ধু ও সন্তানদের অংশগ্রহণে আনন্দঘন প্রীতি খেলাধুলার অ্যালবাম।',
    year: '2023',
    driveUrl: 'https://drive.google.com/drive/folders/1COC86SportsDaySample',
    coverImage: HERITAGE_IMAGES.gallerySports,
    photoCount: 92,
    authorUid: 'seed-admin',
  },
  {
    id: 'alb-4',
    titleEn: 'Classrooms & Arched Veranda Archive (1980–1986)',
    titleBn: 'শ্রেণিকক্ষ ও খিলানযুক্ত বারান্দার আর্কাইভ (১৯৮০–১৯৮৬)',
    descriptionEn:
      'Restored prints of our old teakwood benches, classroom doors, and nostalgic handwritten autograph pages.',
    descriptionBn:
      'পুরোনো সেগুন কাঠের বেঞ্চ, শ্রেণিকক্ষের দরজা ও অটোগ্রাফ খাতার পুনরুদ্ধারকৃত স্মৃতিময় ছবি।',
    year: '1986',
    driveUrl: 'https://drive.google.com/drive/folders/1COC86Archive1986Sample',
    coverImage: HERITAGE_IMAGES.galleryVeranda,
    photoCount: 53,
    authorUid: 'seed-admin',
  },
];

export const INITIAL_VIDEO_ITEMS: VideoItem[] = [
  {
    id: 'vid-1',
    titleEn: 'COC 86 Ruby Jubilee Curtain Raiser Film',
    titleBn: 'সিওসি ৮৬ রুবি জুবিলি সূচনা প্রামাণ্যচিত্র',
    descriptionEn:
      'A nostalgic tribute video blending 1986 group snapshots with warm greetings from friends across 9 countries.',
    descriptionBn:
      '১৯৮৬ সালের স্মৃতিময় ছবি ও বিশ্বের ৯টি দেশের বন্ধুদের শুভেচ্ছাবার্তা নিয়ে নির্মিত নস্টালজিক প্রামাণ্যচিত্র।',
    year: '2026',
    duration: '08:42',
    driveUrl: 'https://drive.google.com/file/d/1COC86RubyJubileeFilm/view',
    embedUrl: '',
    authorUid: 'seed-admin',
  },
  {
    id: 'vid-2',
    titleEn: 'Evening Cultural Addas & Songs from Reunion',
    titleBn: 'পুনর্মিলনীর সন্ধ্যাকালীন আড্ডা ও গানের আসর',
    descriptionEn:
      'Classic Bengali songs and heartfelt storytelling recorded live during our winter family dinner in Chattogram.',
    descriptionBn:
      'চট্টগ্রামের শীতকালীন পারিবারিক নৈশভোজে বন্ধুদের গাওয়া কালজয়ী বাংলা গান ও আড্ডার সরাসরি ধারণকৃত ভিডিও।',
    year: '2025',
    duration: '14:15',
    driveUrl: 'https://drive.google.com/file/d/1COC86CulturalNight/view',
    embedUrl: '',
    authorUid: 'seed-admin',
  },
  {
    id: 'vid-3',
    titleEn: 'Walk Through Our Old Classroom Corridor',
    titleBn: 'পুরোনো শ্রেণিকক্ষের বারান্দা দিয়ে স্মৃতিভ্রমণ',
    descriptionEn:
      'Morning footsteps along the historic arched corridor narrated by our senior batchmates visiting home.',
    descriptionBn:
      'দেশ-বিদেশ থেকে ফেরা প্রিয় বন্ধুদের কণ্ঠে স্মৃতিচারণাসহ ঐতিহাসিক খিলানযুক্ত বারান্দার সকালের দৃশ্য।',
    year: '2024',
    duration: '05:28',
    driveUrl: 'https://drive.google.com/file/d/1COC86CorridorWalk/view',
    embedUrl: '',
    authorUid: 'seed-admin',
  },
  {
    id: 'vid-4',
    titleEn: 'Honoring Our Teachers & Departed Friends',
    titleBn: 'শ্রদ্ধেয় শিক্ষক ও প্রয়াত বন্ধুদের স্মরণানুষ্ঠান',
    descriptionEn:
      'Highlights from our gratitude evening honoring respected teachers who shaped our values and careers.',
    descriptionBn:
      'আমাদের জীবন গড়ার কারিগর শ্রদ্ধেয় শিক্ষকদের সম্মাননা ও প্রয়াত বন্ধুদের স্মরণসভার বিশেষ অংশ।',
    year: '2023',
    duration: '11:04',
    driveUrl: 'https://drive.google.com/file/d/1COC86TeachersTribute/view',
    embedUrl: '',
    authorUid: 'seed-admin',
  },
];

export const INITIAL_CREATIVE_WORKS: CreativeWork[] = [
  {
    id: 'cw-1',
    category: 'app',
    titleEn: 'HeartCare BD — Patient Companion App',
    titleBn: 'হার্টকেয়ার বিডি — রোগী সহায়িকা অ্যাপ',
    creatorNameEn: 'Dr. Tanvir Ahmed Chowdhury',
    creatorNameBn: 'ডা. তানভীর আহমেদ চৌধুরী',
    descriptionEn:
      'A free bilingual mobile tool helping cardiac patients track blood pressure, medication reminders, and emergency contacts.',
    descriptionBn:
      'হৃদরোগীদের রক্তচাপ পর্যবেক্ষণ, ওষুধের সময়সূচি ও জরুরি যোগাযোগ সংরক্ষণের জন্য বিনামূল্যে দ্বিভাষিক মোবাইল অ্যাপ।',
    externalUrl: 'https://example.org/heartcare-bd',
    releaseYear: '2025',
    platformLabel: 'Android & Web PWA',
    authorUid: 'seed-admin',
  },
  {
    id: 'cw-2',
    category: 'app',
    titleEn: 'Amar Bazar Hisab — Family Budget Tracker',
    titleBn: 'আমার বাজার হিসাব — পারিবারিক বাজেট ট্র্যাকার',
    creatorNameEn: 'Engr. Rezaul Karim',
    creatorNameBn: 'প্রকৌ. রেজাউল করিম',
    descriptionEn:
      'Simple, large-font Bengali expense ledger designed specifically for retirees and senior household managers.',
    descriptionBn:
      'অবসরপ্রাপ্ত ও প্রবীণ সদস্যদের সহজে ব্যবহারের জন্য বড় অক্ষরে তৈরি পারিবারিক আয়-ব্যয় হিসাব অ্যাপ।',
    externalUrl: 'https://example.org/amar-bazar-hisab',
    releaseYear: '2024',
    platformLabel: 'Web App',
    authorUid: 'seed-admin',
  },
  {
    id: 'cw-3',
    category: 'app',
    titleEn: 'Port City Tide & Weather Guide',
    titleBn: 'বন্দরনগরী জোয়ার-ভাটা ও আবহাওয়া নির্দেশিকা',
    creatorNameEn: 'Engr. Kamrul Hasan Mazumder',
    creatorNameBn: 'প্রকৌ. কামরুল হাসান মজুমদার',
    descriptionEn:
      'Real-time Karnaphuli river tide schedule and Chattogram coastal weather alerts built for local mariners and families.',
    descriptionBn:
      'কর্ণফুলী নদীর জোয়ার-ভাটার সময়সূচি ও চট্টগ্রামের আবহাওয়া সতর্কতা জানার জন্য তৈরি ব্যবহারিক ওয়েব অ্যাপ।',
    externalUrl: 'https://example.org/port-city-tide',
    releaseYear: '2025',
    platformLabel: 'iOS & Android',
    authorUid: 'seed-admin',
  },
  {
    id: 'cw-4',
    category: 'book',
    titleEn: 'Shadows of the Red-Brick Corridor',
    titleBn: 'লাল ইটের বারান্দার ছায়া',
    creatorNameEn: 'Shamsul Alam Khan',
    creatorNameBn: 'শামসুল আলম খান',
    descriptionEn:
      'A heartwarming anthology of essays and memories chronicling 1980s Chattogram schooldays, friendship, and coastal culture.',
    descriptionBn:
      'আশির দশকের চট্টগ্রাম, স্কুলজীবনের স্মৃতি, অকৃত্রিম বন্ধুত্ব ও বন্দরনগরীর সংস্কৃতি নিয়ে রচিত স্মৃতিকথামূলক প্রবন্ধগ্রন্থ।',
    externalUrl: 'https://example.org/red-brick-book',
    releaseYear: '2024',
    platformLabel: 'Prothoma / Ekushey Book Fair',
    authorUid: 'seed-admin',
  },
  {
    id: 'cw-5',
    category: 'book',
    titleEn: 'Economic Pathways of Modern Bangladesh',
    titleBn: 'আধুনিক বাংলাদেশের অর্থনৈতিক পথরেখা',
    creatorNameEn: 'Prof. Anisul Haque Bhuiyan',
    creatorNameBn: 'অধ্যাপক আনিসুল হক ভূঁইয়া',
    descriptionEn:
      'Comprehensive academic reference examining four decades of trade, maritime infrastructure, and education in Bangladesh.',
    descriptionBn:
      'গত চার দশকে বাংলাদেশের বাণিজ্য, সমুদ্রবন্দর অবকাঠামো ও শিক্ষাব্যবস্থার বিবর্তন নিয়ে গবেষণামূলক গ্রন্থ।',
    externalUrl: 'https://example.org/economic-pathways',
    releaseYear: '2023',
    platformLabel: 'University Press Limited',
    authorUid: 'seed-admin',
  },
  {
    id: 'cw-6',
    category: 'book',
    titleEn: 'Living Well After Fifty',
    titleBn: 'পঞ্চাশোর্ধ্ব সুস্থ ও প্রশান্ত জীবন',
    creatorNameEn: 'Dr. Tanvir Ahmed Chowdhury',
    creatorNameBn: 'ডা. তানভীর আহমেদ চৌধুরী',
    descriptionEn:
      'Accessible everyday handbook on heart health, gentle walking habits, nutrition, and stress-free living in Bengali.',
    descriptionBn:
      'হৃদযন্ত্রের যত্ন, নিয়মিত হাঁটা, সুষম খাদ্য ও মানসিক প্রশান্তি নিয়ে সহজ বাংলায় রচিত ব্যবহারিক স্বাস্থ্য নির্দেশিকা।',
    externalUrl: 'https://example.org/living-well-50',
    releaseYear: '2026',
    platformLabel: 'Bilingual Edition',
    authorUid: 'seed-admin',
  },
  {
    id: 'cw-7',
    category: 'channel',
    titleEn: 'Chattogram Heritage Stories (YouTube)',
    titleBn: 'চট্টগ্রামের ঐতিহ্য ও স্মৃতিকথা (ইউটিউব)',
    creatorNameEn: 'Shamsul Alam Khan',
    creatorNameBn: 'শামসুল আলম খান',
    descriptionEn:
      'Documentary short films exploring historic schools, railway stations, hills, and literary landmarks of old Chattogram.',
    descriptionBn:
      'পুরোনো চট্টগ্রামের ঐতিহাসিক শিক্ষাপ্রতিষ্ঠান, রেলস্টেশন, পাহাড় ও সাহিত্যিক নিদর্শন নিয়ে নির্মিত প্রামাণ্যচিত্র চ্যানেল।',
    externalUrl: 'https://www.youtube.com/@ChattogramHeritageStories',
    releaseYear: '2022',
    platformLabel: 'YouTube Channel',
    authorUid: 'seed-admin',
  },
  {
    id: 'cw-8',
    category: 'channel',
    titleEn: 'Global Diaspora Financial Notes',
    titleBn: 'প্রবাস ও আর্থিক সচেতনতা ব্লগ',
    creatorNameEn: 'Syed Ashraful Islam',
    creatorNameBn: 'সৈয়দ আশরাফুল ইসলাম',
    descriptionEn:
      'Thoughtful bilingual website offering retirement planning, estate basics, and cross-border savings insights for alumni families.',
    descriptionBn:
      'অ্যালামনাই পরিবারগুলোর জন্য অবসর পরিকল্পনা, সঞ্চয় ও আর্থিক সচেতনতা বিষয়ক দ্বিভাষিক ওয়েবসাইট।',
    externalUrl: 'https://example.org/diaspora-notes',
    releaseYear: '2023',
    platformLabel: 'Website & Newsletter',
    authorUid: 'seed-admin',
  },
  {
    id: 'cw-9',
    category: 'channel',
    titleEn: 'Songs of Our Golden Eighties (YouTube)',
    titleBn: 'সোনালি আশির দশকের গান (ইউটিউব)',
    creatorNameEn: 'Faruk Hossain Talukder',
    creatorNameBn: 'ফারুক হোসেন তালুকদার',
    descriptionEn:
      'Curated acoustic performances and nostalgic recordings celebrating classic Bangla band and Adhunik songs from our youth.',
    descriptionBn:
      'আমাদের কৈশোর ও তারুণ্যের প্রিয় বাংলা আধুনিক ও ব্যান্ড গানের ঘরোয়া পরিবেশনা ও স্মৃতিময় সংকলন।',
    externalUrl: 'https://www.youtube.com/@GoldenEightiesCOC86',
    releaseYear: '2024',
    platformLabel: 'YouTube Channel',
    authorUid: 'seed-admin',
  },
];
