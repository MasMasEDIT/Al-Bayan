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
  deleteDoc,
  collection,
  onSnapshot,
} from 'firebase/firestore';
import { auth, db, googleProvider } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';
import { UserProfile, UserRole, SavedWord, LessonProgress, QuizResult } from '../types';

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

interface AuthContextType {
  currentUser: User | null;
  userProfile: UserProfile | null;
  selectedLoginRole: UserRole;
  setSelectedLoginRole: (role: UserRole) => void;
  savedWords: SavedWord[];
  progressList: LessonProgress[];
  quizResults: QuizResult[];
  loading: boolean;
  authSubmitting: boolean;
  loginError: string | null;
  clearLoginError: () => void;
  signInWithGoogle: (preferredRole?: UserRole) => Promise<void>;
  registerWithEmail: (payload: RegisterPayload) => Promise<void>;
  loginWithEmail: (payload: EmailLoginPayload) => Promise<void>;
  updateUserRole: (newRole: UserRole) => Promise<void>;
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
  const [loading, setLoading] = useState<boolean>(true);
  const [authSubmitting, setAuthSubmitting] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const handleSetSelectedRole = (role: UserRole) => {
    selectedRoleRef.current = role;
    setSelectedLoginRole(role);
  };

  const clearLoginError = () => setLoginError(null);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      startTransition(() => {
        setCurrentUser(user);
      });

      if (user) {
        setLoginError(null);
        // Wait briefly if email registration is actively writing initial profile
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
        startTransition(() => {
          setUserProfile(null);
          setSavedWords([]);
          setProgressList([]);
          setQuizResults([]);
        });
      }
      setLoading(false);
    });

    return () => unsubscribeAuth();
  }, []);

  // Real-time listeners for authenticated user's profile and subcollections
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

    return () => {
      unsubProfile();
      unsubWords();
      unsubProgress();
      unsubQuiz();
    };
  }, [currentUser]);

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
      const cleanName = name.trim();
      const cleanEmail = email.trim();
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
          kelas?.trim() ||
          (role === 'guru' ? 'Guru Pengampu Bahasa Arab MA' : 'Kelas XII Madrasah Aliyah'),
        schoolName: schoolName?.trim() || 'Madrasah Aliyah',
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
      if (cred.user && role) {
        const userDocRef = doc(db, 'users', cred.user.uid);
        const snap = await getDoc(userDocRef);
        if (snap.exists()) {
          const existing = snap.data() as UserProfile;
          if (existing.role !== role) {
            const updated: UserProfile = {
              ...existing,
              role,
              updatedAt: new Date().toISOString(),
            };
            await setDoc(userDocRef, updated);
            setUserProfile(updated);
          } else {
            setUserProfile(existing);
          }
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
            displayName:
              cred.user.displayName ||
              (chosenRole === 'guru' ? 'Guru Bahasa Arab MA' : 'Siswa Madrasah Aliyah'),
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
          if (existing.role !== chosenRole && preferredRole) {
            const updated = {
              ...existing,
              role: chosenRole,
              updatedAt: new Date().toISOString(),
            };
            await setDoc(userDocRef, updated);
            setUserProfile(updated);
          }
        }
      }
    } catch (err: any) {
      console.error('Google Sign-In Error:', err);
      setLoginError(mapFirebaseAuthError(err));
    } finally {
      setAuthSubmitting(false);
    }
  };

  const updateUserRole = async (newRole: UserRole) => {
    if (!currentUser || !userProfile) return;
    const userDocPath = `users/${currentUser.uid}`;
    try {
      const updated: UserProfile = {
        ...userProfile,
        role: newRole,
        updatedAt: new Date().toISOString(),
      };
      await setDoc(doc(db, 'users', currentUser.uid), updated);
      setUserProfile(updated);
      handleSetSelectedRole(newRole);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, userDocPath);
    }
  };

  const logout = async () => {
    setCurrentUser(null);
    setUserProfile(null);
    try {
      await signOut(auth);
    } catch (err: any) {
      console.error('Sign Out Error:', err);
    }
  };

  const awardXP = async (amount: number) => {
    if (!currentUser || !userProfile) return;
    const userDocPath = `users/${currentUser.uid}`;
    try {
      const newXP = (userProfile.xp || 0) + amount;
      let newLevel = userProfile.level || 'Pemula';
      if (newXP >= 500) newLevel = 'Mahir';
      else if (newXP >= 200) newLevel = 'Menengah';

      const updated = {
        ...userProfile,
        xp: newXP,
        level: newLevel,
        updatedAt: new Date().toISOString(),
      };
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
        arabic: word.arabic,
        transliteration: word.transliteration || '',
        meaning: word.meaning,
        category: word.category || 'Mufrodat Haji & Umrah',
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
      const payload: LessonProgress = {
        userId: currentUser.uid,
        lessonId: progress.lessonId,
        category: progress.category,
        score: progress.score,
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
      const payload: QuizResult = {
        userId: currentUser.uid,
        quizId: quiz.quizId,
        quizTitle: quiz.quizTitle,
        category: quiz.category || 'Haji & Umrah MA',
        score: quiz.score,
        totalQuestions: quiz.totalQuestions,
        percentage: quiz.percentage,
        completedAt: new Date().toISOString(),
      };
      await setDoc(doc(db, 'users', currentUser.uid, 'quiz_results', quiz.quizId), payload);
      const earnedXP = Math.round(quiz.percentage / 2);
      await awardXP(earnedXP);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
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
        loading,
        authSubmitting,
        loginError,
        clearLoginError,
        signInWithGoogle,
        registerWithEmail,
        loginWithEmail,
        updateUserRole,
        logout,
        awardXP,
        saveWordToFirestore,
        removeWordFromFirestore,
        recordLessonProgress,
        recordQuizResult,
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
