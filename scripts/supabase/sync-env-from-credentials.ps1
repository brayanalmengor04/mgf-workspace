# Lee la contraseña de BD que guardó Supabase CLI al hacer `link` y escribe .env.supabase (gitignored).
# No imprime la contraseña en consola.

$ErrorActionPreference = 'Stop'
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
Set-Location $RepoRoot

$ref = 'nqhemnljkaggjrhhiyvq'
if (Test-Path (Join-Path $RepoRoot 'supabase\.temp\project-ref')) {
    $ref = (Get-Content (Join-Path $RepoRoot 'supabase\.temp\project-ref') -Raw).Trim()
}

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Text;

public static class WinCred
{
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    public struct CREDENTIAL
    {
        public int Flags;
        public int Type;
        public string TargetName;
        public string Comment;
        public long LastWritten;
        public int CredentialBlobSize;
        public IntPtr CredentialBlob;
        public int Persist;
        public int AttributeCount;
        public IntPtr Attributes;
        public string TargetAlias;
        public string UserName;
    }

    [DllImport("advapi32", SetLastError = true, CharSet = CharSet.Unicode)]
    public static extern bool CredRead(string target, int type, int reservedFlag, out IntPtr credential);

    [DllImport("advapi32", SetLastError = true)]
    public static extern bool CredFree(IntPtr cred);

    public static string ReadGeneric(string target)
    {
        IntPtr pcred;
        if (!CredRead(target, 1, 0, out pcred) || pcred == IntPtr.Zero)
            return null;
        try
        {
            CREDENTIAL cred = (CREDENTIAL)Marshal.PtrToStructure(pcred, typeof(CREDENTIAL));
            if (cred.CredentialBlobSize <= 0 || cred.CredentialBlob == IntPtr.Zero)
                return null;
            byte[] bytes = new byte[cred.CredentialBlobSize];
            Marshal.Copy(cred.CredentialBlob, bytes, 0, cred.CredentialBlobSize);
            if (bytes.Length >= 2 && bytes[bytes.Length - 2] == 0 && bytes[bytes.Length - 1] == 0)
                return Encoding.Unicode.GetString(bytes, 0, bytes.Length - 2);
            return Encoding.Unicode.GetString(bytes);
        }
        finally
        {
            CredFree(pcred);
        }
    }
}
"@

$targets = @(
    "Supabase CLI:supabase-db-password-$ref",
    "Supabase CLI:supabase",
    "supabase-db-password-$ref",
    "supabase:$ref:db-password"
)

$password = $null
foreach ($t in $targets) {
    $password = [WinCred]::ReadGeneric($t)
    if (-not [string]::IsNullOrWhiteSpace($password)) {
        break
    }
}

if ([string]::IsNullOrWhiteSpace($password)) {
    Write-Host 'No encontré la contraseña en el almacén de Windows.' -ForegroundColor Yellow
    Write-Host 'Vuelve a vincular (te pedirá la contraseña una vez):' -ForegroundColor Yellow
    Write-Host '  npx supabase@latest link --project-ref ' + $ref
    exit 1
}

if ($password -notmatch '^[\x21-\x7E]+$' -or $password.Length -lt 8) {
    Write-Host 'Lo guardado en Credenciales de Windows no es la contraseña de Postgres (texto corrupto o token).' -ForegroundColor Yellow
    Write-Host 'Ponla a mano en .env.supabase: Dashboard → Database → Database password (reset si no la recuerdas).' -ForegroundColor Yellow
    exit 1
}

$envPath = Join-Path $RepoRoot '.env.supabase'
$content = @"
SUPABASE_DB_PASSWORD=$password
SUPABASE_PROJECT_REF=$ref
"@

$utf8NoBom = New-Object System.Text.UTF8Encoding $false
[System.IO.File]::WriteAllText($envPath, $content.TrimEnd() + "`n", $utf8NoBom)
Add-Content -Path $envPath -Value ""

Write-Host "Listo: .env.supabase (gitignored). Contraseña no mostrada en pantalla." -ForegroundColor Green