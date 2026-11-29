import { externalRegistrationLabel } from "@/lib/events/external-registration"

type Props = {
  url: string
  provider?: string | null
  analyticsId: string
  className?: string
  preview?: boolean
}

const DEFAULT_CLASS_NAME = "btn btn-primary"

export default function ExternalRegistrationAction({
  url,
  provider,
  analyticsId,
  className = DEFAULT_CLASS_NAME,
  preview = false,
}: Props) {
  const label = externalRegistrationLabel(provider)

  if (preview) {
    return <span className={className}>{label}</span>
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      data-analytics-event="curated_click"
      data-analytics-id={analyticsId}
      data-analytics-label={label}
      className={className}
    >
      {label}
    </a>
  )
}
