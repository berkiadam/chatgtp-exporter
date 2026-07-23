import { handleAuthentication } from './auth.js';

async function main() {
  console.log("ChatGTP Exporter starting...");
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
