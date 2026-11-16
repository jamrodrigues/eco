/**
 * Filtra os banners que valem agora e ordena para exibicao.
 * Logica pura: recebe a lista e o instante `now`, sem I/O.
 */
export type BannerLike = {
  active: boolean
  starts_at?: Date | string | null
  ends_at?: Date | string | null
  sort_order: number
  created_at?: Date | string | null
}

function toTime(value: Date | string | null | undefined): number | null {
  if (value === null || value === undefined) return null
  return new Date(value).getTime()
}

export function filterActiveBanners<T extends BannerLike>(banners: T[], now: Date): T[] {
  const nowTime = now.getTime()

  return banners
    .filter((banner) => {
      if (banner.active !== true) return false
      const startsAt = toTime(banner.starts_at)
      if (startsAt !== null && startsAt > nowTime) return false
      const endsAt = toTime(banner.ends_at)
      if (endsAt !== null && endsAt <= nowTime) return false
      return true
    })
    .sort((a, b) => {
      if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order
      return (toTime(a.created_at) ?? 0) - (toTime(b.created_at) ?? 0)
    })
}
