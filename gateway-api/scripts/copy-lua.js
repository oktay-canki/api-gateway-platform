import { cp } from 'node:fs/promises';

await cp('src/rate-limiting/scripts', 'dist/rate-limiting/scripts', {
  recursive: true,
});
