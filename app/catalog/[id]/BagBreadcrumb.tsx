"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"

export default function BagBreadcrumb({ brand, brandHref, name }: { brand: string; brandHref: string | null; name: string }) {
  const t = useTranslations("bagDetail")
  const separator = (
    <li aria-hidden="true" className="text-slate-300">
      /
    </li>
  )
  const linkClass = "hover:text-indigo-dark hover:underline"

  return (
    <nav aria-label={t("breadcrumbLabel")} className="container mx-auto px-4 pt-6">
      <ol className="flex flex-wrap items-center gap-1 text-sm text-slate-500">
        <li>
          <Link href="/" className={linkClass}>
            {t("breadcrumbHome")}
          </Link>
        </li>
        {separator}
        <li>
          <Link href="/catalog" className={linkClass}>
            {t("breadcrumbCatalog")}
          </Link>
        </li>
        {separator}
        <li>
          {brandHref ? (
            <Link href={brandHref} className={linkClass}>
              {brand}
            </Link>
          ) : (
            <span className="text-slate-500">{brand}</span>
          )}
        </li>
        {separator}
        <li className="text-slate-700 font-medium" aria-current="page">
          {name}
        </li>
      </ol>
    </nav>
  )
}
