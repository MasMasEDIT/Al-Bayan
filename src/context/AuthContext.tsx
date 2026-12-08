import React, { createContext, useContext, useEffect, useRef, useState, useTransition } from 'react';
import {
  User,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import {
  ref as storageRef,
  uploadBytes,
  getDownloadURL,
  deleteObject,
} from 'firebase/storage';
import { auth, db, storage, googleProvider } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';
import {
  UserProfile,
  UserRole,
  SavedWord,
  LessonProgress,
  QuizResult,
  PertemuanId,
  MeetingStepId,
  SessionProgressRecord,
  ClassroomRecord,
  ClassMemberRecord,
  ClassObserverRecord,
  ObserverEmailInviteRecord,
  ObserverNoteRecord,
  ObserverNoteAspect,
  ObserverNoteStatus,
  StudentFeedbackRecord,
  FeedbackCategory,
  FeedbackMeetingScope,
  FeedbackStatus,
  MeetDocRecord,
} from '../types';

const PENDING_OBSERVER_STORAGE_KEY = 'albayan_pending_observer_invite';

export function parseObserverInviteInput(raw: string): { classCode: string; inviteCode: string } | null {
  const cleaned = raw.trim().toUpperCase();
  if (!cleaned) return null;
  const parts = cleaned.split(/[-:\s]+/).filter(Boolean);
  if (parts.length !== 2) return null;
  const classCode = parts[0].replace(/[^A-Z0-9]/g, '');
  const inviteCode = parts[1].replace(/[^A-Z0-9]/g, '');
  if (!/^[A-Z0-9]{4,10}$/.test(classCode) || !/^[A-Z0-9]{4,12}$/.test(inviteCode)) {
    return null;
  }
  return { classCode, inviteCode };
}

function readPendingObserverInviteFromEnv(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const paramInvite = params.get('observer');
    if (paramInvite) {
      const parsed = parseObserverInviteInput(paramInvite);
      if (parsed) {
        const normalized = `${parsed.classCode}-${parsed.inviteCode}`;
        sessionStorage.setItem(PENDING_OBSERVER_STORAGE_KEY, normalized);
        const url = new URL(window.location.href);
        url.searchParams.delete('observer');
        window.history.replaceState({}, '', url.toString());
        return normalized;
      }
    }
    return sessionStorage.getItem(PENDING_OBSERVER_STORAGE_KEY);
  } catch {
    return null;
  }
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  schoolName?: string;
  kelas?: string;
}

export interface EmailLoginPayload {
  email: string;
  password: string;
  role?: UserRole;
}

const SESSION_IDS: PertemuanId[] = ['p1', 'p2', 'p3', 'p4'];

function createDefaultSessionRecord(userId: string, sessionId: PertemuanId): SessionProgressRecord {
  return {
    userId,
    sessionId,
    attended: false,
    completedSteps: [],
    quizTaken: false,
    quizScore: 0,
    completed: false,
    updatedAt: new Date().toISOString(),
  };
}

function buildEmptySessionMap(userId: string): Record<PertemuanId, SessionProgressRecord> {
  return {
    p1: createDefaultSessionRecord(userId, 'p1'),
    p2: createDefaultSessionRecord(userId, 'p2'),
    p3: createDefaultSessionRecord(userId, 'p3'),
    p4: createDefaultSessionRecord(userId, 'p4'),
  };
}

function generateClassCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 3; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `HAJ${suffix}`;
}

async function buildObserverEmailInviteId(classCode: string, normalizedEmail: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const data = new TextEncoder().encode(`${classCode}:${normalizedEmail}`);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const hashHex = Array.from(new Uint8Array(hashBuffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
        .slice(0, 20);
      return `${classCode}_${hashHex}`;
    }
  } catch {
    // Fallback below
  }
  let acc = 0;
  for (let i = 0; i < normalizedEmail.length; i++) {
    acc = (acc * 31 + normalizedEmail.charCodeAt(i)) >>> 0;
  }
  return `${classCode}_${acc.toString(36)}`;
}

async function findVerifiedEmailObserverInvites(user: User): Promise<ObserverEmailInviteRecord[]> {
  if (!user.email || !user.emailVerified) return [];
  try {
    const normalized = user.email.trim().toLowerCase();
    const snap = await getDocs(
      query(collection(db, 'observer_email_invites'), where('invitedEmail', '==', normalized))
    );
    const list: ObserverEmailInviteRecord[] = [];
    snap.forEach((d) => {
      list.push(d.data() as ObserverEmailInviteRecord);
    });
    return list;
  } catch (err) {
    console.warn('Email observer invite lookup skipped:', err);
    return [];
  }
}

export function normalizeExternalImageUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, '');
  if (!trimmed) return '';
  const driveFileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (driveFileMatch?.[1]) {
    return `https://drive.google.com/thumbnail?id=${driveFileMatch[1]}&sz=w1200`;
  }
  const driveQueryMatch = trimmed.match(
    /(?:drive\.google\.com|drive\.usercontent\.google\.com)\/(?:open|uc|download)\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/
  );
  if (driveQueryMatch?.[1]) {
    return `https://drive.google.com/thumbnail?id=${driveQueryMatch[1]}&sz=w1200`;
  }
  return trimmed;
}

async function compressMeetImageToJpegBlob(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 1400;
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Browser tidak mendukung pemrosesan gambar.'));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              reject(new Error('Gagal mengompresi gambar dokumentasi.'));
              return;
            }
            resolve(blob);
          },
          'image/jpeg',
          0.82
        );
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('File gambar tidak dapat dibaca. Gunakan format JPG, PNG, atau WebP.'));
    };
    img.src = objectUrl;
  });
}

interface AuthContextType {
  currentUser: User | null;
  userProfile: UserProfile | null;
  selectedLoginRole: UserRole;
  setSelectedLoginRole: (role: UserRole) => void;
  savedWords: SavedWord[];
  progressList: LessonProgress[];
  quizResults: QuizResult[];
  sessionProgressMap: Record<PertemuanId, SessionProgressRecord>;
  joinedClass: ClassroomRecord | null;
  teacherClasses: ClassroomRecord[];
  activeClassCode: string;
  classMembers: ClassMemberRecord[];
  classroomNotice: string | null;
  clearClassroomNotice: () => void;
  feedbackList: StudentFeedbackRecord[];
  feedbackNotice: string | null;
  clearFeedbackNotice: () => void;
  loading: boolean;
  authSubmitting: boolean;
  loginError: string | null;
  clearLoginError: () => void;
  signInWithGoogle: (preferredRole?: UserRole) => Promise<void>;
  registerWithEmail: (payload: RegisterPayload) => Promise<void>;
  loginWithEmail: (payload: EmailLoginPayload) => Promise<void>;
  isStudentPreview: boolean;
  setStudentPreview: (enabled: boolean) => void;
  logout: () => Promise<void>;
  awardXP: (amount: number) => Promise<void>;
  saveWordToFirestore: (word: {
    wordId: string;
    arabic: string;
    transliteration?: string;
    meaning: string;
    category?: string;
  }) => Promise<void>;
  removeWordFromFirestore: (wordId: string) => Promise<void>;
  recordLessonProgress: (progress: {
    lessonId: string;
    category: string;
    score: number;
    completed: boolean;
  }) => Promise<void>;
  recordQuizResult: (quiz: {
    quizId: string;
    quizTitle: string;
    category?: string;
    score: number;
    totalQuestions: number;
    percentage: number;
  }) => Promise<void>;
  createClassroom: (payload: {
    className: string;
    schoolName?: string;
    customCode?: string;
  }) => Promise<{ ok: boolean; classCode?: string; error?: string }>;
  setActiveTeacherClass: (classCode: string) => Promise<void>;
  joinClassByCode: (rawCode: string) => Promise<{ ok: boolean; className?: string; error?: string }>;
  leaveJoinedClass: () => Promise<void>;
  updateUserProfile: (updates: {
    displayName: string;
    schoolName?: string;
    kelas?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  updateStudentMember: (
    studentUid: string,
    updates: {
      displayName: string;
      attendance: Record<PertemuanId, boolean>;
      scores: Record<PertemuanId, number | null>;
      completedSessions: Record<PertemuanId, boolean>;
    }
  ) => Promise<{ ok: boolean; error?: string }>;
  removeStudentMember: (studentUid: string) => Promise<{ ok: boolean; error?: string }>;
  submitStudentFeedback: (payload: {
    category: FeedbackCategory;
    meetingId: FeedbackMeetingScope;
    title: string;
    message: string;
    rating: number;
  }) => Promise<{ ok: boolean; error?: string }>;
  submitTeacherFeedbackForStudent: (payload: {
    studentUid: string;
    studentName: string;
    category: FeedbackCategory;
    meetingId: FeedbackMeetingScope;
    title: string;
    message: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  replyToStudentFeedback: (
    feedbackId: string,
    payload: { status: FeedbackStatus; reply: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  markFeedbackUnderstood: (feedbackId: string) => Promise<{ ok: boolean; error?: string }>;
  deleteFeedbackItem: (feedbackId: string) => Promise<{ ok: boolean; error?: string }>;
  classObservers: ClassObserverRecord[];
  observerEmailInvites: ObserverEmailInviteRecord[];
  observedClasses: ClassroomRecord[];
  activeObservedClassCode: string;
  observedClassMembers: ClassMemberRecord[];
  observerNotes: ObserverNoteRecord[];
  observerNotice: string | null;
  clearObserverNotice: () => void;
  pendingObserverInvite: string | null;
  clearPendingObserverInvite: () => void;
  configureClassObserver: (payload: {
    classCode: string;
    courseName: string;
    lecturerName: string;
    observerCode: string;
    observerEnabled: boolean;
  }) => Promise<{ ok: boolean; observerCode?: string; error?: string }>;
  inviteObserverByEmail: (payload: {
    classCode: string;
    email: string;
    courseName: string;
    lecturerName: string;
    observerCode: string;
  }) => Promise<{ ok: boolean; observerCode?: string; error?: string }>;
  removeObserverEmailInvite: (inviteId: string) => Promise<{ ok: boolean; error?: string }>;
  removeClassObserver: (classCode: string, observerUid: string) => Promise<{ ok: boolean; error?: string }>;
  joinClassAsObserver: (payload: {
    classCode: string;
    inviteCode: string;
    lecturerTitle?: string;
  }) => Promise<{ ok: boolean; className?: string; error?: string }>;
  leaveObservedClass: (classCode: string) => Promise<void>;
  setActiveObservedClass: (classCode: string) => Promise<void>;
  submitObserverNote: (payload: {
    classCode: string;
    aspect: ObserverNoteAspect;
    meetingId: FeedbackMeetingScope;
    title: string;
    note: string;
    rating: number;
  }) => Promise<{ ok: boolean; error?: string }>;
  replyToObserverNote: (
    classCode: string,
    noteId: string,
    payload: { status: ObserverNoteStatus; teacherReply: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteObserverNote: (classCode: string, noteId: string) => Promise<{ ok: boolean; error?: string }>;
  meetDocs: MeetDocRecord[];
  meetDocsNotice: string | null;
  clearMeetDocsNotice: () => void;
  uploadMeetDoc: (payload: {
    classCode: string;
    meetingId: FeedbackMeetingScope;
    meetingDate: string;
    title: string;
    summary: string;
    imageFile?: File | null;
    externalPhotoUrl?: string;
    recordingUrl?: string;
    meetLink?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  deleteMeetDoc: (
    classCode: string,
    docId: string,
    storagePath?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  recordSessionAttendance: (sessionId: PertemuanId) => Promise<void>;
  toggleSessionStep: (
    sessionId: PertemuanId,
    stepId: MeetingStepId,
    forceState?: boolean
  ) => Promise<void>;
  recordSessionQuizScore: (
    sessionId: PertemuanId,
    scorePercent: number,
    correctCount: number,
    totalCount: number,
    quizTitle: string
  ) => Promise<void>;
  toggleSessionCompleted: (sessionId: PertemuanId, completed: boolean) => Promise<void>;
  markSessionActivity: (sessionId: PertemuanId, stepId: MeetingStepId) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function mapFirebaseAuthError(err: any): string {
  const code = err?.code || '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'Email ini sudah terdaftar. Silakan pindah ke tab "Masuk Akun" atau gunakan Akun Google.';
    case 'auth/invalid-email':
      return 'Format alamat email tidak valid. Periksa kembali penulisan email Anda.';
    case 'auth/weak-password':
      return 'Kata sandi terlalu lemah. Gunakan minimal 6 karakter kombinasi huruf dan angka.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Email atau kata sandi salah. Pastikan akun sudah dibuat atau periksa kembali sandi Anda.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan gagal. Silakan tunggu beberapa saat lalu coba lagi.';
    case 'auth/operation-not-allowed':
      return 'Metode Daftar/Masuk Email & Sandi belum diaktifkan di Firebase Console project "al-bayan-cb84f". Aktifkan provider Email/Password di menu Authentication > Sign-in method, atau masuk menggunakan Akun Google.';
    case 'auth/popup-closed-by-user':
      return 'Jendela login Google ditutup sebelum selesai.';
    default:
      return err?.message || 'Terjadi kendala otentikasi. Silakan coba lagi.';
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [selectedLoginRole, setSelectedLoginRole] = useState<UserRole>('siswa');
  const selectedRoleRef = useRef<UserRole>('siswa');
  const isRegisteringRef = useRef<boolean>(false);

  const [savedWords, setSavedWords] = useState<SavedWord[]>([]);
  const [progressList, setProgressList] = useState<LessonProgress[]>([]);
  const [quizResults, setQuizResults] = useState<QuizResult[]>([]);
  const [sessionProgressMap, setSessionProgressMap] = useState<
    Record<PertemuanId, SessionProgressRecord>
  >(() => buildEmptySessionMap(''));

  const [joinedClass, setJoinedClass] = useState<ClassroomRecord | null>(null);
  const [teacherClasses, setTeacherClasses] = useState<ClassroomRecord[]>([]);
  const [activeClassCode, setActiveClassCode] = useState<string>('');
  const [classMembers, setClassMembers] = useState<ClassMemberRecord[]>([]);
  const [classroomNotice, setClassroomNotice] = useState<string | null>(null);
  const [feedbackList, setFeedbackList] = useState<StudentFeedbackRecord[]>([]);
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);
  const [classObservers, setClassObservers] = useState<ClassObserverRecord[]>([]);
  const [observerEmailInvites, setObserverEmailInvites] = useState<ObserverEmailInviteRecord[]>([]);
  const [observedClasses, setObservedClasses] = useState<ClassroomRecord[]>([]);
  const [activeObservedClassCode, setActiveObservedClassCode] = useState<string>('');
  const [observedClassMembers, setObservedClassMembers] = useState<ClassMemberRecord[]>([]);
  const [observerNotes, setObserverNotes] = useState<ObserverNoteRecord[]>([]);
  const [observerNotice, setObserverNotice] = useState<string | null>(null);
  const [meetDocs, setMeetDocs] = useState<MeetDocRecord[]>([]);
  const [meetDocsNotice, setMeetDocsNotice] = useState<string | null>(null);
  const [pendingObserverInvite, setPendingObserverInvite] = useState<string | null>(() =>
    readPendingObserverInviteFromEnv()
  );
  const autoJoinedInviteRef = useRef<string | null>(null);
  const autoAcceptedEmailInvitesRef = useRef<Set<string>>(new Set());

  const [loading, setLoading] = useState<boolean>(true);
  const [authSubmitting, setAuthSubmitting] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [studentPreviewState, setStudentPreviewState] = useState<boolean>(false);
  const [, startTransition] = useTransition();

  const sessionMapRef = useRef<Record<PertemuanId, SessionProgressRecord>>(buildEmptySessionMap(''));
  const userProfileRef = useRef<UserProfile | null>(null);

  useEffect(() => {
    userProfileRef.current = userProfile;
  }, [userProfile]);

  useEffect(() => {
    sessionMapRef.current = sessionProgressMap;
  }, [sessionProgressMap]);

  const handleSetSelectedRole = (role: UserRole) => {
    selectedRoleRef.current = role;
    setSelectedLoginRole(role);
  };

  const clearLoginError = () => setLoginError(null);
  const clearClassroomNotice = () => setClassroomNotice(null);
  const clearFeedbackNotice = () => setFeedbackNotice(null);
  const clearObserverNotice = () => setObserverNotice(null);
  const clearMeetDocsNotice = () => setMeetDocsNotice(null);
  const clearPendingObserverInvite = () => {
    setPendingObserverInvite(null);
    try {
      sessionStorage.removeItem(PENDING_OBSERVER_STORAGE_KEY);
    } catch {
      // Ignore storage error
    }
  };

  const logNonFatalObserverError = (err: unknown, op: OperationType, path: string) => {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[Observer Firestore ${op}] ${path}:`, msg);
    if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
      setObserverNotice(
        'Fitur Observer / Dosen Pengampu menunggu pembaruan aturan keamanan Firestore (firestore.rules) di Firebase Console project al-bayan-cb84f.'
      );
    }
  };

  const logNonFatalFeedbackError = (err: unknown, op: OperationType, path: string) => {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[Feedback Firestore ${op}] ${path}:`, msg);
    if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
      setFeedbackNotice(
        'Fitur Saran & Perbaikan menunggu pembaruan aturan keamanan Firestore (firestore.rules) di Firebase Console project al-bayan-cb84f.'
      );
    }
  };

  const logNonFatalClassroomError = (err: unknown, op: OperationType, path: string) => {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[Classroom Firestore ${op}] ${path}:`, msg);
    if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
      setClassroomNotice(
        'Sinkronisasi Kode Kelas menunggu pembaruan aturan keamanan Firestore (firestore.rules) di Firebase Console project al-bayan-cb84f. Progres belajar pribadi tetap tersimpan aman.'
      );
    }
  };

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      startTransition(() => {
        setCurrentUser(user);
      });

      if (user) {
        setLoginError(null);
        setClassroomNotice(null);
        if (isRegisteringRef.current) {
          setLoading(false);
          return;
        }

        const userDocPath = `users/${user.uid}`;
        const chosenRole = selectedRoleRef.current;
        try {
          const userDocRef = doc(db, 'users', user.uid);
          const snap = await getDoc(userDocRef);

          if (!snap.exists()) {
            const emailInvites =
              chosenRole !== 'guru' ? await findVerifiedEmailObserverInvites(user) : [];
            const effectiveRole: UserRole =
              emailInvites.length > 0 && chosenRole !== 'guru' ? 'observer' : chosenRole;
            const firstInvite = emailInvites[0];

            const initialProfile: UserProfile = {
              uid: user.uid,
              email: user.email || '',
              displayName:
                user.displayName ||
                (effectiveRole === 'guru'
                  ? 'Guru Bahasa Arab MA'
                  : effectiveRole === 'observer'
                    ? firstInvite?.lecturerName || 'Moh. Fery Fauzi, S.Pd., M.Pd.I.'
                    : 'Siswa Madrasah Aliyah'),
              photoURL: user.photoURL || '',
              role: effectiveRole,
              kelas:
                effectiveRole === 'guru'
                  ? 'Guru Pengampu Bahasa Arab MA'
                  : effectiveRole === 'observer'
                    ? `Dosen Pengampu • ${
                        firstInvite?.courseName || 'Pembelajaran Bahasa Arab Berbasis Online'
                      }`
                    : 'Kelas XII Madrasah Aliyah',
              schoolName:
                effectiveRole === 'observer' ? 'Pendidikan Bahasa Arab' : 'Madrasah Aliyah',
              xp: effectiveRole === 'siswa' ? 50 : 200,
              streak: 1,
              level:
                effectiveRole === 'guru'
                  ? 'Mahir'
                  : effectiveRole === 'observer'
                    ? 'Dosen Pengampu'
                    : 'Pemula',
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };
            await setDoc(userDocRef, initialProfile);
            startTransition(() => {
              setUserProfile(initialProfile);
            });
          } else {
            const data = snap.data() as UserProfile;
            startTransition(() => {
              setUserProfile(data);
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, userDocPath);
        }
      } else {
        const emptyMap = buildEmptySessionMap('');
        sessionMapRef.current = emptyMap;
        userProfileRef.current = null;
        autoJoinedInviteRef.current = null;
        autoAcceptedEmailInvitesRef.current.clear();
        setStudentPreviewState(false);
        startTransition(() => {
          setUserProfile(null);
          setSavedWords([]);
          setProgressList([]);
          setQuizResults([]);
          setSessionProgressMap(emptyMap);
          setJoinedClass(null);
          setTeacherClasses([]);
          setActiveClassCode('');
          setClassMembers([]);
          setClassroomNotice(null);
          setFeedbackList([]);
          setFeedbackNotice(null);
          setClassObservers([]);
          setObserverEmailInvites([]);
          setObservedClasses([]);
          setActiveObservedClassCode('');
          setObservedClassMembers([]);
          setObserverNotes([]);
          setObserverNotice(null);
        });
      }
      setLoading(false);
    });

    return () => unsubscribeAuth();
  }, []);

  // Real-time listeners for authenticated user's profile and personal subcollections
  useEffect(() => {
    if (!currentUser) return;

    const userDocPath = `users/${currentUser.uid}`;
    const userDocRef = doc(db, 'users', currentUser.uid);

    const unsubProfile = onSnapshot(
      userDocRef,
      (docSnap) => {
        if (docSnap.exists()) {
          startTransition(() => {
            setUserProfile(docSnap.data() as UserProfile);
          });
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, userDocPath);
      }
    );

    const wordsColPath = `users/${currentUser.uid}/saved_words`;
    const unsubWords = onSnapshot(
      collection(db, 'users', currentUser.uid, 'saved_words'),
      (snapshot) => {
        const words: SavedWord[] = [];
        snapshot.forEach((d) => {
          words.push(d.data() as SavedWord);
        });
        startTransition(() => {
          setSavedWords(words);
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, wordsColPath);
      }
    );

    const progressColPath = `users/${currentUser.uid}/progress`;
    const unsubProgress = onSnapshot(
      collection(db, 'users', currentUser.uid, 'progress'),
      (snapshot) => {
        const list: LessonProgress[] = [];
        snapshot.forEach((d) => {
          list.push(d.data() as LessonProgress);
        });
        startTransition(() => {
          setProgressList(list);
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, progressColPath);
      }
    );

    const quizColPath = `users/${currentUser.uid}/quiz_results`;
    const unsubQuiz = onSnapshot(
      collection(db, 'users', currentUser.uid, 'quiz_results'),
      (snapshot) => {
        const results: QuizResult[] = [];
        snapshot.forEach((d) => {
          results.push(d.data() as QuizResult);
        });
        startTransition(() => {
          setQuizResults(results);
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, quizColPath);
      }
    );

    const sessionColPath = `users/${currentUser.uid}/session_progress`;
    const unsubSessions = onSnapshot(
      collection(db, 'users', currentUser.uid, 'session_progress'),
      (snapshot) => {
        const nextMap = buildEmptySessionMap(currentUser.uid);
        snapshot.forEach((d) => {
          const data = d.data() as SessionProgressRecord;
          if (SESSION_IDS.includes(data.sessionId)) {
            nextMap[data.sessionId] = data;
          }
        });
        sessionMapRef.current = nextMap;
        startTransition(() => {
          setSessionProgressMap(nextMap);
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, sessionColPath);
      }
    );

    return () => {
      unsubProfile();
      unsubWords();
      unsubProgress();
      unsubQuiz();
      unsubSessions();
    };
  }, [currentUser]);

  // Listen to student's joined classroom metadata and active membership (if joinedClassCode exists)
  useEffect(() => {
    const code = userProfile?.joinedClassCode?.trim().toUpperCase();
    if (!currentUser || !code) {
      setJoinedClass(null);
      return;
    }

    let cancelled = false;
    const classPath = `classes/${code}`;
    getDoc(doc(db, 'classes', code))
      .then((snap) => {
        if (cancelled) return;
        if (snap.exists()) {
          setJoinedClass(snap.data() as ClassroomRecord);
        } else {
          setJoinedClass(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          logNonFatalClassroomError(err, OperationType.GET, classPath);
        }
      });

    if (userProfile?.role === 'guru') {
      return () => {
        cancelled = true;
      };
    }

    const memberPath = `classes/${code}/members/${currentUser.uid}`;
    const memberRef = doc(db, 'classes', code, 'members', currentUser.uid);
    const unsubMember = onSnapshot(
      memberRef,
      async (memberSnap) => {
        if (cancelled) return;
        if (!memberSnap.exists()) {
          setJoinedClass(null);
          setClassroomNotice(
            `Keanggotaan Anda pada kelas ${code} telah dihapus oleh guru atau kelas sudah tidak aktif.`
          );
          try {
            await updateDoc(doc(db, 'users', currentUser.uid), {
              joinedClassCode: '',
              updatedAt: new Date().toISOString(),
            });
          } catch (err) {
            logNonFatalClassroomError(err, OperationType.UPDATE, `users/${currentUser.uid}`);
          }
        }
      },
      (err) => {
        if (!cancelled) {
          logNonFatalClassroomError(err, OperationType.GET, memberPath);
        }
      }
    );

    return () => {
      cancelled = true;
      unsubMember();
    };
  }, [currentUser, userProfile?.joinedClassCode, userProfile?.role]);

  // Listen to teacher's classrooms (only when role === 'guru')
  useEffect(() => {
    if (!currentUser || userProfile?.role !== 'guru') {
      setTeacherClasses([]);
      setActiveClassCode('');
      setClassMembers([]);
      return;
    }

    const q = query(collection(db, 'classes'), where('teacherUid', '==', currentUser.uid));
    const unsubClasses = onSnapshot(
      q,
      (snapshot) => {
        const list: ClassroomRecord[] = [];
        snapshot.forEach((d) => {
          list.push(d.data() as ClassroomRecord);
        });
        startTransition(() => {
          setTeacherClasses(list);
          const preferred = userProfile?.activeClassCode;
          if (preferred && list.some((c) => c.classCode === preferred)) {
            setActiveClassCode(preferred);
          } else if (list.length > 0) {
            setActiveClassCode((prev) =>
              prev && list.some((c) => c.classCode === prev) ? prev : list[0].classCode
            );
          } else {
            setActiveClassCode('');
          }
        });
      },
      (error) => {
        logNonFatalClassroomError(error, OperationType.LIST, 'classes');
      }
    );

    return () => unsubClasses();
  }, [currentUser, userProfile?.role, userProfile?.activeClassCode]);

  // Real-time listener for members of teacher's active classroom
  useEffect(() => {
    if (!currentUser || userProfile?.role !== 'guru' || !activeClassCode) {
      setClassMembers([]);
      return;
    }

    const membersPath = `classes/${activeClassCode}/members`;
    const membersQuery = query(
      collection(db, 'classes', activeClassCode, 'members'),
      where('teacherUid', '==', currentUser.uid)
    );

    const unsubMembers = onSnapshot(
      membersQuery,
      (snapshot) => {
        const list: ClassMemberRecord[] = [];
        snapshot.forEach((d) => {
          list.push(d.data() as ClassMemberRecord);
        });
        list.sort((a, b) => a.displayName.localeCompare(b.displayName, 'id'));
        startTransition(() => {
          setClassMembers(list);
        });
      },
      (error) => {
        logNonFatalClassroomError(error, OperationType.LIST, membersPath);
      }
    );

    return () => unsubMembers();
  }, [currentUser, userProfile?.role, activeClassCode]);

  // Listen to observers & observer notes for teacher's active classroom
  useEffect(() => {
    if (!currentUser || userProfile?.role !== 'guru' || !activeClassCode) {
      if (userProfile?.role === 'guru') {
        setClassObservers([]);
        setObserverNotes([]);
      }
      return;
    }

    const observersQuery = query(
      collection(db, 'classes', activeClassCode, 'observers'),
      where('teacherUid', '==', currentUser.uid)
    );
    const unsubObservers = onSnapshot(
      observersQuery,
      (snapshot) => {
        const list: ClassObserverRecord[] = [];
        snapshot.forEach((d) => {
          list.push(d.data() as ClassObserverRecord);
        });
        list.sort((a, b) => a.displayName.localeCompare(b.displayName, 'id'));
        startTransition(() => {
          setClassObservers(list);
        });
      },
      (error) => {
        logNonFatalObserverError(error, OperationType.LIST, `classes/${activeClassCode}/observers`);
      }
    );

    const notesQuery = query(
      collection(db, 'classes', activeClassCode, 'observer_notes'),
      where('teacherUid', '==', currentUser.uid)
    );
    const unsubNotes = onSnapshot(
      notesQuery,
      (snapshot) => {
        const list: ObserverNoteRecord[] = [];
        snapshot.forEach((d) => {
          list.push(d.data() as ObserverNoteRecord);
        });
        list.sort((a, b) => {
          const toMs = (v: unknown) =>
            v && typeof v === 'object' && 'toMillis' in v && typeof (v as any).toMillis === 'function'
              ? (v as any).toMillis()
              : 0;
          return toMs(b.updatedAt || b.createdAt) - toMs(a.updatedAt || a.createdAt);
        });
        startTransition(() => {
          setObserverNotes(list);
        });
      },
      (error) => {
        logNonFatalObserverError(error, OperationType.LIST, `classes/${activeClassCode}/observer_notes`);
      }
    );

    const emailInvitesQuery = query(
      collection(db, 'observer_email_invites'),
      where('teacherUid', '==', currentUser.uid)
    );
    const unsubEmailInvites = onSnapshot(
      emailInvitesQuery,
      (snapshot) => {
        const list: ObserverEmailInviteRecord[] = [];
        snapshot.forEach((d) => {
          list.push(d.data() as ObserverEmailInviteRecord);
        });
        list.sort((a, b) => a.invitedEmail.localeCompare(b.invitedEmail, 'id'));
        startTransition(() => {
          setObserverEmailInvites(list);
        });
      },
      (error) => {
        logNonFatalObserverError(error, OperationType.LIST, 'observer_email_invites');
      }
    );

    return () => {
      unsubObservers();
      unsubNotes();
      unsubEmailInvites();
    };
  }, [currentUser, userProfile?.role, activeClassCode]);

  // Load observed classrooms list from userProfile.observedClassCodes (when role === 'observer' or 'guru')
  useEffect(() => {
    const codes = Array.isArray(userProfile?.observedClassCodes)
      ? userProfile.observedClassCodes.filter((c) => /^[A-Z0-9]{4,10}$/.test(c))
      : [];

    if (!currentUser || !userProfile || (userProfile.role !== 'observer' && userProfile.role !== 'guru') || codes.length === 0) {
      setObservedClasses([]);
      setActiveObservedClassCode('');
      return;
    }

    let cancelled = false;
    Promise.all(
      codes.map(async (code) => {
        try {
          const observerSnap = await getDoc(doc(db, 'classes', code, 'observers', currentUser.uid));
          if (!observerSnap.exists()) return null;
          const clsSnap = await getDoc(doc(db, 'classes', code));
          return clsSnap.exists() ? (clsSnap.data() as ClassroomRecord) : null;
        } catch (err) {
          logNonFatalObserverError(err, OperationType.GET, `classes/${code}`);
          return null;
        }
      })
    ).then((results) => {
      if (cancelled) return;
      const validClasses = results.filter((c): c is ClassroomRecord => c !== null);
      startTransition(() => {
        setObservedClasses(validClasses);
        const preferred = userProfile.activeObservedClassCode;
        if (preferred && validClasses.some((c) => c.classCode === preferred)) {
          setActiveObservedClassCode(preferred);
        } else if (validClasses.length > 0) {
          setActiveObservedClassCode((prev) =>
            prev && validClasses.some((c) => c.classCode === prev) ? prev : validClasses[0].classCode
          );
        } else {
          setActiveObservedClassCode('');
        }
      });
    });

    return () => {
      cancelled = true;
    };
  }, [currentUser, userProfile?.role, userProfile?.observedClassCodes, userProfile?.activeObservedClassCode]);

  // Real-time listeners for observer's active observed classroom (members + observer_notes + observer record)
  useEffect(() => {
    if (!currentUser || userProfile?.role !== 'observer' || !activeObservedClassCode) {
      setObservedClassMembers([]);
      if (userProfile?.role === 'observer') {
        setObserverNotes([]);
        setClassObservers([]);
      }
      return;
    }

    const code = activeObservedClassCode;
    const unsubMembers = onSnapshot(
      collection(db, 'classes', code, 'members'),
      (snapshot) => {
        const list: ClassMemberRecord[] = [];
        snapshot.forEach((d) => {
          list.push(d.data() as ClassMemberRecord);
        });
        list.sort((a, b) => a.displayName.localeCompare(b.displayName, 'id'));
        startTransition(() => {
          setObservedClassMembers(list);
        });
      },
      (error) => {
        logNonFatalObserverError(error, OperationType.LIST, `classes/${code}/members`);
      }
    );

    const unsubNotes = onSnapshot(
      collection(db, 'classes', code, 'observer_notes'),
      (snapshot) => {
        const list: ObserverNoteRecord[] = [];
        snapshot.forEach((d) => {
          list.push(d.data() as ObserverNoteRecord);
        });
        list.sort((a, b) => {
          const toMs = (v: unknown) =>
            v && typeof v === 'object' && 'toMillis' in v && typeof (v as any).toMillis === 'function'
              ? (v as any).toMillis()
              : 0;
          return toMs(b.updatedAt || b.createdAt) - toMs(a.updatedAt || a.createdAt);
        });
        startTransition(() => {
          setObserverNotes(list);
        });
      },
      (error) => {
        logNonFatalObserverError(error, OperationType.LIST, `classes/${code}/observer_notes`);
      }
    );

    const unsubSelfObserver = onSnapshot(
      doc(db, 'classes', code, 'observers', currentUser.uid),
      async (snap) => {
        if (!snap.exists()) {
          setObserverNotice(`Akses pengamatan untuk kelas ${code} telah dicabut oleh guru pemilik kelas.`);
          const remaining = (userProfile?.observedClassCodes || []).filter((c) => c !== code);
          try {
            await updateDoc(doc(db, 'users', currentUser.uid), {
              observedClassCodes: remaining,
              activeObservedClassCode: remaining[0] || '',
              updatedAt: new Date().toISOString(),
            });
          } catch (err) {
            logNonFatalObserverError(err, OperationType.UPDATE, `users/${currentUser.uid}`);
          }
        }
      },
      (error) => {
        logNonFatalObserverError(error, OperationType.GET, `classes/${code}/observers/${currentUser.uid}`);
      }
    );

    return () => {
      unsubMembers();
      unsubNotes();
      unsubSelfObserver();
    };
  }, [currentUser, userProfile?.role, activeObservedClassCode]);

  // Real-time listener for Google Meet documentation (/classes/{classCode}/meet_docs) across Guru, Observer, and Siswa
  useEffect(() => {
    if (!currentUser || !userProfile?.role) {
      setMeetDocs([]);
      return;
    }

    const targetCode =
      userProfile.role === 'guru'
        ? activeClassCode
        : userProfile.role === 'observer'
          ? activeObservedClassCode
          : (userProfile.joinedClassCode || '').trim().toUpperCase();

    if (!targetCode || !/^[A-Z0-9]{4,10}$/.test(targetCode)) {
      setMeetDocs([]);
      return;
    }

    const docsRef = collection(db, 'classes', targetCode, 'meet_docs');
    const docsQuery =
      userProfile.role === 'guru'
        ? query(docsRef, where('teacherUid', '==', currentUser.uid))
        : docsRef;

    const toMs = (v: unknown) =>
      v && typeof v === 'object' && 'toMillis' in v && typeof (v as any).toMillis === 'function'
        ? (v as any).toMillis()
        : 0;

    const unsubDocs = onSnapshot(
      docsQuery,
      (snapshot) => {
        const list: MeetDocRecord[] = [];
        snapshot.forEach((d) => {
          list.push(d.data() as MeetDocRecord);
        });
        list.sort((a, b) => {
          const dateDiff = (b.meetingDate || '').localeCompare(a.meetingDate || '');
          if (dateDiff !== 0) return dateDiff;
          return toMs(b.updatedAt || b.createdAt) - toMs(a.updatedAt || a.createdAt);
        });
        setMeetDocsNotice(null);
        startTransition(() => {
          setMeetDocs(list);
        });
      },
      (error) => {
        const msg = error instanceof Error ? error.message : String(error);
        console.warn(`[MeetDocs Firestore LIST] classes/${targetCode}/meet_docs:`, msg);
        if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
          setMeetDocsNotice(
            'Fitur Dokumentasi GMeet menunggu pembaruan aturan keamanan Firestore (firestore.rules) untuk koleksi meet_docs di Firebase Console project al-bayan-cb84f.'
          );
        }
      }
    );

    return () => unsubDocs();
  }, [
    currentUser,
    userProfile?.role,
    activeClassCode,
    activeObservedClassCode,
    userProfile?.joinedClassCode,
  ]);

  // Real-time listener for student web feedback/critiques and teacher notes
  useEffect(() => {
    if (!currentUser || !userProfile?.role) {
      setFeedbackList([]);
      return;
    }

    const toMillis = (val: unknown): number => {
      if (!val) return Date.now();
      if (
        typeof val === 'object' &&
        val !== null &&
        'toMillis' in val &&
        typeof (val as any).toMillis === 'function'
      ) {
        return (val as any).toMillis();
      }
      if (typeof val === 'string') {
        const parsed = Date.parse(val);
        return Number.isNaN(parsed) ? 0 : parsed;
      }
      return 0;
    };

    if (userProfile.role === 'guru' || userProfile.role === 'observer') {
      const webInboxMap = new Map<string, StudentFeedbackRecord>();
      const teacherOwnedMap = new Map<string, StudentFeedbackRecord>();

      const emitMerged = () => {
        const merged = new Map<string, StudentFeedbackRecord>();
        webInboxMap.forEach((v, k) => merged.set(k, v));
        teacherOwnedMap.forEach((v, k) => merged.set(k, v));
        const items = Array.from(merged.values()).sort(
          (a, b) => toMillis(b.updatedAt || b.createdAt) - toMillis(a.updatedAt || a.createdAt)
        );
        setFeedbackNotice(null);
        startTransition(() => {
          setFeedbackList(items);
        });
      };

      const unsubWebInbox = onSnapshot(
        query(collection(db, 'feedbacks'), where('direction', '==', 'student_to_teacher')),
        (snapshot) => {
          webInboxMap.clear();
          snapshot.forEach((d) => {
            webInboxMap.set(d.id, d.data() as StudentFeedbackRecord);
          });
          emitMerged();
        },
        (error) => {
          logNonFatalFeedbackError(error, OperationType.LIST, 'feedbacks');
        }
      );

      const unsubTeacherOwned =
        userProfile.role === 'guru'
          ? onSnapshot(
              query(collection(db, 'feedbacks'), where('teacherUid', '==', currentUser.uid)),
              (snapshot) => {
                teacherOwnedMap.clear();
                snapshot.forEach((d) => {
                  teacherOwnedMap.set(d.id, d.data() as StudentFeedbackRecord);
                });
                emitMerged();
              },
              (error) => {
                logNonFatalFeedbackError(error, OperationType.LIST, 'feedbacks');
              }
            )
          : () => {};

      return () => {
        unsubWebInbox();
        unsubTeacherOwned();
      };
    }

    const studentQuery = query(
      collection(db, 'feedbacks'),
      where('studentUid', '==', currentUser.uid)
    );

    const unsubFeedback = onSnapshot(
      studentQuery,
      (snapshot) => {
        const items: StudentFeedbackRecord[] = [];
        snapshot.forEach((d) => {
          items.push(d.data() as StudentFeedbackRecord);
        });
        items.sort(
          (a, b) => toMillis(b.updatedAt || b.createdAt) - toMillis(a.updatedAt || a.createdAt)
        );
        setFeedbackNotice(null);
        startTransition(() => {
          setFeedbackList(items);
        });
      },
      (error) => {
        logNonFatalFeedbackError(error, OperationType.LIST, 'feedbacks');
      }
    );

    return () => unsubFeedback();
  }, [currentUser, userProfile?.role]);

  // Create new account (Siswa / Guru) via Firebase Email & Password
  const registerWithEmail = async ({
    name,
    email,
    password,
    role,
    schoolName,
    kelas,
  }: RegisterPayload) => {
    setLoginError(null);
    setAuthSubmitting(true);
    handleSetSelectedRole(role);
    isRegisteringRef.current = true;

    try {
      const cleanName = name.trim().slice(0, 100);
      const cleanEmail = email.trim().slice(0, 200);
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);

      await updateProfile(cred.user, {
        displayName: cleanName,
      });

      const newProfile: UserProfile = {
        uid: cred.user.uid,
        email: cleanEmail,
        displayName: cleanName,
        photoURL: '',
        role,
        kelas: (
          kelas?.trim() ||
          (role === 'guru'
            ? 'Guru Pengampu Bahasa Arab MA'
            : role === 'observer'
              ? 'Dosen Pengampu • Pembelajaran Bahasa Arab Berbasis Online'
              : 'Kelas XII Madrasah Aliyah')
        ).slice(0, 100),
        schoolName: (
          schoolName?.trim() ||
          (role === 'observer' ? 'Pendidikan Bahasa Arab' : 'Madrasah Aliyah')
        ).slice(0, 120),
        xp: role === 'siswa' ? 50 : 200,
        streak: 1,
        level:
          role === 'guru' ? 'Mahir' : role === 'observer' ? 'Dosen Pengampu' : 'Pemula',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const userDocPath = `users/${cred.user.uid}`;
      try {
        await setDoc(doc(db, 'users', cred.user.uid), newProfile);
        setUserProfile(newProfile);
      } catch (fsErr) {
        handleFirestoreError(fsErr, OperationType.CREATE, userDocPath);
      }
    } catch (err: any) {
      console.error('Register Error:', err);
      setLoginError(mapFirebaseAuthError(err));
    } finally {
      isRegisteringRef.current = false;
      setAuthSubmitting(false);
    }
  };

  // Sign in existing Siswa / Guru / Observer account via Email & Password
  const loginWithEmail = async ({ email, password, role }: EmailLoginPayload) => {
    setLoginError(null);
    setAuthSubmitting(true);
    if (role) {
      handleSetSelectedRole(role);
    }

    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (cred.user) {
        const userDocRef = doc(db, 'users', cred.user.uid);
        const snap = await getDoc(userDocRef);
        if (snap.exists()) {
          const existing = snap.data() as UserProfile;
          if (existing.role === 'siswa' && (role === 'guru' || role === 'observer')) {
            await signOut(auth);
            setCurrentUser(null);
            setUserProfile(null);
            setLoginError('Akun ini terdaftar sebagai Siswa. Silakan pilih tab Akses Siswa untuk masuk.');
            return;
          }
          setUserProfile(existing);
        }
      }
    } catch (err: any) {
      console.error('Email Login Error:', err);
      setLoginError(mapFirebaseAuthError(err));
    } finally {
      setAuthSubmitting(false);
    }
  };

  const signInWithGoogle = async (preferredRole?: UserRole) => {
    setLoginError(null);
    setAuthSubmitting(true);
    const chosenRole = preferredRole || selectedRoleRef.current;
    handleSetSelectedRole(chosenRole);

    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user) {
        const userDocRef = doc(db, 'users', cred.user.uid);
        const snap = await getDoc(userDocRef);
        if (!snap.exists()) {
          const emailInvites =
            chosenRole !== 'guru' ? await findVerifiedEmailObserverInvites(cred.user) : [];
          const effectiveRole: UserRole =
            emailInvites.length > 0 && chosenRole !== 'guru' ? 'observer' : chosenRole;
          const firstInvite = emailInvites[0];

          const newProf: UserProfile = {
            uid: cred.user.uid,
            email: cred.user.email || '',
            displayName: (
              cred.user.displayName ||
              (effectiveRole === 'guru'
                ? 'Guru Bahasa Arab MA'
                : effectiveRole === 'observer'
                  ? firstInvite?.lecturerName || 'Moh. Fery Fauzi, S.Pd., M.Pd.I.'
                  : 'Siswa Madrasah Aliyah')
            ).slice(0, 100),
            photoURL: cred.user.photoURL || '',
            role: effectiveRole,
            kelas:
              effectiveRole === 'guru'
                ? 'Guru Pengampu Bahasa Arab MA'
                : effectiveRole === 'observer'
                  ? `Dosen Pengampu • ${
                      firstInvite?.courseName || 'Pembelajaran Bahasa Arab Berbasis Online'
                    }`
                  : 'Kelas XII Madrasah Aliyah',
            schoolName:
              effectiveRole === 'observer' ? 'Pendidikan Bahasa Arab' : 'Madrasah Aliyah',
            xp: effectiveRole === 'siswa' ? 50 : 200,
            streak: 1,
            level:
              effectiveRole === 'guru'
                ? 'Mahir'
                : effectiveRole === 'observer'
                  ? 'Dosen Pengampu'
                  : 'Pemula',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          await setDoc(userDocRef, newProf);
          setUserProfile(newProf);
        } else {
          const existing = snap.data() as UserProfile;
          if (existing.role === 'siswa' && (chosenRole === 'guru' || chosenRole === 'observer')) {
            await signOut(auth);
            setCurrentUser(null);
            setUserProfile(null);
            setLoginError('Akun ini terdaftar sebagai Siswa. Silakan pilih tab Akses Siswa untuk masuk.');
            return;
          }
          setUserProfile(existing);
        }
      }
    } catch (err: any) {
      console.error('Google Sign-In Error:', err);
      setLoginError(mapFirebaseAuthError(err));
    } finally {
      setAuthSubmitting(false);
    }
  };

  const isStudentPreview =
    (userProfile?.role === 'guru' || userProfile?.role === 'observer') && studentPreviewState;

  const setStudentPreview = (enabled: boolean) => {
    const activeRole = userProfileRef.current?.role || userProfile?.role;
    if (activeRole !== 'guru' && activeRole !== 'observer') {
      setStudentPreviewState(false);
      return;
    }
    setStudentPreviewState(enabled);
  };

  const logout = async () => {
    setStudentPreviewState(false);
    setCurrentUser(null);
    setUserProfile(null);
    try {
      await signOut(auth);
    } catch (err: any) {
      console.error('Sign Out Error:', err);
    }
  };

  const awardXP = async (amount: number) => {
    const profile = userProfileRef.current || userProfile;
    if (!currentUser || !profile || amount <= 0) return;
    const userDocPath = `users/${currentUser.uid}`;
    try {
      const newXP = (profile.xp || 0) + amount;
      let newLevel = profile.level || 'Pemula';
      if (newXP >= 500) newLevel = 'Mahir';
      else if (newXP >= 200) newLevel = 'Menengah';

      const updated: UserProfile = {
        ...profile,
        xp: newXP,
        level: newLevel,
        updatedAt: new Date().toISOString(),
      };
      userProfileRef.current = updated;
      await setDoc(doc(db, 'users', currentUser.uid), updated);
      setUserProfile(updated);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, userDocPath);
    }
  };

  const saveWordToFirestore = async (word: {
    wordId: string;
    arabic: string;
    transliteration?: string;
    meaning: string;
    category?: string;
  }) => {
    if (!currentUser) return;
    const path = `users/${currentUser.uid}/saved_words/${word.wordId}`;
    try {
      const payload: SavedWord = {
        userId: currentUser.uid,
        wordId: word.wordId,
        arabic: word.arabic.slice(0, 300),
        transliteration: (word.transliteration || '').slice(0, 300),
        meaning: word.meaning.slice(0, 300),
        category: (word.category || 'Mufrodat Haji & Umrah').slice(0, 100),
        savedAt: new Date().toISOString(),
      };
      await setDoc(doc(db, 'users', currentUser.uid, 'saved_words', word.wordId), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const removeWordFromFirestore = async (wordId: string) => {
    if (!currentUser) return;
    const path = `users/${currentUser.uid}/saved_words/${wordId}`;
    try {
      await deleteDoc(doc(db, 'users', currentUser.uid, 'saved_words', wordId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const recordLessonProgress = async (progress: {
    lessonId: string;
    category: string;
    score: number;
    completed: boolean;
  }) => {
    if (!currentUser) return;
    const path = `users/${currentUser.uid}/progress/${progress.lessonId}`;
    try {
      const clampedScore = Math.max(0, Math.min(100, Math.round(progress.score)));
      const payload: LessonProgress = {
        userId: currentUser.uid,
        lessonId: progress.lessonId,
        category: progress.category.slice(0, 80),
        score: clampedScore,
        completed: progress.completed,
        completedAt: new Date().toISOString(),
      };
      await setDoc(doc(db, 'users', currentUser.uid, 'progress', progress.lessonId), payload);
      await awardXP(35);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const recordQuizResult = async (quiz: {
    quizId: string;
    quizTitle: string;
    category?: string;
    score: number;
    totalQuestions: number;
    percentage: number;
  }) => {
    if (!currentUser) return;
    const path = `users/${currentUser.uid}/quiz_results/${quiz.quizId}`;
    try {
      const clampedPct = Math.max(0, Math.min(100, Math.round(quiz.percentage)));
      const payload: QuizResult = {
        userId: currentUser.uid,
        quizId: quiz.quizId,
        quizTitle: quiz.quizTitle.slice(0, 200),
        category: (quiz.category || 'Haji & Umrah MA').slice(0, 120),
        score: Math.max(0, Math.min(100, quiz.score)),
        totalQuestions: Math.max(1, Math.min(100, quiz.totalQuestions)),
        percentage: clampedPct,
        completedAt: new Date().toISOString(),
      };
      await setDoc(doc(db, 'users', currentUser.uid, 'quiz_results', quiz.quizId), payload);
      const earnedXP = Math.round(clampedPct / 2);
      await awardXP(earnedXP);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  // ==================== CLASSROOM MANAGEMENT & 4-MEETING SYNC ====================
  const syncMemberProgressToClass = async (
    nextMap: Record<PertemuanId, SessionProgressRecord>,
    changedSessionId?: PertemuanId
  ) => {
    const activeProfile = userProfileRef.current || userProfile;
    if (!currentUser || !activeProfile?.joinedClassCode) return;
    const code = activeProfile.joinedClassCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{4,10}$/.test(code)) return;

    const memberPath = `classes/${code}/members/${currentUser.uid}`;
    try {
      const memberRef = doc(db, 'classes', code, 'members', currentUser.uid);
      const snap = await getDoc(memberRef);
      if (!snap.exists()) return;

      const existingData = snap.data() as Partial<ClassMemberRecord>;

      const attendance: Record<PertemuanId, boolean> = {
        p1:
          !changedSessionId || changedSessionId === 'p1'
            ? nextMap.p1.attended || Boolean(existingData.attendance?.p1)
            : Boolean(existingData.attendance?.p1),
        p2:
          !changedSessionId || changedSessionId === 'p2'
            ? nextMap.p2.attended || Boolean(existingData.attendance?.p2)
            : Boolean(existingData.attendance?.p2),
        p3:
          !changedSessionId || changedSessionId === 'p3'
            ? nextMap.p3.attended || Boolean(existingData.attendance?.p3)
            : Boolean(existingData.attendance?.p3),
        p4:
          !changedSessionId || changedSessionId === 'p4'
            ? nextMap.p4.attended || Boolean(existingData.attendance?.p4)
            : Boolean(existingData.attendance?.p4),
      };
      const completedSteps: Record<PertemuanId, MeetingStepId[]> = {
        p1:
          !changedSessionId || changedSessionId === 'p1'
            ? nextMap.p1.completedSteps.slice(0, 4)
            : (existingData.completedSteps?.p1 || []).slice(0, 4),
        p2:
          !changedSessionId || changedSessionId === 'p2'
            ? nextMap.p2.completedSteps.slice(0, 4)
            : (existingData.completedSteps?.p2 || []).slice(0, 4),
        p3:
          !changedSessionId || changedSessionId === 'p3'
            ? nextMap.p3.completedSteps.slice(0, 4)
            : (existingData.completedSteps?.p3 || []).slice(0, 4),
        p4:
          !changedSessionId || changedSessionId === 'p4'
            ? nextMap.p4.completedSteps.slice(0, 4)
            : (existingData.completedSteps?.p4 || []).slice(0, 4),
      };
      const scores: Record<PertemuanId, number | null> = {
        p1:
          !changedSessionId || changedSessionId === 'p1'
            ? nextMap.p1.quizTaken
              ? nextMap.p1.quizScore
              : existingData.scores?.p1 ?? null
            : existingData.scores?.p1 ?? null,
        p2:
          !changedSessionId || changedSessionId === 'p2'
            ? nextMap.p2.quizTaken
              ? nextMap.p2.quizScore
              : existingData.scores?.p2 ?? null
            : existingData.scores?.p2 ?? null,
        p3:
          !changedSessionId || changedSessionId === 'p3'
            ? nextMap.p3.quizTaken
              ? nextMap.p3.quizScore
              : existingData.scores?.p3 ?? null
            : existingData.scores?.p3 ?? null,
        p4:
          !changedSessionId || changedSessionId === 'p4'
            ? nextMap.p4.quizTaken
              ? nextMap.p4.quizScore
              : existingData.scores?.p4 ?? null
            : existingData.scores?.p4 ?? null,
      };
      const completedSessions: Record<PertemuanId, boolean> = {
        p1:
          !changedSessionId || changedSessionId === 'p1'
            ? nextMap.p1.completed || Boolean(existingData.completedSessions?.p1)
            : Boolean(existingData.completedSessions?.p1),
        p2:
          !changedSessionId || changedSessionId === 'p2'
            ? nextMap.p2.completed || Boolean(existingData.completedSessions?.p2)
            : Boolean(existingData.completedSessions?.p2),
        p3:
          !changedSessionId || changedSessionId === 'p3'
            ? nextMap.p3.completed || Boolean(existingData.completedSessions?.p3)
            : Boolean(existingData.completedSessions?.p3),
        p4:
          !changedSessionId || changedSessionId === 'p4'
            ? nextMap.p4.completed || Boolean(existingData.completedSessions?.p4)
            : Boolean(existingData.completedSessions?.p4),
      };

      await updateDoc(memberRef, {
        attendance,
        completedSteps,
        scores,
        completedSessions,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      logNonFatalClassroomError(err, OperationType.WRITE, memberPath);
    }
  };

  const createClassroom = async ({
    className,
    schoolName,
    customCode,
  }: {
    className: string;
    schoolName?: string;
    customCode?: string;
  }): Promise<{ ok: boolean; classCode?: string; error?: string }> => {
    if (!currentUser || !userProfile) {
      return { ok: false, error: 'Silakan masuk terlebih dahulu.' };
    }

    const cleanName = className.trim().slice(0, 80);
    if (cleanName.length < 2) {
      return { ok: false, error: 'Nama kelas minimal 2 karakter (misalnya: XII Agama 1).' };
    }

    let code = customCode
      ? customCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10)
      : generateClassCode();

    if (code.length < 4) {
      return { ok: false, error: 'Kode kelas minimal 4 karakter huruf/angka.' };
    }

    try {
      // Ensure uniqueness if auto-generated
      if (!customCode) {
        let attempts = 0;
        while (attempts < 4) {
          const existingSnap = await getDoc(doc(db, 'classes', code));
          if (!existingSnap.exists()) break;
          code = generateClassCode();
          attempts++;
        }
      } else {
        const existingSnap = await getDoc(doc(db, 'classes', code));
        if (existingSnap.exists()) {
          return { ok: false, error: `Kode kelas "${code}" sudah digunakan. Pilih kode lain.` };
        }
      }

      const payload = {
        classCode: code,
        className: cleanName,
        schoolName: (schoolName?.trim() || userProfile.schoolName || 'Madrasah Aliyah').slice(
          0,
          120
        ),
        teacherUid: currentUser.uid,
        teacherName: (userProfile.displayName || 'Guru Bahasa Arab').slice(0, 80),
        courseName: 'Pembelajaran Bahasa Arab Berbasis Online',
        lecturerName: 'Moh. Fery Fauzi, S.Pd., M.Pd.I.',
        observerCode: '',
        observerEnabled: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(doc(db, 'classes', code), payload);

      const updatedProfile: UserProfile = {
        ...userProfile,
        activeClassCode: code,
        updatedAt: new Date().toISOString(),
      };
      await setDoc(doc(db, 'users', currentUser.uid), updatedProfile);
      setUserProfile(updatedProfile);
      setActiveClassCode(code);
      setClassroomNotice(null);

      return { ok: true, classCode: code };
    } catch (err: any) {
      logNonFatalClassroomError(err, OperationType.CREATE, `classes/${code}`);
      return {
        ok: false,
        error:
          err?.message?.toLowerCase().includes('permission')
            ? 'Gagal membuat kelas karena aturan Firestore untuk koleksi classes belum aktif di Firebase Console.'
            : err?.message || 'Gagal membuat kelas baru.',
      };
    }
  };

  const setActiveTeacherClass = async (classCode: string) => {
    const clean = classCode.trim().toUpperCase();
    setActiveClassCode(clean);
    if (!currentUser || !userProfile) return;
    try {
      const updatedProfile: UserProfile = {
        ...userProfile,
        activeClassCode: clean,
        updatedAt: new Date().toISOString(),
      };
      await setDoc(doc(db, 'users', currentUser.uid), updatedProfile);
      setUserProfile(updatedProfile);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${currentUser.uid}`);
    }
  };

  const joinClassByCode = async (
    rawCode: string
  ): Promise<{ ok: boolean; className?: string; error?: string }> => {
    if (!currentUser || !userProfile) {
      return { ok: false, error: 'Silakan masuk akun terlebih dahulu.' };
    }

    const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!/^[A-Z0-9]{4,10}$/.test(code)) {
      return {
        ok: false,
        error: 'Kode kelas harus 4–10 karakter huruf kapital atau angka (contoh: HAJ401).',
      };
    }

    try {
      const classSnap = await getDoc(doc(db, 'classes', code));
      if (!classSnap.exists()) {
        return {
          ok: false,
          error: `Kelas dengan kode "${code}" tidak ditemukan. Periksa kembali kode dari guru Anda.`,
        };
      }

      const classData = classSnap.data() as ClassroomRecord;
      const memberRef = doc(db, 'classes', code, 'members', currentUser.uid);
      const memberSnap = await getDoc(memberRef);

      const safeName = (userProfile.displayName || currentUser.displayName || 'Siswa MA').slice(
        0,
        80
      );

      const attendance = {
        p1: sessionProgressMap.p1.attended,
        p2: sessionProgressMap.p2.attended,
        p3: sessionProgressMap.p3.attended,
        p4: sessionProgressMap.p4.attended,
      };
      const completedSteps = {
        p1: sessionProgressMap.p1.completedSteps.slice(0, 4),
        p2: sessionProgressMap.p2.completedSteps.slice(0, 4),
        p3: sessionProgressMap.p3.completedSteps.slice(0, 4),
        p4: sessionProgressMap.p4.completedSteps.slice(0, 4),
      };
      const scores = {
        p1: sessionProgressMap.p1.quizTaken ? sessionProgressMap.p1.quizScore : null,
        p2: sessionProgressMap.p2.quizTaken ? sessionProgressMap.p2.quizScore : null,
        p3: sessionProgressMap.p3.quizTaken ? sessionProgressMap.p3.quizScore : null,
        p4: sessionProgressMap.p4.quizTaken ? sessionProgressMap.p4.quizScore : null,
      };
      const completedSessions = {
        p1: sessionProgressMap.p1.completed,
        p2: sessionProgressMap.p2.completed,
        p3: sessionProgressMap.p3.completed,
        p4: sessionProgressMap.p4.completed,
      };

      if (memberSnap.exists()) {
        await updateDoc(memberRef, {
          displayName: safeName,
          attendance,
          completedSteps,
          scores,
          completedSessions,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(memberRef, {
          studentUid: currentUser.uid,
          teacherUid: classData.teacherUid,
          classCode: code,
          displayName: safeName,
          attendance,
          completedSteps,
          scores,
          completedSessions,
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const updatedProfile: UserProfile = {
        ...userProfile,
        joinedClassCode: code,
        updatedAt: new Date().toISOString(),
      };
      await setDoc(doc(db, 'users', currentUser.uid), updatedProfile);
      setUserProfile(updatedProfile);
      setJoinedClass(classData);
      setClassroomNotice(null);

      return { ok: true, className: classData.className };
    } catch (err: any) {
      logNonFatalClassroomError(err, OperationType.WRITE, `classes/${code}/members`);
      return {
        ok: false,
        error:
          err?.message?.toLowerCase().includes('permission')
            ? 'Akses kelas menunggu pembaruan firestore.rules di Firebase Console project al-bayan-cb84f.'
            : err?.message || 'Gagal bergabung ke kelas.',
      };
    }
  };

  const leaveJoinedClass = async () => {
    if (!currentUser || !userProfile) return;
    try {
      const updatedProfile: UserProfile = {
        ...userProfile,
        joinedClassCode: '',
        updatedAt: new Date().toISOString(),
      };
      await setDoc(doc(db, 'users', currentUser.uid), updatedProfile);
      setUserProfile(updatedProfile);
      setJoinedClass(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${currentUser.uid}`);
    }
  };

  const updateUserProfile = async (updates: {
    displayName: string;
    schoolName?: string;
    kelas?: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    const profile = userProfileRef.current || userProfile;
    if (!currentUser || !profile) {
      return { ok: false, error: 'Silakan masuk akun terlebih dahulu.' };
    }

    const cleanName = updates.displayName.trim().slice(0, 80);
    if (cleanName.length < 1) {
      return { ok: false, error: 'Nama profil tidak boleh kosong.' };
    }

    const cleanSchool =
      updates.schoolName !== undefined
        ? updates.schoolName.trim().slice(0, 120)
        : profile.schoolName || '';
    const cleanKelas =
      updates.kelas !== undefined ? updates.kelas.trim().slice(0, 100) : profile.kelas || '';

    const userDocPath = `users/${currentUser.uid}`;
    try {
      try {
        await updateProfile(currentUser, { displayName: cleanName });
      } catch (authErr) {
        console.warn('Auth updateProfile warning:', authErr);
      }

      const nextIso = new Date().toISOString();
      await updateDoc(doc(db, 'users', currentUser.uid), {
        displayName: cleanName,
        schoolName: cleanSchool,
        kelas: cleanKelas,
        updatedAt: nextIso,
      });

      const updatedProfile: UserProfile = {
        ...profile,
        displayName: cleanName,
        schoolName: cleanSchool,
        kelas: cleanKelas,
        updatedAt: nextIso,
      };
      userProfileRef.current = updatedProfile;
      setUserProfile(updatedProfile);

      if (profile.role === 'siswa' && profile.joinedClassCode) {
        const code = profile.joinedClassCode.trim().toUpperCase();
        if (/^[A-Z0-9]{4,10}$/.test(code)) {
          const memberRef = doc(db, 'classes', code, 'members', currentUser.uid);
          try {
            const memberSnap = await getDoc(memberRef);
            if (memberSnap.exists()) {
              await updateDoc(memberRef, {
                displayName: cleanName,
                updatedAt: serverTimestamp(),
              });
            }
          } catch (syncErr) {
            logNonFatalClassroomError(
              syncErr,
              OperationType.UPDATE,
              `classes/${code}/members/${currentUser.uid}`
            );
          }
        }
      }

      if (profile.role === 'guru' && teacherClasses.length > 0) {
        await Promise.all(
          teacherClasses.map(async (cls) => {
            try {
              await updateDoc(doc(db, 'classes', cls.classCode), {
                teacherName: cleanName,
                ...(updates.schoolName !== undefined
                  ? { schoolName: cleanSchool || 'Madrasah Aliyah' }
                  : {}),
                updatedAt: serverTimestamp(),
              });
            } catch (clsErr) {
              logNonFatalClassroomError(clsErr, OperationType.UPDATE, `classes/${cls.classCode}`);
            }
          })
        );
      }

      if (profile.role === 'observer' && Array.isArray(profile.observedClassCodes)) {
        await Promise.all(
          profile.observedClassCodes.map(async (code) => {
            try {
              await updateDoc(doc(db, 'classes', code, 'observers', currentUser.uid), {
                displayName: cleanName,
                lecturerTitle: cleanKelas || 'Dosen Pengampu • Pembelajaran Bahasa Arab Berbasis Online',
                updatedAt: serverTimestamp(),
              });
            } catch (obsErr) {
              logNonFatalObserverError(
                obsErr,
                OperationType.UPDATE,
                `classes/${code}/observers/${currentUser.uid}`
              );
            }
          })
        );
      }

      return { ok: true };
    } catch (err: any) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, userDocPath);
      } catch (loggedErr: any) {
        console.error('Update profile failed:', loggedErr);
      }
      const msg = err instanceof Error ? err.message : String(err);
      return {
        ok: false,
        error: msg.toLowerCase().includes('permission')
          ? 'Gagal menyimpan profil karena aturan keamanan Firestore menolak pembaruan.'
          : msg || 'Gagal memperbarui nama profil.',
      };
    }
  };

  const updateStudentMember = async (
    studentUid: string,
    updates: {
      displayName: string;
      attendance: Record<PertemuanId, boolean>;
      scores: Record<PertemuanId, number | null>;
      completedSessions: Record<PertemuanId, boolean>;
    }
  ): Promise<{ ok: boolean; error?: string }> => {
    const profile = userProfileRef.current || userProfile;
    if (!currentUser || profile?.role !== 'guru' || !activeClassCode) {
      return { ok: false, error: 'Hanya guru pemilik kelas aktif yang dapat mengedit murid.' };
    }

    const cleanName = updates.displayName.trim().slice(0, 80);
    if (cleanName.length < 1) {
      return { ok: false, error: 'Nama murid tidak boleh kosong.' };
    }

    const normalizedScores: Record<PertemuanId, number | null> = {
      p1:
        typeof updates.scores.p1 === 'number' && !Number.isNaN(updates.scores.p1)
          ? Math.max(0, Math.min(100, Math.round(updates.scores.p1)))
          : null,
      p2:
        typeof updates.scores.p2 === 'number' && !Number.isNaN(updates.scores.p2)
          ? Math.max(0, Math.min(100, Math.round(updates.scores.p2)))
          : null,
      p3:
        typeof updates.scores.p3 === 'number' && !Number.isNaN(updates.scores.p3)
          ? Math.max(0, Math.min(100, Math.round(updates.scores.p3)))
          : null,
      p4:
        typeof updates.scores.p4 === 'number' && !Number.isNaN(updates.scores.p4)
          ? Math.max(0, Math.min(100, Math.round(updates.scores.p4)))
          : null,
    };

    const normalizedAttendance: Record<PertemuanId, boolean> = {
      p1: Boolean(updates.attendance.p1),
      p2: Boolean(updates.attendance.p2),
      p3: Boolean(updates.attendance.p3),
      p4: Boolean(updates.attendance.p4),
    };

    const normalizedCompleted: Record<PertemuanId, boolean> = {
      p1: Boolean(updates.completedSessions.p1),
      p2: Boolean(updates.completedSessions.p2),
      p3: Boolean(updates.completedSessions.p3),
      p4: Boolean(updates.completedSessions.p4),
    };

    const memberPath = `classes/${activeClassCode}/members/${studentUid}`;
    try {
      await updateDoc(doc(db, 'classes', activeClassCode, 'members', studentUid), {
        displayName: cleanName,
        attendance: normalizedAttendance,
        scores: normalizedScores,
        completedSessions: normalizedCompleted,
        updatedAt: serverTimestamp(),
      });
      return { ok: true };
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      logNonFatalClassroomError(err, OperationType.UPDATE, memberPath);
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
        return {
          ok: false,
          error:
            'Perubahan ditolak aturan Firestore. Pastikan aturan firestore.rules terbaru di project Firebase Console sudah diperbarui.',
        };
      }
      return { ok: false, error: msg || 'Gagal memperbarui data murid.' };
    }
  };

  const removeStudentMember = async (
    studentUid: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const profile = userProfileRef.current || userProfile;
    if (!currentUser || profile?.role !== 'guru' || !activeClassCode) {
      return { ok: false, error: 'Hanya guru pemilik kelas aktif yang dapat menghapus murid.' };
    }

    const memberPath = `classes/${activeClassCode}/members/${studentUid}`;
    try {
      await deleteDoc(doc(db, 'classes', activeClassCode, 'members', studentUid));
      return { ok: true };
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      logNonFatalClassroomError(err, OperationType.DELETE, memberPath);
      return {
        ok: false,
        error: msg.toLowerCase().includes('permission')
          ? 'Tidak memiliki izin menghapus murid pada kelas ini.'
          : msg || 'Gagal menghapus murid dari kelas.',
      };
    }
  };

  const configureClassObserver = async (payload: {
    classCode: string;
    courseName: string;
    lecturerName: string;
    observerCode: string;
    observerEnabled: boolean;
  }): Promise<{ ok: boolean; observerCode?: string; error?: string }> => {
    const profile = userProfileRef.current || userProfile;
    if (!currentUser || profile?.role !== 'guru') {
      return { ok: false, error: 'Hanya guru pemilik kelas yang dapat mengatur akses observer.' };
    }
    const cleanClassCode = payload.classCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{4,10}$/.test(cleanClassCode)) {
      return { ok: false, error: 'Kode kelas tidak valid.' };
    }

    const cleanPin = payload.observerCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 12);

    if (payload.observerEnabled && cleanPin.length < 4) {
      return {
        ok: false,
        error: 'PIN Pengamat minimal 4 karakter huruf/angka (contoh: FERY26).',
      };
    }

    const cleanCourse = (payload.courseName || 'Pembelajaran Bahasa Arab Berbasis Online')
      .trim()
      .slice(0, 120);
    const cleanLecturer = (payload.lecturerName || 'Moh. Fery Fauzi, S.Pd., M.Pd.I.')
      .trim()
      .slice(0, 120);

    try {
      await updateDoc(doc(db, 'classes', cleanClassCode), {
        courseName: cleanCourse,
        lecturerName: cleanLecturer,
        observerCode: cleanPin,
        observerEnabled: payload.observerEnabled,
        updatedAt: serverTimestamp(),
      });

      const matchingInvites = observerEmailInvites.filter((inv) => inv.classCode === cleanClassCode);
      if (matchingInvites.length > 0 && payload.observerEnabled && cleanPin) {
        await Promise.all(
          matchingInvites.map((inv) =>
            updateDoc(doc(db, 'observer_email_invites', inv.inviteId), {
              courseName: cleanCourse,
              lecturerName: cleanLecturer,
              inviteCode: cleanPin,
              updatedAt: serverTimestamp(),
            }).catch((err) => {
              logNonFatalObserverError(err, OperationType.UPDATE, `observer_email_invites/${inv.inviteId}`);
            })
          )
        );
      }

      setObserverNotice(null);
      return { ok: true, observerCode: cleanPin };
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      logNonFatalObserverError(err, OperationType.UPDATE, `classes/${cleanClassCode}`);
      return {
        ok: false,
        error: msg.toLowerCase().includes('permission')
          ? 'Gagal menyimpan pengaturan observer karena firestore.rules di Firebase Console belum diperbarui.'
          : msg || 'Gagal menyimpan pengaturan observer.',
      };
    }
  };

  const inviteObserverByEmail = async (payload: {
    classCode: string;
    email: string;
    courseName: string;
    lecturerName: string;
    observerCode: string;
  }): Promise<{ ok: boolean; observerCode?: string; error?: string }> => {
    const profile = userProfileRef.current || userProfile;
    if (!currentUser || profile?.role !== 'guru') {
      return { ok: false, error: 'Hanya guru pemilik kelas yang dapat mengundang dosen via email.' };
    }
    const cleanClassCode = payload.classCode.trim().toUpperCase();
    const cls = teacherClasses.find((c) => c.classCode === cleanClassCode);
    if (!cls) {
      return { ok: false, error: 'Pilih kelas aktif terlebih dahulu.' };
    }

    const cleanEmail = payload.email.trim().toLowerCase().slice(0, 200);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, error: 'Format email dosen tidak valid. Contoh: mohferyfauzi.fs@um.ac.id' };
    }

    const cleanPin = (payload.observerCode || cls.observerCode || 'FERY26')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 12);
    if (cleanPin.length < 4) {
      return {
        ok: false,
        error: 'PIN Pengamat minimal 4 karakter huruf/angka (contoh: FERY26).',
      };
    }

    const cleanCourse = (
      payload.courseName ||
      cls.courseName ||
      'Pembelajaran Bahasa Arab Berbasis Online'
    )
      .trim()
      .slice(0, 120);
    const cleanLecturer = (
      payload.lecturerName ||
      cls.lecturerName ||
      'Moh. Fery Fauzi, S.Pd., M.Pd.I.'
    )
      .trim()
      .slice(0, 120);

    try {
      await updateDoc(doc(db, 'classes', cleanClassCode), {
        courseName: cleanCourse,
        lecturerName: cleanLecturer,
        observerCode: cleanPin,
        observerEnabled: true,
        updatedAt: serverTimestamp(),
      });

      const inviteId = await buildObserverEmailInviteId(cleanClassCode, cleanEmail);
      const inviteRef = doc(db, 'observer_email_invites', inviteId);
      const existingSnap = await getDoc(inviteRef);

      if (existingSnap.exists()) {
        await updateDoc(inviteRef, {
          className: cls.className.slice(0, 80),
          teacherName: (profile.displayName || cls.teacherName || 'Guru Pengampu').slice(0, 80),
          courseName: cleanCourse,
          lecturerName: cleanLecturer,
          inviteCode: cleanPin,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(inviteRef, {
          inviteId,
          classCode: cleanClassCode,
          className: cls.className.slice(0, 80),
          teacherUid: currentUser.uid,
          teacherName: (profile.displayName || cls.teacherName || 'Guru Pengampu').slice(0, 80),
          courseName: cleanCourse,
          lecturerName: cleanLecturer,
          invitedEmail: cleanEmail,
          inviteCode: cleanPin,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      setObserverNotice(null);
      return { ok: true, observerCode: cleanPin };
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      logNonFatalObserverError(err, OperationType.WRITE, 'observer_email_invites');
      return {
        ok: false,
        error: msg.toLowerCase().includes('permission')
          ? 'Gagal menambahkan email dosen karena aturan Firestore (firestore.rules) di Firebase Console perlu diperbarui.'
          : msg || 'Gagal menambahkan undangan email dosen.',
      };
    }
  };

  const removeObserverEmailInvite = async (
    inviteId: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const profile = userProfileRef.current || userProfile;
    if (!currentUser || profile?.role !== 'guru') {
      return { ok: false, error: 'Hanya guru pemilik kelas yang dapat menghapus undangan email.' };
    }
    try {
      await deleteDoc(doc(db, 'observer_email_invites', inviteId));
      return { ok: true };
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      logNonFatalObserverError(err, OperationType.DELETE, `observer_email_invites/${inviteId}`);
      return { ok: false, error: msg || 'Gagal menghapus undangan email dosen.' };
    }
  };

  const removeClassObserver = async (
    classCode: string,
    observerUid: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const profile = userProfileRef.current || userProfile;
    if (!currentUser || profile?.role !== 'guru') {
      return { ok: false, error: 'Hanya guru pemilik kelas yang dapat mencabut akses observer.' };
    }
    try {
      await deleteDoc(doc(db, 'classes', classCode, 'observers', observerUid));
      return { ok: true };
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      logNonFatalObserverError(err, OperationType.DELETE, `classes/${classCode}/observers/${observerUid}`);
      return { ok: false, error: msg || 'Gagal mencabut akses observer.' };
    }
  };

  const joinClassAsObserver = async (payload: {
    classCode: string;
    inviteCode: string;
    lecturerTitle?: string;
  }): Promise<{ ok: boolean; className?: string; error?: string }> => {
    const profile = userProfileRef.current || userProfile;
    if (!currentUser || !profile) {
      return { ok: false, error: 'Silakan masuk akun terlebih dahulu.' };
    }
    if (profile.role !== 'observer' && profile.role !== 'guru') {
      return { ok: false, error: 'Akun siswa tidak dapat bergabung sebagai observer kelas.' };
    }

    const code = payload.classCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const pin = payload.inviteCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!/^[A-Z0-9]{4,10}$/.test(code) || !/^[A-Z0-9]{4,12}$/.test(pin)) {
      return { ok: false, error: 'Format Kode Kelas atau PIN Pengamat tidak valid.' };
    }

    try {
      const classSnap = await getDoc(doc(db, 'classes', code));
      if (!classSnap.exists()) {
        return { ok: false, error: `Kelas dengan kode "${code}" tidak ditemukan.` };
      }

      const classData = classSnap.data() as ClassroomRecord;
      if (!classData.observerEnabled || !classData.observerCode) {
        return {
          ok: false,
          error: 'Mode Pengamat / Observer belum diaktifkan oleh guru pengampu pada kelas ini.',
        };
      }
      if (classData.observerCode.toUpperCase() !== pin) {
        return {
          ok: false,
          error: 'PIN Pengamat tidak cocok. Periksa kembali kode undangan dari guru.',
        };
      }

      const observerRef = doc(db, 'classes', code, 'observers', currentUser.uid);
      const existingSnap = await getDoc(observerRef);
      const safeName = (
        profile.displayName ||
        classData.lecturerName ||
        'Moh. Fery Fauzi, S.Pd., M.Pd.I.'
      )
        .trim()
        .slice(0, 100);
      const safeTitle = (
        payload.lecturerTitle ||
        profile.kelas ||
        `Dosen Pengampu • ${classData.courseName || 'Pembelajaran Bahasa Arab Berbasis Online'}`
      )
        .trim()
        .slice(0, 120);

      if (existingSnap.exists()) {
        await updateDoc(observerRef, {
          displayName: safeName,
          lecturerTitle: safeTitle,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(observerRef, {
          observerUid: currentUser.uid,
          teacherUid: classData.teacherUid,
          classCode: code,
          displayName: safeName,
          lecturerTitle: safeTitle,
          inviteCode: pin,
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const prevCodes = Array.isArray(profile.observedClassCodes) ? profile.observedClassCodes : [];
      const nextCodes = Array.from(new Set([code, ...prevCodes])).slice(0, 10);
      const nextProfile: UserProfile = {
        ...profile,
        observedClassCodes: nextCodes,
        activeObservedClassCode: code,
        updatedAt: new Date().toISOString(),
      };
      await updateDoc(doc(db, 'users', currentUser.uid), {
        observedClassCodes: nextCodes,
        activeObservedClassCode: code,
        updatedAt: nextProfile.updatedAt,
      });
      userProfileRef.current = nextProfile;
      setUserProfile(nextProfile);
      setActiveObservedClassCode(code);
      clearPendingObserverInvite();
      setObserverNotice(null);

      return { ok: true, className: classData.className };
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      logNonFatalObserverError(err, OperationType.WRITE, `classes/${code}/observers/${currentUser.uid}`);
      return {
        ok: false,
        error: msg.toLowerCase().includes('permission')
          ? 'Akses Observer ditolak karena firestore.rules di Firebase Console project al-bayan-cb84f belum diperbarui.'
          : msg || 'Gagal bergabung sebagai observer kelas.',
      };
    }
  };

  const leaveObservedClass = async (classCode: string) => {
    const profile = userProfileRef.current || userProfile;
    if (!currentUser || !profile) return;
    const code = classCode.trim().toUpperCase();
    try {
      await deleteDoc(doc(db, 'classes', code, 'observers', currentUser.uid));
    } catch (err) {
      logNonFatalObserverError(err, OperationType.DELETE, `classes/${code}/observers/${currentUser.uid}`);
    }
    const nextCodes = (profile.observedClassCodes || []).filter((c) => c !== code);
    const nextActive = nextCodes[0] || '';
    try {
      await updateDoc(doc(db, 'users', currentUser.uid), {
        observedClassCodes: nextCodes,
        activeObservedClassCode: nextActive,
        updatedAt: new Date().toISOString(),
      });
      setUserProfile({
        ...profile,
        observedClassCodes: nextCodes,
        activeObservedClassCode: nextActive,
      });
      setActiveObservedClassCode(nextActive);
    } catch (err) {
      logNonFatalObserverError(err, OperationType.UPDATE, `users/${currentUser.uid}`);
    }
  };

  const setActiveObservedClass = async (classCode: string) => {
    const profile = userProfileRef.current || userProfile;
    const clean = classCode.trim().toUpperCase();
    setActiveObservedClassCode(clean);
    if (!currentUser || !profile) return;
    try {
      await updateDoc(doc(db, 'users', currentUser.uid), {
        activeObservedClassCode: clean,
        updatedAt: new Date().toISOString(),
      });
      setUserProfile({
        ...profile,
        activeObservedClassCode: clean,
      });
    } catch (err) {
      logNonFatalObserverError(err, OperationType.UPDATE, `users/${currentUser.uid}`);
    }
  };

  const submitObserverNote = async (payload: {
    classCode: string;
    aspect: ObserverNoteAspect;
    meetingId: FeedbackMeetingScope;
    title: string;
    note: string;
    rating: number;
  }): Promise<{ ok: boolean; error?: string }> => {
    const profile = userProfileRef.current || userProfile;
    if (!currentUser || !profile) {
      return { ok: false, error: 'Silakan masuk akun terlebih dahulu.' };
    }
    const cls = observedClasses.find((c) => c.classCode === payload.classCode);
    if (!cls) {
      return { ok: false, error: 'Pilih kelas yang sedang diamati terlebih dahulu.' };
    }
    const cleanTitle = payload.title.trim().slice(0, 120);
    const cleanNote = payload.note.trim().slice(0, 1500);
    const safeRating = Math.max(1, Math.min(5, Math.round(payload.rating || 5)));
    if (cleanTitle.length < 2) {
      return { ok: false, error: 'Judul catatan pengamatan minimal 2 karakter.' };
    }
    if (cleanNote.length < 5) {
      return { ok: false, error: 'Isi catatan pengamatan minimal 5 karakter.' };
    }

    const noteRef = doc(collection(db, 'classes', cls.classCode, 'observer_notes'));
    try {
      await setDoc(noteRef, {
        noteId: noteRef.id,
        classCode: cls.classCode,
        teacherUid: cls.teacherUid,
        authorUid: currentUser.uid,
        authorName: (profile.displayName || 'Moh. Fery Fauzi, S.Pd., M.Pd.I.').trim().slice(0, 100),
        aspect: payload.aspect,
        meetingId: payload.meetingId,
        title: cleanTitle,
        note: cleanNote,
        rating: safeRating,
        status: 'baru',
        teacherReply: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { ok: true };
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      logNonFatalObserverError(err, OperationType.CREATE, `classes/${cls.classCode}/observer_notes/${noteRef.id}`);
      return {
        ok: false,
        error: msg.toLowerCase().includes('permission')
          ? 'Gagal menyimpan catatan pengamatan karena aturan Firestore menolak.'
          : msg || 'Gagal mengirim catatan pengamatan.',
      };
    }
  };

  const replyToObserverNote = async (
    classCode: string,
    noteId: string,
    payload: { status: ObserverNoteStatus; teacherReply: string }
  ): Promise<{ ok: boolean; error?: string }> => {
    const profile = userProfileRef.current || userProfile;
    if (!currentUser || profile?.role !== 'guru') {
      return { ok: false, error: 'Hanya guru pemilik kelas yang dapat menanggapi catatan observer.' };
    }
    try {
      await updateDoc(doc(db, 'classes', classCode, 'observer_notes', noteId), {
        status: payload.status,
        teacherReply: payload.teacherReply.trim().slice(0, 1500),
        updatedAt: serverTimestamp(),
      });
      return { ok: true };
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      logNonFatalObserverError(err, OperationType.UPDATE, `classes/${classCode}/observer_notes/${noteId}`);
      return { ok: false, error: msg || 'Gagal memperbarui tanggapan catatan observer.' };
    }
  };

  const deleteObserverNote = async (
    classCode: string,
    noteId: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser) {
      return { ok: false, error: 'Silakan masuk akun terlebih dahulu.' };
    }
    try {
      await deleteDoc(doc(db, 'classes', classCode, 'observer_notes', noteId));
      return { ok: true };
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      logNonFatalObserverError(err, OperationType.DELETE, `classes/${classCode}/observer_notes/${noteId}`);
      return { ok: false, error: msg || 'Gagal menghapus catatan pengamatan.' };
    }
  };

  const uploadMeetDoc = async (payload: {
    classCode: string;
    meetingId: FeedbackMeetingScope;
    meetingDate: string;
    title: string;
    summary: string;
    imageFile?: File | null;
    externalPhotoUrl?: string;
    recordingUrl?: string;
    meetLink?: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    const profile = userProfileRef.current || userProfile;
    if (!currentUser || profile?.role !== 'guru') {
      return { ok: false, error: 'Hanya guru pemilik kelas yang dapat mengunggah dokumentasi Google Meet.' };
    }

    const cleanClassCode = payload.classCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{4,10}$/.test(cleanClassCode)) {
      return { ok: false, error: 'Pilih kelas aktif terlebih dahulu sebelum mengunggah dokumentasi.' };
    }

    const cleanTitle = payload.title.trim().slice(0, 120);
    if (cleanTitle.length < 2) {
      return { ok: false, error: 'Judul dokumentasi minimal 2 karakter.' };
    }

    const cleanDate = payload.meetingDate.trim();
    if (!/^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/.test(cleanDate)) {
      return { ok: false, error: 'Pilih tanggal pelaksanaan Google Meet yang valid.' };
    }

    const cleanSummary = payload.summary.trim().slice(0, 1500);
    const cleanRecordingUrl = (payload.recordingUrl || '').trim().replace(/\s+/g, '').slice(0, 500);
    const cleanMeetLink = (payload.meetLink || '').trim().replace(/\s+/g, '').slice(0, 300);
    const rawExternalPhoto = (payload.externalPhotoUrl || '').trim();
    if (/drive\.google\.com\/drive\/folders\//i.test(rawExternalPhoto)) {
      return {
        ok: false,
        error:
          'Link yang ditempel adalah folder Google Drive. Buka folder tersebut, klik kanan 1 file foto screenshot -> Bagikan -> Salin link filenya.',
      };
    }

    let finalPhotoUrl = normalizeExternalImageUrl(rawExternalPhoto).slice(0, 600);
    let finalStoragePath = '';

    if (finalPhotoUrl && !finalPhotoUrl.startsWith('https://')) {
      return { ok: false, error: 'Link foto dokumentasi harus diawali dengan https://' };
    }
    if (cleanRecordingUrl && !cleanRecordingUrl.startsWith('https://')) {
      return { ok: false, error: 'Link rekaman Google Drive / YouTube harus diawali dengan https://' };
    }
    if (cleanMeetLink && !cleanMeetLink.startsWith('https://')) {
      return { ok: false, error: 'Link Google Meet harus diawali dengan https://' };
    }

    const docRef = doc(collection(db, 'classes', cleanClassCode, 'meet_docs'));

    if (payload.imageFile) {
      try {
        const compressedBlob = await compressMeetImageToJpegBlob(payload.imageFile);
        const objectPath = `classes/${cleanClassCode}/meet_docs/${docRef.id}.jpg`;
        const fileRef = storageRef(storage, objectPath);
        await uploadBytes(fileRef, compressedBlob, { contentType: 'image/jpeg' });
        const downloadUrl = await getDownloadURL(fileRef);
        finalPhotoUrl = downloadUrl.slice(0, 600);
        finalStoragePath = objectPath.slice(0, 250);
      } catch (storageErr: any) {
        const sCode =
          storageErr && typeof storageErr === 'object' && 'code' in storageErr
            ? String((storageErr as any).code)
            : '';
        const sMsg = storageErr instanceof Error ? storageErr.message : String(storageErr);
        console.warn('Firebase Storage upload error:', sCode, sMsg);
        if (!finalPhotoUrl) {
          const isUnauthorized = sCode === 'storage/unauthorized';
          return {
            ok: false,
            error: isUnauthorized
              ? 'Izin Firebase Storage ditolak (storage/unauthorized). Buka Firebase Console > Storage > Rules lalu tempel aturan storage.rules, atau gunakan tab "Link Google Drive (Gratis Tanpa Storage)".'
              : `Firebase Storage belum aktif di project al-bayan-cb84f (${sCode || 'bucket belum dibuat / butuh paket Blaze'}). Gunakan tab "Link Google Drive (Gratis Tanpa Storage)" agar foto langsung tersimpan tanpa aktivasi Storage.`,
          };
        }
      }
    }

    if (!finalPhotoUrl && !cleanRecordingUrl && !cleanMeetLink && cleanSummary.length < 5) {
      return {
        ok: false,
        error: 'Unggah minimal 1 link foto Google Drive / file screenshot GMeet, link rekaman, atau ringkasan pertemuan.',
      };
    }

    try {
      await setDoc(docRef, {
        docId: docRef.id,
        classCode: cleanClassCode,
        teacherUid: currentUser.uid,
        authorName: (profile.displayName || '').trim().slice(0, 80) || 'Guru Bahasa Arab',
        meetingId: payload.meetingId,
        meetingDate: cleanDate,
        title: cleanTitle,
        summary: cleanSummary,
        photoUrl: finalPhotoUrl,
        storagePath: finalStoragePath,
        recordingUrl: cleanRecordingUrl,
        meetLink: cleanMeetLink,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setMeetDocsNotice(null);
      return { ok: true };
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[MeetDocs Firestore CREATE] classes/${cleanClassCode}/meet_docs/${docRef.id}:`, msg);
      return {
        ok: false,
        error: msg.toLowerCase().includes('permission')
          ? 'Gagal menyimpan karena aturan keamanan Firestore (firestore.rules) untuk meet_docs di Firebase Console belum diperbarui.'
          : msg || 'Gagal menyimpan dokumentasi Google Meet.',
      };
    }
  };

  const deleteMeetDoc = async (
    classCode: string,
    docId: string,
    storagePath?: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const profile = userProfileRef.current || userProfile;
    if (!currentUser || profile?.role !== 'guru') {
      return { ok: false, error: 'Hanya guru pemilik kelas yang dapat menghapus dokumentasi.' };
    }
    try {
      await deleteDoc(doc(db, 'classes', classCode, 'meet_docs', docId));
      if (storagePath) {
        deleteObject(storageRef(storage, storagePath)).catch((storageErr) => {
          console.warn('Non-fatal Storage delete skipped:', storageErr);
        });
      }
      return { ok: true };
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      return {
        ok: false,
        error: msg.toLowerCase().includes('permission')
          ? 'Tidak memiliki izin menghapus dokumentasi ini.'
          : msg || 'Gagal menghapus dokumentasi Google Meet.',
      };
    }
  };

  // Auto-join pending ?observer=CLASSCODE-PIN invite right after observer/teacher signs in
  useEffect(() => {
    if (!currentUser || !userProfile || !pendingObserverInvite) return;
    if (userProfile.role !== 'observer' && userProfile.role !== 'guru') return;
    if (autoJoinedInviteRef.current === `${currentUser.uid}:${pendingObserverInvite}`) return;

    const parsed = parseObserverInviteInput(pendingObserverInvite);
    if (!parsed) {
      clearPendingObserverInvite();
      return;
    }

    autoJoinedInviteRef.current = `${currentUser.uid}:${pendingObserverInvite}`;
    void joinClassAsObserver({
      classCode: parsed.classCode,
      inviteCode: parsed.inviteCode,
    });
  }, [currentUser, userProfile?.role, pendingObserverInvite]);

  // Auto-accept verified email invitations in /observer_email_invites for signed-in lecturer/guru
  useEffect(() => {
    if (!currentUser || !userProfile || !currentUser.email || !currentUser.emailVerified) return;
    if (userProfile.role !== 'observer' && userProfile.role !== 'guru') return;

    let cancelled = false;
    void findVerifiedEmailObserverInvites(currentUser).then(async (invites) => {
      if (cancelled || invites.length === 0) return;
      for (const inv of invites) {
        const key = `${currentUser.uid}:${inv.classCode}:${inv.inviteCode}`;
        const alreadyObserved = (userProfileRef.current?.observedClassCodes || []).includes(inv.classCode);
        if (alreadyObserved || autoAcceptedEmailInvitesRef.current.has(key)) continue;
        autoAcceptedEmailInvitesRef.current.add(key);
        const res = await joinClassAsObserver({
          classCode: inv.classCode,
          inviteCode: inv.inviteCode,
          lecturerTitle: `Dosen Pengampu • ${inv.courseName}`,
        });
        if (!res.ok) {
          autoAcceptedEmailInvitesRef.current.delete(key);
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [currentUser, userProfile?.role, userProfile?.observedClassCodes]);

  const submitStudentFeedback = async (payload: {
    category: FeedbackCategory;
    meetingId: FeedbackMeetingScope;
    title: string;
    message: string;
    rating: number;
  }): Promise<{ ok: boolean; error?: string }> => {
    const profile = userProfileRef.current || userProfile;
    if (!currentUser || !profile) {
      return { ok: false, error: 'Silakan masuk akun terlebih dahulu.' };
    }

    const cleanTitle = payload.title.trim().slice(0, 120);
    const cleanMessage = payload.message.trim().slice(0, 1500);
    const safeRating = Math.max(1, Math.min(5, Math.round(payload.rating || 5)));
    if (cleanTitle.length < 2) {
      return { ok: false, error: 'Judul saran atau kritik minimal 2 karakter.' };
    }
    if (cleanMessage.length < 5) {
      return { ok: false, error: 'Isi saran atau kritik minimal 5 karakter.' };
    }

    const feedbackRef = doc(collection(db, 'feedbacks'));
    const safeClassCode =
      joinedClass?.classCode && /^[A-Z0-9]{4,10}$/.test(joinedClass.classCode)
        ? joinedClass.classCode
        : '';
    const safeTeacherUid = safeClassCode && joinedClass?.teacherUid ? joinedClass.teacherUid : '';
    const safeStudentName = (profile.displayName || 'Siswa').trim().slice(0, 80) || 'Siswa';

    try {
      await setDoc(feedbackRef, {
        feedbackId: feedbackRef.id,
        direction: 'student_to_teacher',
        studentUid: currentUser.uid,
        studentName: safeStudentName,
        teacherUid: safeTeacherUid,
        classCode: safeClassCode,
        category: payload.category,
        meetingId: payload.meetingId,
        title: cleanTitle,
        message: cleanMessage,
        rating: safeRating,
        status: 'baru',
        reply: '',
        repliedBy: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { ok: true };
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      logNonFatalFeedbackError(err, OperationType.CREATE, `feedbacks/${feedbackRef.id}`);
      return {
        ok: false,
        error: msg.toLowerCase().includes('permission')
          ? 'Gagal mengirim karena aturan keamanan Firestore (firestore.rules) belum diperbarui di Firebase Console.'
          : msg || 'Gagal mengirim saran & kritik.',
      };
    }
  };

  const submitTeacherFeedbackForStudent = async (payload: {
    studentUid: string;
    studentName: string;
    category: FeedbackCategory;
    meetingId: FeedbackMeetingScope;
    title: string;
    message: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    const profile = userProfileRef.current || userProfile;
    if (!currentUser || profile?.role !== 'guru' || !activeClassCode) {
      return { ok: false, error: 'Hanya guru dengan kelas aktif yang dapat mengirim saran ke siswa.' };
    }

    const cleanTitle = payload.title.trim().slice(0, 120);
    const cleanMessage = payload.message.trim().slice(0, 1500);
    const cleanStudentName = payload.studentName.trim().slice(0, 80) || 'Siswa';
    if (cleanTitle.length < 2) {
      return { ok: false, error: 'Judul catatan saran minimal 2 karakter.' };
    }
    if (cleanMessage.length < 5) {
      return { ok: false, error: 'Isi saran & perbaikan minimal 5 karakter.' };
    }

    const feedbackRef = doc(collection(db, 'feedbacks'));
    try {
      await setDoc(feedbackRef, {
        feedbackId: feedbackRef.id,
        direction: 'teacher_to_student',
        studentUid: payload.studentUid,
        studentName: cleanStudentName,
        teacherUid: currentUser.uid,
        classCode: activeClassCode,
        category: payload.category,
        meetingId: payload.meetingId,
        title: cleanTitle,
        message: cleanMessage,
        rating: 0,
        status: 'baru',
        reply: '',
        repliedBy: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { ok: true };
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      logNonFatalFeedbackError(err, OperationType.CREATE, `feedbacks/${feedbackRef.id}`);
      return {
        ok: false,
        error: msg.toLowerCase().includes('permission')
          ? 'Gagal mengirim karena aturan keamanan Firestore (firestore.rules) belum diperbarui di Firebase Console.'
          : msg || 'Gagal mengirim saran untuk siswa.',
      };
    }
  };

  const replyToStudentFeedback = async (
    feedbackId: string,
    payload: { status: FeedbackStatus; reply: string }
  ): Promise<{ ok: boolean; error?: string }> => {
    const profile = userProfileRef.current || userProfile;
    if (!currentUser || profile?.role !== 'guru') {
      return { ok: false, error: 'Hanya guru yang dapat menanggapi saran siswa.' };
    }

    const cleanReply = payload.reply.trim().slice(0, 1500);
    const teacherName = (profile.displayName || 'Guru Bahasa Arab').trim().slice(0, 80);

    try {
      await updateDoc(doc(db, 'feedbacks', feedbackId), {
        status: payload.status,
        reply: cleanReply,
        repliedBy: cleanReply ? teacherName : '',
        updatedAt: serverTimestamp(),
      });
      return { ok: true };
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      logNonFatalFeedbackError(err, OperationType.UPDATE, `feedbacks/${feedbackId}`);
      return {
        ok: false,
        error: msg.toLowerCase().includes('permission')
          ? 'Gagal memperbarui tanggapan karena aturan Firestore menolak.'
          : msg || 'Gagal menyimpan tanggapan.',
      };
    }
  };

  const markFeedbackUnderstood = async (
    feedbackId: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser) {
      return { ok: false, error: 'Silakan masuk akun terlebih dahulu.' };
    }
    try {
      await updateDoc(doc(db, 'feedbacks', feedbackId), {
        status: 'selesai',
        updatedAt: serverTimestamp(),
      });
      return { ok: true };
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      logNonFatalFeedbackError(err, OperationType.UPDATE, `feedbacks/${feedbackId}`);
      return {
        ok: false,
        error: msg.toLowerCase().includes('permission')
          ? 'Gagal menandai selesai karena aturan Firestore menolak.'
          : msg || 'Gagal memperbarui status saran.',
      };
    }
  };

  const deleteFeedbackItem = async (
    feedbackId: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser) {
      return { ok: false, error: 'Silakan masuk akun terlebih dahulu.' };
    }
    try {
      await deleteDoc(doc(db, 'feedbacks', feedbackId));
      return { ok: true };
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      logNonFatalFeedbackError(err, OperationType.DELETE, `feedbacks/${feedbackId}`);
      return {
        ok: false,
        error: msg.toLowerCase().includes('permission')
          ? 'Tidak memiliki izin menghapus catatan ini.'
          : msg || 'Gagal menghapus catatan saran.',
      };
    }
  };

  const writeSessionProgress = async (
    sessionId: PertemuanId,
    nextRecord: SessionProgressRecord
  ) => {
    if (!currentUser) return;
    const path = `users/${currentUser.uid}/session_progress/${sessionId}`;
    const nextMap = {
      ...sessionMapRef.current,
      [sessionId]: nextRecord,
    };
    sessionMapRef.current = nextMap;
    setSessionProgressMap(nextMap);
    try {
      await setDoc(doc(db, 'users', currentUser.uid, 'session_progress', sessionId), nextRecord);
      await syncMemberProgressToClass(nextMap, sessionId);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const markSessionActivity = async (sessionId: PertemuanId, stepId: MeetingStepId) => {
    if (!currentUser) return;
    if (userProfileRef.current?.role === 'guru' || userProfileRef.current?.role === 'observer') return;

    const current =
      sessionMapRef.current[sessionId] || createDefaultSessionRecord(currentUser.uid, sessionId);
    const wasAttended = current.attended;
    const alreadyHasStep = current.completedSteps.includes(stepId);

    const orderedSteps: MeetingStepId[] = ['s1', 's2', 's3', 's4'];
    const nextStepsSet = new Set<MeetingStepId>(current.completedSteps);
    nextStepsSet.add(stepId);
    const nextSteps = orderedSteps.filter((s) => nextStepsSet.has(s));

    const allFourDone = orderedSteps.every((s) => nextSteps.includes(s));
    const shouldComplete = current.completed || allFourDone;

    if (wasAttended && alreadyHasStep && current.completed === shouldComplete) {
      return;
    }

    const nextRecord: SessionProgressRecord = {
      ...current,
      userId: currentUser.uid,
      sessionId,
      attended: true,
      completedSteps: nextSteps.slice(0, 4),
      completed: shouldComplete,
      updatedAt: new Date().toISOString(),
    };

    await writeSessionProgress(sessionId, nextRecord);

    const xpEarned = (!wasAttended ? 10 : 0) + (!alreadyHasStep ? 10 : 0);
    if (xpEarned > 0) {
      await awardXP(xpEarned);
    }
  };

  const recordSessionAttendance = async (sessionId: PertemuanId) => {
    await markSessionActivity(sessionId, 's1');
  };

  const toggleSessionStep = async (
    sessionId: PertemuanId,
    stepId: MeetingStepId,
    forceState?: boolean
  ) => {
    if (!currentUser) return;
    const current =
      sessionMapRef.current[sessionId] || createDefaultSessionRecord(currentUser.uid, sessionId);
    const exists = current.completedSteps.includes(stepId);
    const shouldComplete = forceState !== undefined ? forceState : !exists;

    let nextSteps: MeetingStepId[];
    if (shouldComplete) {
      nextSteps = exists ? current.completedSteps : [...current.completedSteps, stepId];
    } else {
      nextSteps = current.completedSteps.filter((s) => s !== stepId);
    }

    const nextRecord: SessionProgressRecord = {
      ...current,
      userId: currentUser.uid,
      sessionId,
      attended: stepId === 's1' && shouldComplete ? true : current.attended,
      completedSteps: nextSteps.slice(0, 4),
      updatedAt: new Date().toISOString(),
    };

    await writeSessionProgress(sessionId, nextRecord);
    if (shouldComplete && !exists) {
      await awardXP(10);
    }
  };

  const recordSessionQuizScore = async (
    sessionId: PertemuanId,
    scorePercent: number,
    correctCount: number,
    totalCount: number,
    quizTitle: string
  ) => {
    if (!currentUser) return;
    const current =
      sessionMapRef.current[sessionId] || createDefaultSessionRecord(currentUser.uid, sessionId);
    const clampedScore = Math.max(0, Math.min(100, Math.round(scorePercent)));
    const orderedSteps: MeetingStepId[] = ['s1', 's2', 's3', 's4'];
    const stepsSet = new Set<MeetingStepId>(current.completedSteps);
    stepsSet.add('s4');
    const nextSteps = orderedSteps.filter((s) => stepsSet.has(s));

    const nextRecord: SessionProgressRecord = {
      ...current,
      userId: currentUser.uid,
      sessionId,
      attended: true,
      completedSteps: nextSteps.slice(0, 4),
      quizTaken: true,
      quizScore: Math.max(current.quizTaken ? current.quizScore : 0, clampedScore),
      completed: true,
      updatedAt: new Date().toISOString(),
    };

    await writeSessionProgress(sessionId, nextRecord);
    await recordQuizResult({
      quizId: `meeting_${sessionId}_${Date.now()}`,
      quizTitle,
      category: `Evaluasi ${sessionId.toUpperCase()}`,
      score: correctCount,
      totalQuestions: totalCount,
      percentage: clampedScore,
    });
  };

  const toggleSessionCompleted = async (sessionId: PertemuanId, completed: boolean) => {
    if (!currentUser) return;
    const current =
      sessionMapRef.current[sessionId] || createDefaultSessionRecord(currentUser.uid, sessionId);
    const nextRecord: SessionProgressRecord = {
      ...current,
      userId: currentUser.uid,
      sessionId,
      completed,
      updatedAt: new Date().toISOString(),
    };
    await writeSessionProgress(sessionId, nextRecord);
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        userProfile,
        selectedLoginRole,
        setSelectedLoginRole: handleSetSelectedRole,
        savedWords,
        progressList,
        quizResults,
        sessionProgressMap,
        joinedClass,
        teacherClasses,
        activeClassCode,
        classMembers,
        classroomNotice,
        clearClassroomNotice,
        feedbackList,
        feedbackNotice,
        clearFeedbackNotice,
        loading,
        authSubmitting,
        loginError,
        clearLoginError,
        signInWithGoogle,
        registerWithEmail,
        loginWithEmail,
        isStudentPreview,
        setStudentPreview,
        logout,
        awardXP,
        saveWordToFirestore,
        removeWordFromFirestore,
        recordLessonProgress,
        recordQuizResult,
        createClassroom,
        setActiveTeacherClass,
        joinClassByCode,
        leaveJoinedClass,
        updateUserProfile,
        updateStudentMember,
        removeStudentMember,
        submitStudentFeedback,
        submitTeacherFeedbackForStudent,
        replyToStudentFeedback,
        markFeedbackUnderstood,
        deleteFeedbackItem,
        classObservers,
        observerEmailInvites,
        observedClasses,
        activeObservedClassCode,
        observedClassMembers,
        observerNotes,
        observerNotice,
        clearObserverNotice,
        pendingObserverInvite,
        clearPendingObserverInvite,
        configureClassObserver,
        inviteObserverByEmail,
        removeObserverEmailInvite,
        removeClassObserver,
        joinClassAsObserver,
        leaveObservedClass,
        setActiveObservedClass,
        submitObserverNote,
        replyToObserverNote,
        deleteObserverNote,
        meetDocs,
        meetDocsNotice,
        clearMeetDocsNotice,
        uploadMeetDoc,
        deleteMeetDoc,
        recordSessionAttendance,
        toggleSessionStep,
        recordSessionQuizScore,
        toggleSessionCompleted,
        markSessionActivity,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
