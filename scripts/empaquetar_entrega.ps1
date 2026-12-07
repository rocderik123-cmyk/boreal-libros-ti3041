<#
.SYNOPSIS
    Genera un ZIP limpio de Boreal Libros para entregar en el Ambiente de Aprendizaje INACAP.
.DESCRIPTION
    Excluye estrictamente .venv, node_modules, __pycache__, dist, db.sqlite3, .git y guías PDF privadas.
#>

$ErrorActionPreference = 'Stop'

$RootDir = Split-Path -Parent $PSScriptRoot
$ZipPath = Join-Path $RootDir 'ENTREGA_LIBRERIA_TI3041.zip'
$TempStage = Join-Path ([System.IO.Path]::GetTempPath()) ("boreal_stage_" + [guid]::NewGuid().ToString('N'))

$ExcludedDirNames = @(
    '.venv', 'venv', 'env', '__pycache__', 'node_modules',
    'dist', '.vite', '.git', 'staticfiles', '.pytest_cache'
)
$ExcludedFileExtensions = @('.pyc', '.pyo', '.sqlite3', '.log', '.pdf')
$ExcludedFileNames = @('db.sqlite3', '.env', 'ENTREGA_LIBRERIA_TI3041.zip', 'GUIA_FACIL_LIBRERIA_DIGITAL.pdf')

function Copy-CleanTree {
    param(
        [string]$Source,
        [string]$Destination
    )

    if (-not (Test-Path $Destination)) {
        New-Item -ItemType Directory -Path $Destination -Force | Out-Null
    }

    foreach ($item in Get-ChildItem -LiteralPath $Source -Force) {
        if ($item.PSIsContainer) {
            if ($ExcludedDirNames -contains $item.Name) {
                continue
            }
            $nextDest = Join-Path $Destination $item.Name
            Copy-CleanTree -Source $item.FullName -Destination $nextDest
        }
        else {
            if ($ExcludedFileNames -contains $item.Name) {
                continue
            }
            if ($ExcludedFileExtensions -contains $item.Extension) {
                continue
            }
            Copy-Item -LiteralPath $item.FullName -Destination (Join-Path $Destination $item.Name) -Force
        }
    }
}

try {
    Write-Host "[Boreal Libros] Preparando empaquetado limpio en $TempStage..."
    New-Item -ItemType Directory -Path $TempStage -Force | Out-Null

    $IncludeItems = @(
        'backend',
        'frontend',
        'scripts',
        'INICIAR_PROYECTO.bat',
        'README.md',
        'BITACORA_IA.md',
        'render.yaml',
        'docker-compose.yml',
        '.gitignore',
        '.gitattributes'
    )

    foreach ($name in $IncludeItems) {
        $src = Join-Path $RootDir $name
        if (-not (Test-Path $src)) {
            continue
        }
        $dst = Join-Path $TempStage $name
        if ((Get-Item $src).PSIsContainer) {
            Copy-CleanTree -Source $src -Destination $dst
        }
        else {
            Copy-Item -LiteralPath $src -Destination $dst -Force
        }
    }

    if (Test-Path $ZipPath) {
        Remove-Item -LiteralPath $ZipPath -Force
    }

    Compress-Archive -Path (Join-Path $TempStage '*') -DestinationPath $ZipPath -CompressionLevel Optimal
    $sizeKB = [Math]::Round((Get-Item $ZipPath).Length / 1KB, 2)
    Write-Host "[Boreal Libros] Paquete generado correctamente: $ZipPath ($sizeKB KB)"
}
finally {
    if (Test-Path $TempStage) {
        Remove-Item -LiteralPath $TempStage -Recurse -Force -ErrorAction SilentlyContinue
    }
}
