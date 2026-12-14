import { Check, Copy, Download, FileCode2 } from 'lucide-react'
import { useState } from 'react'

interface YamlViewerProps {
  fileName: string
  yaml: string
}

function renderYamlLine(line: string) {
  const trimmed = line.trimStart()
  if (trimmed.startsWith('#')) {
    return <span className="tok-comment">{line}</span>
  }

  const keyMatch = line.match(/^(\s*(?:-\s+)?)([a-zA-Z0-9_-]+:)(.*)$/)
  if (keyMatch) {
    const [, prefix, key, rest] = keyMatch
    const isExpr = rest.includes('${{')
    const isString = rest.trim().startsWith("'") || rest.trim().startsWith('[')
    return (
      <>
        <span>{prefix}</span>
        <span className="tok-key">{key}</span>
        <span className={isExpr ? 'tok-expr' : isString ? 'tok-str' : undefined}>{rest}</span>
      </>
    )
  }

  return <span>{line}</span>
}

export function YamlViewer({ fileName, yaml }: YamlViewerProps) {
  const [copied, setCopied] = useState(false)
  const lines = yaml.split('\n')

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(yaml)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  const handleDownload = () => {
    const blob = new Blob([yaml], { type: 'text/yaml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className="code-window" aria-label="Canlı GitHub Actions YAML önizlemesi">
      <div className="code-toolbar">
        <div className="code-filepath">
          <FileCode2 size={15} />
          <span>.github/workflows/{fileName}</span>
        </div>
        <div className="code-actions">
          <button
            id="btn-copy-yaml"
            type="button"
            className="btn-ghost-dark"
            onClick={handleCopy}
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            {copied ? 'Kopyalandı' : 'Kopyala'}
          </button>
          <button
            id="btn-download-yaml"
            type="button"
            className="btn-ghost-dark"
            onClick={handleDownload}
          >
            <Download size={13} />
            .yml İndir
          </button>
        </div>
      </div>

      <div className="code-scroll" role="region" aria-label="YAML kaynak kodu">
        {lines.map((line, index) => (
          <div className="code-line" key={`${index}-${line.slice(0, 12)}`}>
            <span className="line-num">{index + 1}</span>
            <span className="line-text">{renderYamlLine(line)}</span>
          </div>
        ))}
      </div>
    </section>
  )
}
