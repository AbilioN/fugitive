import { REPO_MAPS_DIR } from '@foragido/map-tools/node'
import { runSim } from './cli'

process.exitCode = await runSim(process.argv.slice(2), {
  // O pnpm roda o script da raiz; INIT_CWD é de onde o comando foi chamado.
  cwd: process.env.INIT_CWD ?? process.cwd(),
  mapsDir: REPO_MAPS_DIR,
  out: (line) => {
    console.log(line)
  },
})
