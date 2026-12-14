/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["mongoose", "xlsx"],
  typescript: {
    // Run typechecking separately in CI/IDE to prevent Next.js 16 Turbopack + tsc OOM on 8GB Vercel build containers
    ignoreBuildErrors: true,
  },
};

export default nextConfig;
