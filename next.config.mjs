/** @type {import('next').NextConfig} */
const nextConfig = {
  // 核心：允许在打包时忽略 ESLint 格式错误
  eslint: {
    ignoreDuringBuilds: true,
  },
  // 核心：允许在打包时忽略 TypeScript 类型错误
  typescript: {
    ignoreBuildErrors: true,
  },
  experimental: {},
};

export default nextConfig;