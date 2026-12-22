import Head from 'next/head'

const siteName = 'Digital Mushaf'
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') ||
  'https://digital-mushaf.vercel.app'
const defaultDescription =
  'Read the Quran page by page and return to your place in a simple digital mushaf.'
const defaultImage = '/og-image.png?v=2'
const imageAlt = 'Digital Mushaf — Read the Quran, page by page.'

type SeoProps = {
  title?: string
  description?: string
  path?: string
  image?: string
  type?: 'website' | 'article'
  noIndex?: boolean
}

const absoluteUrl = (path: string) =>
  path.startsWith('http') ? path : `${siteUrl}${path.startsWith('/') ? path : `/${path}`}`

export function Seo({
  title = siteName,
  description = defaultDescription,
  path = '/',
  image = defaultImage,
  type = 'website',
  noIndex = false,
}: SeoProps) {
  const pageTitle = title === siteName ? siteName : `${title} | ${siteName}`
  const canonicalUrl = absoluteUrl(path)
  const imageUrl = absoluteUrl(image)

  return (
    <Head>
      <title>{pageTitle}</title>
      <meta name="description" content={description} />
      <meta name="robots" content={noIndex ? 'noindex,nofollow' : 'index,follow'} />
      <meta name="theme-color" content="#f0eee7" />
      <link rel="canonical" href={canonicalUrl} />

      <link rel="icon" href="/favicon.ico" sizes="any" />
      <link rel="icon" href="/favicon.svg" type="image/svg+xml" />

      <meta property="og:site_name" content={siteName} />
      <meta property="og:type" content={type} />
      <meta property="og:title" content={pageTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={canonicalUrl} />
      <meta property="og:image" content={imageUrl} />
      {imageUrl.startsWith('https://') && <meta property="og:image:secure_url" content={imageUrl} />}
      <meta property="og:image:type" content="image/png" />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content={imageAlt} />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={pageTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={imageUrl} />
      <meta name="twitter:image:alt" content={imageAlt} />
    </Head>
  )
}
