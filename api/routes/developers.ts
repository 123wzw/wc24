import { Router } from 'express';
import { 
  getDeveloper, 
  getDeveloperContributions, 
  getTopDevs, 
  searchDevs,
  listDevelopers,
} from '../controllers/developer.controller.js';

const router = Router();

router.get('/', listDevelopers);
router.get('/top', getTopDevs);
router.get('/search', searchDevs);
router.get('/:username', getDeveloper);
router.get('/:username/history', getDeveloperContributions);

export default router;
