import type { NextConfig } from 'next';

export default {
  output: 'export',
  // A package-lock.json in a folder above would otherwise be taken for the root of the project.
  turbopack: { root: import.meta.dirname },
} satisfies NextConfig;
