import { useEffect, useState } from 'react'

function extractRawMaskUrl(maskUrl: string): string | null {
  const trimmed = maskUrl.trim()

  if (!trimmed.startsWith('url(')) {
    return trimmed
  }

  const inner = trimmed.slice(4, -1).trim()

  if (
    (inner.startsWith('"') && inner.endsWith('"')) ||
    (inner.startsWith("'") && inner.endsWith("'"))
  ) {
    return inner.slice(1, -1)
  }

  return inner
}

export function useProcessMaskUrl(maskUrl: string | undefined): string | null {
  const [processedUrl, setProcessedUrl] = useState<string | null>(null)

  useEffect(() => {
    const rawMaskUrl = maskUrl && extractRawMaskUrl(maskUrl)

    if (!rawMaskUrl) {
      return
    }

    let cancelled = false

    async function fetchAndTransform() {
      const mask = await fetch(rawMaskUrl as string).then((response) => response.text())

      const parser = new DOMParser()
      const svgDoc = parser.parseFromString(mask, 'image/svg+xml')
      const style = svgDoc.createElementNS('http://www.w3.org/2000/svg', 'style')
      style.textContent = '* { fill: black !important; }'
      const svgElement = svgDoc.querySelector('svg')!
      svgElement.appendChild(style)

      const serializer = new XMLSerializer()
      const uriComponent = encodeURIComponent(serializer.serializeToString(svgElement))
      return `url("data:image/svg+xml,${uriComponent}")`
    }

    void fetchAndTransform().then((result) => {
      if (cancelled) {
        return
      }
      setProcessedUrl(result)
    })

    return () => {
      cancelled = true
    }
  }, [maskUrl])

  return processedUrl
}
