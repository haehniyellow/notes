import { createMDX } from 'fumadocs-mdx/next';

const withMDX = createMDX();

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  async redirects() {
    return [
      {
        source: '/posts/从一张白纸到一份手记',
        destination: '/docs/notes/from-blank',
        permanent: false,
      },
      {
        source: '/posts/express-路由怎么拆才不乱',
        destination: '/docs/engineering/express-routes',
        permanent: false,
      },
      {
        source: '/posts/后台要解决的三件小事',
        destination: '/docs/admin/three-things',
        permanent: false,
      },
      { source: '/about', destination: '/docs/about', permanent: false },
      { source: '/archive', destination: '/docs', permanent: false },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/docs/:path*.md',
        destination: '/llms.mdx/docs/:path*.md',
      },
      {
        source: '/docs/:path*.txt',
        destination: '/llms.mdx/docs/:path*.txt',
      },
    ];
  },
};

export default withMDX(config);
