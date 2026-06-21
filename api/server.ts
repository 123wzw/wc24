import app from './app.js';
import { initNeo4j, closeNeo4j } from './services/neo4j.service.js';
import { initConfigDB, closeConfigDB } from './services/config.service.js';

const PORT = process.env.PORT || 3001;

async function startServer() {
  try {
    console.log('Initializing services...');
    
    initConfigDB();
    console.log('Config DB initialized');
    
    await initNeo4j();
    console.log('Neo4j initialized');

    const server = app.listen(PORT, () => {
      console.log(`Server ready on port ${PORT}`);
      console.log(`API Health: http://localhost:${PORT}/api/health`);
    });

    process.on('SIGTERM', async () => {
      console.log('SIGTERM signal received');
      server.close(async () => {
        console.log('Server closed');
        await closeNeo4j();
        closeConfigDB();
        process.exit(0);
      });
    });

    process.on('SIGINT', async () => {
      console.log('SIGINT signal received');
      server.close(async () => {
        console.log('Server closed');
        await closeNeo4j();
        closeConfigDB();
        process.exit(0);
      });
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();

export default app;