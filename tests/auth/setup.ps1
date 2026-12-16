# Run once from a clean repository root after the Phase 1 database tools.
$ErrorActionPreference = "Stop"
function Get-AtelierArchive([string]$Uri, [string]$File, [string]$Digest) {
    if (!(Test-Path -LiteralPath $File)) {
        Invoke-WebRequest -UseBasicParsing -Uri $Uri -OutFile $File
    }
    if ((Get-FileHash -LiteralPath $File).Hash -ne $Digest) { throw "Unexpected digest for $File" }
}

Get-AtelierArchive "https://go.dev/dl/go1.27.5.windows-amd64.zip" ".tools/go.zip" "d32fac0b088b92c35df5c230fd5e8a71f3b68c5196c5c53dd349cbcb989e1847"
Get-AtelierArchive "https://codeload.github.com/supabase/auth/zip/refs/tags/v2.199.0" ".tools/auth.zip" "5E3A7759E12C672EE676E40BFDAAF08B6890FC8FC94981B4194689321A0E4267"
Get-AtelierArchive "https://github.com/axllent/mailpit/releases/download/v1.35.1/mailpit-windows-amd64.zip" ".tools/mailpit.zip" "9d2c3cff5066130b4ec441a6d4e8bc53bc291ad9eaaab640ae120f912d708d27"

if (!(Test-Path .tools/go/bin/go.exe)) {
    tar.exe -xf .tools/go.zip -C .tools
    if ($LASTEXITCODE) { throw "Go extraction failed" }
}
tar.exe -xf .tools/mailpit.zip -C .tools mailpit.exe
if ($LASTEXITCODE) { throw "Mailbox extraction failed" }
tar.exe -xf .tools/auth.zip -C .tools
if ($LASTEXITCODE) { throw "Auth extraction failed" }

# Use Go's default listener on Windows. The upstream hook uses Unix SO_REUSEPORT.
$source = Resolve-Path .tools/auth-2.199.0/cmd/serve_cmd.go
$code = [IO.File]::ReadAllText($source)
$start = $code.IndexOf('lc := net.ListenConfig{')
$end = $code.IndexOf('listener, err := lc.Listen')
if ($start -lt 0 -or $end -le $start) { throw "Unexpected listener implementation" }
$code = $code.Substring(0,$start) + "lc := net.ListenConfig{}`n`t" + $code.Substring($end)
$code = $code.Replace('"syscall"', '').Replace('"golang.org/x/sys/unix"', '')
[IO.File]::WriteAllText($source, $code)

$env:GOPATH = "$PWD\.tools\gopath"
$env:GOCACHE = "$PWD\.tools\gocache"
$env:CGO_ENABLED = "0"
& .tools/go/bin/go.exe -C .tools/auth-2.199.0 build -mod=readonly -buildvcs=false -o ../auth.exe .
if ($LASTEXITCODE) { throw "Auth build failed" }
npm.cmd install --prefix .tools/browser --ignore-scripts --save-exact playwright-core@1.66.0
if ($LASTEXITCODE) { throw "Browser driver setup failed" }
