/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Allow workspace packages without forcing pre-builds.
  transpilePackages: ['@app/shared', '@app/ai-providers', '@app/db'],
  experimental: {
    serverActions: { bodySizeLimit: '10mb' },
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'placehold.co' },
      { protocol: 'https', hostname: '**.supabase.co' },
      { protocol: 'http', hostname: 'localhost' },
      { protocol: 'https', hostname: '**.aliyuncs.com' },
      { protocol: 'https', hostname: '**.volces.com' },
    ],
  },
};

export default nextConfig;
