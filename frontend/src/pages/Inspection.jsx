import { useMemo, useState } from 'react'
import { CheckCircle2, ImagePlus, ScanSearch, UploadCloud } from 'lucide-react'

const sampleFiles = [
  { name: 'gear_housing_good.jpg', result: 'Good', confidence: '98.7%', defect: 'None' },
  { name: 'bracket_crack.jpg', result: 'Defective', confidence: '97.2%', defect: 'Crack' },
  { name: 'sensor_cover_contamination.jpg', result: 'Review required', confidence: '95.8%', defect: 'Contamination' },
]

function Inspection() {
  const [files, setFiles] = useState([])
  const [isDragging, setIsDragging] = useState(false)
  const [inspected, setInspected] = useState(false)

  const previews = useMemo(() => {
    return files.map((file) => ({ file, url: URL.createObjectURL(file) }))
  }, [files])

  function handleFiles(selectedFiles) {
    setFiles((current) => [...current, ...Array.from(selectedFiles).slice(0, 8)])
    setInspected(false)
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
      <section className="rounded-2xl border border-violet-500/20 bg-violet-950/50 p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-300">Computer vision</p>
            <h2 className="mt-2 text-xl font-semibold text-violet-50">AI quality inspection</h2>
            <p className="mt-2 text-sm leading-6 text-violet-300">
              Upload product images to inspect defects. Inference is disabled until trained weights are configured.
            </p>
          </div>
          <span className="rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300">
            Simulated mode
          </span>
        </div>

        <label
          onDragOver={(event) => {
            event.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(event) => {
            event.preventDefault()
            setIsDragging(false)
            handleFiles(event.dataTransfer.files)
          }}
          className={`mt-6 flex min-h-64 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-10 text-center transition ${
            isDragging ? 'border-violet-400 bg-violet-400/10' : 'border-violet-500/30 bg-violet-950/60 hover:border-violet-400/50'
          }`}
        >
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={(event) => handleFiles(event.target.files)}
          />
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-400/10 text-violet-300">
            <UploadCloud size={26} />
          </div>
          <p className="mt-5 text-base font-medium text-violet-50">Drop product images here</p>
          <p className="mt-2 max-w-md text-sm text-violet-400">
            JPG, PNG, or WEBP · Up to 8 images per batch · Preview-only until model backend is connected
          </p>
          <span className="mt-5 rounded-lg border border-violet-500/30 px-4 py-2 text-sm font-medium text-violet-200">
            Browse files
          </span>
        </label>

        {previews.length > 0 && (
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {previews.map(({ file, url }) => (
              <figure key={`${file.name}-${file.lastModified}`} className="overflow-hidden rounded-xl border border-violet-500/20 bg-violet-950">
                <img src={url} alt={file.name} className="h-40 w-full object-cover" />
                <figcaption className="flex items-center gap-2 px-3 py-2 text-xs text-violet-300">
                  <ImagePlus size={14} />
                  <span className="truncate">{file.name}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        )}

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setInspected(true)}
            disabled={previews.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-400 px-4 py-2.5 text-sm font-semibold text-violet-950 transition hover:bg-violet-300 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ScanSearch size={17} />
            Run simulated inspection
          </button>
          <button
            type="button"
            onClick={() => {
              setFiles([])
              setInspected(false)
            }}
            className="rounded-lg border border-violet-500/30 px-4 py-2.5 text-sm font-medium text-violet-200 hover:bg-violet-800"
          >
            Clear images
          </button>
        </div>
      </section>

      <section className="space-y-5">
        <article className="rounded-2xl border border-violet-500/20 bg-violet-950/50 p-5">
          <h2 className="text-base font-semibold text-violet-50">Inspection output</h2>
          <p className="mt-1 text-xs text-violet-400">Original and annotated frames will appear here after inference.</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {['Original frame', 'Defect overlay'].map((label) => (
              <div key={label} className="flex h-44 flex-col items-center justify-center rounded-xl border border-violet-500/20 bg-violet-950/70 p-4 text-center">
                <ScanSearch className="text-violet-500" size={24} />
                <p className="mt-3 text-sm font-medium text-violet-200">{label}</p>
                <p className="mt-1 text-xs text-violet-500">Awaiting model prediction</p>
              </div>
            ))}
          </div>
        </article>

        <article className="rounded-2xl border border-violet-500/20 bg-violet-950/50 p-5">
          <h2 className="text-base font-semibold text-violet-50">Batch results</h2>
          <div className="mt-4 divide-y divide-violet-500/20">
            {sampleFiles.map((file) => (
              <div key={file.name} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-violet-50">{file.name}</p>
                  <p className="mt-1 text-xs text-violet-400">{file.defect} · {file.confidence} confidence</p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
                  file.result === 'Good'
                    ? 'bg-emerald-400/10 text-emerald-300'
                    : 'bg-amber-400/10 text-amber-300'
                }`}>
                  {file.result}
                </span>
              </div>
            ))}
          </div>
        </article>

        {inspected && (
          <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-200">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
            Simulated inspection complete. Connect the FastAPI model endpoint to replace sample predictions with real inference.
          </div>
        )}
      </section>
    </div>
  )
}

export default Inspection
