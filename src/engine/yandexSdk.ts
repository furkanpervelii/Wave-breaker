import { isValidLanguage } from '../data/i18n';
import { Language } from '../types/game';

interface YandexPayments {
  purchase: (opts: { id: string }) => Promise<unknown>;
}

interface YandexSdk {
  environment?: {
    i18n?: {
      lang?: string;
    };
  };
  features?: {
    LoadingAPI?: {
      ready?: () => void;
    };
  };
  adv?: {
    showRewardedVideo?: (opts: {
      callbacks?: {
        onOpen?: () => void;
        onRewarded?: () => void;
        onClose?: () => void;
        onError?: (err: unknown) => void;
      };
    }) => void;
    showFullscreenAdv?: (opts: {
      callbacks?: {
        onOpen?: () => void;
        onClose?: (wasShown: boolean) => void;
        onError?: (err: unknown) => void;
      };
    }) => void;
  };
  getPayments?: (opts?: { signed?: boolean }) => Promise<YandexPayments>;
}

interface YaGamesGlobal {
  init?: () => Promise<YandexSdk>;
}

let cachedSdk: YandexSdk | null = null;
let cachedPayments: YandexPayments | null = null;

/**
 * Initializes Yandex Games SDK when running inside Yandex Games.
 * Detects platform language and signals LoadingAPI.ready().
 * Completely silent no-op on Vercel, itch.io, or local dev.
 */
export function initYandexSdk(onDetectedLanguage?: (lang: Language) => void): void {
  const ya = (window as unknown as { YaGames?: YaGamesGlobal }).YaGames;
  if (!ya || typeof ya.init !== 'function') return;

  ya.init()
    .then((ysdk) => {
      cachedSdk = ysdk;
      ysdk.features?.LoadingAPI?.ready?.();

      const rawLang = ysdk.environment?.i18n?.lang?.toLowerCase().slice(0, 2);
      if (rawLang && isValidLanguage(rawLang) && onDetectedLanguage) {
        onDetectedLanguage(rawLang);
      }

      ysdk
        .getPayments?.({ signed: false })
        .then((p) => {
          cachedPayments = p;
        })
        .catch(() => {
          // Payments not enabled yet on console
        });
    })
    .catch(() => {
      // Non-Yandex environment
    });
}

export function isYandexEnvironment(): boolean {
  return cachedSdk !== null;
}

/**
 * Plays a real Yandex Rewarded Video ad when inside Yandex Games.
 * Returns true if handled by Yandex SDK; false if caller should use fallback preview.
 */
export function showYandexRewardedAd(onRewarded: () => void, onClosed?: () => void): boolean {
  if (!cachedSdk?.adv?.showRewardedVideo) return false;
  let rewarded = false;
  try {
    cachedSdk.adv.showRewardedVideo({
      callbacks: {
        onRewarded: () => {
          rewarded = true;
        },
        onClose: () => {
          if (rewarded) onRewarded();
          onClosed?.();
        },
        onError: () => {
          onClosed?.();
        },
      },
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Plays a real Yandex Fullscreen Interstitial ad (e.g. on Game Over) when inside Yandex Games.
 */
export function showYandexInterstitialAd(): void {
  if (!cachedSdk?.adv?.showFullscreenAdv) return;
  try {
    cachedSdk.adv.showFullscreenAdv({
      callbacks: {
        onClose: () => {},
        onError: () => {},
      },
    });
  } catch {
    // Ignore
  }
}

/**
 * Triggers real Yandex Yan IAP when inside Yandex Games with payments enabled.
 * Returns true if handled by Yandex Payments; false if caller should use fallback preview.
 */
export function purchaseYandexProduct(productId: string, onSuccess: () => void): boolean {
  if (!cachedPayments) return false;
  cachedPayments
    .purchase({ id: productId })
    .then(() => {
      onSuccess();
    })
    .catch(() => {
      // User cancelled or payment failed
    });
  return true;
}
