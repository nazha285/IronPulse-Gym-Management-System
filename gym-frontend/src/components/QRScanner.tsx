import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import Icon from './Icon'
import { Button } from './ui'

type NativeDetector = { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> }

/**
 * Camera QR reader. Uses the browser's built-in BarcodeDetector when it exists (Chrome on Android/Mac)
 * and falls back to the jsQR library everywhere else (Chrome/Edge/Firefox on Windows).
 */
export default function QRScanner({ onDetected }: { onDetected: (value: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [active, setActive] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!active) return
    let stream: MediaStream | null = null
    let timer: number | undefined
    let stopped = false
    const Native = (window as unknown as { BarcodeDetector?: new (options?: { formats: string[] }) => NativeDetector }).BarcodeDetector
    const canvas = document.createElement('canvas')

    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setError('This browser cannot open the camera here. Use http://localhost:5173 and a recent Chrome, Edge or Firefox, or use the Find member tab.')
          setActive(false)
          return
        }
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        if (stopped || !video.current) return
        video.current.srcObject = stream
        await video.current.play()
        const native = Native ? new Native({ formats: ['qr_code'] }) : null

        timer = window.setInterval(async () => {
          const v = video.current
          if (!v || v.readyState < 2 || !v.videoWidth) return
          try {
            let value = ''
            if (native) {
              value = (await native.detect(v))[0]?.rawValue ?? ''
            } else {
              const scale = Math.min(1, 640 / v.videoWidth)
              canvas.width = Math.round(v.videoWidth * scale)
              canvas.height = Math.round(v.videoHeight * scale)
              const ctx = canvas.getContext('2d', { willReadFrequently: true })
              if (!ctx) return
              ctx.drawImage(v, 0, 0, canvas.width, canvas.height)
              const frame = ctx.getImageData(0, 0, canvas.width, canvas.height)
              value = jsQR(frame.data, frame.width, frame.height, { inversionAttempts: 'attemptBoth' })?.data ?? ''
            }
            if (value) {
              onDetected(value)
              setActive(false)
            }
          } catch {
            /* wait for the next camera frame */
          }
        }, native ? 500 : 250)
      } catch (e) {
        const name = (e as DOMException).name
        setError(
          name === 'NotFoundError'
            ? 'No camera was found on this computer. Use the Find member tab instead.'
            : name === 'NotReadableError'
              ? 'The camera is busy. Close other apps that use it (Zoom, Teams, the Camera app) and try again.'
              : 'Camera access was blocked. Click the lock icon next to the address bar, allow the camera, and try again.',
        )
        setActive(false)
      }
    }
    void start()
    return () => {
      stopped = true
      if (timer) window.clearInterval(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [active, onDetected])

  return (
    <div className="scanner-wrap">
      <div className="scanner-preview">
        {active ? (
          <video ref={video} muted playsInline />
        ) : (
          <div className="scanner-idle">
            <Icon name="scan" size={44} />
            <b>QR scanner</b>
            <small>Hold the member&apos;s QR code in front of the camera</small>
          </div>
        )}
      </div>
      <Button onClick={() => { setError(''); setActive((v) => !v) }}>
        <Icon name="camera" size={15} /> {active ? 'Stop camera' : 'Open camera'}
      </Button>
      {error && <p className="notice err">{error}</p>}
    </div>
  )
}
