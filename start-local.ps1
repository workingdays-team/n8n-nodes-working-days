# Start the local n8n test instance with the compiled Working Days connector.
# User data and encrypted credentials remain in n8n's standard user directory.
$ErrorActionPreference = 'Stop'
$env:N8N_CUSTOM_EXTENSIONS = Join-Path $PSScriptRoot 'dist'
$env:N8N_LISTEN_ADDRESS = '127.0.0.1'
$env:GENERIC_TIMEZONE = 'Europe/Paris'
$env:N8N_DIAGNOSTICS_ENABLED = 'false'
if (!(Test-Path -LiteralPath (Join-Path $env:N8N_CUSTOM_EXTENSIONS 'nodes\WorkingDays\WorkingDays.node.js'))) {
    throw 'Build the Working Days connector first with npm run build.'
}
& (Join-Path $env:APPDATA 'npm\n8n.cmd') start