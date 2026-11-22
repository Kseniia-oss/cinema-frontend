import { useCallback, useMemo, useState, type CSSProperties, type JSX } from 'react'

import type { Shader, HtmlInCanvasElement } from '../types.js'
import { useProcessMaskUrl } from '../mask.js'
import { useShaderRuntime } from '../useShaderRuntime.js'

export type ShaderFillProps = {
  shader: Shader
  width?: number
  height?: number
  className?: string
  style?: CSSProperties

  mask?: string
}

export function ShaderFill({
  shader,
  width,
  height,
  className,
  style,
  mask,
}: ShaderFillProps): JSX.Element | null {
  const [canvas, setCanvas] = useState<HtmlInCanvasElement | null>(null)

  const shaders = useMemo(() => [shader], [shader])
  const { error } = useShaderRuntime({ canvas, shaders, hasChildren: false })
  const processedMask = useProcessMaskUrl(mask)

  const canvasRef = useCallback((ref: HTMLCanvasElement | null) => {
    setCanvas(ref as unknown as HtmlInCanvasElement | null)
  }, [])

  const sizeStyle =
    width !== undefined && height !== undefined
      ? { width: `${width}px`, height: `${height}px` }
      : { width: '100%', height: '100%' }
  return error !== null ? null : (
    <canvas
      className={className}
      style={{
        display: 'block',
        ...(processedMask && { mask: processedMask }),
        pointerEvents: 'none',
        ...sizeStyle,
        ...style,
      }}
      ref={canvasRef}
    />
  )
}
