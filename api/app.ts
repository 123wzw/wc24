import express, {
  type Request,
  type Response,
  type NextFunction,
} from 'express'
import cors from 'cors'
import path from 'path'
import dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import graphRoutes from './routes/graph.js'
import developerRoutes from './routes/developers.js'
import adminRoutes from './routes/admin.js'
import { apiLimiter } from './middleware/rateLimit.js'
import config from './config/index.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

dotenv.config()

const app: express.Application = express()

app.use(cors({
  origin: config.cors.origin,
  credentials: true,
}))
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))

app.use(apiLimiter)

app.get('/api/health', (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: 'ok',
    timestamp: new Date().toISOString(),
  })
})

app.use('/api/graph', graphRoutes)
app.use('/api/developers', developerRoutes)
app.use('/api/admin', adminRoutes)

app.use((error: Error, req: Request, res: Response, next: NextFunction) => {
  console.error('Server error:', error)
  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: error.message || 'Server internal error',
    },
    timestamp: new Date().toISOString(),
  })
})

app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: 'API not found',
    },
    timestamp: new Date().toISOString(),
  })
})

export default app
