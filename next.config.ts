import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@notionhq/client", "notion-to-md"],
  async headers() {
    return [{ source: '/life-check/report', headers: [
      { key: 'Cache-Control', value: 'private, no-store' },
      { key: 'Referrer-Policy', value: 'no-referrer' },
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
    ] }];
  },
  async redirects() {
    return [
      {
        source: '/contact',
        destination: '/#contact',
        permanent: true,
      },
      {
        source: '/%23contact',
        destination: '/#contact',
        permanent: true,
      }
    ];
  },
};

export default nextConfig;
