import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'

/**
 * 僅在本地 `npm run dev` 測試階段生效的橋接外掛（編譯上線 Firebase 後自動不存在）：
 * - GET  /api/local-dev/briefings     讀取 ../data/daily_briefings/*.json 與 ../data/rss_diagnostics.json
 * - POST /api/local-dev/run-pipeline  手動執行 python main.py --mode full | fetch_only
 */
function localNewsPipelinePlugin(): Plugin {
  const repoRoot = path.resolve(__dirname, '..')
  const dataDir = path.join(repoRoot, 'data')
  const briefingsDir = path.join(dataDir, 'daily_briefings')
  const diagnosticsFile = path.join(dataDir, 'rss_diagnostics.json')
  let running = false

  function readLocalSnapshot() {
    const byDate = new Map<string, Record<string, unknown>>()
    if (fs.existsSync(briefingsDir)) {
      const files = fs.readdirSync(briefingsDir).filter((f) => f.endsWith('.json'))
      for (const file of files) {
        try {
          const parsed = JSON.parse(
            fs.readFileSync(path.join(briefingsDir, file), 'utf-8')
          ) as Record<string, unknown>
          const dateKey =
            typeof parsed.date === 'string' && parsed.date
              ? parsed.date
              : file.replace(/\.json$/, '')
          byDate.set(dateKey, { ...parsed, date: dateKey })
        } catch {
          // ignore malformed file
        }
      }
    }
    const briefings = Array.from(byDate.values()).sort((a, b) =>
      String(b.date || '').localeCompare(String(a.date || ''))
    )

    let diagnostics: Record<string, unknown> | null = null
    if (fs.existsSync(diagnosticsFile)) {
      try {
        diagnostics = JSON.parse(fs.readFileSync(diagnosticsFile, 'utf-8'))
      } catch {
        diagnostics = null
      }
    }

    return { briefings, diagnostics }
  }

  return {
    name: 'local-news-pipeline-dev-bridge',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/local-dev/briefings', (req, res) => {
        if (req.method !== 'GET') {
          res.statusCode = 405
          res.end('Method Not Allowed')
          return
        }
        const snap = readLocalSnapshot()
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.end(JSON.stringify(snap))
      })

      server.middlewares.use('/api/local-dev/run-pipeline', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405
          res.end('Method Not Allowed')
          return
        }
        if (running) {
          res.statusCode = 409
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ ok: false, error: '目前已有測試任務正在執行中，請稍候完成。' }))
          return
        }

        let body = ''
        req.on('data', (chunk) => {
          body += chunk.toString()
        })
        req.on('end', () => {
          let mode: 'full' | 'fetch_only' | 'ai_only' = 'full'
          try {
            const parsed = body ? JSON.parse(body) : {}
            if (parsed.mode === 'fetch_only' || parsed.mode === 'ai_only') {
              mode = parsed.mode
            }
          } catch {
            // default to full
          }

          running = true
          const pyCmd = process.platform === 'win32' ? 'python' : 'python3'
          const child = spawn(pyCmd, ['main.py', '--mode', mode], {
            cwd: repoRoot,
            env: {
              ...process.env,
              PYTHONIOENCODING: 'utf-8',
              ENABLE_TELEGRAM_NOTIFICATIONS: 'false',
            },
          })

          let output = ''
          child.stdout.on('data', (d) => {
            output += d.toString()
          })
          child.stderr.on('data', (d) => {
            output += d.toString()
          })
          child.on('error', (err) => {
            running = false
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.end(
              JSON.stringify({
                ok: false,
                mode,
                error: `無法啟動 Python (${pyCmd}): ${err.message}`,
                logs: output,
                ...readLocalSnapshot(),
              })
            )
          })
          child.on('close', (code) => {
            running = false
            const snap = readLocalSnapshot()
            const errorLines = output
              .split(/\r?\n/)
              .filter((line) => line.includes('❌') || line.includes('Error') || line.includes('Exception'))
              .slice(-3)
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.end(
              JSON.stringify({
                ok: code === 0,
                mode,
                exitCode: code,
                error: code === 0 ? '' : (errorLines.join(' | ') || `程序結束碼 ${code}`),
                logs: output.slice(-5000),
                ...snap,
              })
            )
          })
        })
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localNewsPipelinePlugin()],
  server: {
    proxy: {
      '/api/yahoo': {
        target: 'https://query1.finance.yahoo.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/yahoo/, ''),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        },
      },
      '/api/twse-mis': {
        target: 'https://mis.twse.com.tw',
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/api\/twse-mis/, ''),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
          Referer: 'https://mis.twse.com.tw/stock/fibest.jsp',
        },
      },
      '/api/twse-open': {
        target: 'https://openapi.twse.com.tw',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/twse-open/, ''),
      },
      '/api/tpex-open': {
        target: 'https://www.tpex.org.tw/openapi',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/tpex-open/, ''),
      },
      '/api/cnyes-ws': {
        target: 'https://ws.api.cnyes.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/cnyes-ws/, ''),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
          Referer: 'https://www.cnyes.com/',
        },
      },
      '/api/finmind': {
        target: 'https://api.finmindtrade.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/finmind/, ''),
      },
    },
  },
})
