import { useRef, useState, DragEvent, ChangeEvent } from 'react'
import { Upload, FileText, X, AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { MAX_FILE_SIZE_MB } from '@/lib/utils'

const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/png']
const ALLOWED_EXT = '.pdf, .jpg, .png'

interface FileUploadProps {
  onFileSelect: (file: File) => void
  onFileRemove?: () => void
  file?: File | null
  progress?: number          // 0–100, показывать прогресс загрузки
  error?: string
  className?: string
}

export function FileUpload({ onFileSelect, onFileRemove, file, progress, error, className }: FileUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [sizeError, setSizeError] = useState('')

  const validate = (f: File): boolean => {
    setSizeError('')
    if (!ALLOWED_TYPES.includes(f.type)) {
      setSizeError('Поддерживаются только PDF, JPG, PNG')
      return false
    }
    if (f.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      setSizeError(`Файл слишком большой. Максимум ${MAX_FILE_SIZE_MB} МБ`)
      return false
    }
    return true
  }

  const handleFile = (f: File) => {
    if (validate(f)) onFileSelect(f)
  }

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    const dropped = e.dataTransfer.files[0]
    if (dropped) handleFile(dropped)
  }

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0]
    if (selected) handleFile(selected)
    e.target.value = ''
  }

  const displayError = error || sizeError

  if (file) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-success/40 bg-success-light p-4">
        <FileText size={20} className="shrink-0 text-success" />
        <div className="flex-1 min-w-0">
          <p className="truncate text-sm font-medium text-neutral-800">{file.name}</p>
          <p className="text-xs text-neutral-500">{(file.size / 1024 / 1024).toFixed(2)} МБ</p>
          {progress !== undefined && progress < 100 && (
            <div className="mt-1.5 h-1 w-full rounded-full bg-neutral-200">
              <div className="h-full rounded-full bg-success transition-all duration-300" style={{ width: `${progress}%` }} />
            </div>
          )}
        </div>
        {onFileRemove && (
          <button onClick={onFileRemove} className="shrink-0 text-neutral-400 hover:text-danger">
            <X size={16} />
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium text-neutral-700">
        Файл билета <span className="text-danger">*</span>
      </label>

      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={cn(
          'flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-8',
          'transition-colors duration-150',
          dragging
            ? 'border-primary bg-primary-light'
            : displayError
            ? 'border-danger bg-danger-light'
            : 'border-neutral-300 bg-neutral-50 hover:border-primary hover:bg-primary-light',
          className,
        )}
      >
        <Upload size={24} className={cn('text-neutral-400', dragging && 'text-primary')} />
        <div className="text-center">
          <p className="text-sm font-medium text-neutral-700">
            {dragging ? 'Отпустите файл' : 'Перетащите файл сюда'}
          </p>
          <p className="text-xs text-neutral-500">или нажмите для выбора</p>
          <p className="mt-1 text-xs text-neutral-400">{ALLOWED_EXT} · до {MAX_FILE_SIZE_MB} МБ</p>
        </div>
      </div>

      <input ref={inputRef} type="file" accept={ALLOWED_EXT} className="hidden" onChange={handleChange} />

      {displayError && (
        <div className="flex items-center gap-1.5 text-xs text-danger">
          <AlertCircle size={12} />
          {displayError}
        </div>
      )}
    </div>
  )
}
