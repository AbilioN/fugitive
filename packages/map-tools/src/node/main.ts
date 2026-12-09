import { REPO_MAPS_DIR } from './catalog'
import { runCheck } from './cli'

process.exitCode = await runCheck(process.argv.slice(2), {
  // O pnpm roda o script na pasta do pacote; INIT_CWD é de onde o comando foi chamado.
  cwd: process.env.INIT_CWD ?? process.cwd(),
  mapsDir: REPO_MAPS_DIR,
  out: (line) => {
    console.log(line)
  },
})
