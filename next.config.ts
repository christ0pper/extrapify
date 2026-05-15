import path from 'path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  serverExternalPackages: ['node-html-parser'],
  turbopack: {
    root: path.resolve(__dirname),
  },
};

module.exports = nextConfig;

export default nextConfig;
