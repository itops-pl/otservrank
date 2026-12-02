// Ręczne sprawdzenie jednego serwera: SELF_IPS=<ip hosta> node src/cli.ts <host> [port]

import { checkServer } from './check.ts';
import { policyFromEnv } from './address.ts';

const [host, portArg] = process.argv.slice(2);
if (!host) {
  console.error('użycie: SELF_IPS=<ip hosta> node src/cli.ts <host> [port]');
  process.exit(2);
}
const port = portArg ? Number(portArg) : 7171;
const res = await checkServer(host, port, policyFromEnv());
console.log(JSON.stringify(res, null, 2));
process.exit(res.ok ? 0 : 1);
