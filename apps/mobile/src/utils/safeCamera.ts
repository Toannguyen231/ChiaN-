import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';
import type * as ExpoCameraTypes from 'expo-camera';

export type SafeExpoCameraModule = typeof ExpoCameraTypes;

let cachedLoaded = false;
let cachedModule: SafeExpoCameraModule | null = null;

/**
 * Checks whether the native ExpoCamera module is present (or Web camera is supported)
 * without crashing standalone APKs built before expo-camera was linked.
 */
export function hasExpoCameraSupport(): boolean {
  if (Platform.OS === 'web') {
    return true;
  }
  try {
    return Boolean(requireOptionalNativeModule('ExpoCamera'));
  } catch {
    return false;
  }
}

/** Lazily loads `expo-camera` only when native/web support is available. */
export function getSafeExpoCamera(): SafeExpoCameraModule | null {
  if (cachedLoaded) {
    return cachedModule;
  }
  cachedLoaded = true;
  if (!hasExpoCameraSupport()) {
    cachedModule = null;
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedModule = require('expo-camera') as SafeExpoCameraModule;
    return cachedModule;
  } catch {
    cachedModule = null;
    return null;
  }
}

/**
 * Attempts to decode a QR code from a picked image URI on native (`expo-camera`)
 * or browser (`BarcodeDetector` / `expo-camera` web manager). Returns null if
 * unsupported or no QR code is detected.
 */
export async function scanQrFromImageUri(uri: string): Promise<string | null> {
  const mod = getSafeExpoCamera();
  if (mod) {
    try {
      const scanFn =
        typeof mod.scanFromURLAsync === 'function'
          ? mod.scanFromURLAsync
          : mod.Camera?.scanFromURLAsync;
      if (typeof scanFn === 'function') {
        const results = await scanFn(uri, ['qr']);
        const first = results?.[0]?.data?.trim();
        if (first) {
          return first;
        }
      }
    } catch {
      // Fall through to web BarcodeDetector fallback if applicable
    }
  }

  if (Platform.OS === 'web') {
    const g = globalThis as unknown as {
      BarcodeDetector?: new (opts?: { formats?: string[] }) => {
        detect: (source: unknown) => Promise<Array<{ rawValue?: string }>>;
      };
      Image?: new () => {
        crossOrigin: string | null;
        onload: (() => void) | null;
        onerror: (() => void) | null;
        src: string;
      };
    };
    if (typeof g.BarcodeDetector === 'function' && typeof g.Image === 'function') {
      try {
        const img = new g.Image();
        img.crossOrigin = 'anonymous';
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error('Image load failed'));
          img.src = uri;
        });
        const detector = new g.BarcodeDetector({ formats: ['qr_code'] });
        const detected = await detector.detect(img);
        const raw = detected?.[0]?.rawValue?.trim();
        return raw || null;
      } catch {
        return null;
      }
    }
  }

  return null;
}
