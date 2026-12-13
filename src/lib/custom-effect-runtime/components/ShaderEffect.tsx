import { useCallback, useRef, useState, type JSX, type ReactNode } from 'react'

import type { Shader, HtmlInCanvasElement } from '../types.js'
import { useProcessMaskUrl } from '../mask.js'
import { useShaderRuntime } from '../useShaderRuntime.js'

export type ShaderEffectProps = {
  children?: ReactNode
  shaders: Shader[]
  className?: string
  mask?: string
}

export function ShaderEffect({
  children,
  shaders,
  className,
  mask,
}: ShaderEffectProps): JSX.Element {
  const [canvas, setCanvas] = useState<HtmlInCanvasElement | null>(null)
  const contentRef = useRef<HTMLDivElement | null>(null)
  const hasChildren = children != null
  const { error } = useShaderRuntime({ canvas, shaders, hasChildren, contentRef })
  const processedMask = useProcessMaskUrl(mask)

  const canvasRef = useCallback((ref: HTMLCanvasElement | null) => {
    setCanvas(ref as unknown as HtmlInCanvasElement | null)
  }, [])

  const canvasAttrs = hasChildren
    ? { layoutsubtree: '', content: 'drawable' }
    : ({} as Record<string, unknown>)
  const drawableAttrs = { drawable: '' } as Record<string, string>

  return error !== null ? (
    <>{children}</>
  ) : (
    <canvas
      className={className}
      style={{
        display: 'block',
        ...(processedMask && { mask: processedMask }),
        pointerEvents: hasChildren ? undefined : 'none',
      }}
      ref={canvasRef}
      {...canvasAttrs}
    >
      {hasChildren ? (
        <div
          ref={contentRef}
          style={{ position: 'relative', width: '100%', height: '100%' }}
          {...drawableAttrs}
        >
          {children}
        </div>
      ) : null}
    </canvas>
  )
}