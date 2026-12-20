import { spawn } from 'node:child_process'

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const servers = [
  spawn(npm, ['run', 'dev'], { cwd: 'frontend', stdio: 'inherit', shell: true }),
  spawn(npm, ['run', 'dev'], { cwd: 'backend', stdio: 'inherit', shell: true }),
]

function stopServers() {
  for (const server of servers) {
    if (server.exitCode === null) server.kill()
  }
}

process.on('SIGINT', stopServers)
process.on('SIGTERM', stopServers)

for (const server of servers) {
  server.on('error', (error) => {
    console.error('Could not start a development server:', error.message)
    stopServers()
  })
  server.on('exit', (code) => {
    if (code && code !== 0) stopServers()
  })
}
