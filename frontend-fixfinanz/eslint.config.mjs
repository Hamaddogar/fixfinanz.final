import coreWebVitals from 'eslint-config-next/core-web-vitals';
import typescript from 'eslint-config-next/typescript';

// Next.js v16 ships `eslint-config-next` as a native ESLint "flat config" export.
// Using FlatCompat here can trigger ESLint 9 config validation issues.
export default [...coreWebVitals, ...typescript];
