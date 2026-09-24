import os from 'node:os';
import path from 'node:path';

process.env.DATABASE_PATH = ':memory:';
process.env.UPLOADS_DIR = path.join(os.tmpdir(), `kn-uploads-test-${process.pid}`);
