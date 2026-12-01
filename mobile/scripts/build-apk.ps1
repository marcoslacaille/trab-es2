param(
	[string]$JavaHome = '',
	[string]$AndroidHome = '',
	[string]$GradleUserHome = '',
	[string]$AndroidUserHome = ''
)

$ErrorActionPreference = 'Stop'

function Testar-Jdk21([string]$Caminho) {
	if (-not $Caminho) { return $false }
	$javaExe = Join-Path $Caminho 'bin\java.exe'
	if (-not (Test-Path $javaExe)) { return $false }
	$releaseFile = Join-Path $Caminho 'release'
	if (Test-Path $releaseFile) {
		return [bool](Select-String -Path $releaseFile -Pattern 'JAVA_VERSION="21\.' -Quiet)
	}
	$prefAnterior = $ErrorActionPreference
	try {
		$ErrorActionPreference = 'Continue'
		$versaoSaida = (& $javaExe -version 2>&1 | Out-String)
		return $versaoSaida -match 'version "21\.'
	}
	finally {
		$ErrorActionPreference = $prefAnterior
	}
}

function Resolver-Jdk21([string]$Explicito) {
	if ($Explicito) {
		if (-not (Testar-Jdk21 $Explicito)) {
			throw "O caminho informado em -JavaHome ('$Explicito') não é um JDK 21 válido."
		}
		return $Explicito
	}
	if ($env:JAVA_HOME) {
		if (Testar-Jdk21 $env:JAVA_HOME) {
			return $env:JAVA_HOME
		}
	}
	if (Testar-Jdk21 'E:\ferramentas\jdk-21') {
		return 'E:\ferramentas\jdk-21'
	}
	if ($env:JAVA_HOME) {
		throw "JAVA_HOME atual ('$env:JAVA_HOME') não é JDK 21 (exigido pelo Gradle 8.14 / Capacitor 8). Informe -JavaHome com um JDK 21."
	}
	throw 'JDK 21 não encontrado. Defina JAVA_HOME ou informe -JavaHome com o caminho de um JDK 21.'
}

function Resolver-AndroidHome([string]$Explicito) {
	if ($Explicito) {
		if (-not (Test-Path $Explicito)) {
			throw "O caminho informado em -AndroidHome ('$Explicito') não existe."
		}
		return $Explicito
	}
	foreach ($candidato in @($env:ANDROID_HOME, $env:ANDROID_SDK_ROOT, "$env:LOCALAPPDATA\Android\Sdk", 'E:\Android\Sdk')) {
		if ($candidato -and (Test-Path $candidato)) {
			return $candidato
		}
	}
	throw 'Android SDK não encontrado. Defina ANDROID_HOME ou informe -AndroidHome.'
}

$JavaHomeResolvido = Resolver-Jdk21 $JavaHome
$AndroidHomeResolvido = Resolver-AndroidHome $AndroidHome
$GradleHomeResolvido = if ($GradleUserHome) {
	$GradleUserHome
} elseif ($env:GRADLE_USER_HOME) {
	$env:GRADLE_USER_HOME
} elseif (Test-Path 'E:\Android\.gradle') {
	'E:\Android\.gradle'
} else {
	''
}
$AndroidUserHomeResolvido = if ($AndroidUserHome) {
	$AndroidUserHome
} elseif ($env:ANDROID_USER_HOME) {
	$env:ANDROID_USER_HOME
} elseif (Test-Path 'E:\Android\.android') {
	'E:\Android\.android'
} else {
	''
}

$ambienteAnterior = @{
	JAVA_HOME         = $env:JAVA_HOME
	ANDROID_HOME      = $env:ANDROID_HOME
	ANDROID_SDK_ROOT  = $env:ANDROID_SDK_ROOT
	GRADLE_USER_HOME  = $env:GRADLE_USER_HOME
	ANDROID_USER_HOME = $env:ANDROID_USER_HOME
	PATH              = $env:PATH
}

$mobileDir = Split-Path -Parent $PSScriptRoot
Push-Location $mobileDir

try {
	$env:JAVA_HOME = $JavaHomeResolvido
	$env:ANDROID_HOME = $AndroidHomeResolvido
	$env:ANDROID_SDK_ROOT = $AndroidHomeResolvido
	if ($GradleHomeResolvido) {
		$env:GRADLE_USER_HOME = $GradleHomeResolvido
	}
	if ($AndroidUserHomeResolvido) {
		$env:ANDROID_USER_HOME = $AndroidUserHomeResolvido
	}
	$env:PATH = "$JavaHomeResolvido\bin;$AndroidHomeResolvido\platform-tools;$env:PATH"

	Write-Host "Usando JDK 21: $JavaHomeResolvido"
	Write-Host "Usando Android SDK: $AndroidHomeResolvido"

	Write-Host '1/3 Compilando aplicação web (ng build)...'
	npm run build
	if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

	Write-Host '2/3 Sincronizando projeto Capacitor Android...'
	npx cap sync android
	if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

	Write-Host '3/3 Gerando APK debug com Gradle...'
	Push-Location (Join-Path $mobileDir 'android')
	try {
		.\gradlew.bat assembleDebug --no-daemon
		if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
	}
	finally {
		Pop-Location
	}

	$apkPath = Join-Path $mobileDir 'android\app\build\outputs\apk\debug\app-debug.apk'
	if (Test-Path $apkPath) {
		$info = Get-Item $apkPath
		Write-Host "APK gerado com sucesso: $($info.FullName) ($([Math]::Round($info.Length / 1MB, 2)) MB)"
	}
}
finally {
	Pop-Location
	foreach ($chave in $ambienteAnterior.Keys) {
		$valorOriginal = $ambienteAnterior[$chave]
		if ($null -eq $valorOriginal) {
			Remove-Item "Env:$chave" -ErrorAction SilentlyContinue
		} else {
			Set-Item "Env:$chave" -Value $valorOriginal
		}
	}
}
