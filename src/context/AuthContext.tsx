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
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db, googleProvider } from '../lib/firebase';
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
  StudentFeedbackRecord,
  FeedbackCategory,
  FeedbackMeetingScope,
  FeedbackStatus,
} from '../types';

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
            const initialProfile: UserProfile = {
              uid: user.uid,
              email: user.email || '',
              displayName:
                user.displayName ||
                (chosenRole === 'guru' ? 'Guru Bahasa Arab MA' : 'Siswa Madrasah Aliyah'),
              photoURL: user.photoURL || '',
              role: chosenRole,
              kelas:
                chosenRole === 'guru'
                  ? 'Guru Pengampu Bahasa Arab MA'
                  : 'Kelas XII Madrasah Aliyah',
              schoolName: 'Madrasah Aliyah',
              xp: chosenRole === 'guru' ? 200 : 50,
              streak: 1,
              level: chosenRole === 'guru' ? 'Mahir' : 'Pemula',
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

    if (userProfile.role === 'guru') {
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

      const unsubTeacherOwned = onSnapshot(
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
      );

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
        kelas:
          (kelas?.trim() ||
            (role === 'guru' ? 'Guru Pengampu Bahasa Arab MA' : 'Kelas XII Madrasah Aliyah')).slice(
            0,
            100
          ),
        schoolName: (schoolName?.trim() || 'Madrasah Aliyah').slice(0, 120),
        xp: role === 'guru' ? 200 : 50,
        streak: 1,
        level: role === 'guru' ? 'Mahir' : 'Pemula',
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

  // Sign in existing Siswa / Guru account via Email & Password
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
          if (existing.role === 'siswa' && role === 'guru') {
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
          const newProf: UserProfile = {
            uid: cred.user.uid,
            email: cred.user.email || '',
            displayName: (
              cred.user.displayName ||
              (chosenRole === 'guru' ? 'Guru Bahasa Arab MA' : 'Siswa Madrasah Aliyah')
            ).slice(0, 100),
            photoURL: cred.user.photoURL || '',
            role: chosenRole,
            kelas:
              chosenRole === 'guru'
                ? 'Guru Pengampu Bahasa Arab MA'
                : 'Kelas XII Madrasah Aliyah',
            schoolName: 'Madrasah Aliyah',
            xp: chosenRole === 'guru' ? 200 : 50,
            streak: 1,
            level: chosenRole === 'guru' ? 'Mahir' : 'Pemula',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          await setDoc(userDocRef, newProf);
          setUserProfile(newProf);
        } else {
          const existing = snap.data() as UserProfile;
          if (existing.role === 'siswa' && chosenRole === 'guru') {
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

  const isStudentPreview = userProfile?.role === 'guru' && studentPreviewState;

  const setStudentPreview = (enabled: boolean) => {
    const activeRole = userProfileRef.current?.role || userProfile?.role;
    if (activeRole !== 'guru') {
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
    if (userProfileRef.current?.role === 'guru') return;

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
