export type SettingsTabId = 'schedule' | 'notifications' | 'privacy' | 'account';

export interface NotificationPrefs {
  morningCurhat: boolean;
  stretchReminder: boolean;
  eyeAndHydration: boolean;
  closeDayAlarm: boolean;
  quietOnDaysOff: boolean;
  weeklyInsightEmail: boolean;
}

export interface PrivacyPrefs {
  pinEnabled: boolean;
  pinHash: string | null;
  shareWeeklyLoadWithCare: boolean;
}

export interface UwindSettingsPrefs {
  notifications: NotificationPrefs;
  privacy: PrivacyPrefs;
}

const SETTINGS_STORAGE_KEY = 'uwind_settings_prefs_v1';

export function getDefaultSettingsPrefs(): UwindSettingsPrefs {
  return {
    notifications: {
      morningCurhat: true,
      stretchReminder: true,
      eyeAndHydration: true,
      closeDayAlarm: true,
      quietOnDaysOff: true,
      weeklyInsightEmail: false,
    },
    privacy: {
      pinEnabled: false,
      pinHash: null,
      shareWeeklyLoadWithCare: false,
    },
  };
}

export function loadSettingsPrefs(): UwindSettingsPrefs {
  const defaults = getDefaultSettingsPrefs();
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<UwindSettingsPrefs>;
    return {
      notifications: {
        morningCurhat:
          typeof parsed.notifications?.morningCurhat === 'boolean'
            ? parsed.notifications.morningCurhat
            : defaults.notifications.morningCurhat,
        stretchReminder:
          typeof parsed.notifications?.stretchReminder === 'boolean'
            ? parsed.notifications.stretchReminder
            : defaults.notifications.stretchReminder,
        eyeAndHydration:
          typeof parsed.notifications?.eyeAndHydration === 'boolean'
            ? parsed.notifications.eyeAndHydration
            : defaults.notifications.eyeAndHydration,
        closeDayAlarm:
          typeof parsed.notifications?.closeDayAlarm === 'boolean'
            ? parsed.notifications.closeDayAlarm
            : defaults.notifications.closeDayAlarm,
        quietOnDaysOff:
          typeof parsed.notifications?.quietOnDaysOff === 'boolean'
            ? parsed.notifications.quietOnDaysOff
            : defaults.notifications.quietOnDaysOff,
        weeklyInsightEmail:
          typeof parsed.notifications?.weeklyInsightEmail === 'boolean'
            ? parsed.notifications.weeklyInsightEmail
            : defaults.notifications.weeklyInsightEmail,
      },
      privacy: {
        pinEnabled:
          typeof parsed.privacy?.pinEnabled === 'boolean'
            ? parsed.privacy.pinEnabled
            : defaults.privacy.pinEnabled,
        pinHash: typeof parsed.privacy?.pinHash === 'string' ? parsed.privacy.pinHash : null,
        shareWeeklyLoadWithCare:
          typeof parsed.privacy?.shareWeeklyLoadWithCare === 'boolean'
            ? parsed.privacy.shareWeeklyLoadWithCare
            : defaults.privacy.shareWeeklyLoadWithCare,
      },
    };
  } catch {
    return defaults;
  }
}

export function saveSettingsPrefs(next: UwindSettingsPrefs): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    return;
  }
}

export async function hashLocalPin(pin: string): Promise<string> {
  const bytes = new TextEncoder().encode(`uwind-pin-v1:${pin}`);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `plain:${pin.length}`;
}

export function clearLocalCurhatAndBrainDump(): void {
  try {
    const keysToDelete: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      if (key.startsWith('uwind_curhat_draft_') || key.startsWith('uwind_brain_dump_')) {
        keysToDelete.push(key);
      }
    }
    for (const key of keysToDelete) {
      window.localStorage.removeItem(key);
    }
  } catch {
    return;
  }
}
