const R = (window as any).React;
export const h = R.createElement;
export const Fragment = R.Fragment;
export const { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback } = R as {
  useLayoutEffect: (f: () => any, d?: any[]) => void;
  useState: <T>(v: T | (() => T)) => [T, (v: T | ((p: T) => T)) => void];
  useEffect: (f: () => any, d?: any[]) => void; useMemo: <T>(f: () => T, d: any[]) => T; useRef: <T>(v: T) => { current: T }; useCallback: <T>(f: T, d: any[]) => T;
};
export const createRoot = (window as any).ReactDOMClient.createRoot;
export const createPortal = (window as any).ReactDOM.createPortal;
