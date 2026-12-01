param(
	[string]$JavaHome = '',
	[string]$AndroidHome = $(if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { 'E:\Android\Sdk' }),
	[string]$GradleUserHome = $(if ($env:GRADLE_USER_HOME) { $env:GRADLE_USER_HOME } else { 'E:\Android\.gradle' }),
	[string]$AndroidUserHome = $(if ($env:ANDROID_USER_HOME) { $env:ANDROID_USER_HOME } else { 'E:\Android\.android' })
)

$ErrorActionPreference = 'Stop'

function Resolver-Jdk21([string]$Explicito) {
	if ($Explicito) { return $Explicito }
	if ($env:JAVA_HOME) {
		$releaseFile = Join-Path $env:JAVA_HOME 'release'
		if ((Test-Path $releaseFile) -and (Select-String -Path $releaseFile -Pattern 'JAVA_VERSION="21\.' -Quiet)) {
			return $env:JAVA_HOME
		}
	}
	if (Test-Path 'E:\ferramentas\jdk-21\bin\java.exe') {
		return 'E:\ferramentas\jdk-21'
	}
	if ($env:JAVA_HOME) {
		return $env:JAVA_HOME
	}
	throw 'JDK 21 não encontrado. Informe -JavaHome com o caminho de um JDK 21.'
}

$JavaHomeResolvido = Resolver-Jdk21 $JavaHome
$mobileDir = Split-Path -Parent $PSScriptRoot
Push-Location $mobileDir

try {
	$env:JAVA_HOME = $JavaHomeResolvido
	$env:ANDROID_HOME = $AndroidHome
	$env:ANDROID_SDK_ROOT = $AndroidHome
	$env:GRADLE_USER_HOME = $GradleUserHome
	$env:ANDROID_USER_HOME = $AndroidUserHome
	$env:PATH = "$JavaHomeResolvido\bin;$AndroidHome\platform-tools;$env:PATH"

	Write-Host "Usando JDK: $JavaHomeResolvido"
	Write-Host "Usando Android SDK: $AndroidHome"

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
}
