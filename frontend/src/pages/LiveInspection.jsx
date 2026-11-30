import { useState } from 'react'
import { Camera, CircleStop, Play, VideoOff } from 'lucide-react'

function LiveInspection() {
  const [streamActive, setStreamActive] = useState(false)
  const [frameCount, setFrameCount] = useState(0)

  function toggleStream() {
    setStreamActive((active) => !active)
    setFrameCount((count) => (streamActive ? count : count + 1))
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)]">
      <section className="rounded-2xl border border-violet-500/20 bg-violet-950/50 p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-300">Production line camera</p>
            <h2 className="mt-2 text-xl font-semibold text-violet-50">Live inspection feed</h2>
          </div>
          <span className={`rounded-full px-3 py-1.5 text-xs font-medium ${streamActive ? 'bg-emerald-400/10 text-emerald-300' : 'bg-violet-800 text-violet-300'}`}>
            {streamActive ? 'Simulated live' : 'Standby'}
          </span>
        </div>

        <div className="relative mt-6 aspect-video overflow-hidden rounded-2xl border border-violet-500/20 bg-violet-950">
          {streamActive ? (
            <div className="absolute inset-0 bg-[linear-gradient(135deg,#1e1b4b_25%,#312e81_25%,#312e81_50%,#1e1b4b_50%,#1e1b4b_75%,#312e81_75%)] bg-[length:32px_32px]" />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-900 text-violet-400">
                <VideoOff size={28} />
              </div>
              <p className="mt-4 text-sm font-medium text-violet-200">Camera feed is not connected</p>
              <p className="mt-1 max-w-xs text-xs text-violet-500">
                Webcam integration will stream OpenCV frames through the FastAPI inference service.
              </p>
            </div>
          )}
          {streamActive && (
            <>
              <div className="absolute left-4 top-4 rounded-lg bg-violet-950/80 px-3 py-1.5 text-xs font-medium text-violet-300">
                FRAME {String(frameCount).padStart(4, '0')}
              </div>
              <div className="absolute bottom-4 left-4 flex items-center gap-2 rounded-lg bg-rose-500/90 px-3 py-1.5 text-xs font-semibold text-violet-50">
                <span className="h-2 w-2 animate-pulse rounded-full bg-white" /> REC
              </div>
              <div className="absolute bottom-4 right-4 rounded-lg bg-violet-950/80 px-3 py-1.5 text-xs text-violet-200">
                Defects: 0 · Confidence: —
              </div>
            </>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={toggleStream}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
              streamActive
                ? 'border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                : 'bg-violet-400 text-violet-950 hover:bg-violet-300'
            }`}
          >
            {streamActive ? <CircleStop size={17} /> : <Play size={17} />}
            {streamActive ? 'Stop simulation' : 'Start simulation'}
          </button>
          <button type="button" className="inline-flex items-center gap-2 rounded-lg border border-violet-500/30 px-4 py-2.5 text-sm font-medium text-violet-200 hover:bg-violet-800">
            <Camera size={17} /> Select camera
          </button>
          <span className="text-xs text-violet-400">No real camera frames are captured in demo mode.</span>
        </div>
      </section>

      <section className="space-y-5">
        <article className="rounded-2xl border border-violet-500/20 bg-violet-950/50 p-5">
          <h2 className="text-base font-semibold text-violet-50">Stream controls</h2>
          <div className="mt-5 space-y-4">
            {[
              ['Camera source', 'USB webcam / RTSP'],
              ['Frame rate', 'Configured on connect'],
              ['Inference mode', 'Frame sampling'],
              ['Alert threshold', '90% confidence'],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-4 border-b border-violet-500/20 pb-4 last:border-0 last:pb-0">
                <span className="text-sm text-violet-300">{label}</span>
                <span className="text-sm font-medium text-violet-200">{value}</span>
              </div>
            ))}
          </div>
        </article>

        <article className="rounded-2xl border border-violet-500/20 bg-violet-950/50 p-5">
          <h2 className="text-base font-semibold text-violet-50">Live detection summary</h2>
          <div className="mt-5 grid grid-cols-3 gap-3">
            {['Frames', 'Good', 'Defective'].map((label, index) => (
              <div key={label} className="rounded-xl border border-violet-500/20 bg-violet-950/60 p-3 text-center">
                <p className="text-2xl font-semibold text-violet-50">{index === 0 ? frameCount : '0'}</p>
                <p className="mt-1 text-xs text-violet-400">{label}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs leading-5 text-violet-400">
            Counts will update from WebSocket or polling once the inference API is available.
          </p>
        </article>
      </section>
    </div>
  )
}

export default LiveInspection
