import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import { Camera, Upload, X, AlertCircle } from 'lucide-react'

interface QrScannerModalProps {
  isOpen: boolean
  onClose: () => void
  onScan: (rawText: string) => void
}

export default function QrScannerModal({ isOpen, onClose, onScan }: QrScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef = useRef<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [cameraActive, setCameraActive] = useState(false)

  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    setCameraActive(false)
  }

  useEffect(() => {
    if (!isOpen) {
      stopCamera()
      setError(null)
      return
    }

    let cancelled = false

    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Camera is not available in this browser. Upload a QR image instead.')
        return
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
        })
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play()
          setCameraActive(true)
          scanFrame()
        }
      } catch {
        if (!cancelled) {
          setError('Camera permission denied or unavailable. You can upload a QR screenshot below.')
        }
      }
    }

    const scanFrame = () => {
      if (cancelled) return
      const video = videoRef.current
      const canvas = canvasRef.current
      if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'dontInvert',
          })
          if (code?.data) {
            stopCamera()
            onScan(code.data)
            return
          }
        }
      }
      rafRef.current = requestAnimationFrame(scanFrame)
    }

    startCamera()

    return () => {
      cancelled = true
      stopCamera()
    }
  }, [isOpen])

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setError(null)
    const img = new Image()
    const objectUrl = URL.createObjectURL(file)
    img.onload = () => {
      try {
        const canvas = canvasRef.current || document.createElement('canvas')
        canvas.width = img.width
        canvas.height = img.height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          setError('Could not read uploaded image.')
          return
        }
        ctx.drawImage(img, 0, 0)
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const code = jsQR(imageData.data, imageData.width, imageData.height)
        if (code?.data) {
          stopCamera()
          onScan(code.data)
        } else {
          setError('No Pedxo QR code was found in that image. Try a clearer screenshot.')
        }
      } finally {
        URL.revokeObjectURL(objectUrl)
      }
    }
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      setError('Failed to load the selected image.')
    }
    img.src = objectUrl
  }

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="w-full max-w-sm rounded-[24px] bg-white p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera size={18} className="text-[#1CA045]" />
            <h3 className="text-sm font-bold text-[#080C09]">Scan Pedxo Wallet QR</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-black"
          >
            <X size={16} />
          </button>
        </div>

        <div className="relative overflow-hidden rounded-2xl bg-black aspect-square flex items-center justify-center">
          <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
          <canvas ref={canvasRef} className="hidden" />
          {cameraActive && (
            <div className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-[#1CA045]/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
          )}
          {!cameraActive && !error && (
            <p className="absolute text-xs text-white/80">Starting camera...</p>
          )}
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-800">
            <AlertCircle size={14} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-full border border-[#E2E6E2] bg-[#FAFBF9] py-2.5 text-xs font-semibold text-[#080C09] hover:bg-gray-100 transition">
          <Upload size={14} />
          <span>Upload QR Code Image</span>
          <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
        </label>
      </div>
    </div>
  )
}
