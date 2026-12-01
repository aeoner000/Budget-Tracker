import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/spreadsheets',
];

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({
  prompt: 'select_account consent',
});

let isSigningIn = false;
// Cache OAuth access token strictly in memory (never in localStorage or sessionStorage)
let cachedAccessToken: string | null = null;

function formatFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const rawMessage = error instanceof Error ? error.message : String(error || '');
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';

  if (code === 'auth/unauthorized-domain' || rawMessage.includes('auth/unauthorized-domain')) {
    return `目前網址（${hostname}）尚未加入 Firebase 授權網域，無法開啟 Google 登入。請前往 Firebase Console（專案 ${firebaseConfig.projectId}）→ Authentication → Settings → Authorized domains，新增「${hostname}」。`;
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Google 登入視窗已關閉，請再點擊一次下方按鈕完成授權登入。';
  }
  if (code === 'auth/popup-blocked') {
    return '瀏覽器封鎖了登入彈出視窗，請允許彈出視窗後再試一次。';
  }
  if (code === 'auth/network-request-failed') {
    return '網路連線不穩，無法連線至 Google 登入服務，請確認網路後再試。';
  }
  if (code === 'auth/operation-not-supported-in-this-environment') {
    return '目前瀏覽環境不支援彈窗登入，請改用系統預設瀏覽器（如 Safari 或 Chrome）開啟後再登入。';
  }
  return rawMessage || 'Google 登入失敗，請稍後再試。';
}

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: (user: User | null) => void,
  onAuthError?: (message: string) => void
) => {
  getRedirectResult(auth)
    .then((result) => {
      if (result) {
        const credential = GoogleAuthProvider.credentialFromResult(result);
        if (credential?.accessToken) {
          cachedAccessToken = credential.accessToken;
          onAuthSuccess?.(result.user, cachedAccessToken);
        }
      }
    })
    .catch((err) => {
      onAuthError?.(formatFirebaseAuthError(err));
    });

  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.(user);
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.(null);
    }
  });
};

export type GoogleSignInOutcome =
  | { redirected: false; user: User; accessToken: string }
  | { redirected: true };

export const googleSignIn = async (): Promise<GoogleSignInOutcome> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('無法取得 Google 存取權杖，請確認已勾選 Google Drive 與試算表權限後再試。');
    }
    cachedAccessToken = credential.accessToken;
    return { redirected: false, user: result.user, accessToken: cachedAccessToken };
  } catch (error: unknown) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code || '')
        : '';

    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      try {
        await signInWithRedirect(auth, provider);
        return { redirected: true };
      } catch (redirectError: unknown) {
        throw new Error(formatFirebaseAuthError(redirectError));
      }
    }

    throw new Error(formatFirebaseAuthError(error));
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => cachedAccessToken;

export const clearAccessToken = () => {
  cachedAccessToken = null;
};

export const logoutGoogle = async () => {
  cachedAccessToken = null;
  await auth.signOut();
};
