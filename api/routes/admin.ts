import { Router } from 'express';
import {
  getConfig,
  updateConfig,
  startSync,
  getSyncStatus,
  cancelSync,
  clearData,
  getAICtrl,
  updateAICtrl,
  runAIAnalysisCtrl,
} from '../controllers/admin.controller.js';

const router = Router();

router.get('/repo/config', getConfig);
router.post('/repo/config', updateConfig);
router.post('/sync/start', startSync);
router.get('/sync/status', getSyncStatus);
router.post('/sync/cancel', cancelSync);
router.delete('/data/clear', clearData);

router.get('/ai/config', getAICtrl);
router.post('/ai/config', updateAICtrl);
router.post('/ai/analyze', runAIAnalysisCtrl);

export default router;
