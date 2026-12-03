import type { NextConfig } from 'next';
import path from 'path';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  outputFileTracingRoot: path.join(__dirname),
  webpack: (config) => {
    // Prefer this app's node_modules, but keep normal nested lookup: without 'node_modules' webpack
    // resolves next's own nested deps (e.g. @opentelemetry/api) to the wrong top-level copy and crashes.
    config.resolve.modules = [path.resolve(__dirname, 'node_modules'), 'node_modules'];
    return config;
  },
};

export default nextConfig;
