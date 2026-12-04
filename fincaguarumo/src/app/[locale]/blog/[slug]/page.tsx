import { notFound } from "next/navigation"
import { POST_QUERY_RESULT } from "../../../../../sanity.types"
import { sanityFetch } from "../../../../sanity/lib/client"
import { POST_QUERY } from "../../../../sanity/lib/queries"
import PagesLayout from "../../(pages)/pagesLayout"
import BlogLayout from "../BlogLayout"
import { Post } from "./Post"
import { generateBlogMetadata } from "./metadata"
import { GalleryImage } from "../../../../lib/sanityImages"

export { generateBlogMetadata as generateMetadata }

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; slug: { current: string } }>
}) {
  const { locale, slug } = await params
  const post = await sanityFetch<POST_QUERY_RESULT>({
    query: POST_QUERY,
    params: { slug },
    revalidate: 0,
  })

  if (!post || !post.isPublished) notFound()

  // TypeScript narrows the type after notFound()
  const publishedPost = post!

  return (
    <PagesLayout
      locale={locale}
      pageName={post.slug?.current}
      title={post.title}
      mainImage={post.mainImage as GalleryImage | null}
    >
      <BlogLayout locale={locale}>
        <Post post={publishedPost} parent={{ title: "Blog", href: "blog" }} />
      </BlogLayout>
    </PagesLayout>
  )
}
