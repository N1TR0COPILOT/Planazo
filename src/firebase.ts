import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type { OpenPlan, Plan, UserProfile } from './types/plan';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function signInWithGoogle(): Promise<User> {
  const res = await signInWithPopup(auth, googleProvider);
  return res.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `plan_${Date.now()}`;
}

// --- User Profile ---
export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfile(
  uid: string,
  profile: Omit<UserProfile, 'uid' | 'createdAt' | 'updatedAt'>,
  isExisting: boolean
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    if (!isExisting) {
      await setDoc(ref, {
        uid,
        displayName: profile.displayName.trim().slice(0, 80) || 'Explorador',
        city: profile.city.trim().slice(0, 60) || 'Madrid',
        preferredZone: profile.preferredZone.trim().slice(0, 60) || 'Centro',
        defaultMaxBudget: Math.min(Math.max(Math.round(profile.defaultMaxBudget), 0), 500),
        preferredVibes: profile.preferredVibes.slice(0, 6),
        isAdultConfirmed: Boolean(profile.isAdultConfirmed),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          displayName: profile.displayName.trim().slice(0, 80) || 'Explorador',
          city: profile.city.trim().slice(0, 60) || 'Madrid',
          preferredZone: profile.preferredZone.trim().slice(0, 60) || 'Centro',
          defaultMaxBudget: Math.min(Math.max(Math.round(profile.defaultMaxBudget), 0), 500),
          preferredVibes: profile.preferredVibes.slice(0, 6),
          isAdultConfirmed: Boolean(profile.isAdultConfirmed),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

// --- Saved Plans ---
export function subscribeSavedPlans(
  uid: string,
  onData: (plans: Plan[]) => void,
  onErr?: (err: Error) => void
): () => void {
  const path = `users/${uid}/savedPlans`;
  const q = query(
    collection(db, 'users', uid, 'savedPlans'),
    where('ownerId', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: Plan[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: data.planId,
          title: data.title,
          subtitle: data.subtitle,
          category: data.category,
          companyMode: data.companyMode,
          zone: data.zone,
          city: data.city,
          priceEur: data.priceEur,
          priceLabel: data.priceLabel,
          minGroup: data.minGroup,
          maxGroup: data.maxGroup,
          tempMinC: data.tempMinC,
          tempMaxC: data.tempMaxC,
          timeOfDay: data.timeOfDay,
          durationLabel: data.durationLabel,
          vibe: data.vibe,
          environment: data.environment,
          description: data.description,
          itinerary: Array.isArray(data.itinerary) ? data.itinerary : [],
          insiderTip: data.insiderTip,
          imageKey: data.imageKey,
          isAiGenerated: Boolean(data.isAiGenerated),
        } as Plan;
      });
      onData(items);
    },
    (error) => {
      if (onErr) {
        onErr(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function savePlanForUser(uid: string, plan: Plan): Promise<void> {
  const safeId = sanitizeId(plan.id);
  const path = `users/${uid}/savedPlans/${safeId}`;
  try {
    const itinerary = (plan.itinerary.length > 0 ? plan.itinerary : ['Plan libre por la zona'])
      .slice(0, 8)
      .map((s) => String(s).slice(0, 180));

    await setDoc(doc(db, 'users', uid, 'savedPlans', safeId), {
      planId: safeId,
      ownerId: uid,
      title: plan.title.slice(0, 100),
      subtitle: (plan.subtitle || plan.title).slice(0, 160),
      category: plan.category,
      companyMode: plan.companyMode,
      zone: plan.zone.slice(0, 60) || 'Centro',
      city: plan.city.slice(0, 60) || 'Madrid',
      priceEur: Math.min(Math.max(Number(plan.priceEur) || 0, 0), 1000),
      priceLabel: (plan.priceLabel || 'Gratis').slice(0, 30),
      minGroup: Math.min(Math.max(Math.round(plan.minGroup || 1), 1), 30),
      maxGroup: Math.min(Math.max(Math.round(plan.maxGroup || 4), Math.round(plan.minGroup || 1)), 50),
      tempMinC: Math.min(Math.max(Math.round(plan.tempMinC ?? 10), -20), 50),
      tempMaxC: Math.min(Math.max(Math.round(plan.tempMaxC ?? 30), Math.round(plan.tempMinC ?? 10)), 55),
      timeOfDay: plan.timeOfDay,
      durationLabel: (plan.durationLabel || '2h').slice(0, 40),
      vibe: plan.vibe,
      environment: plan.environment,
      description: (plan.description || plan.subtitle).slice(0, 800),
      itinerary,
      insiderTip: (plan.insiderTip || 'Llega con tiempo y disfruta del ambiente.').slice(0, 300),
      imageKey: plan.imageKey,
      isAiGenerated: Boolean(plan.isAiGenerated),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeSavedPlanForUser(uid: string, planId: string): Promise<void> {
  const safeId = sanitizeId(planId);
  const path = `users/${uid}/savedPlans/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'savedPlans', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Open Plans ("Con gente nueva") ---
export function subscribeOpenPlans(
  onData: (plans: OpenPlan[]) => void,
  onErr?: (err: Error) => void
): () => void {
  const path = 'openPlans';
  const q = query(
    collection(db, 'openPlans'),
    where('status', 'in', ['open', 'full']),
    orderBy('createdAt', 'desc'),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      const plans: OpenPlan[] = snap.docs.map((d) => d.data() as OpenPlan);
      onData(plans);
    },
    (error) => {
      if (onErr) {
        onErr(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function createOpenPlan(
  user: User,
  input: Omit<OpenPlan, 'id' | 'creatorId' | 'creatorName' | 'attendeeCount' | 'status' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const planId = sanitizeId(`open_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const path = `openPlans/${planId}`;
  const creatorName = (user.displayName || 'Explorador').split(' ')[0].slice(0, 60);

  try {
    const batch = writeBatch(db);
    const planRef = doc(db, 'openPlans', planId);
    const attendeeRef = doc(db, 'openPlans', planId, 'attendees', user.uid);

    const itinerary = (input.itinerary.length > 0 ? input.itinerary : ['Punto de encuentro y arranque del plan'])
      .slice(0, 8)
      .map((s) => String(s).slice(0, 180));

    batch.set(planRef, {
      id: planId,
      creatorId: user.uid,
      creatorName,
      title: input.title.trim().slice(0, 100),
      category: input.category,
      zone: input.zone.trim().slice(0, 60) || 'Centro',
      city: input.city.trim().slice(0, 60) || 'Madrid',
      priceEur: Math.min(Math.max(Number(input.priceEur) || 0, 0), 1000),
      priceLabel: (input.priceLabel || 'Gratis').slice(0, 30),
      maxSpots: Math.min(Math.max(Math.round(input.maxSpots), 2), 20),
      attendeeCount: 1,
      tempMinC: Math.min(Math.max(Math.round(input.tempMinC), -20), 50),
      tempMaxC: Math.min(Math.max(Math.round(input.tempMaxC), Math.round(input.tempMinC)), 55),
      timeOfDay: input.timeOfDay,
      durationLabel: input.durationLabel.slice(0, 40) || '2h 30m',
      vibe: input.vibe,
      environment: input.environment,
      description: input.description.trim().slice(0, 800),
      itinerary,
      meetupSpot: input.meetupSpot.trim().slice(0, 140),
      scheduledDateLabel: input.scheduledDateLabel.trim().slice(0, 60),
      imageKey: input.imageKey,
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(attendeeRef, {
      uid: user.uid,
      displayName: creatorName,
      joinedAt: serverTimestamp(),
    });

    await batch.commit();
    return planId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function isUserJoinedOpenPlan(planId: string, uid: string): Promise<boolean> {
  const path = `openPlans/${planId}/attendees/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'openPlans', planId, 'attendees', uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchOpenPlanAttendees(
  planId: string
): Promise<Array<{ uid: string; displayName: string }>> {
  const path = `openPlans/${planId}/attendees`;
  try {
    const snap = await getDocs(query(collection(db, 'openPlans', planId, 'attendees'), limit(25)));
    return snap.docs.map((d) => {
      const data = d.data();
      return { uid: String(data.uid), displayName: String(data.displayName) };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function joinOpenPlan(plan: OpenPlan, user: User): Promise<void> {
  const path = `openPlans/${plan.id}`;
  const displayName = (user.displayName || 'Explorador').split(' ')[0].slice(0, 60);
  try {
    const nextCount = plan.attendeeCount + 1;
    const nextStatus = nextCount >= plan.maxSpots ? 'full' : 'open';
    const batch = writeBatch(db);
    batch.set(doc(db, 'openPlans', plan.id, 'attendees', user.uid), {
      uid: user.uid,
      displayName,
      joinedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'openPlans', plan.id), {
      attendeeCount: nextCount,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function leaveOpenPlan(plan: OpenPlan, user: User): Promise<void> {
  const path = `openPlans/${plan.id}`;
  try {
    const nextCount = Math.max(1, plan.attendeeCount - 1);
    const batch = writeBatch(db);
    batch.delete(doc(db, 'openPlans', plan.id, 'attendees', user.uid));
    batch.update(doc(db, 'openPlans', plan.id), {
      attendeeCount: nextCount,
      status: 'open',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function closeOpenPlan(planId: string): Promise<void> {
  const path = `openPlans/${planId}`;
  try {
    await deleteDoc(doc(db, 'openPlans', planId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
