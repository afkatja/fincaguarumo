import { RedirectNotice } from "../../../components/RedirectToEnglishNotice"

type Props = {
  children: React.ReactNode
  locale: string
}

export default async function BlogLayout({ children, locale }: Props) {
  if (locale === "en") return <>{children}</>

  return (
    <>
      {children}
      <RedirectNotice redirectTo="/blog" />
    </>
  )
}
