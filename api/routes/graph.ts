import { Router } from 'express';
import { getGraph, getSubgraphForDeveloper, getStats } from '../controllers/graph.controller.js';

const router = Router();

router.get('/', getGraph);
router.get('/subgraph/:username', getSubgraphForDeveloper);
router.get('/stats', getStats);

export default router;
