import { useEffect, useState } from 'react'

let devicePromise: Promise<GPUDevice> | null = null

function acquireDevice(): Promise<GPUDevice> {
  if (!devicePromise) {
    devicePromise = (async () => {
      const gpu = navigator.gpu
      if (!gpu) {
        throw new Error('WebGPU unsupported.')
      }
      const adapter = await gpu.requestAdapter()
      if (!adapter) {
        throw new Error('Failed to get WebGPU adapter.')
      }

      return adapter.requestDevice()
    })()
    devicePromise.catch(() => {
      devicePromise = null
    })
  }
  return devicePromise
}

export function useWebGPUDevice(): { device: GPUDevice | null; error: Error | null } {
  const [device, setDevice] = useState<GPUDevice | null>(null)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    let cancelled = false
    void acquireDevice().then(
      (acquired) => {
        if (!cancelled) {
          setDevice(acquired)
        }
      },
      (e) => {
        if (!cancelled) {
          console.warn('Failed to acquire WebGPU device', e)
          setError(e instanceof Error ? e : new Error(String(e)))
        }
      },
    )
    return () => {
      cancelled = true
    }
  }, [])

  return { device, error }
}
