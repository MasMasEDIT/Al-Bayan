export type UserRole = 'siswa' | 'guru' | 'observer';

export type PertemuanId = 'p1' | 'p2' | 'p3' | 'p4';
export type MeetingStepId = 's1' | 's2' | 's3' | 's4';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  kelas?: string;
  schoolName?: string;
  joinedClassCode?: string;
  activeClassCode?: string;
  observedClassCodes?: string[];
  activeObservedClassCode?: string;
  xp: number;
  streak: number;
  level: string;
  updatedAt?: string;
  createdAt: string;
}

export interface SessionProgressRecord {
  userId: string;
  sessionId: PertemuanId;
  attended: boolean;
  completedSteps: MeetingStepId[];
  quizTaken: boolean;
  quizScore: number;
  completed: boolean;
  updatedAt: string;
}

export interface ClassroomRecord {
  classCode: string;
  className: string;
  schoolName?: string;
  teacherUid: string;
  teacherName: string;
  courseName?: string;
  lecturerName?: string;
  observerCode?: string;
  observerEnabled?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ClassObserverRecord {
  observerUid: string;
  teacherUid: string;
  classCode: string;
  displayName: string;
  lecturerTitle: string;
  inviteCode: string;
  joinedAt?: unknown;
  updatedAt?: unknown;
}

export interface ObserverEmailInviteRecord {
  inviteId: string;
  classCode: string;
  className: string;
  teacherUid: string;
  teacherName: string;
  courseName: string;
  lecturerName: string;
  invitedEmail: string;
  inviteCode: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ObserverNoteAspect =
  | 'pembelajaran'
  | 'media_teknologi'
  | 'materi_arab'
  | 'evaluasi'
  | 'umum';

export type ObserverNoteStatus = 'baru' | 'dibaca' | 'ditindaklanjuti';

export interface ObserverNoteRecord {
  noteId: string;
  classCode: string;
  teacherUid: string;
  authorUid: string;
  authorName: string;
  aspect: ObserverNoteAspect;
  meetingId: FeedbackMeetingScope;
  title: string;
  note: string;
  rating: number;
  status: ObserverNoteStatus;
  teacherReply: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MeetDocRecord {
  docId: string;
  classCode: string;
  teacherUid: string;
  authorName: string;
  meetingId: FeedbackMeetingScope;
  meetingDate: string;
  title: string;
  summary: string;
  photoUrl: string;
  storagePath: string;
  recordingUrl: string;
  meetLink: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ClassMemberRecord {
  studentUid: string;
  teacherUid: string;
  classCode: string;
  displayName: string;
  attendance: Record<PertemuanId, boolean>;
  completedSteps: Record<PertemuanId, MeetingStepId[]>;
  scores: Record<PertemuanId, number | null>;
  completedSessions: Record<PertemuanId, boolean>;
  joinedAt?: unknown;
  updatedAt?: unknown;
}

export type FeedbackDirection = 'student_to_teacher' | 'teacher_to_student';

export type FeedbackCategory =
  | 'materi'
  | 'audio_media'
  | 'kuis_evaluasi'
  | 'tampilan_bug'
  | 'saran_fitur'
  | 'perbaikan_nilai'
  | 'catatan_belajar';

export type FeedbackMeetingScope = 'general' | PertemuanId;

export type FeedbackStatus = 'baru' | 'ditinjau' | 'selesai';

export interface StudentFeedbackRecord {
  feedbackId: string;
  direction: FeedbackDirection;
  studentUid: string;
  studentName: string;
  teacherUid: string;
  classCode: string;
  category: FeedbackCategory;
  meetingId: FeedbackMeetingScope;
  title: string;
  message: string;
  rating: number;
  status: FeedbackStatus;
  reply: string;
  repliedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PresentationSlide {
  id: string;
  stepLabel: string;
  title: string;
  subtitle: string;
  arabic?: string;
  transliteration?: string;
  meaning?: string;
  bulletPoints?: string[];
  teacherNote: string;
  imageGrid?: {
    arabic: string;
    transliteration: string;
    meaning: string;
    imageUrl: string;
    captionArabic?: string;
    captionIndo?: string;
  }[];
  youtubeEmbed?: {
    youtubeId: string;
    youtubeUrl?: string;
    qrUrl?: string;
    thumbUrl?: string;
    caption?: string;
  };
  passageLines?: {
    arabic: string;
    transliteration?: string;
    indonesian: string;
  }[];
  dialogueTurns?: {
    speaker: string;
    arabicSpeaker: string;
    arabic: string;
    transliteration?: string;
    meaning: string;
  }[];
  interactivePrompts?: {
    badge?: string;
    promptArabic: string;
    promptIndo?: string;
    answerArabic: string;
    answerIndo: string;
  }[];
  rubricItems?: {
    aspect: string;
    weight: number;
  }[];
}

export interface MeetingEvaluationQuestion {
  id: number;
  question: string;
  arabicPhrase?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface MeetingStepGuide {
  stepId: MeetingStepId;
  stepNumber: number;
  phaseLabel: string;
  title: string;
  duration: string;
  studentInstruction: string;
  teacherInstruction: string;
  targetModuleTab?: string;
  targetModuleLabel?: string;
}

export interface MeetingRppIdentity {
  bidangStudi: string;
  instansi: string;
  kelasSemester: string;
  tahunPelajaran: string;
  pendekatan: string;
  metode: string;
  media: string[];
  sumberAjar: string;
  guruPengampu: string;
  nip?: string;
  kompetensiDasar: string[];
  indikatorPencapaian: string[];
  tujuanPembelajaran: string[];
  videoYoutubeUrl?: string;
  videoYoutubeId?: string;
  videoInstructionArabic?: string;
}

export interface MeetingIstimaTest {
  titleArabic: string;
  instructionArabic: string;
  instructionIndo: string;
  fullTextArabic: string;
  fullTextTrans: string;
  fullTextIndo: string;
}

export interface MeetingCurriculum {
  id: PertemuanId;
  meetingNumber: number;
  maharahLabel: string;
  maharahArabic: string;
  title: string;
  pagesRef: string;
  duration: string;
  objective: string;
  apersepsiArabic: string;
  apersepsiTrans: string;
  apersepsiMeaning: string;
  primaryTab: string;
  activityTabs: { tab: string; label: string; desc: string }[];
  steps: MeetingStepGuide[];
  slides: PresentationSlide[];
  evaluationQuiz: MeetingEvaluationQuestion[];
  rppIdentity?: MeetingRppIdentity;
  rubric?: { aspect: string; weight: number }[];
  istimaTest?: MeetingIstimaTest;
}

export interface LessonProgress {
  userId: string;
  lessonId: string;
  category: string;
  score: number;
  completed: boolean;
  completedAt: string;
}

export interface SavedWord {
  userId: string;
  wordId: string;
  arabic: string;
  transliteration?: string;
  meaning: string;
  category?: string;
  savedAt: string;
}

export interface QuizResult {
  userId: string;
  quizId: string;
  quizTitle: string;
  category?: string;
  score: number;
  totalQuestions: number;
  percentage: number;
  completedAt: string;
}

export interface GameScore {
  userId: string;
  gameId: string;
  gameTitle: string;
  score: number;
  xpEarned: number;
  playedAt: string;
}

export interface MufrodatItem {
  id: string;
  chapter: string;
  category: string;
  arabic: string;
  transliteration: string;
  meaning: string;
  wordType: 'Isim' | 'Fi\'il' | 'Huruf' | 'Ungkapan';
  exampleArabic?: string;
  exampleTrans?: string;
  exampleMeaning?: string;
  mnemonicTip?: string;
  mood?: 'ibadah' | 'lokasi' | 'aktivitas' | 'perasaan';
  imageUrl?: string;
  pageRef?: string;
}

export interface HiwarPictureCard {
  id: string;
  title: string;
  arabicTitle: string;
  promptArabic: string;
  promptTrans: string;
  promptIndo: string;
  badge: string;
  imageUrl: string;
}

export interface QawaidItem {
  id: string;
  chapter: string;
  title: string;
  arabicTitle: string;
  level: string;
  summary: string;
  content: string;
  rules: {
    ruleTitle: string;
    explanation: string;
    examples: {
      arabic: string;
      transliteration: string;
      meaning: string;
      note?: string;
    }[];
  }[];
  practiceQuestions?: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }[];
}

export interface HiwarDialogue {
  speaker: string;
  arabicSpeaker: string;
  avatarSide: 'left' | 'right';
  arabic: string;
  transliteration: string;
  meaning: string;
  roleplayChoice?: {
    question: string;
    choices: {
      text: string;
      arabic: string;
      isCorrect: boolean;
      feedback: string;
    }[];
  };
}

export interface HiwarItem {
  id: string;
  chapter: string;
  title: string;
  arabicTitle: string;
  situation: string;
  contextDesc: string;
  dialogues: HiwarDialogue[];
}

export interface QiraahPassageItem {
  id: string;
  maharah: string;
  title: string;
  arabicTitle: string;
  subtitle: string;
  sentences: {
    arabic: string;
    transliteration: string;
    indonesian: string;
  }[];
  translationPromptArabic?: string;
  translationModelIndo?: string;
  comprehensionQuestions: {
    questionArabic: string;
    questionIndo: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }[];
  trueFalseQuestions?: {
    statementArabic: string;
    statementIndo: string;
    isTrue: boolean;
    correctionArabic: string;
    correctionIndo: string;
  }[];
}

export interface ManasikStepItem {
  id: string;
  stepNumber: number;
  title: string;
  arabicTitle: string;
  location: string;
  arabicPhrase: string;
  transliteration: string;
  meaning: string;
  funFact: string;
  type: 'umrah' | 'haji' | 'keduanya';
}

export interface VideoLessonItem {
  id: string;
  bab: number;
  maharah: string;
  title: string;
  arabicTitle: string;
  description: string;
  duration: string;
  sceneTheme: 'flight-umrah' | 'salim-jamil' | 'manasik-haji' | 'shalih-qawaid';
  thumbnailDesc: string;
  keyPoints: string[];
  transcript: {
    speaker?: string;
    arabic: string;
    transliteration: string;
    indonesian: string;
  }[];
  checkpointQuiz?: {
    question: string;
    options: string[];
    answerIndex: number;
    explanation: string;
  };
}

export interface SentenceAnalysis {
  original: string;
  transliteration: string;
  translation: string;
  sentenceType: string;
  words: {
    arabic: string;
    transliteration: string;
    type: string;
    meaning: string;
    irab: string;
  }[];
  grammarNotes: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'tutor';
  text: string;
  timestamp: string;
}

export interface TeacherSilabusItem {
  bab: number;
  maharah: string;
  tema: string;
  temaArab: string;
  tarkib: string;
  alokasiWaktu: string;
  kompetensiDasar: string[];
  indikator: string[];
  materiPokok: string;
  panduanAktivitas: string;
}
